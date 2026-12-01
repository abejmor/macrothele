import { Test, TestingModule } from '@nestjs/testing';
import {
  INestApplication,
  ValidationPipe,
  ExecutionContext,
  Injectable,
  CanActivate,
  UnauthorizedException,
  GatewayTimeoutException,
} from '@nestjs/common';
import { APP_GUARD, Reflector } from '@nestjs/core';
import request from 'supertest';
import { Server } from 'http';
import { ScannerController } from '../../../src/modules/scanner/infrastructure/scanner.controller';
import { NmapService } from '../../../src/modules/scanner/domain/nmap.service';
import { HeadersService } from '../../../src/modules/scanner/domain/headers.service';
import { ScoringService } from '../../../src/modules/scoring/domain/scoring.service';
import { MitigationService } from '../../../src/modules/scoring/domain/mitigation.service';
import { ReportService } from '../../../src/modules/report/domain/report.service';
import { ScanStatus } from '../../../src/modules/report/domain/report.entity';
import { IS_PUBLIC_KEY } from '../../../src/modules/auth/decorators/public.decorator';

interface ScanResponseBody {
  message: string;
  reportId: string;
  score: string;
  status: string;
}

interface AuthenticatedHttpRequest {
  headers: Record<string, string | undefined>;
  user?: { id: string; email: string };
}

@Injectable()
class TestAuthGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }
    const req = context.switchToHttp().getRequest<AuthenticatedHttpRequest>();
    const authHeader = req.headers['authorization'];
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedException('Missing or invalid bearer token');
    }
    req.user = { id: 'test-user-id', email: 'test@macrothele.local' };
    return true;
  }
}

describe('ScannerModule (E2E Integration)', () => {
  let app: INestApplication;
  let server: Server;
  const validToken = 'Bearer valid-jwt-token';

  const mockNmapService = {
    scan: jest.fn().mockResolvedValue({
      target: '192.168.1.1',
      isUp: true,
      ports: [
        {
          portId: 80,
          protocol: 'tcp',
          state: 'open',
          service: 'http',
          version: 'nginx 1.24.0',
          cveCheckStatus: 'VERIFIED',
          cves: [],
        },
      ],
    }),
  };

  const mockHeadersService = {
    analyzeHeaders: jest.fn().mockResolvedValue({
      url: 'https://192.168.1.1',
      isReachable: true,
      headers: {
        strictTransportSecurity: false,
        xFrameOptions: false,
        xContentTypeOptions: false,
        contentSecurityPolicy: true,
      },
      missingHeaders: [
        'Strict-Transport-Security',
        'X-Frame-Options',
        'X-Content-Type-Options',
      ],
      ssl: {
        hasSsl: true,
        isValid: true,
      },
    }),
  };

  const mockReportService = {
    createInitialRunningReport: jest.fn().mockResolvedValue({
      id: 'mock-report-uuid-1',
      status: ScanStatus.RUNNING,
    }),
    finalizeReport: jest.fn().mockResolvedValue({
      id: 'mock-report-uuid-1',
      status: ScanStatus.COMPLETED,
    }),
    markAsFailed: jest.fn().mockResolvedValue(undefined),
  };

  beforeAll(async () => {
    delete process.env.SCAN_TARGET_WHITELIST;
    const moduleFixture: TestingModule = await Test.createTestingModule({
      controllers: [ScannerController],
      providers: [
        ScoringService,
        MitigationService,
        { provide: APP_GUARD, useClass: TestAuthGuard },
        { provide: NmapService, useValue: mockNmapService },
        { provide: HeadersService, useValue: mockHeadersService },
        { provide: ReportService, useValue: mockReportService },
      ],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
    server = app.getHttpServer() as Server;
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  afterAll(async () => {
    await app.close();
  });

  describe('POST /scanner/scan', () => {
    it('should reject request without Bearer token (401 Unauthorized)', () => {
      return request(server)
        .post('/scanner/scan')
        .send({ target: '192.168.1.1', consent: true })
        .expect(401);
    });

    it('should reject invalid target format (400 Bad Request)', () => {
      return request(server)
        .post('/scanner/scan')
        .set('Authorization', validToken)
        .send({ target: 'invalid-target-format-!@#', consent: true })
        .expect(400);
    });

    it('should reject domain names when IPv4 is required (400 Bad Request)', () => {
      return request(server)
        .post('/scanner/scan')
        .set('Authorization', validToken)
        .send({ target: 'example.com', consent: true })
        .expect(400);
    });

    it('should reject missing or false consent (400 Bad Request)', async () => {
      await request(server)
        .post('/scanner/scan')
        .set('Authorization', validToken)
        .send({ target: '192.168.1.1' })
        .expect(400);

      await request(server)
        .post('/scanner/scan')
        .set('Authorization', validToken)
        .send({ target: '192.168.1.1', consent: false })
        .expect(400);
    });

    it('should block loopback and link-local SSRF targets (403 Forbidden)', async () => {
      await request(server)
        .post('/scanner/scan')
        .set('Authorization', validToken)
        .send({ target: '127.0.0.1', consent: true })
        .expect(403);

      await request(server)
        .post('/scanner/scan')
        .set('Authorization', validToken)
        .send({ target: '169.254.169.254', consent: true })
        .expect(403);
    });

    it('should execute full scan pipeline and return 201 with reportId and score', () => {
      return request(server)
        .post('/scanner/scan')
        .set('Authorization', validToken)
        .send({ target: '192.168.1.1', consent: true })
        .expect(201)
        .expect((res: request.Response) => {
          const body = res.body as ScanResponseBody;
          expect(body.message).toBe('Scan completed');
          expect(body.reportId).toBe('mock-report-uuid-1');
          expect(body.score).toBe('C');
          expect(body.status).toBe(ScanStatus.COMPLETED);
          expect(
            mockReportService.createInitialRunningReport,
          ).toHaveBeenCalled();
          expect(mockReportService.finalizeReport).toHaveBeenCalled();
        });
    });

    it('should return 504 Gateway Timeout when Nmap times out and mark report FAILED', async () => {
      mockNmapService.scan.mockRejectedValueOnce(
        new GatewayTimeoutException('Nmap timeout 120s'),
      );

      await request(server)
        .post('/scanner/scan')
        .set('Authorization', validToken)
        .send({ target: '10.0.0.1', consent: true })
        .expect(504);

      expect(mockReportService.markAsFailed).toHaveBeenCalledWith(
        'mock-report-uuid-1',
      );
    });

    it('should return 500 Internal Server Error when scan services throw unexpected errors', async () => {
      mockNmapService.scan.mockRejectedValueOnce(
        new Error('Nmap process failed unexpectedly'),
      );

      await request(server)
        .post('/scanner/scan')
        .set('Authorization', validToken)
        .send({ target: '10.0.0.1', consent: true })
        .expect(500);

      expect(mockReportService.markAsFailed).toHaveBeenCalledWith(
        'mock-report-uuid-1',
      );
    });
  });
});
