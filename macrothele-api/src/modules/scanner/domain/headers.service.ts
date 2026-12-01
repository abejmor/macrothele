import { Injectable, Logger } from '@nestjs/common';
import axios from 'axios';
import * as https from 'https';
import * as tls from 'tls';

export interface SslCertResult {
  hasSsl: boolean;
  validFrom?: string;
  validTo?: string;
  daysRemaining?: number;
  issuer?: string;
  isValid?: boolean;
}

export interface SecurityHeadersResult {
  url: string;
  isReachable: boolean;
  serverBanner?: string;
  responseTimeMs?: number;
  headers: {
    strictTransportSecurity: boolean;
    xFrameOptions: boolean;
    xContentTypeOptions: boolean;
    contentSecurityPolicy: boolean;
  };
  missingHeaders: string[];
  ssl?: SslCertResult;
}

const SECURITY_HEADERS: ReadonlyArray<{
  headerKey: string;
  label: string;
  prop: keyof SecurityHeadersResult['headers'];
}> = [
  {
    headerKey: 'strict-transport-security',
    label: 'Strict-Transport-Security',
    prop: 'strictTransportSecurity',
  },
  {
    headerKey: 'x-frame-options',
    label: 'X-Frame-Options',
    prop: 'xFrameOptions',
  },
  {
    headerKey: 'x-content-type-options',
    label: 'X-Content-Type-Options',
    prop: 'xContentTypeOptions',
  },
  {
    headerKey: 'content-security-policy',
    label: 'Content-Security-Policy',
    prop: 'contentSecurityPolicy',
  },
];

@Injectable()
export class HeadersService {
  private readonly logger = new Logger(HeadersService.name);

  private requestHeaders(url: string, httpsAgent?: https.Agent) {
    return axios.get(url, {
      timeout: 5000,
      ...(httpsAgent ? { httpsAgent } : {}),
      maxRedirects: 0,
      validateStatus: (status) => status >= 200 && status < 400,
    });
  }

  async analyzeHeaders(targetIp: string): Promise<SecurityHeadersResult> {
    const agent = new https.Agent({ rejectUnauthorized: false });
    const ssl = await this.checkSslCert(targetIp);
    const startTime = Date.now();

    const probes: ReadonlyArray<readonly [string, https.Agent | undefined]> = [
      [`https://${targetIp}`, agent],
      [`http://${targetIp}`, undefined],
    ];

    for (const [probeUrl, probeAgent] of probes) {
      try {
        this.logger.log(`Analyzing headers for ${probeUrl}`);
        const response = await this.requestHeaders(probeUrl, probeAgent);
        const result = this.buildResult(
          probeUrl,
          true,
          (response.headers ?? {}) as Record<string, unknown>,
          Date.now() - startTime,
        );
        result.ssl = ssl;
        return result;
      } catch {
        continue;
      }
    }

    this.logger.warn(`Target ${targetIp} is unreachable for headers analysis.`);
    const result = this.buildResult(`http://${targetIp}`, false, {}, 0);
    result.ssl = ssl;
    return result;
  }

  private buildResult(
    url: string,
    isReachable: boolean,
    headers: Record<string, unknown>,
    responseTimeMs = 0,
  ): SecurityHeadersResult {
    const serverHeader = headers['server'];
    const serverBanner =
      typeof serverHeader === 'string' ? serverHeader : undefined;

    const result: SecurityHeadersResult = {
      url,
      isReachable,
      serverBanner,
      responseTimeMs,
      headers: {
        strictTransportSecurity: false,
        xFrameOptions: false,
        xContentTypeOptions: false,
        contentSecurityPolicy: false,
      },
      missingHeaders: [],
    };

    if (!isReachable) {
      return result;
    }

    for (const { headerKey, label, prop } of SECURITY_HEADERS) {
      if (headers[headerKey]) {
        result.headers[prop] = true;
      } else {
        result.missingHeaders.push(label);
      }
    }

    return result;
  }

  private checkSslCert(targetIp: string): Promise<SslCertResult> {
    return new Promise((resolve) => {
      try {
        const socket = tls.connect(
          {
            host: targetIp,
            port: 443,
            rejectUnauthorized: false,
            timeout: 5000,
          },
          () => {
            try {
              const cert = socket.getPeerCertificate();
              socket.end();

              if (!cert || Object.keys(cert).length === 0) {
                resolve({ hasSsl: false });
                return;
              }

              const now = Date.now();
              const expiryMs = cert.valid_to ? Date.parse(cert.valid_to) : NaN;
              const validFromMs = cert.valid_from
                ? Date.parse(cert.valid_from)
                : NaN;
              const hasValidExpiry = !Number.isNaN(expiryMs);
              const diffMs = hasValidExpiry ? expiryMs - now : -1;
              const daysRemaining =
                diffMs >= 0 ? Math.ceil(diffMs / (1000 * 60 * 60 * 24)) : 0;
              const isNotYetValid =
                !Number.isNaN(validFromMs) && now < validFromMs;

              resolve({
                hasSsl: true,
                validFrom: cert.valid_from,
                validTo: cert.valid_to,
                daysRemaining,
                issuer: cert.issuer?.O || cert.issuer?.CN || undefined,
                isValid: hasValidExpiry && daysRemaining > 0 && !isNotYetValid,
              });
            } catch {
              socket.destroy();
              resolve({ hasSsl: false });
            }
          },
        );

        socket.on('error', () => {
          socket.destroy();
          resolve({ hasSsl: false });
        });

        socket.on('timeout', () => {
          socket.destroy();
          resolve({ hasSsl: false });
        });
      } catch {
        resolve({ hasSsl: false });
      }
    });
  }
}
