import { act, cleanup, userEvent } from '@testing-library/react-native';
import { renderRouter, screen, within } from 'expo-router/testing-library';
import { createFirstAdmin } from '../../src/data/auth';
import { getChecklist, saveEntries, startChecklist, type Late, type Mark } from '../../src/data/checklists';
import type { Db } from '../../src/data/db';
import { migrate, seedIfEmpty } from '../../src/data/schema';
import { openTestDb } from '../support/nodeDb';

jest.mock('expo-crypto', () => ({ getRandomBytes: (n: number) => new Uint8Array(require('crypto').randomBytes(n)) }));
let mockDb: Db;
jest.mock('expo-sqlite', () => ({ openDatabaseAsync: async () => mockDb }));

let user: ReturnType<typeof userEvent.setup>;

async function fill(time: string, marks: Record<string, [Mark | null, Late | null]>, all: Mark | null = null) {
  const hrmo: any = await mockDb.getFirstAsync("SELECT id FROM offices WHERE name = 'HRMO'");
  const r = await startChecklist(mockDb, hrmo.id, '2026-12-07', time);
  if (!r.ok) throw new Error(r.error);
  const c = await getChecklist(mockDb, r.checklistId);
  await saveEntries(mockDb, r.checklistId, 1, c.entries.map((e) => {
    const [mark, late] = marks[e.name] ?? [all, null];
    return { ...e, mark, late };
  }));
}

beforeEach(async () => {
  mockDb = openTestDb();
  await migrate(mockDb);
  await seedIfEmpty(mockDb);
  await createFirstAdmin(mockDb, { fullName: 'Ana Cruz', username: 'admin', password: 'secret1', confirm: 'secret1' });
  // The Admin already wrote the Recovery Code down.
  await mockDb.runAsync('UPDATE admins SET recovery_pending = 0');
  await fill('08:10', {}, 'P');
  await fill('13:00', {
    'JOANNE M. ESTRADA': ['A', null],
    'RELITA M. BARAYA': ['LEAVE', null],
    'SHARMAINE V. BANAO': ['P', 'LATE'],
    'RONIE LOUISE C. BERMUDEZ': ['P', 'UT'],
    'REZABEL M. CAGA': ['TO', null],
    'SHAENA S. CATBAGAN': ['PLS', null],
    'MARIE JOY B. DUGAYSAN': ['OFFSET', null],
  });
  // 2026-12-07 1:10 PM in Manila.
  jest.useFakeTimers({ now: new Date('2026-12-07T05:10:00Z') });
  user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
});
afterEach(async () => {
  await act(async () => {
    jest.runOnlyPendingTimers();
  });
  cleanup();
  jest.useRealTimers();
});

const open = async () => {
  await renderRouter('./src/app', { initialUrl: '/' });
  await screen.findByRole('button', { name: 'Date: Mon, Dec 7 2026' });
};
const button = (name: string | RegExp) => screen.getByRole('button', { name });

test('the Dashboard opens after login on today with totals from the latest Checklist', async () => {
  await open();
  for (const name of ['Present, 2', 'Absent, 1', 'Late/UT, 2', 'TO, 1', 'PLS, 1', 'Leave, 1', 'Offset, 1', 'Unmarked, 3']) expect(button(name)).toBeTruthy();
});

test('each Office card shows its latest time and unmarked count, or "Not checked"', async () => {
  await open();
  expect(screen.getByText('1:00 PM · 3 unmarked')).toBeTruthy();
  expect(within(screen.getByLabelText('MSWDO card')).getByText('Not checked')).toBeTruthy();
});

test('the Employment Status chips change every count', async () => {
  await open();
  await user.press(screen.getByRole('radio', { name: 'Job Order' }));
  expect(await screen.findByRole('button', { name: 'Absent, 0' })).toBeTruthy();
  expect(button('Present, 2')).toBeTruthy();
});

test('the Office filter shows only that Office', async () => {
  await open();
  await user.press(button('Office: All offices'));
  await user.press(screen.getByRole('radio', { name: 'HRMO' }));
  expect(await screen.findByRole('button', { name: 'Office: HRMO' })).toBeTruthy();
  expect(screen.queryByLabelText('MSWDO card')).toBeNull();
  expect(screen.getByLabelText('HRMO card')).toBeTruthy();
});

test('an Office picked in the filter and then archived resets the filter to All offices', async () => {
  await open();
  await user.press(button('Office: All offices'));
  await user.press(screen.getByRole('radio', { name: 'HRMO' }));
  await screen.findByRole('button', { name: 'Office: HRMO' });
  await mockDb.runAsync("UPDATE offices SET archived_at = '2026-12-07' WHERE name = 'HRMO'");
  await user.press(screen.getByLabelText(/^Checklists, tab/));
  await user.press(screen.getByLabelText(/^Dashboard, tab/));
  expect(await screen.findByRole('button', { name: 'Office: All offices' })).toBeTruthy();
  expect(screen.getByLabelText('MSWDO card')).toBeTruthy();
});

test('tapping a total lists the Employees behind it with Office', async () => {
  await open();
  await user.press(button('Absent, 1'));
  expect(await screen.findByText('JOANNE M. ESTRADA')).toBeTruthy();
  expect(screen.getByText('HRMO · PERMANENT')).toBeTruthy();
});

test("tapping an Office's count lists that Office's Employees", async () => {
  await open();
  await user.press(button('HRMO, TO, 1'));
  expect(await screen.findByText('REZABEL M. CAGA')).toBeTruthy();
});

test("tapping a checked Office's name lists all its Employees with their marks", async () => {
  await open();
  expect(screen.queryByRole('button', { name: 'MSWDO, all Employees' })).toBeNull();
  await user.press(button('HRMO, all Employees'));
  expect(await screen.findByText('JOANNE M. ESTRADA')).toBeTruthy();
  expect(screen.getByText('HRMO · PERMANENT · Absent')).toBeTruthy();
  expect(screen.getByText('HRMO · JOB ORDER · Present · Late')).toBeTruthy();
  expect(screen.getAllByText(/ · Unmarked$/)).toHaveLength(3);
});

test('a count of zero shows "No Employees."', async () => {
  await open();
  await user.press(screen.getByRole('radio', { name: 'Job Order' }));
  await user.press(await screen.findByRole('button', { name: 'Absent, 0' }));
  expect(await screen.findByText('No Employees.')).toBeTruthy();
});

test('left open overnight, the Dashboard shows the new day when the Admin comes back to it', async () => {
  await open();
  jest.setSystemTime(new Date('2026-12-08T01:00:00Z'));
  await user.press(screen.getByRole('button', { name: /^Checklists, tab/ }));
  await user.press(screen.getByRole('button', { name: /^Dashboard, tab/ }));
  expect(await screen.findByRole('button', { name: 'Date: Tue, Dec 8 2026' })).toBeTruthy();
  expect(await screen.findByRole('button', { name: 'Present, 0' })).toBeTruthy();
});

test('when loading fails, the error shows and no old counts stay under the new filter', async () => {
  await open();
  jest.spyOn(mockDb, 'getAllAsync').mockRejectedValueOnce(new Error('disk I/O error'));
  await user.press(screen.getByRole('radio', { name: 'Job Order' }));
  expect(await screen.findByText('Could not load the Dashboard.')).toBeTruthy();
  expect(screen.queryByRole('button', { name: /^Present, / })).toBeNull();
});

test('tabs are Dashboard, Checklists, Manage, Account in that order', async () => {
  await open();
  const tabs = screen.getAllByRole('button', { name: /, tab, / }).map((t) => t.props.accessibilityLabel.split(',')[0]);
  expect(tabs).toEqual(['Dashboard', 'Checklists', 'Manage', 'Account']);
});
