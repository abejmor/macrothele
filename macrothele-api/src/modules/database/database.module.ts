import { Module } from '@nestjs/common';
import { TypeOrmModule, TypeOrmModuleOptions } from '@nestjs/typeorm';
import { SecretsService } from '../config/secrets.service';

export const getDatabaseConfig = (
  secretsService: SecretsService,
): TypeOrmModuleOptions => {
  const dbConfig = secretsService.getConfigSecrets('database');

  return {
    type: 'postgres',
    host: dbConfig.host,
    port: Number(dbConfig.port),
    username: dbConfig.username,
    password: dbConfig.password,
    database: dbConfig.name,
    synchronize: dbConfig.synchronize,
    logging: dbConfig.logging,
    ssl: dbConfig.ssl ? { rejectUnauthorized: false } : false,
    autoLoadEntities: true,
  };
};

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      useFactory: getDatabaseConfig,
      inject: [SecretsService],
    }),
  ],
})
export class DatabaseModule {}
