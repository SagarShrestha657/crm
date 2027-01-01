import crypto from 'node:crypto';

export function generateOpaqueToken(byteLength = 32): string {
  return crypto.randomBytes(byteLength).toString('base64url');
}

export function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

export function normalizeUserAgent(ua: string | undefined): string {
  return (ua ?? 'unknown').trim().slice(0, 512).toLowerCase();
}

export function hashUserAgent(ua: string | undefined): string {
  return sha256Hex(normalizeUserAgent(ua));
}

export function hashIp(ip: string): string {
  return sha256Hex(ip.trim().toLowerCase());
}

export function safeEqualHex(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}
