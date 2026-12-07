import { pbkdf2 } from '@noble/hashes/pbkdf2.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, hexToBytes } from '@noble/hashes/utils.js';
import { getRandomBytes } from 'expo-crypto';

// shortcut: 10k iterations keep login under ~1 s on low-end phones (pure JS on Hermes), raise when measured faster.
const ITERATIONS = 10_000;

export function hashSecret(secret: string): string {
  const salt = getRandomBytes(16);
  const hash = pbkdf2(sha256, secret, salt, { c: ITERATIONS, dkLen: 32 });
  return ['pbkdf2', ITERATIONS, bytesToHex(salt), bytesToHex(hash)].join('$');
}

export function verifySecret(secret: string, stored: string): boolean {
  const [kind, c, salt, expected] = stored.split('$');
  if (kind !== 'pbkdf2') return false;
  const hash = bytesToHex(pbkdf2(sha256, secret, hexToBytes(salt), { c: Number(c), dkLen: 32 }));
  let diff = hash.length ^ expected.length;
  for (let i = 0; i < hash.length; i++) diff |= hash.charCodeAt(i) ^ expected.charCodeAt(i);
  return diff === 0;
}
