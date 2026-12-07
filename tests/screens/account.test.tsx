import { act, cleanup, userEvent } from '@testing-library/react-native';
import { renderRouter, screen, within } from 'expo-router/testing-library';
import { Alert } from 'react-native';
import { startChecklist } from '../../src/data/checklists';
import { confirmRecoveryCode, createAdmin, createFirstAdmin, login, setArchived } from '../../src/data/auth';
import type { Db } from '../../src/data/db';
import { migrate, seedIfEmpty } from '../../src/data/schema';
import { openTestDb } from '../support/nodeDb';

jest.mock('expo-crypto', () => ({ getRandomBytes: (n: number) => new Uint8Array(require('crypto').randomBytes(n)) }));
let mockDb: Db;
jest.mock('expo-sqlite', () => ({ openDatabaseAsync: async () => mockDb }));

let user: ReturnType<typeof userEvent.setup>;
let alert: jest.SpyInstance;

async function addAdmin(fullName: string, username: string, password: string) {
  const r = await createAdmin(mockDb, { fullName, username, password, confirm: password });
  if (!r.ok) throw new Error('expected ok');
  await confirmRecoveryCode(mockDb, r.adminId);
  return r.adminId;
}

beforeEach(async () => {
  mockDb = openTestDb();
  await migrate(mockDb);
  await seedIfEmpty(mockDb);
  const r = await createFirstAdmin(mockDb, { fullName: 'Ana Cruz', username: 'admin', password: 'secret1', confirm: 'secret1' });
  if (!r.ok) throw new Error('expected ok');
  await confirmRecoveryCode(mockDb, r.adminId);
  await addAdmin('Ben Reyes', 'ben', 'benpass1');
  await setArchived(mockDb, await addAdmin('Carla Diaz', 'carla', 'carlapass'), true);
  alert = jest.spyOn(Alert, 'alert');
  user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
});
afterEach(async () => {
  await act(async () => {
    jest.runOnlyPendingTimers();
  });
  cleanup();
  alert.mockRestore();
  jest.useRealTimers();
});

const press = async (name: string) => user.press(await screen.findByRole('button', { name }));
const card = (username: string) => within(screen.getByTestId(`admin-${username}`));
const openAccount = async () => {
  await renderRouter('./src/app', { initialUrl: '/account' });
  await screen.findByTestId('admin-ben');
};
// The last Alert's button with this text, as if the Admin tapped it.
const answer = async (text: string) => {
  const buttons = alert.mock.calls.at(-1)[2] as { text: string; onPress?: () => void }[];
  await act(async () => buttons.find((b) => b.text === text)?.onPress?.());
};
const secrets = (username: string) => mockDb.getFirstAsync('SELECT password_hash, recovery_hash, archived_at FROM admins WHERE username = ?', username);
const canLogIn = async (username: string, password: string) => (await login(mockDb, username, password)).ok;

test('Account shows your card and every other Admin, archived ones tagged', async () => {
  await openAccount();
  expect(screen.getByText('Ana Cruz')).toBeTruthy();
  expect(screen.getByText('Username: admin')).toBeTruthy();
  expect(card('ben').getByText('Ben Reyes')).toBeTruthy();
  expect(card('ben').queryByText('Archived')).toBeNull();
  expect(card('ben').getByRole('button', { name: 'Archive' })).toBeTruthy();
  expect(card('carla').getByText('Archived')).toBeTruthy();
  expect(card('carla').getByRole('button', { name: 'Restore' })).toBeTruthy();
});

test('your own card has no Archive button', async () => {
  await openAccount();
  expect(screen.queryByTestId('admin-admin')).toBeNull();
  expect(screen.getAllByRole('button', { name: 'Archive' })).toHaveLength(1);
});

async function newAdmin(fullName: string, username: string) {
  await openAccount();
  await press('+ New Admin');
  await user.type(await screen.findByLabelText('Full name'), fullName);
  await user.type(screen.getByLabelText('Username'), username);
  await user.type(screen.getByLabelText('Password'), 'danpass1');
  await user.type(screen.getByLabelText('Confirm password'), 'danpass1');
  await press('Save');
}

test('New Admin with a used username in any letter case says "Username is already used"', async () => {
  await newAdmin('Dan Lim', 'BEN');
  expect(await screen.findByText('Username is already used')).toBeTruthy();
});

test('a new Admin gets a Recovery Code for them, then Account lists them', async () => {
  await newAdmin('Dan Lim', 'dan');
  expect(await screen.findByText('Recovery Code for Dan Lim')).toBeTruthy();
  await press('I wrote it down');
  expect(await screen.findByTestId('admin-dan')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Log out' })).toBeTruthy();
  expect(await canLogIn('dan', 'danpass1')).toBe(true);
});

async function resetBen() {
  await openAccount();
  await user.press(card('ben').getByRole('button', { name: 'Reset password' }));
  expect(await screen.findByText('Set a new password for Ben Reyes.')).toBeTruthy();
  await user.type(screen.getByLabelText('New password'), 'newben1');
  await user.type(screen.getByLabelText('Confirm new password'), 'newben1');
  await press('Save');
  expect(alert).toHaveBeenCalledWith(
    'Reset the password of Ben Reyes?',
    'Their old password and Recovery Code stop working.',
    expect.any(Array),
  );
}

test('Cancel on Reset password changes nothing', async () => {
  const before = await secrets('ben');
  await resetBen();
  await answer('Cancel');
  expect(await secrets('ben')).toEqual(before);
});

test('Reset password shows a new Recovery Code for that Admin and the new password works', async () => {
  await resetBen();
  await answer('Reset');
  expect(await screen.findByText('Recovery Code for Ben Reyes')).toBeTruthy();
  await press('I wrote it down');
  expect(await screen.findByTestId('admin-ben')).toBeTruthy();
  expect(await canLogIn('ben', 'benpass1')).toBe(false);
  expect(await canLogIn('ben', 'newben1')).toBe(true);
});

async function changePassword(current: string) {
  await openAccount();
  await press('Change password');
  await user.type(await screen.findByLabelText('Current password'), current);
  await user.type(screen.getByLabelText('New password'), 'secret2');
  await user.type(screen.getByLabelText('Confirm new password'), 'secret2');
  await press('Save');
}

test('Change password with a wrong current password says "Current password is incorrect"', async () => {
  await changePassword('wrong1');
  expect(await screen.findByText('Current password is incorrect')).toBeTruthy();
  expect(await canLogIn('admin', 'secret1')).toBe(true);
});

test('Change password with the right current password says "Password changed" and returns to Account', async () => {
  await changePassword('secret1');
  expect(alert).toHaveBeenCalledWith('Password changed');
  expect(await screen.findByTestId('admin-ben')).toBeTruthy();
  expect(await canLogIn('admin', 'secret2')).toBe(true);
});

test('Archive asks first, Cancel changes nothing, Archive stops that Admin logging in', async () => {
  await openAccount();
  await user.press(card('ben').getByRole('button', { name: 'Archive' }));
  expect(alert).toHaveBeenCalledWith(
    'Archive Ben Reyes?',
    'They can no longer log in. Their name stays on past Checklists.',
    expect.any(Array),
  );
  await answer('Cancel');
  expect((await secrets('ben')) as any).toMatchObject({ archived_at: null });
  await user.press(card('ben').getByRole('button', { name: 'Archive' }));
  await answer('Archive');
  expect(await card('ben').findByText('Archived')).toBeTruthy();
  expect(await canLogIn('ben', 'benpass1')).toBe(false);
});

test('Restore asks first, Cancel changes nothing, Restore lets that Admin log in again', async () => {
  await openAccount();
  await user.press(card('carla').getByRole('button', { name: 'Restore' }));
  expect(alert).toHaveBeenCalledWith('Restore Carla Diaz?', 'They can log in again.', expect.any(Array));
  await answer('Cancel');
  expect(await canLogIn('carla', 'carlapass')).toBe(false);
  await user.press(card('carla').getByRole('button', { name: 'Restore' }));
  await answer('Restore');
  expect(await card('carla').findByRole('button', { name: 'Archive' })).toBeTruthy();
  expect(await canLogIn('carla', 'carlapass')).toBe(true);
});

describe('with unsaved marks on a Checklist', () => {
  // Showing another Admin's Recovery Code closes the tabs, and the Checklist with them.
  async function markThenOpenAccount() {
    const o: any = await mockDb.getFirstAsync("SELECT id FROM offices WHERE name = 'HRMO'");
    const r = await startChecklist(mockDb, o.id, '2026-12-07', '08:10');
    if (!r.ok) throw new Error(r.error);
    await renderRouter('./src/app', { initialUrl: `/checklists/${r.checklistId}` });
    await user.press(await screen.findByRole('button', { name: 'Present ✓, JOANNE M. ESTRADA' }));
    await user.press(screen.getByLabelText(/^Account, tab/));
    await screen.findByTestId('admin-ben');
  }

  test('New Admin asks "Discard changes?" and Cancel creates no Admin', async () => {
    await markThenOpenAccount();
    await press('+ New Admin');
    await user.type(await screen.findByLabelText('Full name'), 'Dan Lim');
    await user.type(screen.getByLabelText('Username'), 'dan');
    await user.type(screen.getByLabelText('Password'), 'danpass1');
    await user.type(screen.getByLabelText('Confirm password'), 'danpass1');
    await press('Save');
    expect(alert).toHaveBeenCalledWith('Discard changes?', 'Marks you have not saved will be lost.', expect.any(Array));
    await answer('Cancel');
    expect(await mockDb.getFirstAsync("SELECT 1 FROM admins WHERE username = 'dan'")).toBeNull();
  });

  test('Reset password warns that unsaved marks will be lost', async () => {
    await markThenOpenAccount();
    await user.press(card('ben').getByRole('button', { name: 'Reset password' }));
    await user.type(await screen.findByLabelText('New password'), 'newben1');
    await user.type(screen.getByLabelText('Confirm new password'), 'newben1');
    await press('Save');
    expect(alert).toHaveBeenCalledWith(
      'Reset the password of Ben Reyes?',
      'Their old password and Recovery Code stop working. Marks you have not saved will be lost.',
      expect.any(Array),
    );
  });
});
