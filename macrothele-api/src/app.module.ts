import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { UserModule } from './modules/user/user.module';
import { AuthModule } from './modules/auth/auth.module';
import { JwtAuthGuard } from './modules/auth/guards/jwtAuth.guard';
import { APP_GUARD } from '@nestjs/core';
import { DatabaseModule } from './modules/database/database.module';
import { SecretsModule } from './modules/config/secrets.module';
import { EncryptionModule } from './modules/encryption/encryption.module';

import { ScannerModule } from './modules/scanner/scanner.module';
import { ReportModule } from './modules/report/report.module';
import { ScoringModule } from './modules/scoring/scoring.module';

@Module({
  imports: [
    SecretsModule,
    DatabaseModule,
    EncryptionModule,
    UserModule,
    AuthModule,
    ScoringModule,
    ReportModule,
    ScannerModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
  ],
})
export class AppModule {}
