import { changePassword, confirmRecoveryCode, createAdmin, createFirstAdmin, listAdmins, resetPassword, setArchived, currentAdmin, hasAnyAdmin, login, logout, recoverPassword, reissueRecoveryCode } from '../../src/data/auth';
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

describe('Forgot password', () => {
  const WRONG = 'Username or Recovery Code is incorrect';
  let d: any;
  let code: string;
  let id: number;
  const hashes = () => d.getFirstAsync('SELECT password_hash, recovery_hash FROM admins WHERE id = ?', id);
  const pending = async () => (await d.getFirstAsync('SELECT recovery_pending p FROM admins WHERE id = ?', id)).p;
  beforeEach(async () => {
    d = await db();
    const r = await createFirstAdmin(d, good);
    if (!r.ok) throw new Error('expected ok');
    code = r.recoveryCode;
    id = r.adminId;
  });
  const recover = (patch: Partial<{ username: string; code: string; password: string; confirm: string }> = {}) =>
    recoverPassword(d, { username: 'admin', code, password: 'newpass1', confirm: 'newpass1', ...patch });

  test('a new Recovery Code is pending until the Admin confirms writing it down', async () => {
    expect(await pending()).toBe(1);
    expect((await currentAdmin(d))?.recoveryPending).toBe(true);
    await confirmRecoveryCode(d, id);
    expect(await pending()).toBe(0);
    expect((await currentAdmin(d))?.recoveryPending).toBe(false);
  });

  test('the right code, typed in lower case without dashes, sets the new password and gives a new code', async () => {
    await confirmRecoveryCode(d, id);
    const r = await recover({ code: code.replace(/-/g, '').toLowerCase(), username: 'ADMIN' });
    if (!r.ok) throw new Error(JSON.stringify(r.errors));
    expect(r.adminId).toBe(id);
    expect(r.recoveryCode).not.toBe(code);
    expect((await login(d, 'admin', 'newpass1')).ok).toBe(true);
    expect((await login(d, 'admin', 'secret1')).ok).toBe(false);
    expect(await pending()).toBe(1);
  });

  test('a spent code is rejected', async () => {
    expect((await recover()).ok).toBe(true);
    expect(await recover({ password: 'other12', confirm: 'other12' })).toEqual({ ok: false, errors: { code: WRONG } });
    expect((await login(d, 'admin', 'newpass1')).ok).toBe(true);
  });

  test('wrong username, wrong code, or an archived Admin give one message and change nothing', async () => {
    const before = await hashes();
    expect(await recover({ username: 'nobody' })).toEqual({ ok: false, errors: { code: WRONG } });
    expect(await recover({ code: 'AAAA-AAAA-AAAA' })).toEqual({ ok: false, errors: { code: WRONG } });
    await d.runAsync("UPDATE admins SET archived_at = '2026-12-07' WHERE id = ?", id);
    expect(await recover()).toEqual({ ok: false, errors: { code: WRONG } });
    expect(await hashes()).toEqual(before);
  });

  test('a short or mismatched new password gives a field error and changes nothing', async () => {
    const before = await hashes();
    expect(await recover({ password: '12345', confirm: '12345' })).toEqual({ ok: false, errors: { password: 'Password must be at least 6 characters' } });
    expect(await recover({ confirm: 'newpass2' })).toEqual({ ok: false, errors: { confirm: 'Passwords do not match' } });
    expect(await hashes()).toEqual(before);
  });

  test('a reissued code replaces the old one', async () => {
    const fresh = await reissueRecoveryCode(d, id);
    expect(fresh).not.toBe(code);
    expect(await pending()).toBe(1);
    expect((await recover()).ok).toBe(false);
    expect((await recover({ code: fresh })).ok).toBe(true);
  });
});

describe('Managing Admins', () => {
  let d: any;
  let anaId: number;
  let anaCode: string;
  const ben = { fullName: 'Ben Reyes', username: 'ben', password: 'benpass1', confirm: 'benpass1' };
  beforeEach(async () => {
    d = await db();
    const r = await createFirstAdmin(d, good);
    if (!r.ok) throw new Error('expected ok');
    anaId = r.adminId;
    anaCode = r.recoveryCode;
  });
  const addBen = async () => {
    const r = await createAdmin(d, ben);
    if (!r.ok) throw new Error(JSON.stringify(r.errors));
    return r;
  };

  test('a new Admin can log in and has a Recovery Code pending', async () => {
    const r = await addBen();
    expect(r.recoveryCode).toMatch(/^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/);
    expect((await login(d, 'ben', 'benpass1')).ok).toBe(true);
    expect((await d.getFirstAsync('SELECT recovery_pending p FROM admins WHERE id = ?', r.adminId)).p).toBe(1);
  });

  test('a username already used, in any letter case, or empty fields are refused and nothing is saved', async () => {
    expect(await createAdmin(d, { ...ben, username: 'ADMIN' })).toEqual({ ok: false, errors: { username: 'Username is already used' } });
    const r = await createAdmin(d, { ...ben, fullName: ' ', password: '123' });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors).toEqual({ fullName: 'Full name is required', password: 'Password must be at least 6 characters' });
    expect(await admins(d)).toBe(1);
  });

  test("resetting another Admin's password replaces their password and Recovery Code", async () => {
    const b = await addBen();
    const r = await resetPassword(d, b.adminId, 'fresh12', 'fresh12');
    if (!r.ok) throw new Error('expected ok');
    expect((await login(d, 'ben', 'benpass1')).ok).toBe(false);
    expect((await login(d, 'ben', 'fresh12')).ok).toBe(true);
    expect((await recoverPassword(d, { username: 'ben', code: b.recoveryCode, password: 'x12345', confirm: 'x12345' })).ok).toBe(false);
    expect((await recoverPassword(d, { username: 'ben', code: r.recoveryCode, password: 'x12345', confirm: 'x12345' })).ok).toBe(true);
    expect(await resetPassword(d, b.adminId, 'abc', 'abc')).toEqual({ ok: false, errors: { password: 'Password must be at least 6 characters' } });
  });

  test('changing your own password needs the current one and keeps your Recovery Code', async () => {
    expect(await changePassword(d, anaId, 'wrong12', 'next123', 'next123')).toEqual({ ok: false, errors: { current: 'Current password is incorrect' } });
    expect((await login(d, 'admin', 'secret1')).ok).toBe(true);
    expect(await changePassword(d, anaId, 'secret1', 'next123', 'next124')).toEqual({ ok: false, errors: { confirm: 'Passwords do not match' } });
    expect(await changePassword(d, anaId, 'secret1', 'next123', 'next123')).toEqual({ ok: true });
    expect((await login(d, 'admin', 'next123')).ok).toBe(true);
    expect((await recoverPassword(d, { username: 'admin', code: anaCode, password: 'x12345', confirm: 'x12345' })).ok).toBe(true);
  });

  test('an archived Admin cannot log in until restored, and the last active Admin cannot be archived', async () => {
    const b = await addBen();
    expect(await setArchived(d, b.adminId, true)).toEqual({ ok: true });
    expect((await login(d, 'ben', 'benpass1')).ok).toBe(false);
    expect(await setArchived(d, anaId, true)).toEqual({ ok: false, error: 'At least one active Admin must remain.' });
    expect((await login(d, 'admin', 'secret1')).ok).toBe(true);
    expect(await setArchived(d, b.adminId, false)).toEqual({ ok: true });
    expect((await login(d, 'ben', 'benpass1')).ok).toBe(true);
  });

  test('Admins are listed by full name with whether each is archived', async () => {
    const b = await addBen();
    await setArchived(d, b.adminId, true);
    expect(await listAdmins(d)).toEqual([
      { id: anaId, fullName: 'Ana Cruz', username: 'admin', archived: false },
      { id: b.adminId, fullName: 'Ben Reyes', username: 'ben', archived: true },
    ]);
  });
});
