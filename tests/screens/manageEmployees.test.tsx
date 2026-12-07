import { act, cleanup, userEvent } from '@testing-library/react-native';
import { renderRouter, screen, within } from 'expo-router/testing-library';
import { Alert } from 'react-native';
import { confirmRecoveryCode, createFirstAdmin } from '../../src/data/auth';
import { startChecklist } from '../../src/data/checklists';
import type { Db } from '../../src/data/db';
import { setEmployeeArchived } from '../../src/data/manage';
import { migrate, seedIfEmpty } from '../../src/data/schema';
import { openTestDb } from '../support/nodeDb';

jest.mock('expo-crypto', () => ({ getRandomBytes: (n: number) => new Uint8Array(require('crypto').randomBytes(n)) }));
let mockDb: Db;
jest.mock('expo-sqlite', () => ({ openDatabaseAsync: async () => mockDb }));

const JOANNE = 'JOANNE M. ESTRADA';
let user: ReturnType<typeof userEvent.setup>;
let alert: jest.SpyInstance;

beforeEach(async () => {
  mockDb = openTestDb();
  await migrate(mockDb);
  await seedIfEmpty(mockDb);
  const r = await createFirstAdmin(mockDb, { fullName: 'Ana Cruz', username: 'admin', password: 'secret1', confirm: 'secret1' });
  if (!r.ok) throw new Error('expected ok');
  await confirmRecoveryCode(mockDb, r.adminId);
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
const pick = async (filter: RegExp, option: string) => {
  await user.press(await screen.findByRole('button', { name: filter }));
  await user.press(await screen.findByRole('radio', { name: option }));
};
const card = (name: string) => within(screen.getByTestId(`employee-${name}`));
const answer = async (text: string) => {
  const buttons = alert.mock.calls.at(-1)[2] as { text: string; onPress?: () => void }[];
  await act(async () => buttons.find((b) => b.text === text)?.onPress?.());
};
const joanne = async () => (await mockDb.getFirstAsync<{ id: number; office: string; archived: number }>(
  `SELECT e.id, o.name AS office, e.archived_at IS NOT NULL AS archived FROM employees e JOIN offices o ON o.id = e.office_id
   WHERE e.last = 'ESTRADA' AND e.first = 'JOANNE'`,
))!;
async function open(view: 'Active' | 'Archived' = 'Active') {
  await renderRouter('./src/app', { initialUrl: '/manage' });
  await press('Employees');
  if (view === 'Archived') await press('Archived');
}

test('Search name finds an Employee by part of the name, in any case', async () => {
  await open();
  await user.type(await screen.findByLabelText('Search name'), 'estrada');
  expect(await screen.findByTestId(`employee-${JOANNE}`)).toBeTruthy();
  // The seed has four ESTRADAs, in HRMO, MTO, GSO and MENRO.
  const found = screen.getAllByTestId(/^employee-/).map((c) => c.props.testID.slice('employee-'.length));
  expect(found.sort()).toEqual(['JELOME G. ESTRADA', 'JOANNE M. ESTRADA', 'MELVIN V. ESTRADA', 'ROANNE S. ESTRADA']);
});

test('the Office filter lists only that Office\'s Employees', async () => {
  await open();
  await pick(/^Office: All/, 'MSWDO');
  await screen.findByRole('button', { name: /^Office: MSWDO/ });
  const lines = screen.getAllByTestId(/^employee-/).map((c) => within(c).getByText(/ · /).props.children as string);
  expect(lines.length).toBeGreaterThan(0);
  expect(lines.every((l) => l.startsWith('MSWDO · '))).toBe(true);
});

test('+ New Employee with every field empty shows the four required-field errors', async () => {
  await open();
  await press('+ New Employee');
  await press('Save');
  for (const e of ['Last name is required', 'First name is required', 'Office is required', 'Employment Status is required'])
    expect(await screen.findByText(e)).toBeTruthy();
});

test('Save tapped twice adds one Employee and says "Employee added"', async () => {
  await open();
  await press('+ New Employee');
  await user.type(await screen.findByLabelText('Last name'), 'Lim');
  await user.type(screen.getByLabelText('First name'), 'Dan');
  await pick(/^Office: Choose/, 'HRMO');
  await pick(/^Employment Status: Choose/, 'CASUAL');
  // Hold the first save open so the second tap lands while it is still running.
  let release!: () => void;
  const gate = new Promise<void>((r) => (release = r));
  const tx = mockDb.withTransactionAsync.bind(mockDb);
  mockDb.withTransactionAsync = async (task) => {
    await gate;
    return tx(task);
  };
  const save = screen.getByRole('button', { name: 'Save' });
  await user.press(save);
  await user.press(save);
  await act(async () => release());
  expect(alert).toHaveBeenCalledWith('Employee added');
  expect(alert).toHaveBeenCalledTimes(1);
  expect(await mockDb.getFirstAsync("SELECT COUNT(*) AS n FROM employees WHERE last = 'Lim'")).toEqual({ n: 1 });
});

test('Edit transfers an Employee to another Office and says "Employee saved"', async () => {
  await open();
  await user.type(await screen.findByLabelText('Search name'), 'estrada');
  await user.press(card(JOANNE).getByRole('button', { name: 'Edit' }));
  expect((await screen.findByLabelText('Last name')).props.value).toBe('ESTRADA');
  await pick(/^Office: HRMO/, 'MSWDO');
  await press('Save');
  expect(alert).toHaveBeenCalledWith('Employee saved');
  expect((await joanne()).office).toBe('MSWDO');
});

test('Archive asks first, Cancel changes nothing, Archive moves the Employee to Archived', async () => {
  await open();
  await user.type(await screen.findByLabelText('Search name'), 'estrada');
  await user.press(card(JOANNE).getByRole('button', { name: 'Archive' }));
  expect(alert).toHaveBeenCalledWith(`Archive ${JOANNE}?`, 'They are left off new Checklists. Past Checklists keep them.', expect.any(Array));
  await answer('Cancel');
  expect((await joanne()).archived).toBe(0);
  await user.press(card(JOANNE).getByRole('button', { name: 'Archive' }));
  await answer('Archive');
  await press('Archived');
  expect(await screen.findByTestId(`employee-${JOANNE}`)).toBeTruthy();
  expect((await joanne()).archived).toBe(1);
});

test('Delete permanently on an Employee on a past Checklist explains why and opens no dialog', async () => {
  const hrmo = (await mockDb.getFirstAsync<{ id: number }>("SELECT id FROM offices WHERE name = 'HRMO'"))!.id;
  await startChecklist(mockDb, hrmo, '2026-12-07', '08:00');
  await setEmployeeArchived(mockDb, (await joanne()).id, true);
  await open('Archived');
  await user.press(card(JOANNE).getByRole('button', { name: 'Delete permanently' }));
  expect(await screen.findByText('This Employee is on past Checklists. Archive them instead.')).toBeTruthy();
  expect(screen.queryByLabelText('Type ESTRADA to confirm')).toBeNull();
});

test('Delete permanently on an Employee on no Checklist needs the typed last name', async () => {
  await setEmployeeArchived(mockDb, (await joanne()).id, true);
  await open('Archived');
  await user.press(card(JOANNE).getByRole('button', { name: 'Delete permanently' }));
  await user.type(await screen.findByLabelText('Type ESTRADA to confirm'), 'estrada');
  await press('Delete');
  expect(await screen.findByText('No archived Employees.')).toBeTruthy();
  expect(await mockDb.getFirstAsync("SELECT 1 FROM employees WHERE last = 'ESTRADA' AND first = 'JOANNE'")).toBeNull();
});

test('Edit for an Employee that cannot be found says so and cannot save a new one', async () => {
  const before = await mockDb.getFirstAsync('SELECT COUNT(*) AS n FROM employees');
  await renderRouter('./src/app', { initialUrl: '/manage/employee?id=99999' });
  expect(await screen.findByText('Could not find this Employee.')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Save' }).props.accessibilityState.disabled).toBe(true);
  expect(await mockDb.getFirstAsync('SELECT COUNT(*) AS n FROM employees')).toEqual(before);
});
