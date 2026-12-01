import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ScanReport } from './domain/report.entity';
import { ReportService } from './domain/report.service';
import { ReportRepository } from './domain/report.repository';
import { ReportController } from './infrastructure/report.controller';
import { EncryptionModule } from '../encryption/encryption.module';

@Module({
  imports: [TypeOrmModule.forFeature([ScanReport]), EncryptionModule],
  providers: [ReportService, ReportRepository],
  controllers: [ReportController],
  exports: [ReportService, ReportRepository],
})
export class ReportModule {}
