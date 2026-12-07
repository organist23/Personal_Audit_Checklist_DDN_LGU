import { act, cleanup, userEvent } from '@testing-library/react-native';
import { renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { confirmRecoveryCode, createFirstAdmin, logout, recoverPassword } from '../../src/data/auth';
import type { Db } from '../../src/data/db';
import { migrate, seedIfEmpty } from '../../src/data/schema';
import { openTestDb } from '../support/nodeDb';

jest.mock('expo-crypto', () => ({ getRandomBytes: (n: number) => new Uint8Array(require('crypto').randomBytes(n)) }));
// expo-sqlite is native: hand the app a real SQLite engine instead.
let mockDb: Db;
jest.mock('expo-sqlite', () => ({ openDatabaseAsync: async () => mockDb }));

const admins = async () => ((await mockDb.getFirstAsync('SELECT COUNT(*) n FROM admins')) as any).n;

let user: ReturnType<typeof userEvent.setup>;
beforeEach(() => {
  mockDb = openTestDb();
  user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
});
// renderRouter switches to fake timers: drain them and unmount so one test's router never leaks into the next.
afterEach(async () => {
  await act(async () => {
    jest.runOnlyPendingTimers();
  });
  cleanup();
  jest.useRealTimers();
});

async function withAdmin() {
  await migrate(mockDb);
  await seedIfEmpty(mockDb);
  const r = await createFirstAdmin(mockDb, { fullName: 'Ana Cruz', username: 'admin', password: 'secret1', confirm: 'secret1' });
  if (!r.ok) throw new Error('expected ok');
  await confirmRecoveryCode(mockDb, r.adminId);
  await logout(mockDb);
  return r.recoveryCode;
}
const CODE = /^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/;

async function fillAdminForm(password = 'secret1', confirm = password) {
  await user.type(screen.getByLabelText('Full name'), 'Ana Cruz');
  await user.type(screen.getByLabelText('Username'), 'admin');
  await user.type(screen.getByLabelText('Password'), password);
  await user.type(screen.getByLabelText('Confirm password'), confirm);
}

test('first launch shows only Create first Admin', async () => {
  await renderRouter('./src/app');
  expect(await screen.findByText('Create first Admin')).toBeTruthy();
  expect(screen.queryByText('Log in')).toBeNull();
});

test('field errors show under the field and nothing is saved', async () => {
  await renderRouter('./src/app');
  await screen.findByText('Create first Admin');
  await fillAdminForm('12345');
  await user.press(screen.getByRole('button', { name: 'Save' }));
  expect(await screen.findByText('Password must be at least 6 characters')).toBeTruthy();
  expect(await admins()).toBe(0);
});

test('Save tapped twice creates one Admin', async () => {
  await renderRouter('./src/app');
  await screen.findByText('Create first Admin');
  await fillAdminForm();
  const save = screen.getByRole('button', { name: 'Save' });
  await user.press(save);
  await user.press(save);
  await screen.findByText('Your Recovery Code');
  expect(await admins()).toBe(1);
});

test('after saving, the Recovery Code is shown once and "I wrote it down" opens the Dashboard', async () => {
  await renderRouter('./src/app');
  await screen.findByText('Create first Admin');
  await fillAdminForm();
  await user.press(screen.getByRole('button', { name: 'Save' }));
  expect(await screen.findByText(/^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/)).toBeTruthy();
  await user.press(screen.getByRole('button', { name: 'I wrote it down' }));
  expect(await screen.findByRole('button', { name: /^Date: / })).toBeTruthy();
  expect(screen.getByRole('button', { name: /^Present, \d+$/ })).toBeTruthy();
  expect(screen.queryByText('Your Recovery Code')).toBeNull();
});

test('with an Admin and no session, Login shows and Create first Admin is unreachable', async () => {
  await withAdmin();
  await renderRouter('./src/app', { initialUrl: '/create-admin' });
  expect(await screen.findByRole('button', { name: 'Log in' })).toBeTruthy();
  expect(screen.queryByText('Create first Admin')).toBeNull();
  expect(screen.getByText('© 2026 Keiphil Guimba')).toBeTruthy();
});

test('wrong login shows "Incorrect username or password"', async () => {
  await withAdmin();
  await renderRouter('./src/app');
  await screen.findByRole('button', { name: 'Log in' });
  await user.type(screen.getByLabelText('Username'), 'admin');
  await user.type(screen.getByLabelText('Password'), 'wrong!!');
  await user.press(screen.getByRole('button', { name: 'Log in' }));
  expect(await screen.findByText('Incorrect username or password')).toBeTruthy();
});

test('correct login opens the Dashboard, Logout on Account returns to Login and the tabs are unreachable', async () => {
  await withAdmin();
  await renderRouter('./src/app');
  await screen.findByRole('button', { name: 'Log in' });
  await user.type(screen.getByLabelText('Username'), 'ADMIN');
  await user.type(screen.getByLabelText('Password'), 'secret1');
  await user.press(screen.getByRole('button', { name: 'Log in' }));
  await screen.findByRole('button', { name: /^Date: / });
  await user.press(screen.getByLabelText(/^Account, tab/));
  await user.press(await screen.findByRole('button', { name: 'Log out' }));
  expect(await screen.findByRole('button', { name: 'Log in' })).toBeTruthy();
  await waitFor(async () => expect(await mockDb.getFirstAsync('SELECT * FROM session')).toBeNull());
});

test('if the data cannot be opened, the app says so instead of loading forever', async () => {
  mockDb = { ...openTestDb(), execAsync: async () => { throw new Error('disk I/O error'); } } as Db;
  await renderRouter('./src/app', { initialUrl: '/' });
  expect(await screen.findByText(/Could not open the app's data/)).toBeTruthy();
});

const failOn = (method: keyof Db, sql: RegExp) => {
  const real = (mockDb as any)[method].bind(mockDb);
  (mockDb as any)[method] = (q: any, ...a: any[]) =>
    typeof q === 'string' && sql.test(q) ? Promise.reject(new Error('database is locked')) : real(q, ...a);
};

test('a storage error on Create first Admin shows "Could not save. Try again."', async () => {
  await renderRouter('./src/app');
  await screen.findByText('Create first Admin');
  await fillAdminForm();
  mockDb.withTransactionAsync = () => Promise.reject(new Error('database is locked'));
  await user.press(screen.getByRole('button', { name: 'Save' }));
  expect(await screen.findByText('Could not save. Try again.')).toBeTruthy();
});

test('a storage error on Log in shows "Could not log in. Try again."', async () => {
  await withAdmin();
  await renderRouter('./src/app');
  await screen.findByRole('button', { name: 'Log in' });
  failOn('getFirstAsync', /password_hash/);
  await user.type(screen.getByLabelText('Username'), 'admin');
  await user.type(screen.getByLabelText('Password'), 'secret1');
  await user.press(screen.getByRole('button', { name: 'Log in' }));
  expect(await screen.findByText('Could not log in. Try again.')).toBeTruthy();
});

test('a storage error on Log out shows "Could not log out. Try again." and the button works again', async () => {
  await withAdmin();
  await mockDb.runAsync('INSERT INTO session (id, admin_id) VALUES (1, 1)');
  await renderRouter('./src/app', { initialUrl: '/account' });
  const button = await screen.findByRole('button', { name: 'Log out' });
  failOn('runAsync', /DELETE FROM session/);
  await user.press(button);
  expect(await screen.findByText('Could not log out. Try again.')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Log out' }).props.accessibilityState?.busy).not.toBe(true);
});

test('if the app was killed on the Recovery Code screen, the next launch shows a new code and the old one stops working', async () => {
  await migrate(mockDb);
  await seedIfEmpty(mockDb);
  // State a kill leaves: the Admin is logged in, the code's hash is stored and still pending, nothing in memory.
  const r = await createFirstAdmin(mockDb, { fullName: 'Ana Cruz', username: 'admin', password: 'secret1', confirm: 'secret1' });
  if (!r.ok) throw new Error('expected ok');
  await renderRouter('./src/app');
  expect(await screen.findByText('Your Recovery Code')).toBeTruthy();
  expect(screen.getByText(CODE).props.children).not.toBe(r.recoveryCode);
  expect((await recoverPassword(mockDb, { username: 'admin', code: r.recoveryCode, password: 'xyz123', confirm: 'xyz123' })).ok).toBe(false);
  await user.press(screen.getByRole('button', { name: 'I wrote it down' }));
  expect(await screen.findByRole('button', { name: /^Date: / })).toBeTruthy();
  expect(await mockDb.getFirstAsync('SELECT recovery_pending p FROM admins')).toEqual({ p: 0 });
});
