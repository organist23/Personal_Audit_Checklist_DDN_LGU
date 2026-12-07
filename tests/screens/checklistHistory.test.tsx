import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { act, cleanup, userEvent } from '@testing-library/react-native';
import { renderRouter, screen, within } from 'expo-router/testing-library';
import { createFirstAdmin } from '../../src/data/auth';
import { getChecklist, saveEntries, startChecklist } from '../../src/data/checklists';
import type { Db } from '../../src/data/db';
import { migrate, seedIfEmpty } from '../../src/data/schema';
import { printFile, shareFile, writeAllPdf, writeAllXlsx } from '../../src/export/files';
import { openTestDb } from '../support/nodeDb';

jest.mock('expo-crypto', () => ({ getRandomBytes: (n: number) => new Uint8Array(require('crypto').randomBytes(n)) }));
let mockDb: Db;
jest.mock('expo-sqlite', () => ({ openDatabaseAsync: async () => mockDb }));
// files.ts is tested on its own; here the native print and share calls are the outer boundary.
jest.mock('../../src/export/files', () => ({
  writeXlsx: jest.fn(),
  writePdf: jest.fn(),
  writeAllXlsx: jest.fn(async () => 'file:///cache/All-Offices_2026-12-07.xlsx'),
  writeAllPdf: jest.fn(async () => 'file:///cache/All-Offices_2026-12-07.pdf'),
  printFile: jest.fn(async () => undefined),
  shareFile: jest.fn(async () => undefined),
}));
// The native picker is the outer boundary: each test says which value the Admin picks.
jest.mock('@react-native-community/datetimepicker', () => ({ DateTimePickerAndroid: { open: jest.fn() } }));
const pickerOpen = DateTimePickerAndroid.open as jest.Mock;
const willPick = (value: Date) =>
  pickerOpen.mockImplementationOnce(({ onChange }: any) => onChange({ type: 'set' }, value));

let user: ReturnType<typeof userEvent.setup>;
let hrmo1300: number;

async function start(office: string, date: string, time: string) {
  const o: any = await mockDb.getFirstAsync('SELECT id FROM offices WHERE name = ?', office);
  const r = await startChecklist(mockDb, o.id, date, time);
  if (!r.ok) throw new Error(r.error);
  return r.checklistId;
}

beforeEach(async () => {
  jest.clearAllMocks();
  pickerOpen.mockReset();
  mockDb = openTestDb();
  await migrate(mockDb);
  await seedIfEmpty(mockDb);
  await createFirstAdmin(mockDb, { fullName: 'Ana Cruz', username: 'admin', password: 'secret1', confirm: 'secret1' });
  // The Admin already wrote the Recovery Code down.
  await mockDb.runAsync('UPDATE admins SET recovery_pending = 0');
  await start('MSWDO', '2026-12-06', '08:00');
  await start('HRMO', '2026-12-07', '08:10');
  hrmo1300 = await start('HRMO', '2026-12-07', '13:00');
  // Saved at 1:12 PM Manila, with two Employees marked.
  jest.useFakeTimers({ now: new Date('2026-12-07T05:12:00Z') });
  const c = await getChecklist(mockDb, hrmo1300);
  await saveEntries(mockDb, hrmo1300, 1, c.entries.map((e, i) => ({ ...e, mark: i < 2 ? 'P' : null })));
  user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
});
afterEach(async () => {
  await act(async () => {
    jest.runOnlyPendingTimers();
  });
  cleanup();
  jest.useRealTimers();
});

const button = (name: string | RegExp) => screen.getByRole('button', { name });
const openList = async () => {
  await renderRouter('./src/app', { initialUrl: '/checklists' });
  await screen.findByRole('button', { name: /^HRMO, December 7, 2026, 1:00 PM/ });
};
const openChecklist = async () => {
  await renderRouter('./src/app', { initialUrl: `/checklists/${hrmo1300}` });
  await screen.findByText('LGU/Office: HRMO');
};
const slot = async () => mockDb.getFirstAsync<{ date: string; time: string }>('SELECT date, time FROM checklists WHERE id = ?', hrmo1300);

describe('Checklists list', () => {
  test('lists Checklists newest first with Employee and marked counts and who edited last', async () => {
    await openList();
    const cards = screen.getAllByRole('button', { name: /, \d+ Employees/ }).map((c) => c.props.accessibilityLabel.split(',').slice(0, 4).join(','));
    expect(cards).toEqual(['HRMO, December 7, 2026, 1:00 PM', 'HRMO, December 7, 2026, 8:10 AM', 'MSWDO, December 6, 2026, 8:00 AM']);
    const card = within(button(/^HRMO, December 7, 2026, 1:00 PM/));
    expect(card.getByText('10 Employees · 2 marked')).toBeTruthy();
    expect(card.getByText('Edited by Ana Cruz, 1:12 PM')).toBeTruthy();
  });

  test('the Office filter narrows the list', async () => {
    await openList();
    await user.press(button('Office: All'));
    await user.press(screen.getByRole('radio', { name: 'MSWDO' }));
    expect(await screen.findByRole('button', { name: 'Office: MSWDO' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^HRMO, / })).toBeNull();
    expect(button(/^MSWDO, December 6, 2026/)).toBeTruthy();
  });

  test('an Office picked in the filter and then archived resets the filter to All', async () => {
    await openList();
    await user.press(button('Office: All'));
    await user.press(screen.getByRole('radio', { name: 'MSWDO' }));
    await screen.findByRole('button', { name: 'Office: MSWDO' });
    await mockDb.runAsync("UPDATE offices SET archived_at = '2026-12-07' WHERE name = 'MSWDO'");
    await user.press(screen.getByLabelText(/^Dashboard, tab/));
    await user.press(screen.getByLabelText(/^Checklists, tab/));
    expect(await screen.findByRole('button', { name: 'Office: All' })).toBeTruthy();
    expect(await screen.findByRole('button', { name: /^HRMO, December 7, 2026, 1:00 PM/ })).toBeTruthy();
  });

  test('a date with no Checklists shows "No Checklists match." and Clear goes back to any date', async () => {
    await openList();
    willPick(new Date(2026, 11, 8));
    await user.press(button('Date: Any'));
    expect(await screen.findByText('No Checklists match.')).toBeTruthy();
    await user.press(button('Clear date'));
    expect(await screen.findByRole('button', { name: /^MSWDO, / })).toBeTruthy();
  });

  test('when loading fails, the error shows and no old cards stay under the new filter', async () => {
    await openList();
    jest.spyOn(mockDb, 'getAllAsync').mockRejectedValueOnce(new Error('disk I/O error'));
    await user.press(button('Office: All'));
    await user.press(screen.getByRole('radio', { name: 'MSWDO' }));
    expect(await screen.findByText('Could not load the Checklists.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /, \d+ Employees/ })).toBeNull();
    expect(screen.queryByText('No Checklists match.')).toBeNull();
  });

  test('tapping a card opens that Checklist', async () => {
    await openList();
    await user.press(button(/^MSWDO, December 6, 2026/));
    expect(await screen.findByText('LGU/Office: MSWDO')).toBeTruthy();
  });
});

describe('All-Offices export', () => {
  const chooseDate = async (d: Date) => {
    await openList();
    willPick(d);
    await user.press(button('Date: Any'));
  };

  test('with a date chosen, Share all offices (.xlsx) exports the latest Checklist of each Office and shares it', async () => {
    await chooseDate(new Date(2026, 11, 7));
    expect(await screen.findByText('All offices · December 7, 2026')).toBeTruthy();
    await user.press(button('Share all offices (.xlsx)'));
    expect(writeAllXlsx).toHaveBeenCalledTimes(1);
    const [date, cs] = (writeAllXlsx as jest.Mock).mock.calls[0];
    expect(date).toBe('2026-12-07');
    expect(cs.map((c: any) => [c.officeName, c.time, c.entries.length])).toEqual([['HRMO', '13:00', 10]]);
    expect(shareFile).toHaveBeenCalledWith('file:///cache/All-Offices_2026-12-07.xlsx');
  });

  test('Print all offices (PDF) prints and Share all offices (PDF) shares the PDF', async () => {
    await chooseDate(new Date(2026, 11, 7));
    await user.press(await screen.findByRole('button', { name: 'Print all offices (PDF)' }));
    expect(printFile).toHaveBeenCalledWith('file:///cache/All-Offices_2026-12-07.pdf');
    await user.press(button('Share all offices (PDF)'));
    expect(writeAllPdf).toHaveBeenCalledTimes(2);
    expect(shareFile).toHaveBeenCalledWith('file:///cache/All-Offices_2026-12-07.pdf');
  });

  test('a date with no Checklist says so and writes no file', async () => {
    await chooseDate(new Date(2026, 11, 8));
    await user.press(await screen.findByRole('button', { name: 'Share all offices (.xlsx)' }));
    expect(await screen.findByText('No Checklist exists that date.')).toBeTruthy();
    expect(writeAllXlsx).not.toHaveBeenCalled();
    expect(shareFile).not.toHaveBeenCalled();
  });

  test('with no date chosen there is no All-Offices card', async () => {
    await openList();
    expect(screen.queryByRole('button', { name: 'Share all offices (.xlsx)' })).toBeNull();
  });
});

describe('Move a Checklist', () => {
  test('a slot this Office already uses shows the clash message and changes nothing', async () => {
    await openChecklist();
    willPick(new Date(2026, 11, 7));
    willPick(new Date(2026, 11, 7, 8, 10));
    await user.press(button('Change date or time'));
    expect(await screen.findByText('This Office already has a Checklist at that date and time.')).toBeTruthy();
    expect(await slot()).toEqual({ date: '2026-12-07', time: '13:00' });
  });

  test('a free slot moves the Checklist right away and the band shows it', async () => {
    await openChecklist();
    willPick(new Date(2026, 11, 8));
    willPick(new Date(2026, 11, 8, 9, 0));
    await user.press(button('Change date or time'));
    expect(await screen.findByText('Moved to December 8, 2026 · 9:00 AM')).toBeTruthy();
    expect(screen.getByText('Date: December 8, 2026 · Time: 9:00 AM')).toBeTruthy();
    expect(await slot()).toEqual({ date: '2026-12-08', time: '09:00' });
  });

  test('with unsaved marks it asks to save first and opens no picker', async () => {
    await openChecklist();
    await user.press(button('Absent ✗, JOANNE M. ESTRADA'));
    await user.press(button('Change date or time'));
    expect(await screen.findByText('Save your changes first.')).toBeTruthy();
    expect(pickerOpen).not.toHaveBeenCalled();
  });
});

describe('Delete a Checklist', () => {
  const openModal = async () => {
    await openChecklist();
    await user.press(button('Delete checklist'));
    await screen.findByText('Delete the HRMO Checklist of December 7, 2026 at 1:00 PM? Its Entries are removed for good.');
  };
  const deleteButton = () => button('Delete');

  test('Delete stays disabled until the typed name matches the Office, trimmed and in any case', async () => {
    await openModal();
    const field = screen.getByLabelText('Type HRMO to confirm');
    await user.type(field, 'HRM');
    expect(deleteButton().props.accessibilityState.disabled).toBe(true);
    await user.clear(field);
    await user.type(field, ' hrmo ');
    expect(deleteButton().props.accessibilityState.disabled).toBe(false);
  });

  test('Cancel changes nothing', async () => {
    await openModal();
    await user.type(screen.getByLabelText('Type HRMO to confirm'), 'HRMO');
    await user.press(button('Cancel'));
    expect(screen.queryByText(/^Delete the HRMO Checklist/)).toBeNull();
    expect(await slot()).toEqual({ date: '2026-12-07', time: '13:00' });
  });

  test('Delete removes the Checklist and its Entries and returns to the list', async () => {
    await openModal();
    await user.type(screen.getByLabelText('Type HRMO to confirm'), 'HRMO');
    await user.press(deleteButton());
    expect(await screen.findByRole('button', { name: /^HRMO, December 7, 2026, 8:10 AM/ })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^HRMO, December 7, 2026, 1:00 PM/ })).toBeNull();
    expect(await slot()).toBeNull();
    expect(await mockDb.getFirstAsync('SELECT COUNT(*) AS n FROM entries WHERE checklist_id = ?', hrmo1300)).toEqual({ n: 0 });
  });
});
