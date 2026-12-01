import { Module } from '@nestjs/common';
import { ScoringService } from './domain/scoring.service';
import { MitigationService } from './domain/mitigation.service';

@Module({
  providers: [ScoringService, MitigationService],
  exports: [ScoringService, MitigationService],
})
export class ScoringModule {}
