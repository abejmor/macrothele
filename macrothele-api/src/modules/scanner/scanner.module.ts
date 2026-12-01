import { Module } from '@nestjs/common';
import { NmapService } from './domain/nmap.service';
import { HeadersService } from './domain/headers.service';
import { ScannerController } from './infrastructure/scanner.controller';
import { ScoringModule } from '../scoring/scoring.module';
import { ReportModule } from '../report/report.module';

@Module({
  imports: [ScoringModule, ReportModule],
  controllers: [ScannerController],
  providers: [NmapService, HeadersService],
  exports: [NmapService, HeadersService],
})
export class ScannerModule {}
