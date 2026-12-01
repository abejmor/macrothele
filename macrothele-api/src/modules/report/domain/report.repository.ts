import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DeepPartial, LessThan } from 'typeorm';
import { ScanReport, ScanStatus } from './report.entity';

@Injectable()
export class ReportRepository {
  constructor(
    @InjectRepository(ScanReport)
    private readonly ormRepository: Repository<ScanReport>,
  ) {}

  async create(report: DeepPartial<ScanReport>): Promise<ScanReport> {
    return this.ormRepository.save(report);
  }

  async findByUser(
    userId: string,
    page: number,
    limit: number,
  ): Promise<ScanReport[]> {
    return this.ormRepository.find({
      select: ['id', 'target', 'status', 'score', 'isPublic', 'createdAt'],
      where: { user: { id: userId } },
      order: { createdAt: 'DESC' },
      take: limit,
      skip: (page - 1) * limit,
    });
  }

  async findByIdAndUser(
    id: string,
    userId: string,
  ): Promise<ScanReport | null> {
    return this.ormRepository.findOne({
      where: { id, user: { id: userId } },
    });
  }

  async findById(id: string): Promise<ScanReport | null> {
    return this.ormRepository.findOne({
      where: { id },
    });
  }

  async update(id: string, data: Partial<ScanReport>) {
    return this.ormRepository.update(id, data);
  }

  async markOrphansAsFailed(threshold: Date): Promise<number> {
    const result = await this.ormRepository.update(
      {
        status: ScanStatus.RUNNING,
        createdAt: LessThan(threshold),
      },
      {
        status: ScanStatus.FAILED,
        score: 'UNKNOWN',
        encryptedData: null,
      },
    );
    return result.affected ?? 0;
  }

  async delete(id: string) {
    return this.ormRepository.delete(id);
  }
}
