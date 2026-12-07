import { createFirstAdmin, currentAdmin, hasAnyAdmin, login, logout } from '../../src/data/auth';
import { migrate } from '../../src/data/schema';
import { openTestDb } from '../support/nodeDb';

jest.mock('expo-crypto', () => ({ getRandomBytes: (n: number) => new Uint8Array(require('crypto').randomBytes(n)) }));

const good = { fullName: 'Ana Cruz', username: 'admin', password: 'secret1', confirm: 'secret1' };
async function db() {
  const d = openTestDb();
  await migrate(d);
  return d;
}
const admins = async (d: any) => (await d.getFirstAsync('SELECT COUNT(*) n FROM admins')).n;

test('first Admin is created, logged in, and gets a Recovery Code', async () => {
  const d = await db();
  expect(await hasAnyAdmin(d)).toBe(false);
  const r = await createFirstAdmin(d, good);
  if (!r.ok) throw new Error('expected ok');
  expect(r.recoveryCode).toMatch(/^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/);
  expect(await hasAnyAdmin(d)).toBe(true);
  expect((await currentAdmin(d))?.username).toBe('admin');
});

test('password and Recovery Code are never stored as plain text', async () => {
  const d = await db();
  const r = await createFirstAdmin(d, good);
  const row: any = await d.getFirstAsync('SELECT password_hash, recovery_hash FROM admins');
  expect(row.password_hash).not.toContain('secret1');
  expect(row.password_hash.startsWith('pbkdf2$')).toBe(true);
  expect(row.recovery_hash.startsWith('pbkdf2$')).toBe(true);
  if (r.ok) expect(row.recovery_hash).not.toContain(r.recoveryCode.replace(/-/g, ''));
});

test('password shorter than 6 characters is rejected', async () => {
  const d = await db();
  const r = await createFirstAdmin(d, { ...good, password: '12345', confirm: '12345' });
  expect(r.ok).toBe(false);
  if (!r.ok) expect(r.errors.password).toBe('Password must be at least 6 characters');
  expect(await admins(d)).toBe(0);
});

test('mismatched confirmation is rejected', async () => {
  const d = await db();
  const r = await createFirstAdmin(d, { ...good, confirm: 'secret2' });
  if (r.ok) throw new Error('expected error');
  expect(r.errors.confirm).toBe('Passwords do not match');
  expect(await admins(d)).toBe(0);
});

test('empty username is rejected', async () => {
  const d = await db();
  const r = await createFirstAdmin(d, { ...good, username: '  ' });
  if (r.ok) throw new Error('expected error');
  expect(r.errors.username).toBe('Username is required');
});

test('empty full name is rejected', async () => {
  const d = await db();
  const r = await createFirstAdmin(d, { ...good, fullName: '' });
  if (r.ok) throw new Error('expected error');
  expect(r.errors.fullName).toBe('Full name is required');
});

test('createFirstAdmin refuses once any Admin exists', async () => {
  const d = await db();
  await createFirstAdmin(d, good);
  const r = await createFirstAdmin(d, { ...good, username: 'other' });
  if (r.ok) throw new Error('expected error');
  expect(r.errors.username).toBe('An Admin already exists');
  expect(await admins(d)).toBe(1);
});

test('two simultaneous createFirstAdmin calls create one Admin', async () => {
  const d = await db();
  await Promise.allSettled([createFirstAdmin(d, good), createFirstAdmin(d, { ...good, username: 'b' })]);
  expect(await admins(d)).toBe(1);
});

test('login with the username in any case succeeds', async () => {
  const d = await db();
  await createFirstAdmin(d, good);
  await logout(d);
  expect((await login(d, 'ADMIN', 'secret1')).ok).toBe(true);
  expect((await currentAdmin(d))?.username).toBe('admin');
});

test('wrong password or unknown username give the same message', async () => {
  const d = await db();
  await createFirstAdmin(d, good);
  await logout(d);
  expect(await login(d, 'admin', 'wrong!!')).toEqual({ ok: false, error: 'Incorrect username or password' });
  expect(await login(d, 'nobody', 'secret1')).toEqual({ ok: false, error: 'Incorrect username or password' });
  expect(await currentAdmin(d)).toBeNull();
});

test('archived Admin cannot log in', async () => {
  const d = await db();
  await createFirstAdmin(d, good);
  await logout(d);
  await d.runAsync("UPDATE admins SET archived_at = '2026-12-07'");
  expect((await login(d, 'admin', 'secret1')).ok).toBe(false);
});

test('logout clears the session', async () => {
  const d = await db();
  await createFirstAdmin(d, good);
  await logout(d);
  expect(await currentAdmin(d)).toBeNull();
});

test('archived Admin with a stored session is not current', async () => {
  const d = await db();
  await createFirstAdmin(d, good);
  await d.runAsync("UPDATE admins SET archived_at = '2026-12-07'");
  expect(await currentAdmin(d)).toBeNull();
});
