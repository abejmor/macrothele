import {
  Injectable,
  Logger,
  NotFoundException,
  ForbiddenException,
  InternalServerErrorException,
  OnModuleInit,
} from '@nestjs/common';
import { ScanReport, ScanStatus } from './report.entity';
import { EncryptionService } from '../../encryption/encryption.service';
import { User } from '../../user/domain/user.entity';
import { ReportRepository } from './report.repository';

export interface DecryptedReport {
  id: string;
  target: string;
  status: ScanStatus;
  score: string;
  isPublic: boolean;
  createdAt: Date;
  data: Record<string, unknown> | null;
}

const ORPHAN_THRESHOLD_MS = 180 * 1000;

@Injectable()
export class ReportService implements OnModuleInit {
  private readonly logger = new Logger(ReportService.name);

  constructor(
    private readonly reportRepository: ReportRepository,
    private readonly encryptionService: EncryptionService,
  ) {}

  async onModuleInit(): Promise<void> {
    try {
      await this.sanitizeOrphanReports();
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Unknown error';
      this.logger.warn(`Initial orphan report cleanup failed: ${msg}`);
    }
  }

  async sanitizeOrphanReports(): Promise<number> {
    const threshold = new Date(Date.now() - ORPHAN_THRESHOLD_MS);
    const affected = await this.reportRepository.markOrphansAsFailed(threshold);
    if (affected > 0) {
      this.logger.warn(
        `Marked ${affected} stale RUNNING report(s) (>180s) as FAILED`,
      );
    }
    return affected;
  }

  async createInitialRunningReport(
    user: User,
    target: string,
  ): Promise<ScanReport> {
    const report = new ScanReport();
    report.user = user;
    report.userId = user.id;
    report.target = target;
    report.status = ScanStatus.RUNNING;
    report.score = 'UNKNOWN';
    report.encryptedData = null;
    report.isPublic = false;

    return this.reportRepository.create(report);
  }

  async finalizeReport(
    id: string,
    score: string,
    status: ScanStatus.COMPLETED | ScanStatus.PARTIAL,
    rawData: Record<string, unknown>,
  ): Promise<void> {
    let encryptedData: string;
    try {
      const dataString = JSON.stringify(rawData);
      encryptedData = this.encryptionService.encrypt(dataString);
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Unknown error';
      this.logger.error(`Failed to encrypt report data: ${msg}`);
      throw new InternalServerErrorException(
        'Internal error during data encryption',
      );
    }

    await this.reportRepository.update(id, {
      score,
      status,
      encryptedData,
    });
  }

  async markAsFailed(id: string): Promise<void> {
    await this.reportRepository.update(id, {
      status: ScanStatus.FAILED,
      score: 'UNKNOWN',
      encryptedData: null,
    });
  }

  async findByUser(
    userId: string,
    page = 1,
    limit = 50,
  ): Promise<ScanReport[]> {
    await this.sanitizeOrphanReports();
    return this.reportRepository.findByUser(userId, page, limit);
  }

  async findByIdAndUser(id: string, userId: string): Promise<DecryptedReport> {
    const report = await this.reportRepository.findByIdAndUser(id, userId);
    if (!report) {
      throw new NotFoundException('Report not found');
    }
    return this.toDecryptedReport(report);
  }

  async findPublicById(id: string): Promise<DecryptedReport> {
    const report = await this.reportRepository.findById(id);
    if (!report) {
      throw new NotFoundException('Report not found');
    }
    if (!report.isPublic) {
      throw new ForbiddenException(
        'El acceso público a este informe está desactivado o ha sido revocado',
      );
    }
    return this.toDecryptedReport(report);
  }

  async setPublicStatus(
    id: string,
    userId: string,
    isPublic: boolean,
  ): Promise<{ id: string; isPublic: boolean }> {
    const report = await this.reportRepository.findByIdAndUser(id, userId);
    if (!report) {
      throw new NotFoundException('Report not found');
    }
    await this.reportRepository.update(id, { isPublic });
    return {
      id: report.id,
      isPublic,
    };
  }

  async deleteReport(id: string, userId: string) {
    const report = await this.reportRepository.findByIdAndUser(id, userId);
    if (!report) {
      throw new NotFoundException('Report not found');
    }
    return this.reportRepository.delete(id);
  }

  private toDecryptedReport(report: ScanReport): DecryptedReport {
    let data: Record<string, unknown> | null = null;

    if (
      report.status !== ScanStatus.RUNNING &&
      report.status !== ScanStatus.FAILED &&
      report.encryptedData
    ) {
      try {
        const decryptedString = this.encryptionService.decrypt(
          report.encryptedData,
        );
        data = JSON.parse(decryptedString) as Record<string, unknown>;
      } catch {
        this.logger.error(`Failed to decrypt report data for ID ${report.id}`);
        throw new InternalServerErrorException(
          'Fallo de integridad criptográfica al descifrar el informe',
        );
      }
    }

    return {
      id: report.id,
      target: report.target,
      status: report.status,
      score: report.score,
      isPublic: report.isPublic,
      createdAt: report.createdAt,
      data,
    };
  }
}
