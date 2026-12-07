import { createFirstAdmin } from '../../src/data/auth';
import { getChecklist, saveEntries, startChecklist, type Entry, type Late, type Mark } from '../../src/data/checklists';
import { dashboard, dashboardNames, listStatuses } from '../../src/data/dashboard';
import type { Db } from '../../src/data/db';
import { migrate, seedIfEmpty } from '../../src/data/schema';
import { openTestDb } from '../support/nodeDb';

jest.mock('expo-crypto', () => ({ getRandomBytes: (n: number) => new Uint8Array(require('crypto').randomBytes(n)) }));

let db: Db;
let adminId: number;
let hrmo1300: number;
const idOf = async (table: string, name: string) => ((await db.getFirstAsync(`SELECT id FROM ${table} WHERE name = ?`, name)) as any).id as number;

async function fill(office: string, time: string, marks: Record<string, [Mark | null, Late | null]>, all?: Mark) {
  const r = await startChecklist(db, await idOf('offices', office), '2026-12-07', time);
  if (!r.ok) throw new Error(r.error);
  const c = await getChecklist(db, r.checklistId);
  const entries = c.entries.map((e: Entry) => {
    const [mark, late] = marks[e.name] ?? [all ?? null, null];
    return { ...e, mark, late };
  });
  await saveEntries(db, r.checklistId, adminId, entries);
  return r.checklistId;
}

beforeEach(async () => {
  db = openTestDb();
  await migrate(db);
  await seedIfEmpty(db);
  const a = await createFirstAdmin(db, { fullName: 'Ana Cruz', username: 'admin', password: 'secret1', confirm: 'secret1' });
  if (a.ok) adminId = a.adminId;
  // An earlier HRMO Checklist with everyone Present, which must never be counted.
  await fill('HRMO', '08:10', {}, 'P');
  hrmo1300 = await fill('HRMO', '13:00', {
    'JOANNE M. ESTRADA': ['A', null],
    'RELITA M. BARAYA': ['LEAVE', null],
    'SHARMAINE V. BANAO': ['P', 'LATE'],
    'RONIE LOUISE C. BERMUDEZ': ['P', 'UT'],
    'REZABEL M. CAGA': ['TO', null],
    'SHAENA S. CATBAGAN': ['PLS', null],
    'MARIE JOY B. DUGAYSAN': ['OFFSET', null],
  });
});

test('totals count only the latest Checklist of each Office that date', async () => {
  const d = await dashboard(db, '2026-12-07', {});
  expect(d.totals).toEqual({ P: 2, A: 1, LATE: 2, TO: 1, PLS: 1, LEAVE: 1, OFFSET: 1, UNMARKED: 3 });
});

test('each active Office shows its latest time and counts, or no time when not checked', async () => {
  const d = await dashboard(db, '2026-12-07', {});
  expect(d.offices).toHaveLength(21);
  expect(d.offices[0]).toMatchObject({ name: 'HRMO', time: '13:00', counts: { P: 2, A: 1, UNMARKED: 3 } });
  const mswdo = d.offices.find((o) => o.name === 'MSWDO')!;
  expect(mswdo.time).toBeNull();
  expect(Object.values(mswdo.counts).every((n) => n === 0)).toBe(true);
  await db.runAsync("UPDATE offices SET archived_at = '2026-12-07' WHERE name = 'MASSO'");
  expect((await dashboard(db, '2026-12-07', {})).offices.map((o) => o.name)).not.toContain('MASSO');
});

test('Late/UT is never counted for an Entry whose mark is not Present', async () => {
  await db.runAsync("UPDATE entries SET late = 'LATE' WHERE checklist_id = ? AND mark = 'A'", hrmo1300);
  expect((await dashboard(db, '2026-12-07', {})).totals.LATE).toBe(2);
});

test('Employment Status and Office filters change every count', async () => {
  const jo = await dashboard(db, '2026-12-07', { statusId: await idOf('employment_statuses', 'JOB ORDER') });
  expect(jo.totals).toEqual({ P: 2, A: 0, LATE: 2, TO: 1, PLS: 1, LEAVE: 0, OFFSET: 1, UNMARKED: 3 });
  const hrmo = await dashboard(db, '2026-12-07', { officeId: await idOf('offices', 'HRMO') });
  expect(hrmo.offices.map((o) => o.name)).toEqual(['HRMO']);
});

test('a count lists the Employees behind it with Office and Remarks', async () => {
  expect(await dashboardNames(db, '2026-12-07', 'A', {})).toEqual([{ name: 'JOANNE M. ESTRADA', office: 'HRMO', status: 'PERMANENT', remarks: '', mark: 'A', late: null }]);
  expect((await dashboardNames(db, '2026-12-07', 'UNMARKED', {})).map((n) => n.name)).toEqual(['MARY ANN V. EGTAPEN', 'JOHN RYAN A. LAZARO', 'JENNYVE C. TANGO']);
  expect((await dashboardNames(db, '2026-12-07', 'LATE', {})).map((n) => n.name)).toEqual(['SHARMAINE V. BANAO', 'RONIE LOUISE C. BERMUDEZ']);
  expect(await dashboardNames(db, '2026-12-07', 'A', { statusId: await idOf('employment_statuses', 'JOB ORDER') })).toEqual([]);
  expect(await dashboardNames(db, '2026-12-07', 'A', { officeId: await idOf('offices', 'MSWDO') })).toEqual([]);
});

test("an Office's whole list shows every Employee of its latest Checklist with their mark", async () => {
  const all = await dashboardNames(db, '2026-12-07', 'ALL', { officeId: await idOf('offices', 'HRMO') });
  expect(all).toHaveLength(10);
  expect(all.find((n) => n.name === 'JOANNE M. ESTRADA')).toMatchObject({ mark: 'A', late: null });
  expect(all.find((n) => n.name === 'SHARMAINE V. BANAO')).toMatchObject({ mark: 'P', late: 'LATE' });
  expect(all.filter((n) => n.mark === null)).toHaveLength(3);
});

test('a date with no Checklists shows zero totals and every Office not checked', async () => {
  const d = await dashboard(db, '2026-12-08', {});
  expect(Object.values(d.totals).every((n) => n === 0)).toBe(true);
  expect(d.offices.every((o) => o.time === null)).toBe(true);
});

test('Employment Statuses are listed in order', async () => {
  expect((await listStatuses(db)).map((s) => s.name)).toEqual(['PERMANENT', 'CO-TERMINOUS', 'CASUAL', 'CONTRACT', 'JOB ORDER']);
});
