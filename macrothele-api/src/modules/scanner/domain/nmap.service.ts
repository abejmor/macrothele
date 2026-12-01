import {
  Injectable,
  Logger,
  BadRequestException,
  GatewayTimeoutException,
  InternalServerErrorException,
} from '@nestjs/common';
import { execFile } from 'child_process';
import { promisify } from 'util';
import axios from 'axios';
import { XMLParser } from 'fast-xml-parser';

const execFileAsync = promisify(execFile);

export type CveCheckStatus = 'VERIFIED' | 'UNVERIFIED';

export interface NmapCve {
  id: string;
  cvss: number;
}

export interface NmapPort {
  portId: number;
  protocol: string;
  state: string;
  service: string;
  version: string;
  cveCheckStatus: CveCheckStatus;
  cves: NmapCve[];
}

export interface NmapResult {
  target: string;
  isUp: boolean;
  ports: NmapPort[];
}

interface NmapXmlScript {
  id: string;
  output?: string;
}

interface NmapXmlPort {
  portid: string;
  protocol: string;
  state?: { state?: string };
  service?: {
    name?: string;
    product?: string;
    version?: string;
  };
  script?: NmapXmlScript | NmapXmlScript[];
}

interface NmapXmlHost {
  status?: { state?: string };
  ports?: { port?: NmapXmlPort | NmapXmlPort[] };
}

interface NmapParsedXml {
  nmaprun?: {
    host?: NmapXmlHost | NmapXmlHost[];
  };
}

@Injectable()
export class NmapService {
  private readonly logger = new Logger(NmapService.name);
  private readonly parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: '',
  });

  async checkVulnersAvailability(): Promise<boolean> {
    try {
      await axios.head('https://vulners.com', {
        timeout: 5000,
        maxRedirects: 0,
        validateStatus: (status) => status >= 200 && status < 500,
      });
      return true;
    } catch {
      this.logger.warn(
        'Vulners catalog (vulners.com) unreachable within 5s pre-check',
      );
      return false;
    }
  }

  async scan(targetIp: string): Promise<NmapResult> {
    const ipv4Regex =
      /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/;
    if (!ipv4Regex.test(targetIp)) {
      throw new BadRequestException(
        'Invalid IP address format during Nmap execution',
      );
    }

    this.logger.log(`Starting Nmap vulnerability scan for ${targetIp}`);

    const vulnersReachable = await this.checkVulnersAvailability();

    try {
      const args = [
        '-sT',
        '-sV',
        '-F',
        '--script',
        'vulners',
        '--script-args',
        'mincvss=0.1',
        '-oX',
        '-',
        targetIp,
      ];
      const { stdout } = await execFileAsync('nmap', args, {
        timeout: 120000,
        maxBuffer: 1024 * 1024 * 10,
      });
      return this.parseNmapXml(stdout, targetIp, vulnersReachable);
    } catch (error: unknown) {
      if (
        error instanceof GatewayTimeoutException ||
        error instanceof InternalServerErrorException
      ) {
        throw error;
      }
      const err = error as {
        killed?: boolean;
        signal?: string;
        message?: string;
      };
      if (err.killed || err.signal === 'SIGTERM') {
        this.logger.error(`Nmap timeout (>120s) for ${targetIp}`);
        throw new GatewayTimeoutException(
          'El motor Nmap superó el tiempo máximo de ejecución permitido (120 s)',
        );
      }
      const reason = err.message || 'Unknown error';
      this.logger.error(`Nmap failed: ${reason}`);
      throw new InternalServerErrorException(
        `Fallo en la ejecución del binario Nmap: ${reason}`,
      );
    }
  }

  private parseNmapXml(
    xmlOutput: string,
    targetIp: string,
    vulnersReachable = true,
  ): NmapResult {
    if (
      !xmlOutput ||
      !xmlOutput.includes('<nmaprun') ||
      !xmlOutput.includes('</nmaprun>')
    ) {
      this.logger.error(
        `Nmap XML output is truncated or malformed for ${targetIp}`,
      );
      throw new InternalServerErrorException(
        'Salida XML de Nmap truncada o corrupta',
      );
    }

    const result: NmapResult = {
      target: targetIp,
      isUp: false,
      ports: [],
    };

    try {
      const parsed = this.parser.parse(xmlOutput) as NmapParsedXml;
      if (!parsed.nmaprun) {
        throw new Error('Missing nmaprun root element');
      }
      const rawHost = parsed.nmaprun.host;
      const host = Array.isArray(rawHost) ? rawHost[0] : rawHost;

      if (host?.status?.state !== 'up') {
        return result;
      }
      result.isUp = true;

      if (host.ports && host.ports.port) {
        const portList: NmapXmlPort[] = Array.isArray(host.ports.port)
          ? host.ports.port
          : [host.ports.port];

        result.ports = portList.map((p: NmapXmlPort) => {
          const serviceName = p.service?.name || 'unknown';
          const product = p.service?.product || '';
          const version = p.service?.version || '';
          const fullVersion =
            [product, version].filter(Boolean).join(' ') || 'unknown';

          const cves: NmapCve[] = [];
          let vulnersScriptFailed = false;
          const scripts = p.script;
          if (scripts) {
            const scriptArray: NmapXmlScript[] = Array.isArray(scripts)
              ? scripts
              : [scripts];
            const vulnersScript = scriptArray.find(
              (s: NmapXmlScript) => s.id === 'vulners',
            );

            if (vulnersScript && vulnersScript.output) {
              const decodedOutput = this.decodeXmlEntities(
                vulnersScript.output,
              );
              if (
                /ERROR:|Script execution failed|Failed to connect/i.test(
                  decodedOutput,
                )
              ) {
                vulnersScriptFailed = true;
              } else {
                cves.push(...this.parseVulnersOutput(decodedOutput));
              }
            }
          }

          const hasVersionFingerprint = fullVersion !== 'unknown';
          const cveCheckStatus: CveCheckStatus =
            hasVersionFingerprint && vulnersReachable && !vulnersScriptFailed
              ? 'VERIFIED'
              : 'UNVERIFIED';

          return {
            portId: parseInt(p.portid, 10),
            protocol: p.protocol,
            state: p.state?.state || 'unknown',
            service: serviceName,
            version: fullVersion,
            cveCheckStatus,
            cves: cveCheckStatus === 'VERIFIED' ? cves : [],
          };
        });
      }

      return result;
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Unknown error';
      this.logger.error(`Failed to parse Nmap XML output: ${msg}`);
      throw new InternalServerErrorException(
        `Error al parsear la salida XML de Nmap: ${msg}`,
      );
    }
  }

  private decodeXmlEntities(text: string): string {
    return text
      .replace(/&#x([0-9a-fA-F]+);/gi, (_, hex: string) =>
        String.fromCodePoint(parseInt(hex, 16)),
      )
      .replace(/&#(\d+);/g, (_, dec: string) =>
        String.fromCodePoint(parseInt(dec, 10)),
      )
      .replace(/&quot;/g, '"')
      .replace(/&apos;/g, "'")
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&amp;/g, '&');
  }

  private parseVulnersOutput(output: string): NmapCve[] {
    const cveMap = new Map<string, number>();

    for (const line of output.split(/\r?\n/)) {
      const match = line.match(/(CVE-\d{4}-\d+)\s+(\d+\.?\d*)/);
      if (match) {
        const [, cveId, cvssStr] = match;
        const cvss = parseFloat(cvssStr);
        if (!cveMap.has(cveId) || cveMap.get(cveId)! < cvss) {
          cveMap.set(cveId, cvss);
        }
      }
    }

    return Array.from(cveMap.entries())
      .map(([id, cvss]) => ({ id, cvss }))
      .sort((a, b) => b.cvss - a.cvss);
  }
}
