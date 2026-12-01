import { Injectable, Logger } from '@nestjs/common';
import { NmapPort, NmapResult } from '../../scanner/domain/nmap.service';
import { SecurityHeadersResult } from '../../scanner/domain/headers.service';
import { ScanStatus } from '../../report/domain/report.entity';

interface CvssTier {
  minScore: number;
  label: string;
  penalty: number;
  isCritical: boolean;
}

const CVSS_TIERS: readonly CvssTier[] = [
  { minScore: 9.0, label: 'Crítica', penalty: 50, isCritical: true },
  { minScore: 7.0, label: 'Alta', penalty: 30, isCritical: true },
  { minScore: 4.0, label: 'Media', penalty: 15, isCritical: false },
  { minScore: 0.1, label: 'Baja', penalty: 5, isCritical: false },
];

export const RISKY_PORTS = [21, 23, 3306] as const;
const RISKY_PORT_PENALTY = 10;
const MISSING_HEADER_PENALTY = 10;
const INVALID_TLS_PENALTY = 10;

const GRADE_THRESHOLDS = [
  { minScore: 90, grade: 'A' },
  { minScore: 80, grade: 'B' },
  { minScore: 70, grade: 'C' },
  { minScore: 50, grade: 'D' },
] as const;

export interface ScoreDeduction {
  category: 'CVE' | 'PORT' | 'HEADER' | 'TLS';
  description: string;
  points: number;
}

export interface ScoreResult {
  score: string;
  scoreValue: number | null;
  evaluationComplete: boolean;
  recommendedStatus: ScanStatus.COMPLETED | ScanStatus.PARTIAL;
  criticalIssues: string[];
  warnings: string[];
  mitigations: Array<{ type?: string; title: string; description: string }>;
  deductions: ScoreDeduction[];
}

@Injectable()
export class ScoringService {
  private readonly logger = new Logger(ScoringService.name);

  calculateScore(
    nmapResult: NmapResult,
    headersResult: SecurityHeadersResult,
  ): ScoreResult {
    if (!nmapResult.isUp && !headersResult.isReachable) {
      this.logger.warn(
        `Target ${nmapResult.target} is unreachable. Setting score to UNKNOWN.`,
      );
      return {
        score: 'UNKNOWN',
        scoreValue: null,
        evaluationComplete: false,
        recommendedStatus: ScanStatus.COMPLETED,
        criticalIssues: ['Host is unreachable or blocking ping/probes.'],
        warnings: [],
        mitigations: [],
        deductions: [],
      };
    }

    let scoreValue = 100;
    const criticalIssues: string[] = [];
    const warnings: string[] = [];
    const mitigations: Array<{
      type?: string;
      title: string;
      description: string;
    }> = [];
    const deductions: ScoreDeduction[] = [];

    const uniqueOpenPortsMap = new Map<number, NmapPort>();
    for (const port of nmapResult.ports) {
      if (port.state !== 'open') {
        continue;
      }
      const existing = uniqueOpenPortsMap.get(port.portId);
      if (!existing) {
        uniqueOpenPortsMap.set(port.portId, {
          ...port,
          cves: [...port.cves],
        });
      } else {
        const mergedCves = new Map(
          [...existing.cves, ...port.cves].map((c) => [c.id, c]),
        );
        existing.cves = Array.from(mergedCves.values());
        if (port.cveCheckStatus === 'UNVERIFIED') {
          existing.cveCheckStatus = 'UNVERIFIED';
        }
      }
    }
    const uniqueOpenPorts = Array.from(uniqueOpenPortsMap.values());

    const allCves = uniqueOpenPorts.flatMap((p) => p.cves);
    const topCve = allCves.reduce<{ id: string; cvss: number } | null>(
      (best, curr) => (!best || curr.cvss > best.cvss ? curr : best),
      null,
    );
    const maxCvss = topCve ? topCve.cvss : 0;
    const cvssTier = CVSS_TIERS.find((tier) => maxCvss >= tier.minScore);

    if (cvssTier && topCve) {
      scoreValue -= cvssTier.penalty;
      const desc = `Vulnerabilidad ${cvssTier.label} detectada: ${topCve.id} (CVSS ${maxCvss})`;
      if (cvssTier.isCritical) {
        criticalIssues.push(desc);
      } else {
        warnings.push(desc);
      }
      deductions.push({
        category: 'CVE',
        description: desc,
        points: -cvssTier.penalty,
      });
    }

    const hasUnverifiedCves = uniqueOpenPorts.some(
      (p) => p.cveCheckStatus === 'UNVERIFIED',
    );
    if (hasUnverifiedCves) {
      warnings.push(
        'No fue posible verificar el catálogo CVE para uno o más servicios activos',
      );
    }

    for (const port of uniqueOpenPorts) {
      if ((RISKY_PORTS as readonly number[]).includes(port.portId)) {
        scoreValue -= RISKY_PORT_PENALTY;
        const desc = `Puerto Inseguro Expuesto: ${port.portId} (${port.service})`;
        warnings.push(desc);
        deductions.push({
          category: 'PORT',
          description: desc,
          points: -RISKY_PORT_PENALTY,
        });
      }
    }

    if (headersResult.isReachable) {
      for (const missingHeader of headersResult.missingHeaders) {
        scoreValue -= MISSING_HEADER_PENALTY;
        const desc = `Falta Cabecera de Seguridad: ${missingHeader}`;
        warnings.push(desc);
        deductions.push({
          category: 'HEADER',
          description: desc,
          points: -MISSING_HEADER_PENALTY,
        });
      }

      if (!headersResult.ssl?.hasSsl || headersResult.ssl.isValid === false) {
        scoreValue -= INVALID_TLS_PENALTY;
        const desc = headersResult.ssl?.hasSsl
          ? 'Certificado SSL/TLS caducado o inválido'
          : 'Servidor web activo únicamente en HTTP (sin cifrado TLS)';
        warnings.push(desc);
        deductions.push({
          category: 'TLS',
          description: desc,
          points: -INVALID_TLS_PENALTY,
        });
      }
    } else {
      warnings.push(
        'La capa web HTTP/HTTPS no respondió dentro del tiempo límite; no se aplicaron deducciones de cabeceras ni TLS',
      );
    }

    scoreValue = Math.max(0, scoreValue);

    const scoreLetter =
      GRADE_THRESHOLDS.find((threshold) => scoreValue >= threshold.minScore)
        ?.grade ?? 'F';

    const evaluationComplete = !hasUnverifiedCves && headersResult.isReachable;
    const recommendedStatus = evaluationComplete
      ? ScanStatus.COMPLETED
      : ScanStatus.PARTIAL;

    return {
      score: scoreLetter,
      scoreValue,
      evaluationComplete,
      recommendedStatus,
      criticalIssues,
      warnings,
      mitigations,
      deductions,
    };
  }
}
