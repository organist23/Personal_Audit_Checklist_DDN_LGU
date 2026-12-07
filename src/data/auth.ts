import { getRandomBytes } from 'expo-crypto';
import { writeTx, type Db } from './db';
import { hashSecret, verifySecret } from './hash';

type Field = 'fullName' | 'username' | 'password' | 'confirm';
export type AdminInput = { fullName: string; username: string; password: string; confirm: string };
export type Admin = { id: number; fullName: string; username: string; recoveryPending: boolean };

const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const LOGIN_ERROR = 'Incorrect username or password' as const;
const RECOVER_ERROR = 'Username or Recovery Code is incorrect';

export function newRecoveryCode(): string {
  const chars = Array.from(getRandomBytes(12), (b) => CODE_CHARS[b % CODE_CHARS.length]).join('');
  return `${chars.slice(0, 4)}-${chars.slice(4, 8)}-${chars.slice(8)}`;
}
export const normalizeCode = (code: string) => code.toUpperCase().replace(/[^A-Z0-9]/g, '');

function validatePassword(password: string, confirm: string): Partial<Record<'password' | 'confirm', string>> {
  if (password.length < 6) return { password: 'Password must be at least 6 characters' };
  if (password !== confirm) return { confirm: 'Passwords do not match' };
  return {};
}

export function validateAdmin(input: AdminInput): Partial<Record<Field, string>> {
  const errors: Partial<Record<Field, string>> = {};
  if (!input.fullName.trim()) errors.fullName = 'Full name is required';
  if (!input.username.trim()) errors.username = 'Username is required';
  return { ...errors, ...validatePassword(input.password, input.confirm) };
}

export async function hasAnyAdmin(db: Db): Promise<boolean> {
  return !!(await db.getFirstAsync('SELECT 1 FROM admins LIMIT 1'));
}

type CreateResult = { ok: true; adminId: number; recoveryCode: string } | { ok: false; errors: Partial<Record<Field, string>> };

// Validates, then inside one write: refuse() may block the insert (checked there so two quick taps cannot both pass).
async function addAdmin(
  db: Db,
  input: AdminInput,
  refuse: () => Promise<Partial<Record<Field, string>> | null>,
  logIn: boolean,
): Promise<CreateResult> {
  const errors = validateAdmin(input);
  if (Object.keys(errors).length) return { ok: false, errors };
  const recoveryCode = newRecoveryCode();
  const passwordHash = hashSecret(input.password);
  const recoveryHash = hashSecret(normalizeCode(recoveryCode));
  let adminId = 0;
  let refused: Partial<Record<Field, string>> | null = null;
  await writeTx(db, async () => {
    refused = await refuse();
    if (refused) return;
    adminId = (
      await db.runAsync(
        'INSERT INTO admins (full_name, username, password_hash, recovery_hash, recovery_pending, created_at) VALUES (?, ?, ?, ?, 1, ?)',
        input.fullName.trim(), input.username.trim(), passwordHash, recoveryHash, new Date().toISOString(),
      )
    ).lastInsertRowId;
    if (logIn) await db.runAsync('INSERT OR REPLACE INTO session (id, admin_id) VALUES (1, ?)', adminId);
  });
  if (refused) return { ok: false, errors: refused };
  return { ok: true, adminId, recoveryCode };
}

export function createFirstAdmin(db: Db, input: AdminInput): Promise<CreateResult> {
  return addAdmin(db, input, async () => ((await hasAnyAdmin(db)) ? { username: 'An Admin already exists' } : null), true);
}

// Another Admin (US-4). The username column ignores letter case, so "ADMIN" matches "admin".
export function createAdmin(db: Db, input: AdminInput): Promise<CreateResult> {
  const taken = async () =>
    (await db.getFirstAsync('SELECT 1 FROM admins WHERE username = ?', input.username.trim())) ? { username: 'Username is already used' } : null;
  return addAdmin(db, input, taken, false);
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
    `SELECT a.id, a.full_name AS fullName, a.username, a.recovery_pending = 1 AS recoveryPending
     FROM session s JOIN admins a ON a.id = s.admin_id WHERE a.archived_at IS NULL`,
  ).then((a) => a && { ...a, recoveryPending: !!a.recoveryPending });
}

// Stores a new Recovery Code's hash and marks it pending until the Admin confirms writing it down.
async function storeNewCode(db: Db, adminId: number): Promise<string> {
  const code = newRecoveryCode();
  await db.runAsync('UPDATE admins SET recovery_hash = ?, recovery_pending = 1 WHERE id = ?', hashSecret(normalizeCode(code)), adminId);
  return code;
}

export async function reissueRecoveryCode(db: Db, adminId: number): Promise<string> {
  let code = '';
  await writeTx(db, async () => {
    code = await storeNewCode(db, adminId);
  });
  return code;
}

export async function confirmRecoveryCode(db: Db, adminId: number): Promise<void> {
  await db.runAsync('UPDATE admins SET recovery_pending = 0 WHERE id = ?', adminId);
}

// Forgot password (US-3): the right Recovery Code sets the new password and is spent.
export async function recoverPassword(
  db: Db,
  input: { username: string; code: string; password: string; confirm: string },
): Promise<{ ok: true; adminId: number; recoveryCode: string } | { ok: false; errors: Partial<Record<'code' | 'password' | 'confirm', string>> }> {
  const errors = validatePassword(input.password, input.confirm);
  if (Object.keys(errors).length) return { ok: false, errors };
  const row = await db.getFirstAsync<{ id: number; recovery_hash: string }>(
    'SELECT id, recovery_hash FROM admins WHERE username = ? AND archived_at IS NULL',
    input.username.trim(),
  );
  if (!row || !verifySecret(normalizeCode(input.code), row.recovery_hash)) return { ok: false, errors: { code: RECOVER_ERROR } };
  const passwordHash = hashSecret(input.password);
  let recoveryCode = '';
  await writeTx(db, async () => {
    // The code is checked again inside the write, so two quick submits cannot both spend it.
    const now = await db.getFirstAsync<{ recovery_hash: string }>('SELECT recovery_hash FROM admins WHERE id = ?', row.id);
    if (now?.recovery_hash !== row.recovery_hash) return;
    await db.runAsync('UPDATE admins SET password_hash = ? WHERE id = ?', passwordHash, row.id);
    recoveryCode = await storeNewCode(db, row.id);
  });
  if (!recoveryCode) return { ok: false, errors: { code: RECOVER_ERROR } };
  return { ok: true, adminId: row.id, recoveryCode };
}

export function listAdmins(db: Db): Promise<{ id: number; fullName: string; username: string; archived: boolean }[]> {
  return db
    .getAllAsync<{ id: number; fullName: string; username: string; archived: number }>(
      'SELECT id, full_name AS fullName, username, archived_at IS NOT NULL AS archived FROM admins ORDER BY full_name',
    )
    .then((rows) => rows.map((r) => ({ ...r, archived: !!r.archived })));
}

// Password reset by another Admin (US-4): the old password and Recovery Code both stop working.
export async function resetPassword(
  db: Db,
  adminId: number,
  password: string,
  confirm: string,
): Promise<{ ok: true; recoveryCode: string } | { ok: false; errors: Partial<Record<'password' | 'confirm', string>> }> {
  const errors = validatePassword(password, confirm);
  if (Object.keys(errors).length) return { ok: false, errors };
  const passwordHash = hashSecret(password);
  let recoveryCode = '';
  await writeTx(db, async () => {
    await db.runAsync('UPDATE admins SET password_hash = ? WHERE id = ?', passwordHash, adminId);
    recoveryCode = await storeNewCode(db, adminId);
  });
  return { ok: true, recoveryCode };
}

export async function changePassword(
  db: Db,
  adminId: number,
  current: string,
  password: string,
  confirm: string,
): Promise<{ ok: true } | { ok: false; errors: Partial<Record<'current' | 'password' | 'confirm', string>> }> {
  const row = await db.getFirstAsync<{ password_hash: string }>('SELECT password_hash FROM admins WHERE id = ?', adminId);
  if (!row || !verifySecret(current, row.password_hash)) return { ok: false, errors: { current: 'Current password is incorrect' } };
  const errors = validatePassword(password, confirm);
  if (Object.keys(errors).length) return { ok: false, errors };
  await db.runAsync('UPDATE admins SET password_hash = ? WHERE id = ?', hashSecret(password), adminId);
  return { ok: true };
}

const LAST_ADMIN = 'At least one active Admin must remain.' as const;

export async function setArchived(db: Db, adminId: number, archived: boolean): Promise<{ ok: true } | { ok: false; error: typeof LAST_ADMIN }> {
  let blocked = false;
  await writeTx(db, async () => {
    if (archived) {
      const others = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM admins WHERE archived_at IS NULL AND id <> ?', adminId);
      blocked = !others?.n;
      if (blocked) return;
    }
    await db.runAsync('UPDATE admins SET archived_at = ? WHERE id = ?', archived ? new Date().toISOString() : null, adminId);
  });
  return blocked ? { ok: false, error: LAST_ADMIN } : { ok: true };
}
