import { Test, TestingModule } from '@nestjs/testing';
import { ReportService } from './report.service';
import { ReportRepository } from './report.repository';
import { EncryptionService } from '../../encryption/encryption.service';
import {
  NotFoundException,
  ForbiddenException,
  InternalServerErrorException,
} from '@nestjs/common';
import { ScanReport, ScanStatus } from './report.entity';
import { User } from '../../user/domain/user.entity';

describe('ReportService', () => {
  let service: ReportService;
  let reportRepository: jest.Mocked<Partial<ReportRepository>>;
  let encryptionService: jest.Mocked<Partial<EncryptionService>>;

  const mockUser: User = {
    id: 'user-uuid-1',
    name: 'Test User',
    email: 'test@example.com',
    password: 'hashedpassword',
    isActive: true,
    theme: 'macrotheleDark',
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(async () => {
    reportRepository = {
      create: jest.fn().mockResolvedValue({
        id: 'report-1',
        target: '192.168.1.1',
        score: 'A',
        status: ScanStatus.COMPLETED,
      } as ScanReport),
      findByUser: jest.fn().mockResolvedValue([]),
      findByIdAndUser: jest.fn(),
      findById: jest.fn(),
      update: jest.fn(),
      markOrphansAsFailed: jest.fn().mockResolvedValue(0),
      delete: jest.fn(),
    };

    encryptionService = {
      encrypt: jest.fn().mockReturnValue('encrypted-payload-string'),
      decrypt: jest.fn().mockReturnValue(JSON.stringify({ ports: [80] })),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ReportService,
        { provide: ReportRepository, useValue: reportRepository },
        { provide: EncryptionService, useValue: encryptionService },
      ],
    }).compile();

    service = module.get<ReportService>(ReportService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('lifecycle and orphan cleanup', () => {
    it('should create an initial RUNNING report with UNKNOWN score and null encryptedData', async () => {
      await service.createInitialRunningReport(mockUser, '172.20.0.20');

      expect(reportRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          target: '172.20.0.20',
          userId: mockUser.id,
          status: ScanStatus.RUNNING,
          score: 'UNKNOWN',
          encryptedData: null,
          isPublic: false,
        }),
      );
    });

    it('should finalize report encrypting rawData and updating status/score', async () => {
      await service.finalizeReport('report-1', 'F', ScanStatus.COMPLETED, {
        nmap: { isUp: true },
      });

      expect(encryptionService.encrypt).toHaveBeenCalledWith(
        JSON.stringify({ nmap: { isUp: true } }),
      );
      expect(reportRepository.update).toHaveBeenCalledWith('report-1', {
        score: 'F',
        status: ScanStatus.COMPLETED,
        encryptedData: 'encrypted-payload-string',
      });
    });

    it('should throw InternalServerErrorException when encryption fails during finalizeReport', async () => {
      (encryptionService.encrypt as jest.Mock).mockImplementationOnce(() => {
        throw new Error('Encryption cipher error');
      });

      await expect(
        service.finalizeReport('report-1', 'A', ScanStatus.COMPLETED, {
          data: 'test',
        }),
      ).rejects.toThrow(InternalServerErrorException);
    });

    it('should mark report as FAILED with UNKNOWN score and null encryptedData', async () => {
      await service.markAsFailed('report-1');

      expect(reportRepository.update).toHaveBeenCalledWith('report-1', {
        status: ScanStatus.FAILED,
        score: 'UNKNOWN',
        encryptedData: null,
      });
    });

    it('should sanitize orphan RUNNING reports older than 180 seconds', async () => {
      (reportRepository.markOrphansAsFailed as jest.Mock).mockResolvedValueOnce(
        2,
      );
      const before = Date.now() - 180 * 1000;
      const affected = await service.sanitizeOrphanReports();

      expect(affected).toBe(2);
      expect(reportRepository.markOrphansAsFailed).toHaveBeenCalledTimes(1);
      const calls = (
        reportRepository.markOrphansAsFailed as jest.Mock<
          Promise<number>,
          [Date]
        >
      ).mock.calls;
      const passedThreshold = calls[0][0];
      expect(Math.abs(passedThreshold.getTime() - before)).toBeLessThan(1000);
    });

    it('should run orphan sanitization onModuleInit safely', async () => {
      await service.onModuleInit();
      expect(reportRepository.markOrphansAsFailed).toHaveBeenCalledTimes(1);
    });
  });

  describe('findByUser', () => {
    it('should sanitize orphans and delegate to reportRepository with pagination parameters', async () => {
      await service.findByUser('user-1', 2, 15);

      expect(reportRepository.markOrphansAsFailed).toHaveBeenCalledTimes(1);
      expect(reportRepository.findByUser).toHaveBeenCalledWith('user-1', 2, 15);
    });
  });

  describe('findByIdAndUser', () => {
    it('should return decrypted report when found', async () => {
      const mockReport = {
        id: 'report-1',
        target: '10.0.0.1',
        status: ScanStatus.COMPLETED,
        score: 'B',
        isPublic: false,
        encryptedData: 'encrypted-payload-string',
        createdAt: new Date(),
      } as ScanReport;

      (reportRepository.findByIdAndUser as jest.Mock).mockResolvedValue(
        mockReport,
      );

      const result = await service.findByIdAndUser('report-1', 'user-1');

      expect(encryptionService.decrypt).toHaveBeenCalledWith(
        'encrypted-payload-string',
      );
      expect(result.data).toEqual({ ports: [80] });
      expect(result.target).toBe('10.0.0.1');
    });

    it('should return data: null without decrypting when status is RUNNING or FAILED', async () => {
      const mockReport = {
        id: 'report-failed',
        target: '10.0.0.1',
        status: ScanStatus.FAILED,
        score: 'UNKNOWN',
        isPublic: false,
        encryptedData: null,
        createdAt: new Date(),
      } as ScanReport;

      (reportRepository.findByIdAndUser as jest.Mock).mockResolvedValue(
        mockReport,
      );

      const result = await service.findByIdAndUser('report-failed', 'user-1');

      expect(encryptionService.decrypt).not.toHaveBeenCalled();
      expect(result.data).toBeNull();
    });

    it('should throw InternalServerErrorException (HTTP 500) when AEAD decryption fails', async () => {
      const mockReport = {
        id: 'report-corrupted',
        target: '10.0.0.1',
        status: ScanStatus.COMPLETED,
        score: 'B',
        isPublic: false,
        encryptedData: 'corrupted-data',
        createdAt: new Date(),
      } as ScanReport;

      (reportRepository.findByIdAndUser as jest.Mock).mockResolvedValue(
        mockReport,
      );
      (encryptionService.decrypt as jest.Mock).mockImplementationOnce(() => {
        throw new Error('Unsupported state or unable to authenticate data');
      });

      await expect(
        service.findByIdAndUser('report-corrupted', 'user-1'),
      ).rejects.toThrow(InternalServerErrorException);
    });

    it('should throw NotFoundException when report is not found', async () => {
      (reportRepository.findByIdAndUser as jest.Mock).mockResolvedValue(null);

      await expect(
        service.findByIdAndUser('missing-id', 'user-1'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('findPublicById', () => {
    it('should return anonymized decrypted public report without userId when isPublic is true', async () => {
      const mockReport = {
        id: 'report-1',
        target: '10.0.0.1',
        status: ScanStatus.COMPLETED,
        score: 'A',
        isPublic: true,
        userId: 'secret-owner-id',
        encryptedData: 'encrypted-payload-string',
        createdAt: new Date(),
      } as ScanReport;

      (reportRepository.findById as jest.Mock).mockResolvedValue(mockReport);

      const result = await service.findPublicById('report-1');

      expect(result.isPublic).toBe(true);
      expect(result.data).toEqual({ ports: [80] });
      expect(result).not.toHaveProperty('userId');
      expect(result).not.toHaveProperty('user');
    });

    it('should throw ForbiddenException (HTTP 403) when report exists but isPublic is false', async () => {
      const mockReport = {
        id: 'report-private',
        isPublic: false,
      } as ScanReport;
      (reportRepository.findById as jest.Mock).mockResolvedValue(mockReport);

      await expect(service.findPublicById('report-private')).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('should throw NotFoundException (HTTP 404) when public report does not exist', async () => {
      (reportRepository.findById as jest.Mock).mockResolvedValue(null);

      await expect(service.findPublicById('non-existent')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('setPublicStatus', () => {
    it('should throw NotFoundException if report is not found or does not belong to user (IDOR prevention)', async () => {
      (reportRepository.findByIdAndUser as jest.Mock).mockResolvedValue(null);

      await expect(
        service.setPublicStatus('fake-report-id', 'hacker-user-id', true),
      ).rejects.toThrow(NotFoundException);

      expect(reportRepository.update).not.toHaveBeenCalled();
    });

    it('should idempotently set isPublic to true and false for legitimate owner', async () => {
      const mockReport = {
        id: 'real-report-id',
        isPublic: false,
      } as ScanReport;
      (reportRepository.findByIdAndUser as jest.Mock).mockResolvedValue(
        mockReport,
      );

      const enabled = await service.setPublicStatus(
        'real-report-id',
        'legit-owner-id',
        true,
      );
      expect(reportRepository.update).toHaveBeenCalledWith('real-report-id', {
        isPublic: true,
      });
      expect(enabled).toEqual({ id: 'real-report-id', isPublic: true });

      const revoked = await service.setPublicStatus(
        'real-report-id',
        'legit-owner-id',
        false,
      );
      expect(reportRepository.update).toHaveBeenCalledWith('real-report-id', {
        isPublic: false,
      });
      expect(revoked).toEqual({ id: 'real-report-id', isPublic: false });
    });
  });

  describe('deleteReport', () => {
    it('should throw NotFoundException if user tries to delete another users report (IDOR prevention)', async () => {
      (reportRepository.findByIdAndUser as jest.Mock).mockResolvedValue(null);

      await expect(
        service.deleteReport('fake-report-id', 'hacker-user-id'),
      ).rejects.toThrow(NotFoundException);

      expect(reportRepository.delete).not.toHaveBeenCalled();
    });

    it('should delete the report if user is the legitimate owner', async () => {
      const mockReport = { id: 'real-report-id' } as ScanReport;
      (reportRepository.findByIdAndUser as jest.Mock).mockResolvedValue(
        mockReport,
      );

      await service.deleteReport('real-report-id', 'legit-owner-id');

      expect(reportRepository.delete).toHaveBeenCalledWith('real-report-id');
    });
  });
});
