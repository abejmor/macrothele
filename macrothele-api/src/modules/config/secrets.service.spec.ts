import { Test, TestingModule } from '@nestjs/testing';
import { SecretsService } from './secrets.service';

describe('SecretsService', () => {
  let service: SecretsService;
  const originalEnv = process.env.NODE_ENV;

  beforeEach(async () => {
    process.env.NODE_ENV = 'test';
    const module: TestingModule = await Test.createTestingModule({
      providers: [SecretsService],
    }).compile();

    service = module.get<SecretsService>(SecretsService);
  });

  afterEach(() => {
    process.env.NODE_ENV = originalEnv;
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('getRuntimeEnv', () => {
    it('should return the current NODE_ENV', () => {
      process.env.NODE_ENV = 'test';
      expect(service.getRuntimeEnv()).toBe('test');
    });

    it('should default to development when NODE_ENV is unset', () => {
      delete process.env.NODE_ENV;
      expect(service.getRuntimeEnv()).toBe('development');
    });
  });

  describe('getConfigSecrets', () => {
    it('should return isolated test presets when NODE_ENV is test', () => {
      process.env.NODE_ENV = 'test';
      expect(service.getConfigSecrets('database')).toEqual(
        expect.objectContaining({
          host: 'localhost',
          port: 5432,
          name: 'macrothele_db_test',
          synchronize: true,
        }),
      );
      expect(service.getConfigSecrets('security').jwtSecret).toBe(
        'test-jwt-secret-key',
      );
      expect(service.getConfigSecrets('server').port).toBe(3001);
    });

    it('should fall back to development defaults for unknown env without hardcoded secrets', () => {
      process.env.NODE_ENV = 'unknown_env';
      const dbConfig = service.getConfigSecrets('database');
      expect(dbConfig.name).toBe('macrothele_db');
      expect(dbConfig.synchronize).toBe(true);
    });

    it('should return development defaults and honor env overrides', () => {
      process.env.NODE_ENV = 'development';
      const prevCors = process.env.CORS_ORIGIN;
      const prevDbSsl = process.env.DB_SSL;
      process.env.CORS_ORIGIN = 'http://localhost:5173';
      process.env.DB_SSL = 'false';

      try {
        expect(service.getConfigSecrets('server').corsOrigin).toBe(
          'http://localhost:5173',
        );
        expect(service.getConfigSecrets('database').ssl).toBe(false);
      } finally {
        if (prevCors === undefined) delete process.env.CORS_ORIGIN;
        else process.env.CORS_ORIGIN = prevCors;
        if (prevDbSsl === undefined) delete process.env.DB_SSL;
        else process.env.DB_SSL = prevDbSsl;
      }
    });

    it('should return production defaults with synchronize disabled unless overridden', () => {
      process.env.NODE_ENV = 'production';
      const prevSync = process.env.DB_SYNCHRONIZE;
      const prevPort = process.env.DB_PORT;
      delete process.env.DB_SYNCHRONIZE;
      delete process.env.DB_PORT;

      try {
        const dbConfig = service.getConfigSecrets('database');
        expect(dbConfig.port).toBe(5432);
        expect(dbConfig.synchronize).toBe(false);
      } finally {
        if (prevSync !== undefined) process.env.DB_SYNCHRONIZE = prevSync;
        if (prevPort !== undefined) process.env.DB_PORT = prevPort;
      }
    });
  });

  describe('getAllConfig', () => {
    it('should return complete configuration containing database, security, and server', () => {
      process.env.NODE_ENV = 'test';
      const allConfig = service.getAllConfig();

      expect(allConfig).toHaveProperty('database');
      expect(allConfig).toHaveProperty('security');
      expect(allConfig).toHaveProperty('server');
      expect(allConfig.database.name).toBe('macrothele_db_test');
    });
  });

  describe('validateSecurityConfig', () => {
    it('should pass validation with valid 32-byte UTF-8 ENCRYPTION_KEY in test env', () => {
      process.env.NODE_ENV = 'test';
      expect(() => service.validateSecurityConfig()).not.toThrow();
    });

    it('should accept a 64-character hex string (32 bytes) and decode to 32 bytes', () => {
      const hex64 =
        'a6caf80d6d8a792e6d85b5d49e4b5e00b65650946692853d43b53413fffa60e2';
      expect(SecretsService.isValid32ByteKey(hex64)).toBe(true);
      expect(SecretsService.decode32ByteKey(hex64)).toHaveLength(32);
    });

    it('should abort startup in production when ENCRYPTION_KEY or JWT_SECRET is missing', () => {
      const prevJwt = process.env.JWT_SECRET;
      const prevEnc = process.env.ENCRYPTION_KEY;
      delete process.env.JWT_SECRET;
      delete process.env.ENCRYPTION_KEY;
      process.env.NODE_ENV = 'production';

      try {
        expect(() => service.validateSecurityConfig()).toThrow();
      } finally {
        if (prevJwt !== undefined) process.env.JWT_SECRET = prevJwt;
        if (prevEnc !== undefined) process.env.ENCRYPTION_KEY = prevEnc;
      }
    });

    it('should reject ENCRYPTION_KEY shorter or longer than 32 bytes in any environment', () => {
      jest.spyOn(service, 'getConfigSecrets').mockReturnValueOnce({
        jwtSecret: 'valid-secret',
        jwtExpiresIn: '24h',
        encryptionKey: 'too-short-key',
      });

      expect(() => service.validateSecurityConfig()).toThrow(
        /ENCRYPTION_KEY debe tener exactamente 32 bytes/,
      );
    });

    it('should reject empty JWT_SECRET', () => {
      jest.spyOn(service, 'getConfigSecrets').mockReturnValueOnce({
        jwtSecret: '   ',
        jwtExpiresIn: '24h',
        encryptionKey: 'test-encryption-key-32-bytes-key',
      });

      expect(() => service.validateSecurityConfig()).toThrow(
        /JWT_SECRET no está definido/,
      );
    });
  });
});
