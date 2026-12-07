import { act, cleanup, userEvent } from '@testing-library/react-native';
import { renderRouter, screen } from 'expo-router/testing-library';
import { Alert } from 'react-native';
import { createFirstAdmin } from '../../src/data/auth';
import { getChecklist, startChecklist } from '../../src/data/checklists';
import type { Db } from '../../src/data/db';
import { migrate, seedIfEmpty } from '../../src/data/schema';
import { printFile, shareFile, writePdf, writeXlsx } from '../../src/export/files';
import { openTestDb } from '../support/nodeDb';

jest.mock('expo-crypto', () => ({ getRandomBytes: (n: number) => new Uint8Array(require('crypto').randomBytes(n)) }));
let mockDb: Db;
jest.mock('expo-sqlite', () => ({ openDatabaseAsync: async () => mockDb }));
// files.ts is tested on its own; here the native print and share calls are the outer boundary.
jest.mock('../../src/export/files', () => ({
  writeXlsx: jest.fn(async () => 'file:///cache/HRMO_2026-12-07_0810.xlsx'),
  writePdf: jest.fn(async () => 'file:///cache/HRMO_2026-12-07_0810.pdf'),
  printFile: jest.fn(async () => undefined),
  shareFile: jest.fn(async () => undefined),
}));

const JOANNE = 'JOANNE M. ESTRADA';
let user: ReturnType<typeof userEvent.setup>;
let checklistId: number;

beforeEach(async () => {
  jest.clearAllMocks();
  mockDb = openTestDb();
  await migrate(mockDb);
  await seedIfEmpty(mockDb);
  await createFirstAdmin(mockDb, { fullName: 'Ana Cruz', username: 'admin', password: 'secret1', confirm: 'secret1' });
  // The Admin already wrote the Recovery Code down.
  await mockDb.runAsync('UPDATE admins SET recovery_pending = 0');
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
const press = (name: string) => user.press(screen.getByRole('button', { name }));
const markJoanne = () => user.press(screen.getByRole('button', { name: `Present ✓, ${JOANNE}` }));

test('Export ▾ with nothing unsaved shows Share Excel, Print PDF, and Share PDF', async () => {
  await open();
  expect(screen.queryByRole('button', { name: 'Share Excel (.xlsx)' })).toBeNull();
  await press('Export ▾');
  for (const name of ['Share Excel (.xlsx)', 'Print PDF', 'Share PDF']) expect(screen.getByRole('button', { name })).toBeTruthy();
});

test('Share Excel writes the saved Checklist to .xlsx and opens the share sheet with it', async () => {
  await open();
  await press('Export ▾');
  await press('Share Excel (.xlsx)');
  expect(writeXlsx).toHaveBeenCalledWith(expect.objectContaining({ id: checklistId, officeName: 'HRMO', date: '2026-12-07', time: '08:10' }));
  expect(shareFile).toHaveBeenCalledWith('file:///cache/HRMO_2026-12-07_0810.xlsx');
});

test('Print PDF opens the print dialog with the PDF, and Share PDF shares it', async () => {
  await open();
  await press('Export ▾');
  await press('Print PDF');
  expect(writePdf).toHaveBeenCalledTimes(1);
  expect(printFile).toHaveBeenCalledWith('file:///cache/HRMO_2026-12-07_0810.pdf');
  await press('Share PDF');
  expect(shareFile).toHaveBeenCalledWith('file:///cache/HRMO_2026-12-07_0810.pdf');
});

test('Export with unsaved changes asks to save first, and Cancel exports nothing', async () => {
  const alert = jest.spyOn(Alert, 'alert');
  await open();
  await markJoanne();
  await press('Export ▾');
  expect(alert).toHaveBeenCalledWith('Save changes first?', expect.any(String), expect.any(Array));
  const buttons = alert.mock.calls[0][2] as { text: string; onPress?: () => void }[];
  await act(async () => buttons.find((b) => b.text === 'Cancel')?.onPress?.());
  expect(screen.queryByRole('button', { name: 'Share Excel (.xlsx)' })).toBeNull();
  expect(writeXlsx).not.toHaveBeenCalled();
});

test('Save in that prompt stores the marks, then the export uses them', async () => {
  const alert = jest.spyOn(Alert, 'alert');
  await open();
  await markJoanne();
  await press('Export ▾');
  const buttons = alert.mock.calls[0][2] as { text: string; onPress?: () => Promise<void> }[];
  await act(async () => buttons.find((b) => b.text === 'Save')?.onPress?.());
  expect((await getChecklist(mockDb, checklistId)).entries.find((e) => e.name === JOANNE)?.mark).toBe('P');
  await press('Share Excel (.xlsx)');
  const exported = (writeXlsx as jest.Mock).mock.calls[0][0];
  expect(exported.entries.find((e: any) => e.name === JOANNE).mark).toBe('P');
});

test('a failed file write shows "Could not create the file. Try again." and shares nothing', async () => {
  (writeXlsx as jest.Mock).mockRejectedValueOnce(new Error('ENOSPC'));
  await open();
  await press('Export ▾');
  await press('Share Excel (.xlsx)');
  expect(await screen.findByText('Could not create the file. Try again.')).toBeTruthy();
  expect(shareFile).not.toHaveBeenCalled();
});

test('cancelling the share sheet or print dialog leaves the screen with no error', async () => {
  (shareFile as jest.Mock).mockRejectedValueOnce(new Error('dismissed'));
  (printFile as jest.Mock).mockRejectedValueOnce(new Error('Printing did not complete'));
  await open();
  await press('Export ▾');
  await press('Share Excel (.xlsx)');
  await press('Print PDF');
  expect(screen.getByText('LGU/Office: HRMO')).toBeTruthy();
  expect(screen.queryByText(/Could not/)).toBeNull();
  expect(screen.getByRole('button', { name: 'Share PDF' }).props.accessibilityState?.disabled).toBe(false);
});

test('two quick taps on Share Excel make one file', async () => {
  let release!: (v: string) => void;
  (writeXlsx as jest.Mock).mockImplementationOnce(() => new Promise((r) => (release = r)));
  await open();
  await press('Export ▾');
  const share = screen.getByRole('button', { name: 'Share Excel (.xlsx)' });
  await user.press(share);
  await user.press(share);
  await act(async () => release('file:///cache/HRMO_2026-12-07_0810.xlsx'));
  expect(writeXlsx).toHaveBeenCalledTimes(1);
});

test('editing a mark while the export buttons are open closes them, so an export never skips unsaved marks', async () => {
  await open();
  await press('Export ▾');
  await markJoanne();
  expect(screen.queryByRole('button', { name: 'Share PDF' })).toBeNull();
  await press('Save');
  await screen.findByText('Saved');
  await press('Export ▾');
  expect(screen.getByRole('button', { name: 'Share PDF' })).toBeTruthy();
  await press('Mark all unmarked Present ✓');
  expect(screen.queryByRole('button', { name: 'Share PDF' })).toBeNull();
});
