import crypto from 'node:crypto';

const ENVELOPE_PREFIX = 'enc:v1:';
const IV_BYTES = 12;
const KEY_CACHE = new Map<string, Buffer>();

function getDerivedKey(secret?: string): Buffer {
  const raw = secret ?? process.env.DATA_ENCRYPTION_KEY;
  if (!raw || raw.length < 32) {
    throw new Error('DATA_ENCRYPTION_KEY must be set and at least 32 characters long.');
  }
  const cached = KEY_CACHE.get(raw);
  if (cached) return cached;

  // Accept exact 64-char hex (32 raw bytes) or derive a 32-byte AES-256 key via SHA-256.
  const key = /^[0-9a-fA-F]{64}$/.test(raw)
    ? Buffer.from(raw, 'hex')
    : crypto.createHash('sha256').update(raw, 'utf8').digest();
  KEY_CACHE.set(raw, key);
  return key;
}

export function isEncryptedValue(value: string | null | undefined): boolean {
  return typeof value === 'string' && value.startsWith(ENVELOPE_PREFIX);
}

/**
 * Encrypts a UTF-8 string using AES-256-GCM with a random 12-byte IV.
 * Output format: enc:v1:<ivHex>:<authTagHex>:<ciphertextHex>
 */
export function encryptText(plaintext: string, secret?: string): string {
  if (plaintext === '' || isEncryptedValue(plaintext)) return plaintext;
  const key = getDerivedKey(secret);
  const iv = crypto.randomBytes(IV_BYTES);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${ENVELOPE_PREFIX}${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
}

export function encryptNullableText(
  plaintext: string | null | undefined,
  secret?: string
): string | null {
  if (plaintext === null || plaintext === undefined) return null;
  if (plaintext === '') return '';
  return encryptText(plaintext, secret);
}

/**
 * Decrypts an AES-256-GCM envelope. Legacy unencrypted strings pass through untouched
 * so migrations remain safe and non-destructive.
 */
export function decryptText(value: string | null | undefined, secret?: string): string {
  if (!value) return '';
  if (!isEncryptedValue(value)) return value;

  const rest = value.slice(ENVELOPE_PREFIX.length);
  const parts = rest.split(':');
  if (parts.length !== 3) {
    throw new Error('Malformed encrypted payload.');
  }
  const [ivHex, tagHex, dataHex] = parts;
  const key = getDerivedKey(secret);
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(ivHex, 'hex'));
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataHex, 'hex')),
    decipher.final(),
  ]);
  return decrypted.toString('utf8');
}

export function decryptNullableText(
  value: string | null | undefined,
  secret?: string
): string | null {
  if (value === null || value === undefined) return null;
  if (value === '') return '';
  return decryptText(value, secret);
}

export function encryptJson(
  obj: Record<string, unknown>,
  secret?: string
): Record<string, unknown> {
  if ('_enc' in obj && typeof obj._enc === 'string' && isEncryptedValue(obj._enc)) {
    return obj;
  }
  return { _enc: encryptText(JSON.stringify(obj), secret) };
}

export function decryptJson(
  value: unknown,
  secret?: string
): Record<string, unknown> {
  if (!value || typeof value !== 'object') return {};
  const record = value as Record<string, unknown>;
  if (typeof record._enc === 'string' && isEncryptedValue(record._enc)) {
    try {
      const parsed = JSON.parse(decryptText(record._enc, secret));
      return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
    } catch {
      return { error: 'Unable to decrypt metadata' };
    }
  }
  return record;
}
