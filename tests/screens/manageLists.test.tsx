import { act, cleanup, userEvent } from '@testing-library/react-native';
import { renderRouter, screen, within } from 'expo-router/testing-library';
import { Alert } from 'react-native';
import { confirmRecoveryCode, createFirstAdmin } from '../../src/data/auth';
import type { Db } from '../../src/data/db';
import { saveItem, setItemArchived } from '../../src/data/manage';
import { migrate, seedIfEmpty } from '../../src/data/schema';
import { openTestDb } from '../support/nodeDb';

jest.mock('expo-crypto', () => ({ getRandomBytes: (n: number) => new Uint8Array(require('crypto').randomBytes(n)) }));
let mockDb: Db;
jest.mock('expo-sqlite', () => ({ openDatabaseAsync: async () => mockDb }));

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
const card = (name: string) => within(screen.getByTestId(`item-${name}`));
const answer = async (text: string) => {
  const buttons = alert.mock.calls.at(-1)[2] as { text: string; onPress?: () => void }[];
  await act(async () => buttons.find((b) => b.text === text)?.onPress?.());
};
const officeNames = async (archived: boolean) =>
  (await mockDb.getAllAsync<{ name: string }>(`SELECT name FROM offices WHERE (archived_at IS NOT NULL) = ? ORDER BY sort_order`, archived ? 1 : 0)).map((r) => r.name);
async function open(section: 'Offices' | 'Statuses', view: 'Active' | 'Archived' = 'Active') {
  await renderRouter('./src/app', { initialUrl: '/manage' });
  await press(section);
  if (view === 'Archived') await press('Archived');
}
async function saveName(name: string) {
  const field = await screen.findByLabelText('Name');
  await user.clear(field);
  await user.type(field, name);
  await press('Save');
}

describe('Offices', () => {
  test('+ New Office adds the Office last and says "Office added"', async () => {
    await open('Offices');
    await press('+ New Office');
    await saveName('DTI Annex');
    expect(alert).toHaveBeenCalledWith('Office added');
    expect(await screen.findByTestId('item-DTI Annex')).toBeTruthy();
    expect((await officeNames(false)).at(-1)).toBe('DTI Annex');
  });

  test('a used name says "This name is already used" and saves nothing', async () => {
    await open('Offices');
    await press('+ New Office');
    await saveName('mswdo');
    expect(await screen.findByText('This name is already used')).toBeTruthy();
    expect((await officeNames(false)).filter((n) => n.toUpperCase() === 'MSWDO')).toHaveLength(1);
  });

  test('Rename shows the current name and says "Office renamed"', async () => {
    await open('Offices');
    await user.press(card('HRMO').getByRole('button', { name: 'Rename' }));
    expect((await screen.findByLabelText('Name')).props.value).toBe('HRMO');
    await saveName('HRMO Main');
    expect(alert).toHaveBeenCalledWith('Office renamed');
    expect(await screen.findByTestId('item-HRMO Main')).toBeTruthy();
  });

  test('Archive asks first, Cancel changes nothing, Archive moves the Office to Archived', async () => {
    await open('Offices');
    await user.press(card('HRMO').getByRole('button', { name: 'Archive' }));
    expect(alert).toHaveBeenCalledWith('Archive HRMO?', 'It is hidden from new Checklists. Past Checklists keep it.', expect.any(Array));
    await answer('Cancel');
    expect(await officeNames(true)).toEqual([]);
    await user.press(card('HRMO').getByRole('button', { name: 'Archive' }));
    await answer('Archive');
    await press('Archived');
    expect(await screen.findByTestId('item-HRMO')).toBeTruthy();
    expect(await officeNames(true)).toEqual(['HRMO']);
  });

  test('Restore returns an archived Office to the active list', async () => {
    await setItemArchived(mockDb, 'offices', (await mockDb.getFirstAsync<{ id: number }>("SELECT id FROM offices WHERE name = 'HRMO'"))!.id, true);
    await open('Offices', 'Archived');
    await user.press(card('HRMO').getByRole('button', { name: 'Restore' }));
    await press('Active');
    expect(await screen.findByTestId('item-HRMO')).toBeTruthy();
    expect(await officeNames(true)).toEqual([]);
  });

  test('Delete permanently on an Office in use explains why and opens no dialog', async () => {
    await setItemArchived(mockDb, 'offices', (await mockDb.getFirstAsync<{ id: number }>("SELECT id FROM offices WHERE name = 'HRMO'"))!.id, true);
    await open('Offices', 'Archived');
    await user.press(card('HRMO').getByRole('button', { name: 'Delete permanently' }));
    expect(await screen.findByText('Checklists or Employees use this Office. Archive it instead.')).toBeTruthy();
    expect(screen.queryByLabelText('Type HRMO to confirm')).toBeNull();
  });

  test('Delete permanently needs the typed name, then removes an unused Office', async () => {
    const r = await saveItem(mockDb, 'offices', { name: 'DTI Annex' });
    if (!r.ok) throw new Error(r.error);
    await setItemArchived(mockDb, 'offices', r.id, true);
    await open('Offices', 'Archived');
    await user.press(card('DTI Annex').getByRole('button', { name: 'Delete permanently' }));
    expect(await screen.findByText('Delete DTI Annex for good? This cannot be undone.')).toBeTruthy();
    const field = screen.getByLabelText('Type DTI Annex to confirm');
    await user.type(field, 'DTI');
    expect(screen.getByRole('button', { name: 'Delete' }).props.accessibilityState.disabled).toBe(true);
    await user.type(field, ' annex');
    await press('Delete');
    expect(await screen.findByText('No archived Offices.')).toBeTruthy();
    expect(await officeNames(true)).toEqual([]);
  });
});

describe('Active and Archived', () => {
  test('switching back to Active before the Archived list loads shows only active Offices', async () => {
    const r = await saveItem(mockDb, 'offices', { name: 'DTI Annex' });
    if (!r.ok) throw new Error(r.error);
    await setItemArchived(mockDb, 'offices', r.id, true);
    await open('Offices');
    // Hold the Archived query until after Active is tapped, so it returns last.
    let release!: () => void;
    const gate = new Promise<void>((res) => (release = res));
    const getAll = mockDb.getAllAsync.bind(mockDb);
    jest.spyOn(mockDb, 'getAllAsync').mockImplementationOnce(async (...args: any[]) => {
      await gate;
      return (getAll as any)(...args);
    });
    await press('Archived');
    await press('Active');
    await act(async () => release());
    expect(await screen.findByTestId('item-HRMO')).toBeTruthy();
    expect(screen.queryByTestId('item-DTI Annex')).toBeNull();
  });
});

describe('Employment Statuses', () => {
  test('Move down reorders the list, and the first Status cannot move up', async () => {
    await open('Statuses');
    expect(card('PERMANENT').getByRole('button', { name: 'Move up' }).props.accessibilityState.disabled).toBe(true);
    await user.press(card('PERMANENT').getByRole('button', { name: 'Move down' }));
    expect(await card('PERMANENT').findByRole('button', { name: 'Move up' })).toBeTruthy();
    await screen.findByText('CO-TERMINOUS');
    expect(card('CO-TERMINOUS').getByRole('button', { name: 'Move up' }).props.accessibilityState.disabled).toBe(true);
  });

  test('+ New Employment Status says "Employment Status added"', async () => {
    await open('Statuses');
    await press('+ New Employment Status');
    await saveName('TRAINEE');
    expect(alert).toHaveBeenCalledWith('Employment Status added');
    expect(await screen.findByTestId('item-TRAINEE')).toBeTruthy();
  });
});
