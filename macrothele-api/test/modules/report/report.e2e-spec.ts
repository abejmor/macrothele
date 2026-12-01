import { Test, TestingModule } from '@nestjs/testing';
import {
  INestApplication,
  ValidationPipe,
  ExecutionContext,
  Injectable,
  CanActivate,
  NotFoundException,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { APP_GUARD, Reflector } from '@nestjs/core';
import request from 'supertest';
import { Server } from 'http';
import { ReportController } from '../../../src/modules/report/infrastructure/report.controller';
import { ReportService } from '../../../src/modules/report/domain/report.service';
import { IS_PUBLIC_KEY } from '../../../src/modules/auth/decorators/public.decorator';

interface DecryptedReportResponse {
  id: string;
  target: string;
  score: string;
  status: string;
  isPublic: boolean;
  data: Record<string, unknown>;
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
    req.user = { id: 'user-uuid-1', email: 'test@macrothele.local' };
    return true;
  }
}

describe('ReportModule (E2E Integration)', () => {
  let app: INestApplication;
  let server: Server;
  const validToken = 'Bearer valid-jwt-token';
  const validReportId = 'a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d';
  const revokedReportId = 'b2c3d4e5-f6a7-8b9c-0d1e-2f3a4b5c6d7e';
  const missingReportId = '99999999-9999-9999-9999-999999999999';

  const mockReport = {
    id: validReportId,
    target: '192.168.1.50',
    score: 'B',
    status: 'COMPLETED',
    isPublic: false,
    createdAt: new Date().toISOString(),
    data: { ports: [80, 443], missingHeaders: ['Strict-Transport-Security'] },
  };

  const mockReportService = {
    findByUser: jest
      .fn()
      .mockImplementation(
        (_userId: string, _page?: number, _limit?: number) => {
          return Promise.resolve([mockReport]);
        },
      ),
    findByIdAndUser: jest
      .fn()
      .mockImplementation((id: string, _userId: string) => {
        if (id === validReportId) {
          return Promise.resolve(mockReport);
        }
        throw new NotFoundException('Report not found');
      }),
    findPublicById: jest.fn().mockImplementation((id: string) => {
      if (id === validReportId) {
        return Promise.resolve({ ...mockReport, isPublic: true });
      }
      if (id === revokedReportId) {
        throw new ForbiddenException('Public access revoked');
      }
      throw new NotFoundException('Report not found');
    }),
    setPublicStatus: jest
      .fn()
      .mockImplementation((id: string, _userId: string, isPublic: boolean) => {
        if (id === validReportId) {
          return Promise.resolve({
            id: validReportId,
            isPublic,
          });
        }
        throw new NotFoundException('Report not found');
      }),
    deleteReport: jest
      .fn()
      .mockImplementation((id: string, _userId: string) => {
        if (id === validReportId) {
          return Promise.resolve({ affected: 1 });
        }
        throw new NotFoundException('Report not found');
      }),
  };

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      controllers: [ReportController],
      providers: [
        { provide: ReportService, useValue: mockReportService },
        { provide: APP_GUARD, useClass: TestAuthGuard },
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

  afterAll(async () => {
    await app.close();
  });

  describe('GET /reports', () => {
    it('should reject unauthenticated request (401 Unauthorized)', () => {
      return request(server).get('/reports').expect(401);
    });

    it('should return paginated reports for authenticated user (200 OK)', () => {
      return request(server)
        .get('/reports?page=1&limit=10')
        .set('Authorization', validToken)
        .expect(200)
        .expect((res: request.Response) => {
          const body = res.body as DecryptedReportResponse[];
          expect(Array.isArray(body)).toBe(true);
          expect(body.length).toBe(1);
          expect(body[0].id).toBe(validReportId);
          expect(body[0].target).toBe('192.168.1.50');
        });
    });
  });

  describe('GET /reports/:id', () => {
    it('should reject unauthenticated request (401 Unauthorized)', () => {
      return request(server).get(`/reports/${validReportId}`).expect(401);
    });

    it('should reject invalid non-UUID id with 400 Bad Request', () => {
      return request(server)
        .get('/reports/not-a-valid-uuid')
        .set('Authorization', validToken)
        .expect(400);
    });

    it('should return report details when found (200 OK)', () => {
      return request(server)
        .get(`/reports/${validReportId}`)
        .set('Authorization', validToken)
        .expect(200)
        .expect((res: request.Response) => {
          const body = res.body as DecryptedReportResponse;
          expect(body.id).toBe(validReportId);
          expect(body.score).toBe('B');
          expect(body.data).toBeDefined();
        });
    });

    it('should return 404 Not Found when report does not exist', () => {
      return request(server)
        .get(`/reports/${missingReportId}`)
        .set('Authorization', validToken)
        .expect(404);
    });
  });

  describe('GET /reports/public/:id', () => {
    it('should return public report without authentication (200 OK)', () => {
      return request(server)
        .get(`/reports/public/${validReportId}`)
        .expect(200)
        .expect((res: request.Response) => {
          const body = res.body as DecryptedReportResponse;
          expect(body.id).toBe(validReportId);
          expect(body.isPublic).toBe(true);
        });
    });

    it('should reject invalid UUID with 400 Bad Request', () => {
      return request(server).get('/reports/public/invalid-uuid').expect(400);
    });

    it('should return 403 Forbidden when public access is revoked', () => {
      return request(server)
        .get(`/reports/public/${revokedReportId}`)
        .expect(403);
    });

    it('should return 404 Not Found when public report does not exist', () => {
      return request(server)
        .get(`/reports/public/${missingReportId}`)
        .expect(404);
    });
  });

  describe('PATCH /reports/:id/share', () => {
    it('should reject unauthenticated toggle (401 Unauthorized)', () => {
      return request(server)
        .patch(`/reports/${validReportId}/share`)
        .send({ isPublic: true })
        .expect(401);
    });

    it('should reject missing or non-boolean isPublic body (400 Bad Request)', () => {
      return request(server)
        .patch(`/reports/${validReportId}/share`)
        .set('Authorization', validToken)
        .send({ isPublic: 'yes' })
        .expect(400);
    });

    it('should enable and revoke sharing state idempotently (200 OK)', async () => {
      await request(server)
        .patch(`/reports/${validReportId}/share`)
        .set('Authorization', validToken)
        .send({ isPublic: true })
        .expect(200)
        .expect((res: request.Response) => {
          const body = res.body as { id: string; isPublic: boolean };
          expect(body.id).toBe(validReportId);
          expect(body.isPublic).toBe(true);
        });

      await request(server)
        .patch(`/reports/${validReportId}/share`)
        .set('Authorization', validToken)
        .send({ isPublic: false })
        .expect(200)
        .expect((res: request.Response) => {
          const body = res.body as { id: string; isPublic: boolean };
          expect(body.id).toBe(validReportId);
          expect(body.isPublic).toBe(false);
        });
    });

    it('should return 404 Not Found for non-existent report', () => {
      return request(server)
        .patch(`/reports/${missingReportId}/share`)
        .set('Authorization', validToken)
        .send({ isPublic: true })
        .expect(404);
    });
  });

  describe('DELETE /reports/:id', () => {
    it('should reject unauthenticated delete (401 Unauthorized)', () => {
      return request(server).delete(`/reports/${validReportId}`).expect(401);
    });

    it('should delete report successfully (200 OK)', () => {
      return request(server)
        .delete(`/reports/${validReportId}`)
        .set('Authorization', validToken)
        .expect(200)
        .expect((res: request.Response) => {
          expect(res.body).toEqual({ message: 'Report deleted' });
        });
    });

    it('should return 404 Not Found when deleting non-existent report', () => {
      return request(server)
        .delete(`/reports/${missingReportId}`)
        .set('Authorization', validToken)
        .expect(404);
    });
  });
});
