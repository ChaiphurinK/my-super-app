import { describe, expect, it } from 'vitest';
import {
  generateSecureToken,
  sha256Base64Url,
  sha256Hex,
  verifyPkceS256,
} from './crypto';

describe('Crypto & OAuth 2.1 PKCE Helpers', () => {
  it('generates prefixed secure tokens and deterministic SHA-256 hex hashes', () => {
    const t1 = generateSecureToken('sup_pat_', 24);
    const t2 = generateSecureToken('sup_pat_', 24);
    expect(t1.startsWith('sup_pat_')).toBe(true);
    expect(t1).not.toBe(t2);
    expect(sha256Hex('test')).toBe(
      '9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08',
    );
  });

  it('verifies PKCE S256 code_verifier against code_challenge', () => {
    const verifier = 'dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk';
    const challenge = sha256Base64Url(verifier);
    expect(verifyPkceS256(verifier, challenge)).toBe(true);
    expect(verifyPkceS256('wrong-verifier', challenge)).toBe(false);
    expect(verifyPkceS256('', challenge)).toBe(false);
  });
});
