import { act, cleanup, userEvent } from '@testing-library/react-native';
import { renderRouter, screen } from 'expo-router/testing-library';
import { confirmRecoveryCode, createFirstAdmin, logout, recoverPassword } from '../../src/data/auth';
import type { Db } from '../../src/data/db';
import { migrate, seedIfEmpty } from '../../src/data/schema';
import { openTestDb } from '../support/nodeDb';

jest.mock('expo-crypto', () => ({ getRandomBytes: (n: number) => new Uint8Array(require('crypto').randomBytes(n)) }));
let mockDb: Db;
jest.mock('expo-sqlite', () => ({ openDatabaseAsync: async () => mockDb }));

const CODE = /^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/;
let user: ReturnType<typeof userEvent.setup>;
let code: string;

beforeEach(async () => {
  mockDb = openTestDb();
  await migrate(mockDb);
  await seedIfEmpty(mockDb);
  const r = await createFirstAdmin(mockDb, { fullName: 'Ana Cruz', username: 'admin', password: 'secret1', confirm: 'secret1' });
  if (!r.ok) throw new Error('expected ok');
  code = r.recoveryCode;
  await confirmRecoveryCode(mockDb, r.adminId);
  await logout(mockDb);
  user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
});
afterEach(async () => {
  await act(async () => {
    jest.runOnlyPendingTimers();
  });
  cleanup();
  jest.useRealTimers();
});

const press = async (name: string) => user.press(await screen.findByRole('button', { name }));
async function recover(withCode: string, password = 'newpass1') {
  await renderRouter('./src/app');
  await press('Forgot password?');
  await user.type(await screen.findByLabelText('Username'), 'admin');
  await user.type(screen.getByLabelText('Recovery Code'), withCode);
  await user.type(screen.getByLabelText('New password'), password);
  await user.type(screen.getByLabelText('Confirm new password'), password);
  await press('Set new password');
}
async function logIn(password: string) {
  await user.type(await screen.findByLabelText('Username'), 'admin');
  await user.type(screen.getByLabelText('Password'), password);
  await press('Log in');
}

test('a wrong Recovery Code says "Username or Recovery Code is incorrect"', async () => {
  await recover('AAAA-AAAA-AAAA');
  expect(await screen.findByText('Username or Recovery Code is incorrect')).toBeTruthy();
});

test('the right code shows a new Recovery Code once, then Log in works with the new password', async () => {
  await recover(code);
  expect(await screen.findByText('Your new Recovery Code')).toBeTruthy();
  expect(screen.getByText(CODE).props.children).not.toBe(code);
  await press('I wrote it down');
  await logIn('newpass1');
  expect(await screen.findByRole('button', { name: /^Date: / })).toBeTruthy();
  expect(screen.queryByText(/Recovery Code/)).toBeNull();
});

test('if the app was killed before "I wrote it down", the next login shows another new code', async () => {
  // State a kill leaves: the new password and the new code's hash are stored, the code still pending.
  const r = await recoverPassword(mockDb, { username: 'admin', code, password: 'newpass1', confirm: 'newpass1' });
  if (!r.ok) throw new Error('expected ok');
  await renderRouter('./src/app');
  await logIn('newpass1');
  expect(await screen.findByText('Your Recovery Code')).toBeTruthy();
  expect(screen.getByText(CODE).props.children).not.toBe(r.recoveryCode);
});
