import {
  Controller,
  Post,
  Body,
  Req,
  Logger,
  BadRequestException,
  ForbiddenException,
  ServiceUnavailableException,
  InternalServerErrorException,
  HttpException,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { NmapService } from '../domain/nmap.service';
import { HeadersService } from '../domain/headers.service';
import { ScoringService } from '../../scoring/domain/scoring.service';
import { MitigationService } from '../../scoring/domain/mitigation.service';
import { ReportService } from '../../report/domain/report.service';
import { ScanRequestDto } from '../application/dto/scan-request.dto';
import type { AuthenticatedRequest } from '../../auth/domain/authenticated-request.interface';

export function validateTargetIp(ip: string): void {
  const parts = ip.split('.').map((p) => Number(p));
  if (
    parts.length !== 4 ||
    parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)
  ) {
    throw new BadRequestException('Formato de IPv4 inválido');
  }

  const [o1, o2] = parts;
  const whitelist = (process.env.SCAN_TARGET_WHITELIST || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  if (whitelist.includes(ip)) {
    return;
  }

  if (o1 === 0 || o1 === 127) {
    throw new ForbiddenException('Destino prohibido: red local o loopback');
  }

  if (o1 === 169 && o2 === 254) {
    throw new ForbiddenException(
      'Destino prohibido: dirección link-local o metadatos',
    );
  }

  if (o1 >= 224) {
    throw new ForbiddenException(
      'Destino prohibido: rango multicast o reservado',
    );
  }

  if (process.env.NODE_ENV === 'production' || whitelist.length > 0) {
    if (
      o1 === 10 ||
      (o1 === 172 && o2 >= 16 && o2 <= 31) ||
      (o1 === 192 && o2 === 168)
    ) {
      throw new ForbiddenException(
        'Destino prohibido: rango privado RFC 1918 no autorizado',
      );
    }
  }
}

@ApiTags('Scanner')
@Controller('scanner')
@ApiBearerAuth()
export class ScannerController {
  private readonly logger = new Logger(ScannerController.name);
  private activeScanCount = 0;
  private readonly MAX_CONCURRENT = 2;

  constructor(
    private readonly nmapService: NmapService,
    private readonly headersService: HeadersService,
    private readonly scoringService: ScoringService,
    private readonly mitigationService: MitigationService,
    private readonly reportService: ReportService,
  ) {}

  @Post('scan')
  @ApiOperation({ summary: 'Launch a new vulnerability scan' })
  async scan(@Body() dto: ScanRequestDto, @Req() req: AuthenticatedRequest) {
    const { target, consent } = dto;

    validateTargetIp(target);

    if (this.activeScanCount >= this.MAX_CONCURRENT) {
      throw new ServiceUnavailableException(
        'Demasiados análisis en curso, inténtalo en unos segundos',
      );
    }

    this.activeScanCount++;
    const user = req.user;
    const sourceIp = req.ip || 'unknown';
    let reportId: string | null = null;

    this.logger.log(
      JSON.stringify({
        event: 'SCAN_CONSENT_AUDIT',
        timestamp: new Date().toISOString(),
        userId: user.id,
        sourceIp,
        target,
        consent,
      }),
    );

    try {
      const initialReport = await this.reportService.createInitialRunningReport(
        user,
        target,
      );
      reportId = initialReport.id;

      const [nmapResult, headersResult] = await Promise.all([
        this.nmapService.scan(target),
        this.headersService.analyzeHeaders(target),
      ]);

      const scoreResult = this.scoringService.calculateScore(
        nmapResult,
        headersResult,
      );

      const hasUnverifiedCves = nmapResult.ports.some(
        (p) => p.state === 'open' && p.cveCheckStatus === 'UNVERIFIED',
      );
      const tlsMissingOrInvalid =
        headersResult.isReachable &&
        (!headersResult.ssl?.hasSsl || headersResult.ssl.isValid === false);

      scoreResult.mitigations = this.mitigationService.generateMitigations(
        nmapResult.ports,
        headersResult.missingHeaders,
        { hasUnverifiedCves, tlsMissingOrInvalid },
      );

      const finalStatus = scoreResult.recommendedStatus;

      const rawData = {
        nmap: nmapResult,
        headers: headersResult,
        analysis: {
          score: scoreResult.score,
          scoreValue: scoreResult.scoreValue,
          evaluationComplete: scoreResult.evaluationComplete,
          criticalIssues: scoreResult.criticalIssues,
          warnings: scoreResult.warnings,
          deductions: scoreResult.deductions,
          mitigations: scoreResult.mitigations,
        },
      };

      await this.reportService.finalizeReport(
        reportId,
        scoreResult.score,
        finalStatus,
        rawData,
      );

      return {
        message: 'Scan completed',
        reportId,
        score: scoreResult.score,
        status: finalStatus,
      };
    } catch (error) {
      if (reportId) {
        try {
          await this.reportService.markAsFailed(reportId);
        } catch (dbErr) {
          const dbMsg =
            dbErr instanceof Error ? dbErr.message : 'Unknown DB error';
          this.logger.error(
            `Failed to mark report ${reportId} as FAILED: ${dbMsg}`,
          );
        }
      }

      if (error instanceof HttpException) {
        throw error;
      }
      const msg = error instanceof Error ? error.message : 'Unknown error';
      this.logger.error(`Scan failed for ${target}: ${msg}`);
      throw new InternalServerErrorException(`Failed to execute scan: ${msg}`);
    } finally {
      this.activeScanCount--;
    }
  }
}
