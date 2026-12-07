import { act, cleanup, userEvent } from '@testing-library/react-native';
import { renderRouter, screen } from 'expo-router/testing-library';
import { createFirstAdmin } from '../../src/data/auth';
import { startChecklist } from '../../src/data/checklists';
import type { Db } from '../../src/data/db';
import { migrate, seedIfEmpty } from '../../src/data/schema';
import { openTestDb } from '../support/nodeDb';

jest.mock('expo-crypto', () => ({ getRandomBytes: (n: number) => new Uint8Array(require('crypto').randomBytes(n)) }));
let mockDb: Db;
jest.mock('expo-sqlite', () => ({ openDatabaseAsync: async () => mockDb }));

let user: ReturnType<typeof userEvent.setup>;
beforeEach(async () => {
  mockDb = openTestDb();
  await migrate(mockDb);
  await seedIfEmpty(mockDb);
  await createFirstAdmin(mockDb, { fullName: 'Ana Cruz', username: 'admin', password: 'secret1', confirm: 'secret1' });
  // The Admin already wrote the Recovery Code down.
  await mockDb.runAsync('UPDATE admins SET recovery_pending = 0');
  // renderRouter keeps this clock: 2026-12-07 08:10 in Manila.
  jest.useFakeTimers({ now: new Date('2026-12-07T00:10:00Z') });
  user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
});
afterEach(async () => {
  await act(async () => {
    jest.runOnlyPendingTimers();
  });
  cleanup();
  jest.useRealTimers();
});

test('Office is chosen first, then date and time default to now', async () => {
  await renderRouter('./src/app', { initialUrl: '/checklists/new' });
  expect(await screen.findByText('Choose an Office')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Start checklist' })).toBeNull();
  await user.press(screen.getByRole('radio', { name: /^HRMO, 10 Employees/ }));
  expect(screen.getByRole('button', { name: 'Date: December 7, 2026' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Time: 8:10 AM' })).toBeTruthy();
  await user.press(screen.getByRole('button', { name: 'Start checklist' }));
  expect(screen).toHavePathname('/checklists/1');
});

test('starting an existing Office, date, and time opens that Checklist', async () => {
  const hrmo: any = await mockDb.getFirstAsync("SELECT id FROM offices WHERE name = 'HRMO'");
  await startChecklist(mockDb, (await mockDb.getFirstAsync("SELECT id FROM offices WHERE name = 'MTO'") as any).id, '2026-12-07', '08:10');
  const existing = await startChecklist(mockDb, hrmo.id, '2026-12-07', '08:10');
  await renderRouter('./src/app', { initialUrl: '/checklists/new' });
  await user.press(await screen.findByRole('radio', { name: /^HRMO/ }));
  await user.press(screen.getByRole('button', { name: 'Start checklist' }));
  expect(existing.ok && screen).toHavePathname(`/checklists/${existing.ok ? existing.checklistId : 0}`);
  expect(((await mockDb.getFirstAsync('SELECT COUNT(*) n FROM checklists')) as any).n).toBe(2);
});

test('an Office with no active Employees shows a message and opens nothing', async () => {
  await mockDb.runAsync("UPDATE employees SET archived_at = '2026-12-01' WHERE office_id = (SELECT id FROM offices WHERE name = 'MCDO')");
  await renderRouter('./src/app', { initialUrl: '/checklists/new' });
  await user.press(await screen.findByRole('radio', { name: /^MCDO/ }));
  await user.press(screen.getByRole('button', { name: 'Start checklist' }));
  expect(await screen.findByText('This Office has no active Employees')).toBeTruthy();
  expect(screen).toHavePathname('/checklists/new');
});

test('a storage error on Start checklist shows "Could not start the Checklist. Try again."', async () => {
  await renderRouter('./src/app', { initialUrl: '/checklists/new' });
  await user.press(await screen.findByRole('radio', { name: 'HRMO, 10 Employees' }));
  mockDb.withTransactionAsync = () => Promise.reject(new Error('database is locked'));
  await user.press(screen.getByRole('button', { name: 'Start checklist' }));
  expect(await screen.findByText('Could not start the Checklist. Try again.')).toBeTruthy();
});

test('a storage error loading Offices shows "Could not load Offices."', async () => {
  mockDb.getAllAsync = () => Promise.reject(new Error('database is locked'));
  await renderRouter('./src/app', { initialUrl: '/checklists/new' });
  expect(await screen.findByText('Could not load Offices.')).toBeTruthy();
});
