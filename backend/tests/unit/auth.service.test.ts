/**
 * tests/unit/auth.service.test.ts
 *
 * Unit tests for password hashing, token generation and session utilities.
 * No live database required — database calls are mocked.
 */

import { hashPassword, verifyPassword, hashToken } from '../../src/modules/auth/auth.service';

describe('Password hashing', () => {
  it('hashes a plaintext password', async () => {
    const hash = await hashPassword('TestPassword1');
    expect(hash).toBeTruthy();
    expect(hash).not.toBe('TestPassword1');
    expect(hash.startsWith('$2')).toBe(true); // bcrypt prefix
  });

  it('produces a different hash each time (salt)', async () => {
    const hash1 = await hashPassword('TestPassword1');
    const hash2 = await hashPassword('TestPassword1');
    expect(hash1).not.toBe(hash2);
  });

  it('verifies a correct password against its hash', async () => {
    const hash = await hashPassword('CorrectPassword1');
    const result = await verifyPassword('CorrectPassword1', hash);
    expect(result).toBe(true);
  });

  it('rejects an incorrect password', async () => {
    const hash = await hashPassword('CorrectPassword1');
    const result = await verifyPassword('WrongPassword1', hash);
    expect(result).toBe(false);
  });

  it('never returns the plaintext password', async () => {
    const plaintext = 'SuperSecretPassword1';
    const hash = await hashPassword(plaintext);
    expect(hash).not.toContain(plaintext);
  });
});

describe('hashToken()', () => {
  it('produces a 64-character hex SHA-256 hash', () => {
    const hash = hashToken('some-plaintext-token');
    expect(hash).toHaveLength(64);
    expect(/^[0-9a-f]+$/.test(hash)).toBe(true);
  });

  it('produces the same hash for the same input', () => {
    const hash1 = hashToken('same-token');
    const hash2 = hashToken('same-token');
    expect(hash1).toBe(hash2);
  });

  it('produces a different hash for different inputs', () => {
    expect(hashToken('token-a')).not.toBe(hashToken('token-b'));
  });
});
