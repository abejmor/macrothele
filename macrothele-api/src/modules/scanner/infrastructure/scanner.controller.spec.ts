import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ForbiddenException,
  GatewayTimeoutException,
  InternalServerErrorException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ScannerController, validateTargetIp } from './scanner.controller';
import { NmapService, NmapResult } from '../domain/nmap.service';
import {
  HeadersService,
  SecurityHeadersResult,
} from '../domain/headers.service';
import {
  ScoringService,
  ScoreResult,
} from '../../scoring/domain/scoring.service';
import { MitigationService } from '../../scoring/domain/mitigation.service';
import { ReportService } from '../../report/domain/report.service';
import { ScanStatus, ScanReport } from '../../report/domain/report.entity';
import { AuthenticatedRequest } from '../../auth/domain/authenticated-request.interface';
import { User } from '../../user/domain/user.entity';

describe('ScannerController', () => {
  let controller: ScannerController;
  let nmapService: jest.Mocked<Partial<NmapService>>;
  let headersService: jest.Mocked<Partial<HeadersService>>;
  let scoringService: jest.Mocked<Partial<ScoringService>>;
  let mitigationService: jest.Mocked<Partial<MitigationService>>;
  let reportService: jest.Mocked<Partial<ReportService>>;
  const originalWhitelist = process.env.SCAN_TARGET_WHITELIST;
  const originalNodeEnv = process.env.NODE_ENV;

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

  const mockNmapResult: NmapResult = {
    target: '93.184.216.34',
    isUp: true,
    ports: [],
  };

  const mockHeadersResult: SecurityHeadersResult = {
    url: 'https://93.184.216.34',
    isReachable: true,
    serverBanner: 'nginx',
    responseTimeMs: 50,
    headers: {
      strictTransportSecurity: true,
      xFrameOptions: true,
      xContentTypeOptions: true,
      contentSecurityPolicy: true,
    },
    missingHeaders: [],
    ssl: {
      hasSsl: true,
      isValid: true,
    },
  };

  const mockScoreResult: ScoreResult = {
    score: 'A',
    scoreValue: 100,
    evaluationComplete: true,
    recommendedStatus: ScanStatus.COMPLETED,
    criticalIssues: [],
    warnings: [],
    mitigations: [],
    deductions: [],
  };

  const mockRunningReport = {
    id: 'report-uuid-1',
    target: '93.184.216.34',
    score: 'PENDING',
    status: ScanStatus.RUNNING,
  } as ScanReport;

  beforeEach(async () => {
    delete process.env.SCAN_TARGET_WHITELIST;
    process.env.NODE_ENV = 'test';

    nmapService = {
      scan: jest.fn().mockResolvedValue(mockNmapResult),
    };

    headersService = {
      analyzeHeaders: jest.fn().mockResolvedValue(mockHeadersResult),
    };

    scoringService = {
      calculateScore: jest.fn().mockReturnValue({ ...mockScoreResult }),
    };

    mitigationService = {
      generateMitigations: jest.fn().mockReturnValue([]),
    };

    reportService = {
      createInitialRunningReport: jest
        .fn()
        .mockResolvedValue(mockRunningReport),
      finalizeReport: jest.fn().mockResolvedValue({
        ...mockRunningReport,
        score: 'A',
        status: ScanStatus.COMPLETED,
      }),
      markAsFailed: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [ScannerController],
      providers: [
        { provide: NmapService, useValue: nmapService },
        { provide: HeadersService, useValue: headersService },
        { provide: ScoringService, useValue: scoringService },
        { provide: MitigationService, useValue: mitigationService },
        { provide: ReportService, useValue: reportService },
      ],
    }).compile();

    controller = module.get<ScannerController>(ScannerController);
  });

  afterAll(() => {
    if (originalWhitelist !== undefined) {
      process.env.SCAN_TARGET_WHITELIST = originalWhitelist;
    } else {
      delete process.env.SCAN_TARGET_WHITELIST;
    }
    process.env.NODE_ENV = originalNodeEnv;
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('validateTargetIp (Anti-SSRF)', () => {
    it('should reject invalid IPv4 syntax with BadRequestException', () => {
      expect(() => validateTargetIp('999.1.1.1')).toThrow(BadRequestException);
      expect(() => validateTargetIp('example.com')).toThrow(
        BadRequestException,
      );
    });

    it('should block loopback, zero-network, link-local, and multicast ranges with ForbiddenException', () => {
      expect(() => validateTargetIp('127.0.0.1')).toThrow(ForbiddenException);
      expect(() => validateTargetIp('0.0.0.0')).toThrow(ForbiddenException);
      expect(() => validateTargetIp('169.254.169.254')).toThrow(
        ForbiddenException,
      );
      expect(() => validateTargetIp('224.0.0.1')).toThrow(ForbiddenException);
      expect(() => validateTargetIp('255.255.255.255')).toThrow(
        ForbiddenException,
      );
    });

    it('should allow whitelisted lab IPs and block other RFC 1918 IPs when SCAN_TARGET_WHITELIST is set', () => {
      process.env.SCAN_TARGET_WHITELIST = '172.20.0.20,172.20.0.30';

      expect(() => validateTargetIp('172.20.0.20')).not.toThrow();
      expect(() => validateTargetIp('172.20.0.30')).not.toThrow();
      expect(() => validateTargetIp('172.20.0.11')).toThrow(ForbiddenException);
      expect(() => validateTargetIp('10.0.0.1')).toThrow(ForbiddenException);
      expect(() => validateTargetIp('192.168.1.50')).toThrow(
        ForbiddenException,
      );
    });

    it('should block RFC 1918 IPs in production when not whitelisted', () => {
      process.env.NODE_ENV = 'production';
      expect(() => validateTargetIp('192.168.1.50')).toThrow(
        ForbiddenException,
      );
      expect(() => validateTargetIp('93.184.216.34')).not.toThrow();
    });
  });

  describe('scan', () => {
    it('should create RUNNING report, execute scan pipeline, and finalize as COMPLETED', async () => {
      const req = { user: mockUser, ip: '127.0.0.1' } as AuthenticatedRequest;
      const result = await controller.scan(
        { target: '93.184.216.34', consent: true },
        req,
      );

      expect(reportService.createInitialRunningReport).toHaveBeenCalledWith(
        mockUser,
        '93.184.216.34',
      );
      expect(nmapService.scan).toHaveBeenCalledWith('93.184.216.34');
      expect(headersService.analyzeHeaders).toHaveBeenCalledWith(
        '93.184.216.34',
      );
      expect(scoringService.calculateScore).toHaveBeenCalledWith(
        mockNmapResult,
        mockHeadersResult,
      );
      expect(mitigationService.generateMitigations).toHaveBeenCalledWith(
        mockNmapResult.ports,
        mockHeadersResult.missingHeaders,
        { hasUnverifiedCves: false, tlsMissingOrInvalid: false },
      );
      expect(reportService.finalizeReport).toHaveBeenCalledWith(
        'report-uuid-1',
        'A',
        ScanStatus.COMPLETED,
        expect.objectContaining({
          nmap: mockNmapResult,
          headers: mockHeadersResult,
        }),
      );

      expect(result).toEqual({
        message: 'Scan completed',
        reportId: 'report-uuid-1',
        score: 'A',
        status: ScanStatus.COMPLETED,
      });
    });

    it('should finalize report as PARTIAL when evaluation is incomplete', async () => {
      (scoringService.calculateScore as jest.Mock).mockReturnValueOnce({
        ...mockScoreResult,
        evaluationComplete: false,
        recommendedStatus: ScanStatus.PARTIAL,
      });

      const req = { user: mockUser, ip: '127.0.0.1' } as AuthenticatedRequest;
      const result = await controller.scan(
        { target: '93.184.216.34', consent: true },
        req,
      );

      expect(reportService.finalizeReport).toHaveBeenCalledWith(
        'report-uuid-1',
        'A',
        ScanStatus.PARTIAL,
        expect.any(Object),
      );
      expect(result.status).toBe(ScanStatus.PARTIAL);
    });

    it('should reject SSRF target with ForbiddenException before allocating concurrency', async () => {
      const req = { user: mockUser } as AuthenticatedRequest;

      await expect(
        controller.scan({ target: '127.0.0.1', consent: true }, req),
      ).rejects.toThrow(ForbiddenException);
      expect(reportService.createInitialRunningReport).not.toHaveBeenCalled();
    });

    it('should throw ServiceUnavailableException when concurrent scans exceed limit', async () => {
      const req = { user: mockUser } as AuthenticatedRequest;

      (controller as unknown as { activeScanCount: number }).activeScanCount =
        2;

      await expect(
        controller.scan({ target: '93.184.216.34', consent: true }, req),
      ).rejects.toThrow(ServiceUnavailableException);
    });

    it('should mark report FAILED and propagate GatewayTimeoutException (504)', async () => {
      const req = { user: mockUser } as AuthenticatedRequest;
      (nmapService.scan as jest.Mock).mockRejectedValueOnce(
        new GatewayTimeoutException('Timeout 120s'),
      );

      await expect(
        controller.scan({ target: '93.184.216.34', consent: true }, req),
      ).rejects.toThrow(GatewayTimeoutException);
      expect(reportService.markAsFailed).toHaveBeenCalledWith('report-uuid-1');
    });

    it('should mark report FAILED and throw InternalServerErrorException (500) on unexpected error', async () => {
      const req = { user: mockUser } as AuthenticatedRequest;
      (nmapService.scan as jest.Mock).mockRejectedValueOnce(
        new Error('Nmap crashed'),
      );

      await expect(
        controller.scan({ target: '93.184.216.34', consent: true }, req),
      ).rejects.toThrow(InternalServerErrorException);
      expect(reportService.markAsFailed).toHaveBeenCalledWith('report-uuid-1');
    });

    it('should release semaphore even when PostgreSQL fails during markAsFailed', async () => {
      const req = { user: mockUser } as AuthenticatedRequest;
      (nmapService.scan as jest.Mock).mockRejectedValueOnce(
        new Error('Nmap crashed'),
      );
      (reportService.markAsFailed as jest.Mock).mockRejectedValueOnce(
        new Error('PostgreSQL connection terminated'),
      );

      await expect(
        controller.scan({ target: '93.184.216.34', consent: true }, req),
      ).rejects.toThrow(InternalServerErrorException);
      expect(
        (controller as unknown as { activeScanCount: number }).activeScanCount,
      ).toBe(0);
    });
  });
});
