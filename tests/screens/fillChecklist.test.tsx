import { act, cleanup, userEvent, within } from '@testing-library/react-native';
import { router } from 'expo-router';
import { renderRouter, screen } from 'expo-router/testing-library';
import { Alert } from 'react-native';
import { createFirstAdmin } from '../../src/data/auth';
import { getChecklist, saveEntries, startChecklist } from '../../src/data/checklists';
import type { Db } from '../../src/data/db';
import { migrate, seedIfEmpty } from '../../src/data/schema';
import { openTestDb } from '../support/nodeDb';

jest.mock('expo-crypto', () => ({ getRandomBytes: (n: number) => new Uint8Array(require('crypto').randomBytes(n)) }));
let mockDb: Db;
jest.mock('expo-sqlite', () => ({ openDatabaseAsync: async () => mockDb }));

const JOANNE = 'JOANNE M. ESTRADA';
const RELITA = 'RELITA M. BARAYA';
let user: ReturnType<typeof userEvent.setup>;
let checklistId: number;
let adminId: number;

beforeEach(async () => {
  mockDb = openTestDb();
  await migrate(mockDb);
  await seedIfEmpty(mockDb);
  const a = await createFirstAdmin(mockDb, { fullName: 'Ana Cruz', username: 'admin', password: 'secret1', confirm: 'secret1' });
  // The Admin already wrote the Recovery Code down.
  await mockDb.runAsync('UPDATE admins SET recovery_pending = 0');
  if (a.ok) adminId = a.adminId;
  const hrmo: any = await mockDb.getFirstAsync("SELECT id FROM offices WHERE name = 'HRMO'");
  const r = await startChecklist(mockDb, hrmo.id, '2026-12-07', '08:10');
  if (r.ok) checklistId = r.checklistId;
  user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
});
afterEach(async () => {
  await act(async () => {
    jest.runOnlyPendingTimers();
  });
  cleanup();
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const open = async () => {
  await renderRouter('./src/app', { initialUrl: `/checklists/${checklistId}` });
  await screen.findByText('LGU/Office: HRMO');
};
const btn = (label: string, name: string) => screen.getByRole('button', { name: `${label}, ${name}` });
const selected = (label: string, name: string) => btn(label, name).props.accessibilityState?.selected === true;
const disabled = (label: string, name: string) => btn(label, name).props.accessibilityState?.disabled === true;
const entryOf = async (name: string) => (await getChecklist(mockDb, checklistId)).entries.find((e) => e.name === name)!;

test('the compact header shows Office, then date, time, and marked count on one line', async () => {
  await open();
  expect(screen.getByText('December 7, 2026 · 8:10 AM · 0 of 10 marked')).toBeTruthy();
  expect(within(screen.getByRole('button', { name: 'Change date or time' })).getByText('Change', { exact: true })).toBeTruthy();
  await user.press(btn('Present ✓', JOANNE));
  expect(screen.getByText('December 7, 2026 · 8:10 AM · 1 of 10 marked')).toBeTruthy();
});

test('each Entry shows the sheet columns in order', async () => {
  await open();
  for (const label of ['Time In', 'Time Out', 'Present ✓', 'Absent ✗', 'TO', 'PLS', 'Leave', 'Offset', '—', 'Late', 'UT']) {
    expect(btn(label, JOANNE)).toBeTruthy();
  }
  expect(screen.getByLabelText(`Remarks, ${JOANNE}`)).toBeTruthy();
});

test('mark buttons show short bold labels with no box or tick symbols, chosen or not', async () => {
  await open();
  await user.press(btn('Present ✓', JOANNE));
  const shown = { 'Present ✓': 'P', 'Absent ✗': 'A', TO: 'TO', PLS: 'PLS', Leave: 'L', Offset: 'Off' };
  for (const [label, text] of Object.entries(shown)) {
    expect(within(btn(label, JOANNE)).getByText(text, { exact: true })).toBeTruthy();
  }
});

test('choosing a mark selects only that mark and tapping it again clears it', async () => {
  await open();
  await user.press(btn('Present ✓', JOANNE));
  expect(selected('Present ✓', JOANNE)).toBe(true);
  await user.press(btn('Absent ✗', JOANNE));
  expect(selected('Present ✓', JOANNE)).toBe(false);
  expect(selected('Absent ✗', JOANNE)).toBe(true);
  await user.press(btn('Absent ✗', JOANNE));
  expect(selected('Absent ✗', JOANNE)).toBe(false);
});

test('Late / Undertime is disabled unless the mark is Present, and changing the mark clears it', async () => {
  await open();
  expect(disabled('Late', JOANNE)).toBe(true);
  await user.press(btn('Present ✓', JOANNE));
  await user.press(btn('Late', JOANNE));
  expect(selected('Late', JOANNE)).toBe(true);
  await user.press(btn('TO', JOANNE));
  expect(selected('Late', JOANNE)).toBe(false);
  expect(disabled('Late', JOANNE)).toBe(true);
});

test('Mark all unmarked Present marks only Entries with no mark', async () => {
  await saveEntries(mockDb, checklistId, adminId, [{ ...(await entryOf(RELITA)), mark: 'TO' }]);
  await open();
  await user.press(screen.getByRole('button', { name: 'Mark all unmarked Present ✓' }));
  expect(selected('Present ✓', JOANNE)).toBe(true);
  expect(selected('TO', RELITA)).toBe(true);
  expect(screen.getByText('December 7, 2026 · 8:10 AM · 10 of 10 marked')).toBeTruthy();
});

test('search and Unmarked only filter the Entry list', async () => {
  await saveEntries(mockDb, checklistId, adminId, [{ ...(await entryOf(JOANNE)), mark: 'P' }]);
  await open();
  await user.type(screen.getByLabelText('Search name'), 'banao');
  expect(screen.getByText('SHARMAINE V. BANAO')).toBeTruthy();
  expect(screen.queryByText(RELITA)).toBeNull();
  await user.clear(screen.getByLabelText('Search name'));
  await user.press(screen.getByRole('switch', { name: 'Unmarked only' }));
  expect(screen.queryByText(JOANNE)).toBeNull();
  expect(screen.getByText(RELITA)).toBeTruthy();
});

test('Save stores Entries and shows a success message', async () => {
  await open();
  await user.press(btn('Present ✓', JOANNE));
  await user.press(btn('Late', JOANNE));
  await user.press(btn('Leave', RELITA));
  await user.type(screen.getByLabelText(`Remarks, ${RELITA}`), 'Sick leave, 2 days');
  await user.press(screen.getByRole('button', { name: 'Save' }));
  expect(await screen.findByText('Saved')).toBeTruthy();
  expect(await entryOf(JOANNE)).toMatchObject({ mark: 'P', late: 'LATE' });
  expect(await entryOf(RELITA)).toMatchObject({ mark: 'LEAVE', remarks: 'Sick leave, 2 days' });
});

test('Time Out earlier than Time In shows the error on that Entry and nothing saves', async () => {
  const j = await entryOf(JOANNE);
  await mockDb.runAsync("UPDATE entries SET time_in = '13:00', time_out = '08:00' WHERE id = ?", j.id);
  await open();
  await user.press(btn('Present ✓', RELITA));
  await user.press(screen.getByRole('button', { name: 'Save' }));
  expect(await screen.findByText('Time Out is earlier than Time In')).toBeTruthy();
  expect((await entryOf(RELITA)).mark).toBeNull();
});

test('leaving with unsaved changes asks "Discard changes?" and Cancel keeps the changes', async () => {
  const alert = jest.spyOn(Alert, 'alert');
  await renderRouter('./src/app', { initialUrl: '/checklists' });
  await act(async () => router.push(`/checklists/${checklistId}`));
  await screen.findByText('LGU/Office: HRMO');
  await user.press(btn('Present ✓', JOANNE));
  await act(async () => router.back());
  expect(alert).toHaveBeenCalledWith('Discard changes?', expect.any(String), expect.any(Array));
  const buttons = alert.mock.calls[0][2] as { text: string; onPress?: () => void }[];
  await act(async () => buttons.find((b) => b.text === 'Cancel')?.onPress?.());
  expect(screen.getByText('LGU/Office: HRMO')).toBeTruthy();
  expect(selected('Present ✓', JOANNE)).toBe(true);
});

test('a mark changed while Save is running stays unsaved and still asks "Discard changes?"', async () => {
  const alert = jest.spyOn(Alert, 'alert');
  await renderRouter('./src/app', { initialUrl: '/checklists' });
  await act(async () => router.push(`/checklists/${checklistId}`));
  await screen.findByText('LGU/Office: HRMO');
  let release!: () => void;
  const gate = new Promise<void>((r) => (release = r));
  const tx = mockDb.withTransactionAsync.bind(mockDb);
  mockDb.withTransactionAsync = async (task) => { await gate; return tx(task); };
  await user.press(btn('Present ✓', JOANNE));
  await user.press(screen.getByRole('button', { name: 'Save' }));
  await user.press(btn('Absent ✗', RELITA));
  await act(async () => release());
  expect(await screen.findByText('Saved')).toBeTruthy();
  expect((await entryOf(RELITA)).mark).toBeNull();
  await act(async () => router.back());
  expect(alert).toHaveBeenCalledWith('Discard changes?', expect.any(String), expect.any(Array));
});

test('a Checklist that does not exist shows a message instead of loading forever', async () => {
  await renderRouter('./src/app', { initialUrl: '/checklists/999' });
  expect(await screen.findByText('Could not open this Checklist.')).toBeTruthy();
});

test('an Entry with an error stays visible after Save even when the filter would hide it', async () => {
  const j = await entryOf(JOANNE);
  await mockDb.runAsync("UPDATE entries SET time_in = '13:00', time_out = '08:00' WHERE id = ?", j.id);
  await open();
  await user.type(screen.getByLabelText('Search name'), 'banao');
  await user.press(screen.getByRole('button', { name: 'Save' }));
  expect(await screen.findByText('Time Out is earlier than Time In')).toBeTruthy();
  expect(screen.getByText(JOANNE)).toBeTruthy();
});

test('logging out with unsaved marks asks "Discard changes?" and Cancel keeps you logged in', async () => {
  const alert = jest.spyOn(Alert, 'alert');
  await renderRouter('./src/app', { initialUrl: '/checklists' });
  await act(async () => router.push(`/checklists/${checklistId}`));
  await screen.findByText('LGU/Office: HRMO');
  await user.press(btn('Present ✓', JOANNE));
  await user.press(screen.getByLabelText(/^Account, tab/));
  await user.press(await screen.findByRole('button', { name: 'Log out' }));
  expect(alert).toHaveBeenCalledWith('Discard changes?', expect.any(String), expect.any(Array));
  const buttons = alert.mock.calls[0][2] as { text: string; onPress?: () => void }[];
  await act(async () => buttons.find((b) => b.text === 'Cancel')?.onPress?.());
  expect(await mockDb.getFirstAsync('SELECT * FROM session')).not.toBeNull();
});
