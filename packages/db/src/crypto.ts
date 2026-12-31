import crypto from 'node:crypto';

export function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

export function sha256Base64Url(value: string): string {
  return crypto.createHash('sha256').update(value).digest('base64url');
}

export function generateSecureToken(prefix: string, bytes: number = 32): string {
  const random = crypto.randomBytes(bytes).toString('base64url');
  return `${prefix}${random}`;
}

export function timingSafeEqualStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Verifies an OAuth 2.1 PKCE S256 code_verifier against the stored code_challenge.
 */
export function verifyPkceS256(codeVerifier: string, expectedChallenge: string): boolean {
  if (!codeVerifier || !expectedChallenge) return false;
  const computed = sha256Base64Url(codeVerifier);
  return timingSafeEqualStrings(computed, expectedChallenge);
}
