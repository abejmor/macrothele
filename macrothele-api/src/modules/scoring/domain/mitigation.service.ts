import { Injectable } from '@nestjs/common';
import { NmapPort } from '../../scanner/domain/nmap.service';
import { MITIGATION_CATALOG, MitigationTemplate } from '../data/mitigations';

export type MitigationItem = MitigationTemplate;

export interface MitigationOptions {
  hasUnverifiedCves?: boolean;
  tlsMissingOrInvalid?: boolean;
}

const RISKY_PORT_MITIGATIONS: Record<number, string> = {
  21: 'ftp-port-21',
  23: 'telnet-port-23',
  3306: 'mysql-port-3306',
};

const HEADER_ALIASES: Record<string, string> = {
  hsts: 'strict-transport-security',
  csp: 'content-security-policy',
};

@Injectable()
export class MitigationService {
  generateMitigations(
    ports: NmapPort[],
    missingHeaders: string[],
    options?: MitigationOptions,
  ): MitigationItem[] {
    const result: MitigationItem[] = [];
    const openPorts = ports.filter((p) => p.state === 'open');
    const anyUnverified =
      options?.hasUnverifiedCves ||
      openPorts.some((p) => p.cveCheckStatus === 'UNVERIFIED');

    if (anyUnverified) {
      result.push(MITIGATION_CATALOG['cve-unverified']);
    }

    for (const vuln of openPorts) {
      const portKey = RISKY_PORT_MITIGATIONS[vuln.portId];
      if (portKey) {
        result.push(MITIGATION_CATALOG[portKey]);
      }
      if (vuln.service.includes('ssh') && vuln.version !== 'unknown') {
        result.push(MITIGATION_CATALOG['ssh-outdated']);
      }
      if (vuln.service.includes('http') && vuln.version !== 'unknown') {
        result.push(MITIGATION_CATALOG['http-outdated']);
      }

      if (vuln.cves.some((c) => c.id.includes('CVE-2011-2523'))) {
        result.push(MITIGATION_CATALOG['cve-vsftpd']);
      }
      if (vuln.cves.some((c) => c.id.includes('CVE-2015-3306'))) {
        result.push(MITIGATION_CATALOG['cve-proftpd']);
      }
      if (
        vuln.cves.some(
          (c) =>
            c.cvss >= 7.0 &&
            !c.id.includes('CVE-2011-2523') &&
            !c.id.includes('CVE-2015-3306'),
        )
      ) {
        result.push(MITIGATION_CATALOG['high-cvss']);
      }
    }

    for (const header of missingHeaders) {
      const lower = header.toLowerCase();
      const tpl =
        MITIGATION_CATALOG[`missing-${HEADER_ALIASES[lower] || lower}`];
      if (tpl) {
        result.push(tpl);
      }
    }

    if (options?.tlsMissingOrInvalid) {
      result.push(MITIGATION_CATALOG['tls-missing-or-invalid']);
    }

    return Array.from(new Map(result.map((m) => [m.title, m])).values());
  }
}
