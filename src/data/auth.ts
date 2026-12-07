import { getRandomBytes } from 'expo-crypto';
import type { Db } from './db';
import { hashSecret, verifySecret } from './hash';

type Field = 'fullName' | 'username' | 'password' | 'confirm';
export type AdminInput = { fullName: string; username: string; password: string; confirm: string };
export type Admin = { id: number; fullName: string; username: string };

const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const LOGIN_ERROR = 'Incorrect username or password' as const;

export function newRecoveryCode(): string {
  const chars = Array.from(getRandomBytes(12), (b) => CODE_CHARS[b % CODE_CHARS.length]).join('');
  return `${chars.slice(0, 4)}-${chars.slice(4, 8)}-${chars.slice(8)}`;
}
export const normalizeCode = (code: string) => code.toUpperCase().replace(/[^A-Z0-9]/g, '');

export function validateAdmin(input: AdminInput): Partial<Record<Field, string>> {
  const errors: Partial<Record<Field, string>> = {};
  if (!input.fullName.trim()) errors.fullName = 'Full name is required';
  if (!input.username.trim()) errors.username = 'Username is required';
  if (input.password.length < 6) errors.password = 'Password must be at least 6 characters';
  else if (input.password !== input.confirm) errors.confirm = 'Passwords do not match';
  return errors;
}

export async function hasAnyAdmin(db: Db): Promise<boolean> {
  return !!(await db.getFirstAsync('SELECT 1 FROM admins LIMIT 1'));
}

export async function createFirstAdmin(
  db: Db,
  input: AdminInput,
): Promise<{ ok: true; adminId: number; recoveryCode: string } | { ok: false; errors: Partial<Record<Field, string>> }> {
  const errors = validateAdmin(input);
  if (Object.keys(errors).length) return { ok: false, errors };
  const recoveryCode = newRecoveryCode();
  const passwordHash = hashSecret(input.password);
  const recoveryHash = hashSecret(normalizeCode(recoveryCode));
  let adminId = 0;
  await db.withTransactionAsync(async () => {
    if (await hasAnyAdmin(db)) return;
    adminId = (
      await db.runAsync(
        'INSERT INTO admins (full_name, username, password_hash, recovery_hash, created_at) VALUES (?, ?, ?, ?, ?)',
        input.fullName.trim(), input.username.trim(), passwordHash, recoveryHash, new Date().toISOString(),
      )
    ).lastInsertRowId;
    await db.runAsync('INSERT OR REPLACE INTO session (id, admin_id) VALUES (1, ?)', adminId);
  });
  if (!adminId) return { ok: false, errors: { username: 'An Admin already exists' } };
  return { ok: true, adminId, recoveryCode };
}

export async function login(
  db: Db,
  username: string,
  password: string,
): Promise<{ ok: true; adminId: number } | { ok: false; error: typeof LOGIN_ERROR }> {
  const row = await db.getFirstAsync<{ id: number; password_hash: string }>(
    'SELECT id, password_hash FROM admins WHERE username = ? AND archived_at IS NULL',
    username.trim(),
  );
  if (!row || !verifySecret(password, row.password_hash)) return { ok: false, error: LOGIN_ERROR };
  await db.runAsync('INSERT OR REPLACE INTO session (id, admin_id) VALUES (1, ?)', row.id);
  return { ok: true, adminId: row.id };
}

export async function logout(db: Db): Promise<void> {
  await db.runAsync('DELETE FROM session');
}

export async function currentAdmin(db: Db): Promise<Admin | null> {
  return db.getFirstAsync<Admin>(
    `SELECT a.id, a.full_name AS fullName, a.username FROM session s JOIN admins a ON a.id = s.admin_id
     WHERE a.archived_at IS NULL`,
  );
}
