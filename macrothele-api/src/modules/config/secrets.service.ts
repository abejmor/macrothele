import 'dotenv/config';
import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { Config } from './secrets.types';

export type ConfigKey = keyof Config;

const TEST_CONFIG: Config = {
  database: {
    host: 'localhost',
    port: 5432,
    username: 'postgres',
    password: 'dev_password_123',
    name: 'macrothele_db_test',
    synchronize: true,
    logging: false,
    ssl: false,
  },
  security: {
    jwtSecret: 'test-jwt-secret-key',
    jwtExpiresIn: '24h',
    encryptionKey: 'test-encryption-key-32-bytes-key',
  },
  server: {
    port: 3001,
    corsOrigin: 'http://localhost:3000',
  },
};

@Injectable()
export class SecretsService implements OnModuleInit {
  private readonly logger = new Logger(SecretsService.name);

  constructor() {
    this.logger.log(`Environment: ${this.getRuntimeEnv()}`);
  }

  onModuleInit(): void {
    this.validateSecurityConfig();
  }

  public validateSecurityConfig(): void {
    const { encryptionKey, jwtSecret } = this.getConfigSecrets('security');

    if (!jwtSecret?.trim()) {
      throw new Error(
        'JWT_SECRET no está definido. Se aborta el arranque del servidor.',
      );
    }

    if (!SecretsService.isValid32ByteKey(encryptionKey)) {
      throw new Error(
        'ENCRYPTION_KEY debe tener exactamente 32 bytes (32 caracteres UTF-8 o 64 caracteres hexadecimales). Se aborta el arranque del servidor.',
      );
    }
  }

  public static isValid32ByteKey(rawKey?: string): boolean {
    if (!rawKey) {
      return false;
    }
    return (
      /^[0-9a-fA-F]{64}$/.test(rawKey) ||
      Buffer.byteLength(rawKey, 'utf8') === 32
    );
  }

  public static decode32ByteKey(rawKey: string): Buffer {
    if (/^[0-9a-fA-F]{64}$/.test(rawKey)) {
      return Buffer.from(rawKey, 'hex');
    }
    const buf = Buffer.from(rawKey, 'utf8');
    if (buf.length !== 32) {
      throw new Error('ENCRYPTION_KEY must decode to exactly 32 bytes');
    }
    return buf;
  }

  public getConfigSecrets<T extends ConfigKey>(name: T): Config[T] {
    const env = this.getRuntimeEnv();
    if (env === 'test') {
      return { ...TEST_CONFIG[name] };
    }

    const isProd = env === 'production';

    if (name === 'database') {
      return {
        host: process.env.DB_HOST || 'localhost',
        port: process.env.DB_PORT
          ? parseInt(process.env.DB_PORT, 10)
          : isProd
            ? 5432
            : 5433,
        username: process.env.DB_USERNAME || 'postgres',
        password: process.env.DB_PASSWORD ?? '',
        name: process.env.DB_NAME || 'macrothele_db',
        synchronize:
          process.env.DB_SYNCHRONIZE !== undefined
            ? process.env.DB_SYNCHRONIZE === 'true'
            : !isProd,
        logging: !isProd,
        ssl: process.env.DB_SSL === 'true',
      } as Config[T];
    }

    if (name === 'security') {
      return {
        jwtSecret: process.env.JWT_SECRET ?? '',
        jwtExpiresIn: process.env.JWT_EXPIRES_IN || '24h',
        encryptionKey: process.env.ENCRYPTION_KEY ?? '',
      } as Config[T];
    }

    return {
      port: process.env.PORT ? parseInt(process.env.PORT, 10) : 3000,
      corsOrigin:
        process.env.CORS_ORIGIN ||
        (isProd ? 'http://localhost:8080' : 'http://localhost:5173'),
    } as Config[T];
  }

  public getAllConfig(): Config {
    return {
      database: this.getConfigSecrets('database'),
      security: this.getConfigSecrets('security'),
      server: this.getConfigSecrets('server'),
    };
  }

  public getRuntimeEnv(): string {
    return process.env.NODE_ENV || 'development';
  }
}
