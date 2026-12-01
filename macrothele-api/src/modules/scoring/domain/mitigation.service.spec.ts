import { MitigationService } from './mitigation.service';
import { NmapPort } from '../../scanner/domain/nmap.service';

const makePort = (
  partial: Partial<NmapPort> & { portId: number; service: string },
): NmapPort => ({
  portId: partial.portId,
  protocol: partial.protocol ?? 'tcp',
  state: partial.state ?? 'open',
  service: partial.service,
  version: partial.version ?? '1.0',
  cveCheckStatus: partial.cveCheckStatus ?? 'VERIFIED',
  cves: partial.cves ?? [],
});

describe('MitigationService', () => {
  let service: MitigationService;

  beforeEach(() => {
    service = new MitigationService();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should return empty list when no ports or missing headers provided', () => {
    const mitigations = service.generateMitigations([], []);
    expect(mitigations).toEqual([]);
  });

  it('should generate mitigations for missing headers (both long and short names) and risky ports', () => {
    const ports = [
      makePort({
        portId: 21,
        service: 'ftp',
        version: 'vsftpd 2.3.4',
      }),
    ];
    const missingHeaders = [
      'Strict-Transport-Security',
      'X-Frame-Options',
      'X-Content-Type-Options',
      'HSTS',
      'CSP',
    ];

    const mitigations = service.generateMitigations(ports, missingHeaders);

    expect(mitigations.length).toBe(5);
    expect(mitigations.some((m) => m.description.includes('FTP'))).toBe(true);
    expect(
      mitigations.some((m) =>
        m.description.includes('Strict-Transport-Security'),
      ),
    ).toBe(true);
    expect(
      mitigations.some((m) => m.description.includes('X-Frame-Options')),
    ).toBe(true);
    expect(
      mitigations.some((m) => m.description.includes('X-Content-Type-Options')),
    ).toBe(true);
    expect(
      mitigations.some((m) =>
        m.description.includes('Content-Security-Policy'),
      ),
    ).toBe(true);
  });

  it('should generate specific mitigations for Telnet (23), vsftpd (CVE-2011-2523), ProFTPD (CVE-2015-3306), TLS and UNVERIFIED CVEs', () => {
    const ports = [
      makePort({
        portId: 21,
        service: 'ftp',
        version: 'vsftpd 2.3.4',
        cves: [{ id: 'CVE-2011-2523', cvss: 10.0 }],
      }),
      makePort({
        portId: 23,
        service: 'telnet',
        version: 'Linux telnetd',
      }),
      makePort({
        portId: 2121,
        service: 'ftp',
        version: 'ProFTPD 1.3.5',
        cves: [{ id: 'CVE-2015-3306', cvss: 9.8 }],
      }),
      makePort({
        portId: 9000,
        service: 'custom',
        version: 'unknown',
        cveCheckStatus: 'UNVERIFIED',
      }),
    ];

    const mitigations = service.generateMitigations(ports, [], {
      tlsMissingOrInvalid: true,
    });

    expect(mitigations.some((m) => m.title.includes('Telnet'))).toBe(true);
    expect(
      mitigations.some(
        (m) =>
          m.title.includes('CVE-2011-2523') &&
          m.description.includes('vsftpd') &&
          m.description.includes('Debian/Ubuntu'),
      ),
    ).toBe(true);
    expect(
      mitigations.some(
        (m) =>
          m.title.includes('CVE-2015-3306') &&
          m.description.includes('ProFTPD'),
      ),
    ).toBe(true);
    expect(mitigations.some((m) => m.type === 'TLS')).toBe(true);
    expect(mitigations.some((m) => m.title.includes('no comprobadas'))).toBe(
      true,
    );
  });

  it('should generate mitigations for MySQL port 3306, outdated SSH, HTTP and generic high CVSS CVEs', () => {
    const ports = [
      makePort({
        portId: 3306,
        service: 'mysql',
        version: '5.7',
        cves: [{ id: 'CVE-2023-1234', cvss: 8.5 }],
      }),
      makePort({
        portId: 22,
        service: 'ssh',
        version: 'OpenSSH 7.2',
      }),
      makePort({
        portId: 80,
        service: 'http',
        version: 'Apache 2.4.29',
      }),
    ];

    const mitigations = service.generateMitigations(ports, []);

    expect(mitigations.some((m) => m.description.includes('MySQL'))).toBe(true);
    expect(mitigations.some((m) => m.description.includes('SSH'))).toBe(true);
    expect(mitigations.some((m) => m.description.includes('HTTP'))).toBe(true);
    expect(mitigations.some((m) => m.description.includes('CVSS'))).toBe(true);
  });

  it('should deduplicate identical mitigations', () => {
    const ports = [
      makePort({ portId: 21, service: 'ftp', version: '1.0' }),
      makePort({ portId: 21, service: 'ftp', version: '1.0' }),
    ];

    const mitigations = service.generateMitigations(ports, []);
    expect(mitigations).toHaveLength(1);
  });

  it('should ignore closed or filtered ports and produce no mitigations', () => {
    const ports = [
      makePort({ portId: 21, state: 'closed', service: 'ftp' }),
      makePort({ portId: 3306, state: 'filtered', service: 'mysql' }),
    ];

    const mitigations = service.generateMitigations(ports, []);
    expect(mitigations).toEqual([]);
  });
});
