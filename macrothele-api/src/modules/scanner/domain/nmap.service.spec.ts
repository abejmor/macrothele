import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  GatewayTimeoutException,
  InternalServerErrorException,
} from '@nestjs/common';
import axios from 'axios';
import { execFile } from 'child_process';
import { NmapService, NmapResult } from './nmap.service';

jest.mock('axios');
jest.mock('child_process', () => ({
  execFile: jest.fn(),
}));

const mockedAxios = axios as jest.Mocked<typeof axios>;
const mockedExecFile = execFile as unknown as jest.Mock;

interface NmapParserInternal {
  parseNmapXml(
    xmlOutput: string,
    targetIp: string,
    vulnersReachable?: boolean,
  ): NmapResult;
}

describe('NmapService (Unit)', () => {
  let service: NmapService;

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [NmapService],
    }).compile();

    service = module.get<NmapService>(NmapService);
  });

  it('should throw BadRequestException if target IP format is invalid', async () => {
    await expect(service.scan('invalid-ip-domain; rm -rf /')).rejects.toThrow(
      BadRequestException,
    );
  });

  describe('checkVulnersAvailability', () => {
    it('should return true when https://vulners.com responds within 5 s', async () => {
      mockedAxios.head.mockResolvedValueOnce({ status: 200 });

      const available = await service.checkVulnersAvailability();

      expect(available).toBe(true);
      expect(mockedAxios.head).toHaveBeenCalledWith(
        'https://vulners.com',
        expect.objectContaining({
          timeout: 5000,
          maxRedirects: 0,
        }),
      );
    });

    it('should return false when https://vulners.com is unreachable', async () => {
      mockedAxios.head.mockRejectedValueOnce(new Error('ETIMEDOUT'));

      const available = await service.checkVulnersAvailability();

      expect(available).toBe(false);
    });
  });

  describe('scan execution', () => {
    const validXml = `
      <?xml version="1.0" encoding="UTF-8"?>
      <nmaprun version="7.95">
        <host>
          <status state="up" reason="syn-ack"/>
          <ports>
            <port protocol="tcp" portid="21">
              <state state="open"/>
              <service name="ftp" product="vsftpd" version="2.3.4"/>
              <script id="vulners" output="cpe:/a:vsftpd:vsftpd:2.3.4:\n  CVE-2011-2523\t10.0\thttps://vulners.com/cve/CVE-2011-2523"/>
            </port>
          </ports>
        </host>
      </nmaprun>
    `;

    it('should execute nmap with --script-args mincvss=0.1 and return VERIFIED CVEs', async () => {
      mockedAxios.head.mockResolvedValueOnce({ status: 200 });
      mockedExecFile.mockImplementationOnce(
        (
          _file: string,
          _args: string[],
          _opts: unknown,
          cb: (err: Error | null, res: { stdout: string }) => void,
        ) => {
          cb(null, { stdout: validXml });
        },
      );

      const result = await service.scan('172.20.0.20');

      expect(mockedExecFile).toHaveBeenCalledWith(
        'nmap',
        [
          '-sT',
          '-sV',
          '-F',
          '--script',
          'vulners',
          '--script-args',
          'mincvss=0.1',
          '-oX',
          '-',
          '172.20.0.20',
        ],
        expect.objectContaining({
          timeout: 120000,
          maxBuffer: 1024 * 1024 * 10,
        }),
        expect.any(Function),
      );
      expect(result.isUp).toBe(true);
      expect(result.ports).toHaveLength(1);
      expect(result.ports[0].cveCheckStatus).toBe('VERIFIED');
      expect(result.ports[0].cves).toEqual([
        { id: 'CVE-2011-2523', cvss: 10.0 },
      ]);
    });

    it('should mark ports as UNVERIFIED when Vulners catalog is unreachable', async () => {
      mockedAxios.head.mockRejectedValueOnce(new Error('ENOTFOUND'));
      mockedExecFile.mockImplementationOnce(
        (
          _file: string,
          _args: string[],
          _opts: unknown,
          cb: (err: Error | null, res: { stdout: string }) => void,
        ) => {
          cb(null, { stdout: validXml });
        },
      );

      const result = await service.scan('172.20.0.20');

      expect(result.isUp).toBe(true);
      expect(result.ports[0].cveCheckStatus).toBe('UNVERIFIED');
      expect(result.ports[0].cves).toEqual([]);
    });

    it('should throw GatewayTimeoutException (504) when Nmap exceeds 120 s timeout (SIGTERM)', async () => {
      mockedAxios.head.mockResolvedValueOnce({ status: 200 });
      mockedExecFile.mockImplementationOnce(
        (
          _file: string,
          _args: string[],
          _opts: unknown,
          cb: (err: Error & { killed?: boolean; signal?: string }) => void,
        ) => {
          const timeoutErr = new Error('Command timed out') as Error & {
            killed?: boolean;
            signal?: string;
          };
          timeoutErr.killed = true;
          timeoutErr.signal = 'SIGTERM';
          cb(timeoutErr);
        },
      );

      await expect(service.scan('172.20.0.20')).rejects.toThrow(
        GatewayTimeoutException,
      );
    });

    it('should throw InternalServerErrorException (500) on Nmap binary execution error', async () => {
      mockedAxios.head.mockResolvedValueOnce({ status: 200 });
      mockedExecFile.mockImplementationOnce(
        (
          _file: string,
          _args: string[],
          _opts: unknown,
          cb: (err: Error) => void,
        ) => {
          cb(new Error('spawn nmap ENOENT'));
        },
      );

      await expect(service.scan('172.20.0.20')).rejects.toThrow(
        InternalServerErrorException,
      );
    });
  });

  describe('parseNmapXml', () => {
    it('should throw InternalServerErrorException for truncated / malformed XML', () => {
      const malformedXml =
        '<?xml version="1.0"?><nmaprun><host><status state="up"/><ports><port portid="80">';

      expect(() =>
        (service as unknown as NmapParserInternal).parseNmapXml(
          malformedXml,
          '172.20.0.20',
          true,
        ),
      ).toThrow(InternalServerErrorException);
    });

    it('should parse valid Nmap XML with open ports and vulners CVE output', () => {
      const vulnersText = `cpe:/a:apache:httpd:2.4.41:
  CVE-2021-41773\t7.5\thttps://vulners.com/cve/CVE-2021-41773`;

      const validXml = `
        <?xml version="1.0" encoding="UTF-8"?>
        <nmaprun version="7.92">
          <host>
            <status state="up" reason="echo-reply"/>
            <ports>
              <port protocol="tcp" portid="80">
                <state state="open"/>
                <service name="http" product="Apache httpd" version="2.4.41"/>
                <script id="vulners" output="${vulnersText}"/>
              </port>
            </ports>
          </host>
        </nmaprun>
      `;

      const result = (service as unknown as NmapParserInternal).parseNmapXml(
        validXml,
        '172.20.0.30',
        true,
      );

      expect(result.isUp).toBe(true);
      expect(result.ports.length).toBe(1);
      expect(result.ports[0].portId).toBe(80);
      expect(result.ports[0].service).toBe('http');
      expect(result.ports[0].version).toBe('Apache httpd 2.4.41');
      expect(result.ports[0].cveCheckStatus).toBe('VERIFIED');
      expect(result.ports[0].cves).toEqual([
        { id: 'CVE-2021-41773', cvss: 7.5 },
      ]);
    });

    it('should decode numeric XML character entities (&#xa; and &#x9;) in real Nmap vulners output', () => {
      const entityXml = `
        <nmaprun version="7.93">
          <host>
            <status state="up" reason="syn-ack"/>
            <ports>
              <port protocol="tcp" portid="21">
                <state state="open"/>
                <service name="ftp" product="vsftpd" version="2.3.4"/>
                <script id="vulners" output="&#xa;  vsftpd 2.3.4: &#xa;    &#x9;CVE-2011-2523&#x9;10.0&#x9;https://vulners.com/cve/CVE-2011-2523&#xa;    &#x9;CVE-2011-0762&#x9;4.0&#x9;https://vulners.com/cve/CVE-2011-0762&#xa;"/>
              </port>
            </ports>
          </host>
        </nmaprun>
      `;

      const result = (service as unknown as NmapParserInternal).parseNmapXml(
        entityXml,
        '172.20.0.20',
        true,
      );

      expect(result.ports[0].cveCheckStatus).toBe('VERIFIED');
      expect(result.ports[0].cves).toEqual([
        { id: 'CVE-2011-2523', cvss: 10.0 },
        { id: 'CVE-2011-0762', cvss: 4.0 },
      ]);
    });

    it('should mark port without version fingerprint as UNVERIFIED', () => {
      const xml = `
        <nmaprun version="7.92">
          <host>
            <status state="up"/>
            <ports>
              <port protocol="tcp" portid="9000">
                <state state="open"/>
                <service name="cslistener"/>
              </port>
            </ports>
          </host>
        </nmaprun>
      `;
      const result = (service as unknown as NmapParserInternal).parseNmapXml(
        xml,
        '172.20.0.20',
        true,
      );
      expect(result.ports[0].version).toBe('unknown');
      expect(result.ports[0].cveCheckStatus).toBe('UNVERIFIED');
      expect(result.ports[0].cves).toEqual([]);
    });

    it('should mark port as UNVERIFIED when vulners script output reports an execution error', () => {
      const xml = `
        <nmaprun version="7.92">
          <host>
            <status state="up"/>
            <ports>
              <port protocol="tcp" portid="80">
                <state state="open"/>
                <service name="http" product="nginx" version="1.24.0"/>
                <script id="vulners" output="ERROR: Failed to connect to vulners.com"/>
              </port>
            </ports>
          </host>
        </nmaprun>
      `;
      const result = (service as unknown as NmapParserInternal).parseNmapXml(
        xml,
        '172.20.0.30',
        true,
      );
      expect(result.ports[0].cveCheckStatus).toBe('UNVERIFIED');
      expect(result.ports[0].cves).toEqual([]);
    });

    it('should handle XML when host is down', () => {
      const downXml = `
        <nmaprun version="7.92">
          <host>
            <status state="down"/>
          </host>
        </nmaprun>
      `;
      const result = (service as unknown as NmapParserInternal).parseNmapXml(
        downXml,
        '192.168.1.1',
        true,
      );
      expect(result.isUp).toBe(false);
      expect(result.ports).toEqual([]);
    });

    it('should handle XML when no host is present in nmaprun', () => {
      const emptyXml = '<nmaprun version="7.92"></nmaprun>';
      const result = (service as unknown as NmapParserInternal).parseNmapXml(
        emptyXml,
        '192.168.1.1',
        true,
      );
      expect(result.isUp).toBe(false);
    });

    it('should parse port with version fingerprint and no CVEs as VERIFIED', () => {
      const xml = `
        <nmaprun version="7.92">
          <host>
            <status state="up"/>
            <ports>
              <port protocol="tcp" portid="22">
                <state state="open"/>
                <service name="ssh" product="OpenSSH" version="8.2"/>
              </port>
            </ports>
          </host>
        </nmaprun>
      `;
      const result = (service as unknown as NmapParserInternal).parseNmapXml(
        xml,
        '172.20.0.20',
        true,
      );
      expect(result.isUp).toBe(true);
      expect(result.ports[0].portId).toBe(22);
      expect(result.ports[0].service).toBe('ssh');
      expect(result.ports[0].cveCheckStatus).toBe('VERIFIED');
      expect(result.ports[0].cves).toEqual([]);
    });
  });
});
