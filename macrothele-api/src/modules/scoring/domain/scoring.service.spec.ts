import { Test, TestingModule } from '@nestjs/testing';
import { ScoringService } from './scoring.service';
import { NmapResult } from '../../scanner/domain/nmap.service';
import { SecurityHeadersResult } from '../../scanner/domain/headers.service';
import { ScanStatus } from '../../report/domain/report.entity';

describe('ScoringService', () => {
  let service: ScoringService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [ScoringService],
    }).compile();

    service = module.get<ScoringService>(ScoringService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should return UNKNOWN with scoreValue null if host is completely unreachable', () => {
    const nmapResult: NmapResult = {
      target: '192.168.1.1',
      isUp: false,
      ports: [],
    };
    const headersResult: SecurityHeadersResult = {
      url: '',
      isReachable: false,
      headers: {
        strictTransportSecurity: false,
        xFrameOptions: false,
        xContentTypeOptions: false,
        contentSecurityPolicy: false,
      },
      missingHeaders: [],
      ssl: { hasSsl: false },
    };

    const result = service.calculateScore(nmapResult, headersResult);
    expect(result.score).toBe('UNKNOWN');
    expect(result.scoreValue).toBeNull();
    expect(result.evaluationComplete).toBe(false);
    expect(result.recommendedStatus).toBe(ScanStatus.COMPLETED);
    expect(result.criticalIssues).toContain(
      'Host is unreachable or blocking ping/probes.',
    );
    expect(result.deductions).toEqual([]);
  });

  it('should compute exact Metasploitable2 deduction (-130 -> 0, Grade F, COMPLETED)', () => {
    const nmapResult: NmapResult = {
      target: '172.20.0.20',
      isUp: true,
      ports: [
        {
          portId: 21,
          protocol: 'tcp',
          state: 'open',
          service: 'ftp',
          version: 'vsftpd 2.3.4',
          cveCheckStatus: 'VERIFIED',
          cves: [{ id: 'CVE-2011-2523', cvss: 10.0 }],
        },
        {
          portId: 23,
          protocol: 'tcp',
          state: 'open',
          service: 'telnet',
          version: 'Linux telnetd',
          cveCheckStatus: 'VERIFIED',
          cves: [],
        },
        {
          portId: 3306,
          protocol: 'tcp',
          state: 'open',
          service: 'mysql',
          version: 'MySQL 5.0.51a',
          cveCheckStatus: 'VERIFIED',
          cves: [],
        },
      ],
    };
    const headersResult: SecurityHeadersResult = {
      url: 'http://172.20.0.20',
      isReachable: true,
      headers: {
        strictTransportSecurity: false,
        xFrameOptions: false,
        xContentTypeOptions: false,
        contentSecurityPolicy: false,
      },
      missingHeaders: [
        'Strict-Transport-Security',
        'X-Frame-Options',
        'X-Content-Type-Options',
        'Content-Security-Policy',
      ],
      ssl: { hasSsl: false },
    };

    const result = service.calculateScore(nmapResult, headersResult);

    const totalPoints = result.deductions.reduce((sum, d) => sum + d.points, 0);
    expect(totalPoints).toBe(-130);
    expect(result.scoreValue).toBe(0);
    expect(result.score).toBe('F');
    expect(result.evaluationComplete).toBe(true);
    expect(result.recommendedStatus).toBe(ScanStatus.COMPLETED);
    expect(result.deductions.some((d) => d.category === 'TLS')).toBe(true);
  });

  it('should compute exact target-aux-web deduction (-50 -> 50, Grade D, COMPLETED)', () => {
    const nmapResult: NmapResult = {
      target: '172.20.0.30',
      isUp: true,
      ports: [
        {
          portId: 443,
          protocol: 'tcp',
          state: 'open',
          service: 'https',
          version: 'nginx 1.24.0',
          cveCheckStatus: 'VERIFIED',
          cves: [],
        },
      ],
    };
    const headersResult: SecurityHeadersResult = {
      url: 'https://172.20.0.30',
      isReachable: true,
      headers: {
        strictTransportSecurity: false,
        xFrameOptions: false,
        xContentTypeOptions: false,
        contentSecurityPolicy: false,
      },
      missingHeaders: [
        'Strict-Transport-Security',
        'X-Frame-Options',
        'X-Content-Type-Options',
        'Content-Security-Policy',
      ],
      ssl: {
        hasSsl: true,
        isValid: false,
        daysRemaining: 0,
        issuer: 'Expired Lab CA',
        validTo: '2020-01-01',
      },
    };

    const result = service.calculateScore(nmapResult, headersResult);

    expect(result.scoreValue).toBe(50);
    expect(result.score).toBe('D');
    expect(result.evaluationComplete).toBe(true);
    expect(result.recommendedStatus).toBe(ScanStatus.COMPLETED);
    expect(
      result.deductions.find((d) => d.category === 'TLS')?.description,
    ).toBe('Certificado SSL/TLS caducado o inválido');
  });

  it('should return A (100 pts) for a hardened HTTPS target with valid TLS and all headers', () => {
    const nmapResult: NmapResult = {
      target: '93.184.216.34',
      isUp: true,
      ports: [
        {
          portId: 443,
          protocol: 'tcp',
          state: 'open',
          service: 'https',
          version: 'nginx 1.24.0',
          cveCheckStatus: 'VERIFIED',
          cves: [],
        },
      ],
    };
    const headersResult: SecurityHeadersResult = {
      url: 'https://93.184.216.34',
      isReachable: true,
      headers: {
        strictTransportSecurity: true,
        xFrameOptions: true,
        xContentTypeOptions: true,
        contentSecurityPolicy: true,
      },
      missingHeaders: [],
      ssl: {
        hasSsl: true,
        isValid: true,
      },
    };

    const result = service.calculateScore(nmapResult, headersResult);

    expect(result.scoreValue).toBe(100);
    expect(result.score).toBe('A');
    expect(result.evaluationComplete).toBe(true);
    expect(result.recommendedStatus).toBe(ScanStatus.COMPLETED);
    expect(result.deductions).toHaveLength(0);
  });

  it('should penalize reachable HTTP-only server (-10 TLS) even if all headers were present', () => {
    const nmapResult: NmapResult = {
      target: '93.184.216.34',
      isUp: true,
      ports: [
        {
          portId: 80,
          protocol: 'tcp',
          state: 'open',
          service: 'http',
          version: 'nginx 1.24.0',
          cveCheckStatus: 'VERIFIED',
          cves: [],
        },
      ],
    };
    const headersResult: SecurityHeadersResult = {
      url: 'http://93.184.216.34',
      isReachable: true,
      headers: {
        strictTransportSecurity: true,
        xFrameOptions: true,
        xContentTypeOptions: true,
        contentSecurityPolicy: true,
      },
      missingHeaders: [],
      ssl: { hasSsl: false },
    };

    const result = service.calculateScore(nmapResult, headersResult);
    expect(result.scoreValue).toBe(90);
    expect(result.score).toBe('A');
    expect(result.deductions).toEqual([
      {
        category: 'TLS',
        description: 'Servidor web activo únicamente en HTTP (sin cifrado TLS)',
        points: -10,
      },
    ]);
  });

  it('should NOT deduct headers/TLS and should recommend PARTIAL when host is up without reachable web layer', () => {
    const nmapResult: NmapResult = {
      target: '172.20.0.20',
      isUp: true,
      ports: [
        {
          portId: 22,
          protocol: 'tcp',
          state: 'open',
          service: 'ssh',
          version: 'OpenSSH 8.2',
          cveCheckStatus: 'VERIFIED',
          cves: [],
        },
      ],
    };
    const headersResult: SecurityHeadersResult = {
      url: 'http://172.20.0.20',
      isReachable: false,
      headers: {
        strictTransportSecurity: false,
        xFrameOptions: false,
        xContentTypeOptions: false,
        contentSecurityPolicy: false,
      },
      missingHeaders: [],
      ssl: { hasSsl: false },
    };

    const result = service.calculateScore(nmapResult, headersResult);
    expect(result.scoreValue).toBe(100);
    expect(result.score).toBe('A');
    expect(result.deductions).toHaveLength(0);
    expect(result.evaluationComplete).toBe(false);
    expect(result.recommendedStatus).toBe(ScanStatus.PARTIAL);
    expect(
      result.warnings.some((w) => w.includes('no se aplicaron deducciones')),
    ).toBe(true);
  });

  it('should mark evaluationComplete false and PARTIAL when any open port has UNVERIFIED CVEs', () => {
    const nmapResult: NmapResult = {
      target: '172.20.0.20',
      isUp: true,
      ports: [
        {
          portId: 22,
          protocol: 'tcp',
          state: 'open',
          service: 'ssh',
          version: 'OpenSSH 8.2',
          cveCheckStatus: 'UNVERIFIED',
          cves: [],
        },
      ],
    };
    const headersResult: SecurityHeadersResult = {
      url: 'https://172.20.0.20',
      isReachable: true,
      headers: {
        strictTransportSecurity: true,
        xFrameOptions: true,
        xContentTypeOptions: true,
        contentSecurityPolicy: true,
      },
      missingHeaders: [],
      ssl: { hasSsl: true, isValid: true },
    };

    const result = service.calculateScore(nmapResult, headersResult);
    expect(result.evaluationComplete).toBe(false);
    expect(result.recommendedStatus).toBe(ScanStatus.PARTIAL);
    expect(result.warnings).toContain(
      'No fue posible verificar el catálogo CVE para uno o más servicios activos',
    );
  });

  it('should deduplicate repeated open ports before applying PORT penalties', () => {
    const nmapResult: NmapResult = {
      target: '172.20.0.20',
      isUp: true,
      ports: [
        {
          portId: 21,
          protocol: 'tcp',
          state: 'open',
          service: 'ftp',
          version: 'vsftpd 3.0',
          cveCheckStatus: 'VERIFIED',
          cves: [],
        },
        {
          portId: 21,
          protocol: 'tcp',
          state: 'open',
          service: 'ftp',
          version: 'vsftpd 3.0',
          cveCheckStatus: 'VERIFIED',
          cves: [],
        },
      ],
    };
    const headersResult: SecurityHeadersResult = {
      url: 'https://172.20.0.20',
      isReachable: true,
      headers: {
        strictTransportSecurity: true,
        xFrameOptions: true,
        xContentTypeOptions: true,
        contentSecurityPolicy: true,
      },
      missingHeaders: [],
      ssl: { hasSsl: true, isValid: true },
    };

    const result = service.calculateScore(nmapResult, headersResult);
    expect(result.deductions.filter((d) => d.category === 'PORT')).toHaveLength(
      1,
    );
    expect(result.scoreValue).toBe(90);
  });

  it('should handle non-critical CVEs (Media) as warnings and assign Grade B', () => {
    const nmapResult: NmapResult = {
      target: '93.184.216.34',
      isUp: true,
      ports: [
        {
          portId: 443,
          protocol: 'tcp',
          state: 'open',
          service: 'https',
          version: '1.0',
          cveCheckStatus: 'VERIFIED',
          cves: [{ id: 'CVE-MEDIUM', cvss: 5.5 }],
        },
      ],
    };
    const headersResult: SecurityHeadersResult = {
      url: 'https://93.184.216.34',
      isReachable: true,
      headers: {
        strictTransportSecurity: true,
        xFrameOptions: true,
        xContentTypeOptions: true,
        contentSecurityPolicy: true,
      },
      missingHeaders: [],
      ssl: { hasSsl: true, isValid: true },
    };

    const result = service.calculateScore(nmapResult, headersResult);
    expect(result.scoreValue).toBe(85);
    expect(result.score).toBe('B');
    expect(result.warnings).toContain(
      'Vulnerabilidad Media detectada: CVE-MEDIUM (CVSS 5.5)',
    );
    expect(result.criticalIssues).toHaveLength(0);
  });

  it('should assign grades C and D accurately based on score thresholds', () => {
    const nmapResultC: NmapResult = {
      target: '93.184.216.34',
      isUp: true,
      ports: [
        {
          portId: 443,
          protocol: 'tcp',
          state: 'open',
          service: 'https',
          version: '1.0',
          cveCheckStatus: 'VERIFIED',
          cves: [{ id: 'CVE-HIGH', cvss: 7.5 }],
        },
      ],
    };
    const headersResultC: SecurityHeadersResult = {
      url: 'https://93.184.216.34',
      isReachable: true,
      headers: {
        strictTransportSecurity: true,
        xFrameOptions: true,
        xContentTypeOptions: true,
        contentSecurityPolicy: true,
      },
      missingHeaders: [],
      ssl: { hasSsl: true, isValid: true },
    };

    const resultC = service.calculateScore(nmapResultC, headersResultC);
    expect(resultC.scoreValue).toBe(70);
    expect(resultC.score).toBe('C');

    headersResultC.ssl = { hasSsl: true, isValid: false };
    const resultD = service.calculateScore(nmapResultC, headersResultC);
    expect(resultD.scoreValue).toBe(60);
    expect(resultD.score).toBe('D');
  });
});
