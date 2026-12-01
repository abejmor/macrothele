import { HeadersService } from './headers.service';
import axios from 'axios';
import * as tls from 'tls';

jest.mock('axios');
jest.mock('tls');
const mockedAxios = axios as jest.Mocked<typeof axios>;
const mockedTls = tls as jest.Mocked<typeof tls>;

describe('HeadersService', () => {
  let service: HeadersService;

  beforeEach(() => {
    service = new HeadersService();
    jest.clearAllMocks();
    (mockedTls.connect as jest.Mock).mockImplementation(
      (_options: unknown, _callback: unknown) => {
        const socket = {
          on: jest.fn((event: string, handler: () => void) => {
            if (event === 'error') {
              process.nextTick(() => {
                handler();
              });
            }
            return socket as unknown as tls.TLSSocket;
          }),
          destroy: jest.fn(),
          end: jest.fn(),
          getPeerCertificate: jest.fn().mockReturnValue({}),
        };
        return socket as unknown as tls.TLSSocket;
      },
    );
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should return empty missing headers and undefined banner when target is unreachable', async () => {
    mockedAxios.get.mockRejectedValue(new Error('Network unreachable'));

    const result = await service.analyzeHeaders('172.20.0.99');
    expect(result.isReachable).toBe(false);
    expect(result.missingHeaders).toHaveLength(0);
    expect(result.serverBanner).toBeUndefined();
    expect(result.ssl?.hasSsl).toBe(false);
  });

  it('should detect security headers on reachable target with 5000 ms timeout and maxRedirects: 0', async () => {
    mockedAxios.get.mockResolvedValueOnce({
      status: 200,
      headers: {
        'strict-transport-security': 'max-age=31536000',
        'x-frame-options': 'DENY',
        'x-content-type-options': 'nosniff',
        'content-security-policy': "default-src 'self'",
        server: 'nginx/1.24.0',
      },
    });

    const result = await service.analyzeHeaders('172.20.0.30');

    expect(mockedAxios.get).toHaveBeenCalledWith(
      'https://172.20.0.30',
      expect.objectContaining({
        timeout: 5000,
        maxRedirects: 0,
      }),
    );
    const callConfig = mockedAxios.get.mock.calls[0]?.[1] as {
      validateStatus?: (status: number) => boolean;
    };
    expect(callConfig.validateStatus?.(200)).toBe(true);
    expect(callConfig.validateStatus?.(302)).toBe(true);
    expect(callConfig.validateStatus?.(404)).toBe(false);

    expect(result.isReachable).toBe(true);
    expect(result.headers.strictTransportSecurity).toBe(true);
    expect(result.headers.xFrameOptions).toBe(true);
    expect(result.headers.xContentTypeOptions).toBe(true);
    expect(result.headers.contentSecurityPolicy).toBe(true);
    expect(result.missingHeaders).toHaveLength(0);
    expect(result.serverBanner).toBe('nginx/1.24.0');
  });

  it('should accept HTTP 302 redirect without following it (SSRF redirect protection)', async () => {
    mockedAxios.get.mockResolvedValueOnce({
      status: 302,
      headers: {
        location: 'http://127.0.0.1:3000/api',
        server: 'nginx',
      },
    });

    const result = await service.analyzeHeaders('172.20.0.30');

    expect(mockedAxios.get).toHaveBeenCalledTimes(1);
    expect(result.isReachable).toBe(true);
    expect(result.missingHeaders).toHaveLength(4);
    expect(result.serverBanner).toBe('nginx');
  });

  it('should report missing headers on reachable target without security headers', async () => {
    mockedAxios.get.mockResolvedValueOnce({
      status: 200,
      headers: {
        server: 'Apache',
      },
    });

    const result = await service.analyzeHeaders('172.20.0.20');

    expect(result.isReachable).toBe(true);
    expect(result.headers.strictTransportSecurity).toBe(false);
    expect(result.missingHeaders).toContain('Strict-Transport-Security');
    expect(result.missingHeaders).toContain('X-Frame-Options');
    expect(result.missingHeaders).toContain('X-Content-Type-Options');
    expect(result.missingHeaders).toContain('Content-Security-Policy');
    expect(result.serverBanner).toBe('Apache');
  });

  it('should fall back to HTTP with 5000 ms timeout and maxRedirects: 0 when HTTPS fails', async () => {
    mockedAxios.get
      .mockRejectedValueOnce(new Error('HTTPS connection refused'))
      .mockResolvedValueOnce({
        status: 200,
        headers: {
          'x-frame-options': 'SAMEORIGIN',
          server: 'lighttpd',
        },
      });

    const result = await service.analyzeHeaders('172.20.0.20');

    expect(mockedAxios.get).toHaveBeenNthCalledWith(
      2,
      'http://172.20.0.20',
      expect.objectContaining({
        timeout: 5000,
        maxRedirects: 0,
      }),
    );
    expect(result.isReachable).toBe(true);
    expect(result.url).toBe('http://172.20.0.20');
    expect(result.headers.xFrameOptions).toBe(true);
    expect(result.serverBanner).toBe('lighttpd');
  });

  it('should inspect and parse valid SSL certificate with 5000 ms TLS timeout and validFrom', async () => {
    mockedAxios.get.mockResolvedValueOnce({ status: 200, headers: {} });

    const pastDate = new Date();
    pastDate.setDate(pastDate.getDate() - 10);
    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + 90);

    const sslMockSocket = {
      getPeerCertificate: jest.fn().mockReturnValue({
        valid_from: pastDate.toISOString(),
        valid_to: futureDate.toISOString(),
        issuer: { O: 'Macrothele CA', CN: 'macrothele.local' },
      }),
      end: jest.fn(),
      destroy: jest.fn(),
      on: jest.fn(),
    };
    sslMockSocket.on.mockReturnValue(sslMockSocket);

    (mockedTls.connect as jest.Mock).mockImplementationOnce(
      (_options: unknown, callback?: () => void) => {
        process.nextTick(() => {
          if (typeof callback === 'function') {
            callback();
          }
        });
        return sslMockSocket as unknown as tls.TLSSocket;
      },
    );

    const result = await service.analyzeHeaders('172.20.0.30');

    expect(mockedTls.connect).toHaveBeenCalledWith(
      expect.objectContaining({
        host: '172.20.0.30',
        port: 443,
        rejectUnauthorized: false,
        timeout: 5000,
      }),
      expect.any(Function),
    );
    expect(result.ssl?.hasSsl).toBe(true);
    expect(result.ssl?.isValid).toBe(true);
    expect(result.ssl?.validFrom).toBe(pastDate.toISOString());
    expect(result.ssl?.issuer).toBe('Macrothele CA');
    expect(result.ssl?.daysRemaining).toBeGreaterThan(0);
  });

  it('should mark expired SSL certificate as isValid: false', async () => {
    mockedAxios.get.mockResolvedValueOnce({ status: 200, headers: {} });

    const sslMockSocket = {
      getPeerCertificate: jest.fn().mockReturnValue({
        valid_from: '2020-01-01T00:00:00.000Z',
        valid_to: '2021-01-01T00:00:00.000Z',
        issuer: { CN: 'Expired Lab CA' },
      }),
      end: jest.fn(),
      destroy: jest.fn(),
      on: jest.fn(),
    };
    sslMockSocket.on.mockReturnValue(sslMockSocket);

    (mockedTls.connect as jest.Mock).mockImplementationOnce(
      (_options: unknown, callback?: () => void) => {
        process.nextTick(() => {
          if (typeof callback === 'function') {
            callback();
          }
        });
        return sslMockSocket as unknown as tls.TLSSocket;
      },
    );

    const result = await service.analyzeHeaders('172.20.0.30');

    expect(result.ssl?.hasSsl).toBe(true);
    expect(result.ssl?.isValid).toBe(false);
    expect(result.ssl?.daysRemaining).toBe(0);
    expect(result.ssl?.issuer).toBe('Expired Lab CA');
  });
});
