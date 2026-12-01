import { Test, TestingModule } from '@nestjs/testing';
import { JwtStrategy } from './jwt.strategy';
import { AuthService } from '../domain/services/auth.service';
import { SecretsService } from '../../config/secrets.service';
import { User } from '../../user/domain/user.entity';

describe('JwtStrategy', () => {
  let strategy: JwtStrategy;
  let authService: jest.Mocked<Partial<AuthService>>;
  let secretsService: jest.Mocked<Partial<SecretsService>>;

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
    secretsService = {
      getConfigSecrets: jest.fn().mockReturnValue({
        jwtSecret: 'test-jwt-secret-key-1234567890',
        jwtExpiresIn: '1h',
        encryptionKey: 'test-key',
      }),
    };

    authService = {
      validateUser: jest.fn().mockResolvedValue(mockUser),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        JwtStrategy,
        { provide: SecretsService, useValue: secretsService },
        { provide: AuthService, useValue: authService },
      ],
    }).compile();

    strategy = module.get<JwtStrategy>(JwtStrategy);
  });

  it('should be defined', () => {
    expect(strategy).toBeDefined();
  });

  describe('validate', () => {
    it('should validate payload and return user', async () => {
      const payload = { sub: mockUser.id, email: mockUser.email };
      const result = await strategy.validate(payload);

      expect(authService.validateUser).toHaveBeenCalledWith(payload);
      expect(result).toBe(mockUser);
    });
  });
});
