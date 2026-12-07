import { createFirstAdmin } from '../../src/data/auth';
import { getChecklist, listActiveOffices, saveEntries, startChecklist } from '../../src/data/checklists';
import type { Db } from '../../src/data/db';
import { migrate, seedIfEmpty } from '../../src/data/schema';
import { openTestDb } from '../support/nodeDb';

jest.mock('expo-crypto', () => ({ getRandomBytes: (n: number) => new Uint8Array(require('crypto').randomBytes(n)) }));

let db: Db;
let adminId: number;
const officeId = async (name: string) => ((await db.getFirstAsync('SELECT id FROM offices WHERE name = ?', name)) as any).id as number;
async function start(office: string, date = '2026-12-07', time = '08:10') {
  const r = await startChecklist(db, await officeId(office), date, time);
  if (!r.ok) throw new Error(r.error);
  return r;
}

beforeEach(async () => {
  db = openTestDb();
  await migrate(db);
  await seedIfEmpty(db);
  const r = await createFirstAdmin(db, { fullName: 'Ana Cruz', username: 'admin', password: 'secret1', confirm: 'secret1' });
  if (r.ok) adminId = r.adminId;
});

test('active Offices are listed in sheet order with their Employee counts', async () => {
  const offices = await listActiveOffices(db);
  expect(offices).toHaveLength(21);
  expect(offices[0]).toMatchObject({ name: 'HRMO', employeeCount: 10 });
  expect(offices[4]).toMatchObject({ name: 'GSO', employeeCount: 59 });
});

test('new Checklist holds one unmarked Entry per active Employee', async () => {
  const { checklistId, existed } = await start('HRMO');
  expect(existed).toBe(false);
  const c = await getChecklist(db, checklistId);
  expect(c.officeName).toBe('HRMO');
  expect(c.entries).toHaveLength(10);
  expect(c.entries.every((e) => e.mark === null && e.late === null && e.remarks === '')).toBe(true);
});

test('Entries are grouped by Employment Status order then last name', async () => {
  const c = await getChecklist(db, (await start("MAYOR'S OFFICE")).checklistId);
  expect(c.entries.slice(0, 5).map((e) => [e.name, e.status])).toEqual([
    ['MC GILL P. AGWAYAWAY', 'PERMANENT'],
    ['RONALD A. AMBROSE', 'PERMANENT'],
    ['RICAMEL P. AROMIN', 'PERMANENT'],
    ['NOLY S. RODUTA', 'PERMANENT'],
    ['VINCENT HERMOSO', 'CO-TERMINOUS'],
  ]);
  expect(c.entries[5].status).toBe('CASUAL');
  expect(c.entries[27].status).toBe('JOB ORDER');
  expect(c.entries.map((e) => e.no)).toEqual(Array.from({ length: 28 }, (_, i) => i + 1));
});

test('startChecklist returns the existing Checklist for the same Office, date, and time', async () => {
  const first = await start('HRMO');
  const again = await start('HRMO');
  expect(again).toEqual({ ok: true, checklistId: first.checklistId, existed: true });
  await Promise.all([start('MTO'), start('MTO')]);
  expect(((await db.getFirstAsync('SELECT COUNT(*) n FROM checklists')) as any).n).toBe(2);
});

test('a different time on the same date is a separate Checklist', async () => {
  const am = await start('HRMO', '2026-12-07', '08:00');
  const pm = await start('HRMO', '2026-12-07', '13:00');
  expect(pm.checklistId).not.toBe(am.checklistId);
});

test('archived Employees are left off new Checklists', async () => {
  await db.runAsync("UPDATE employees SET archived_at = '2026-12-01' WHERE last = 'ESTRADA' AND first = 'JOANNE'");
  const c = await getChecklist(db, (await start('HRMO')).checklistId);
  expect(c.entries).toHaveLength(9);
  expect(c.entries.map((e) => e.name)).not.toContain('JOANNE M. ESTRADA');
});

test('an Office with no active Employees cannot start a Checklist', async () => {
  const id = await officeId('MCDO');
  await db.runAsync("UPDATE employees SET archived_at = '2026-12-01' WHERE office_id = ?", id);
  expect(await startChecklist(db, id, '2026-12-07', '08:10')).toEqual({ ok: false, error: 'This Office has no active Employees' });
  expect(((await db.getFirstAsync('SELECT COUNT(*) n FROM checklists')) as any).n).toBe(0);
});

test('saveEntries stores marks, times, Late, Remarks and who edited', async () => {
  const { checklistId } = await start('HRMO');
  const [a, b] = (await getChecklist(db, checklistId)).entries;
  const r = await saveEntries(db, checklistId, adminId, [
    { id: a.id, mark: 'P', late: 'LATE', timeIn: '08:24', timeOut: null, remarks: '' },
    { id: b.id, mark: 'LEAVE', late: null, timeIn: null, timeOut: null, remarks: 'Sick leave, 2 days' },
  ]);
  expect(r).toEqual({ ok: true });
  const c = await getChecklist(db, checklistId);
  expect(c.entries[0]).toMatchObject({ mark: 'P', late: 'LATE', timeIn: '08:24', timeOut: null });
  expect(c.entries[1]).toMatchObject({ mark: 'LEAVE', remarks: 'Sick leave, 2 days' });
  expect(c.editedBy).toBe('Ana Cruz');
  expect(c.editedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
});

test('Late is cleared when the mark is not Present', async () => {
  const { checklistId } = await start('HRMO');
  const [a] = (await getChecklist(db, checklistId)).entries;
  await saveEntries(db, checklistId, adminId, [{ id: a.id, mark: 'A', late: 'LATE', timeIn: null, timeOut: null, remarks: '' }]);
  expect((await getChecklist(db, checklistId)).entries[0].late).toBeNull();
});

test('Time Out earlier than Time In is rejected', async () => {
  const { checklistId } = await start('HRMO');
  const [a] = (await getChecklist(db, checklistId)).entries;
  const r = await saveEntries(db, checklistId, adminId, [{ id: a.id, mark: 'P', late: null, timeIn: '13:00', timeOut: '08:00', remarks: '' }]);
  expect(r).toEqual({ ok: false, errors: { [a.id]: 'Time Out is earlier than Time In' } });
  expect((await getChecklist(db, checklistId)).entries[0].mark).toBeNull();
});

test('saveEntries writes all Entries in one transaction', async () => {
  const { checklistId } = await start('HRMO');
  const [a, b] = (await getChecklist(db, checklistId)).entries;
  await saveEntries(db, checklistId, adminId, [
    { id: a.id, mark: 'P', late: null, timeIn: null, timeOut: null, remarks: '' },
    { id: b.id, mark: 'P', late: null, timeIn: '13:00', timeOut: '08:00', remarks: '' },
  ]);
  const c = await getChecklist(db, checklistId);
  expect(c.entries[0].mark).toBeNull();
  expect(c.editedBy).toBeNull();
});

test('an Entry from another Checklist is never changed', async () => {
  const hrmo = await start('HRMO');
  const mto = await start('MTO');
  const [other] = (await getChecklist(db, mto.checklistId)).entries;
  await saveEntries(db, hrmo.checklistId, adminId, [{ id: other.id, mark: 'A', late: null, timeIn: null, timeOut: null, remarks: '' }]);
  expect((await getChecklist(db, mto.checklistId)).entries[0].mark).toBeNull();
});

test('transfer keeps past Entries with the old Office', async () => {
  const { checklistId } = await start('HRMO');
  await db.runAsync("UPDATE employees SET office_id = ? WHERE last = 'ESTRADA' AND first = 'JOANNE'", await officeId('GSO'));
  const c = await getChecklist(db, checklistId);
  expect(c.officeName).toBe('HRMO');
  expect(c.entries.map((e) => e.name)).toContain('JOANNE M. ESTRADA');
  expect((await getChecklist(db, (await start('HRMO', '2026-12-08')).checklistId)).entries).toHaveLength(9);
});
