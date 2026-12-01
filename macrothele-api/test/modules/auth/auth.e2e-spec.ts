import { Test, TestingModule } from '@nestjs/testing';
import {
  INestApplication,
  ValidationPipe,
  ExecutionContext,
  Injectable,
  CanActivate,
  ConflictException,
  UnauthorizedException,
  BadRequestException,
} from '@nestjs/common';
import { APP_GUARD, Reflector } from '@nestjs/core';
import request from 'supertest';
import { Server } from 'http';
import { AuthController } from '../../../src/modules/auth/infrastructure/auth.controller';
import { AuthService } from '../../../src/modules/auth/domain/services/auth.service';
import {
  RegisterDto,
  LoginDto,
  UpdateProfileDto,
  ChangePasswordDto,
} from '../../../src/modules/auth/infrastructure/auth.dto';
import { IS_PUBLIC_KEY } from '../../../src/modules/auth/decorators/public.decorator';

interface AuthResponse {
  accessToken: string;
  expiresIn: number;
  user: {
    id: string;
    email: string;
    name: string;
  };
}

interface ProfileResponse {
  id: string;
  email: string;
  name: string;
  theme: string;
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

describe('AuthModule (E2E Integration)', () => {
  let app: INestApplication;
  let server: Server;
  const validToken = 'Bearer valid-jwt-token';

  const mockUser = {
    id: 'user-uuid-1',
    email: 'test@macrothele.local',
    name: 'Antonio',
    theme: 'macrotheleDark',
    isActive: true,
    createdAt: new Date().toISOString(),
  };

  const mockAuthService = {
    register: jest.fn().mockImplementation((dto: RegisterDto) => {
      if (dto.email === 'taken@macrothele.local') {
        throw new ConflictException('Email already in use');
      }
      return Promise.resolve({
        accessToken: 'mock-jwt-token-register',
        expiresIn: 86400,
        user: { ...mockUser, email: dto.email, name: dto.name },
      });
    }),
    login: jest.fn().mockImplementation((dto: LoginDto) => {
      if (dto.password === 'WrongPassword!') {
        throw new UnauthorizedException('Invalid credentials');
      }
      return Promise.resolve({
        accessToken: 'mock-jwt-token-login',
        expiresIn: 86400,
        user: mockUser,
      });
    }),
    getProfile: jest.fn().mockResolvedValue(mockUser),
    updateProfile: jest
      .fn()
      .mockImplementation((_id: string, dto: UpdateProfileDto) => {
        if (dto.email === 'taken@macrothele.local') {
          throw new ConflictException('Email already in use');
        }
        return Promise.resolve({ ...mockUser, ...dto });
      }),
    changePassword: jest
      .fn()
      .mockImplementation((_id: string, dto: ChangePasswordDto) => {
        if (dto.currentPassword === 'WrongCurrent!') {
          throw new BadRequestException('Current password does not match');
        }
        return Promise.resolve();
      }),
  };

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
        { provide: AuthService, useValue: mockAuthService },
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

  describe('POST /auth/register', () => {
    it('should register a new user successfully and return accessToken', () => {
      return request(server)
        .post('/auth/register')
        .send({
          name: 'New User',
          email: 'newuser@macrothele.local',
          password: 'Password123!',
        })
        .expect(201)
        .expect((res: request.Response) => {
          const body = res.body as AuthResponse;
          expect(body.accessToken).toBe('mock-jwt-token-register');
          expect(body.expiresIn).toBe(86400);
          expect(body.user.email).toBe('newuser@macrothele.local');
          expect(body.user.name).toBe('New User');
        });
    });

    it('should reject registration when email is already in use (409 Conflict)', () => {
      return request(server)
        .post('/auth/register')
        .send({
          name: 'Taken User',
          email: 'taken@macrothele.local',
          password: 'Password123!',
        })
        .expect(409);
    });

    it('should reject invalid email format (400 Bad Request)', () => {
      return request(server)
        .post('/auth/register')
        .send({
          name: 'User',
          email: 'not-a-valid-email',
          password: 'Password123!',
        })
        .expect(400);
    });

    it('should reject password shorter than 6 characters (400 Bad Request)', () => {
      return request(server)
        .post('/auth/register')
        .send({
          name: 'User',
          email: 'user@macrothele.local',
          password: '123',
        })
        .expect(400);
    });
  });

  describe('POST /auth/login', () => {
    it('should login successfully with valid credentials (200 OK)', () => {
      return request(server)
        .post('/auth/login')
        .send({
          email: 'test@macrothele.local',
          password: 'Password123!',
        })
        .expect(200)
        .expect((res: request.Response) => {
          const body = res.body as AuthResponse;
          expect(body.accessToken).toBe('mock-jwt-token-login');
          expect(body.user.email).toBe('test@macrothele.local');
        });
    });

    it('should reject with 401 Unauthorized when credentials are wrong', () => {
      return request(server)
        .post('/auth/login')
        .send({
          email: 'test@macrothele.local',
          password: 'WrongPassword!',
        })
        .expect(401);
    });

    it('should reject when password is missing (400 Bad Request)', () => {
      return request(server)
        .post('/auth/login')
        .send({
          email: 'test@macrothele.local',
        })
        .expect(400);
    });
  });

  describe('GET /auth/profile', () => {
    it('should reject request without Bearer token (401 Unauthorized)', () => {
      return request(server).get('/auth/profile').expect(401);
    });

    it('should return the authenticated user profile (200 OK)', () => {
      return request(server)
        .get('/auth/profile')
        .set('Authorization', validToken)
        .expect(200)
        .expect((res: request.Response) => {
          const body = res.body as ProfileResponse;
          expect(body.id).toBe('user-uuid-1');
          expect(body.email).toBe('test@macrothele.local');
          expect(body.name).toBe('Antonio');
          expect(body.theme).toBe('macrotheleDark');
        });
    });
  });

  describe('PUT /auth/profile', () => {
    it('should reject update without Bearer token (401 Unauthorized)', () => {
      return request(server)
        .put('/auth/profile')
        .send({ name: 'Hacker' })
        .expect(401);
    });

    it('should update profile name and theme (200 OK)', () => {
      return request(server)
        .put('/auth/profile')
        .set('Authorization', validToken)
        .send({
          name: 'Antonio Updated',
          theme: 'macrotheleLight',
        })
        .expect(200)
        .expect((res: request.Response) => {
          const body = res.body as ProfileResponse;
          expect(body.name).toBe('Antonio Updated');
          expect(body.theme).toBe('macrotheleLight');
        });
    });

    it('should reject email change if already taken by another user (409 Conflict)', () => {
      return request(server)
        .put('/auth/profile')
        .set('Authorization', validToken)
        .send({
          email: 'taken@macrothele.local',
        })
        .expect(409);
    });
  });

  describe('PUT /auth/profile/password', () => {
    it('should reject password change without Bearer token (401 Unauthorized)', () => {
      return request(server)
        .put('/auth/profile/password')
        .send({
          currentPassword: 'Password123!',
          newPassword: 'NewSecurePassword1!',
        })
        .expect(401);
    });

    it('should return 200 OK on successful password change', () => {
      return request(server)
        .put('/auth/profile/password')
        .set('Authorization', validToken)
        .send({
          currentPassword: 'Password123!',
          newPassword: 'NewSecurePassword1!',
        })
        .expect(200)
        .expect((res: request.Response) => {
          expect(res.body).toEqual({ message: 'Password updated' });
        });
    });

    it('should return 400 Bad Request when current password does not match', () => {
      return request(server)
        .put('/auth/profile/password')
        .set('Authorization', validToken)
        .send({
          currentPassword: 'WrongCurrent!',
          newPassword: 'NewSecurePassword1!',
        })
        .expect(400);
    });
  });
});
