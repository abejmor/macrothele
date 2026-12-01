import { Test, TestingModule } from '@nestjs/testing';
import { EncryptionService } from './encryption.service';
import { SecretsService } from '../config/secrets.service';

describe('EncryptionService', () => {
  let service: EncryptionService;
  let secretsService: jest.Mocked<Partial<SecretsService>>;

  beforeEach(async () => {
    secretsService = {
      getConfigSecrets: jest.fn().mockReturnValue({
        jwtSecret: 'test-secret',
        jwtExpiresIn: '24h',
        encryptionKey:
          'a6caf80d6d8a792e6d85b5d49e4b5e00b65650946692853d43b53413fffa60e2',
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EncryptionService,
        { provide: SecretsService, useValue: secretsService },
      ],
    }).compile();

    service = module.get<EncryptionService>(EncryptionService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should reject an encryption key that does not decode to 32 bytes', () => {
    const invalidSecrets = {
      getConfigSecrets: jest.fn().mockReturnValue({
        jwtSecret: 'test-secret',
        jwtExpiresIn: '24h',
        encryptionKey: 'short-key',
      }),
    } as unknown as SecretsService;

    expect(() => new EncryptionService(invalidSecrets)).toThrow(
      'ENCRYPTION_KEY must decode to exactly 32 bytes',
    );
  });

  describe('encrypt', () => {
    it('should encrypt text into a 3-part colon-delimited string (iv:authTag:ciphertext)', () => {
      const plaintext = 'sensitive-data-123';
      const encrypted = service.encrypt(plaintext);

      expect(typeof encrypted).toBe('string');
      const parts = encrypted.split(':');
      expect(parts.length).toBe(3);

      expect(parts[0].length).toBe(24);
      expect(parts[1].length).toBe(32);
      expect(parts[2].length).toBeGreaterThan(0);
    });

    it('should produce different ciphertexts for the same plaintext due to random IV', () => {
      const plaintext = 'identical-data';
      const encrypted1 = service.encrypt(plaintext);
      const encrypted2 = service.encrypt(plaintext);

      expect(encrypted1).not.toBe(encrypted2);
    });

    it('should throw an error when crypto fails during encryption', () => {
      expect(() => service.encrypt(null as unknown as string)).toThrow(
        'Encryption failed:',
      );
    });
  });

  describe('decrypt', () => {
    it('should successfully decrypt ciphertext back to original plaintext', () => {
      const originalText = 'my-secret-token-value-!@#$123';
      const encrypted = service.encrypt(originalText);
      const decrypted = service.decrypt(encrypted);

      expect(decrypted).toBe(originalText);
    });

    it('should handle JSON stringified payloads', () => {
      const payload = JSON.stringify({ ports: [80, 443], host: 'example.com' });
      const encrypted = service.encrypt(payload);
      const decrypted = service.decrypt(encrypted);

      expect(decrypted).toBe(payload);
      expect(JSON.parse(decrypted)).toEqual({
        ports: [80, 443],
        host: 'example.com',
      });
    });

    it('should throw an error if encrypted text format is invalid (not 3 parts)', () => {
      expect(() => service.decrypt('invalid-format')).toThrow(
        'Invalid encrypted text format',
      );
      expect(() => service.decrypt('only:two:parts:extra')).toThrow(
        'Invalid encrypted text format',
      );
    });

    it('should throw an error if ciphertext or tag is tampered with', () => {
      const encrypted = service.encrypt('tamper-test');
      const parts = encrypted.split(':');
      const tampered = `${parts[0]}:${parts[1]}:deadbeef`;

      expect(() => service.decrypt(tampered)).toThrow(/Decryption failed/);
    });
  });
});
