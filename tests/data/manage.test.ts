import { getChecklist, listActiveOffices, startChecklist } from '../../src/data/checklists';
import type { Db } from '../../src/data/db';
import {
  deleteEmployee, deleteItem, listEmployees, listItems, moveItem, saveEmployee, saveItem, setEmployeeArchived, setItemArchived,
  type EmployeeInput, type ListTable,
} from '../../src/data/manage';
import { migrate, seedIfEmpty } from '../../src/data/schema';
import { openTestDb } from '../support/nodeDb';

let db: Db;
beforeEach(async () => {
  db = openTestDb();
  await migrate(db);
  await seedIfEmpty(db);
});

const idOf = async (table: ListTable, name: string) =>
  (await db.getFirstAsync<{ id: number }>(`SELECT id FROM ${table} WHERE name = ?`, name))!.id;
const names = async (table: ListTable, archived = false) => (await listItems(db, table, archived)).map((i) => i.name);
const add = async (table: ListTable, name: string) => {
  const r = await saveItem(db, table, { name });
  if (!r.ok) throw new Error(r.error);
  return r.id;
};

describe('Offices and Employment Statuses', () => {
  test('a new Office is listed last among active Offices', async () => {
    await add('offices', 'DTI Annex');
    const list = await names('offices');
    expect(list[list.length - 1]).toBe('DTI Annex');
  });

  test('an empty or blank name is refused', async () => {
    expect(await saveItem(db, 'offices', { name: '   ' })).toEqual({ ok: false, error: 'Name is required' });
  });

  test('a name already used, in any case and with spaces around it, is refused', async () => {
    expect(await saveItem(db, 'offices', { name: ' hrmo ' })).toEqual({ ok: false, error: 'This name is already used' });
    expect(await saveItem(db, 'employment_statuses', { name: 'casual' })).toEqual({ ok: false, error: 'This name is already used' });
  });

  test('renaming an Office to its own name in another case is allowed', async () => {
    const id = await idOf('offices', 'HRMO');
    expect(await saveItem(db, 'offices', { id, name: 'hrmo' })).toEqual({ ok: true, id });
    expect(await names('offices')).toContain('hrmo');
  });

  test("renaming to an archived Office's name is refused", async () => {
    const old = await add('offices', 'Old Office');
    await setItemArchived(db, 'offices', old, true);
    const id = await idOf('offices', 'HRMO');
    expect(await saveItem(db, 'offices', { id, name: 'OLD OFFICE' })).toEqual({ ok: false, error: 'This name is already used' });
  });

  test('archive hides an Office from active lists and New checklist, restore brings it back in the same place', async () => {
    const id = await idOf('offices', 'HRMO');
    const before = await names('offices');
    await setItemArchived(db, 'offices', id, true);
    expect(await names('offices')).not.toContain('HRMO');
    expect((await listActiveOffices(db)).map((o) => o.name)).not.toContain('HRMO');
    expect(await names('offices', true)).toEqual(['HRMO']);
    await setItemArchived(db, 'offices', id, false);
    expect(await names('offices')).toEqual(before);
  });

  test('an Office with Employees cannot be permanently deleted', async () => {
    const id = await idOf('offices', 'HRMO');
    expect(await deleteItem(db, 'offices', id)).toEqual({ ok: false, error: 'Checklists or Employees use this Office. Archive it instead.' });
    expect(await names('offices')).toContain('HRMO');
  });

  test('an Office with a Checklist but no Employees cannot be permanently deleted', async () => {
    const id = await idOf('offices', 'HRMO');
    await startChecklist(db, id, '2026-12-07', '08:00');
    await db.runAsync('UPDATE employees SET office_id = ? WHERE office_id = ?', await idOf('offices', 'MSWDO'), id);
    expect(await deleteItem(db, 'offices', id)).toEqual({ ok: false, error: 'Checklists or Employees use this Office. Archive it instead.' });
  });

  test('an unused Office is permanently deleted', async () => {
    const id = await add('offices', 'DTI Annex');
    expect(await deleteItem(db, 'offices', id)).toEqual({ ok: true });
    expect(await names('offices')).not.toContain('DTI Annex');
  });

  test('an Employment Status used by an Employee cannot be permanently deleted', async () => {
    const id = await idOf('employment_statuses', 'CASUAL');
    expect(await deleteItem(db, 'employment_statuses', id)).toEqual({
      ok: false,
      error: 'Employees or Checklist Entries use this Employment Status. Archive it instead.',
    });
  });

  test('an Employment Status used only by a past Entry cannot be permanently deleted', async () => {
    const trainee = await add('employment_statuses', 'TRAINEE');
    const hrmo = await idOf('offices', 'HRMO');
    const emp = await db.getFirstAsync<{ id: number; status_id: number }>('SELECT id, status_id FROM employees WHERE office_id = ? LIMIT 1', hrmo);
    await db.runAsync('UPDATE employees SET status_id = ? WHERE id = ?', trainee, emp!.id);
    await startChecklist(db, hrmo, '2026-12-07', '08:00');
    await db.runAsync('UPDATE employees SET status_id = ? WHERE id = ?', emp!.status_id, emp!.id);
    expect(await deleteItem(db, 'employment_statuses', trainee)).toEqual({
      ok: false,
      error: 'Employees or Checklist Entries use this Employment Status. Archive it instead.',
    });
  });

  test('Move down swaps a Status with the next one, Move up on the first changes nothing', async () => {
    const permanent = await idOf('employment_statuses', 'PERMANENT');
    await moveItem(db, 'employment_statuses', permanent, -1);
    expect(await names('employment_statuses')).toEqual(['PERMANENT', 'CO-TERMINOUS', 'CASUAL', 'CONTRACT', 'JOB ORDER']);
    await moveItem(db, 'employment_statuses', permanent, 1);
    expect(await names('employment_statuses')).toEqual(['CO-TERMINOUS', 'PERMANENT', 'CASUAL', 'CONTRACT', 'JOB ORDER']);
  });

  test('a moved Status skips archived ones', async () => {
    await setItemArchived(db, 'employment_statuses', await idOf('employment_statuses', 'CO-TERMINOUS'), true);
    await moveItem(db, 'employment_statuses', await idOf('employment_statuses', 'CASUAL'), -1);
    expect(await names('employment_statuses')).toEqual(['CASUAL', 'PERMANENT', 'CONTRACT', 'JOB ORDER']);
  });

  test('new Checklists group Employees by the new Status order', async () => {
    const jobOrder = await idOf('employment_statuses', 'JOB ORDER');
    for (let i = 0; i < 4; i++) await moveItem(db, 'employment_statuses', jobOrder, -1);
    expect((await names('employment_statuses'))[0]).toBe('JOB ORDER');
    const r = await startChecklist(db, await idOf('offices', 'HRMO'), '2026-12-07', '08:00');
    if (!r.ok) throw new Error(r.error);
    // HRMO has 8 JOB ORDER and 2 PERMANENT Employees.
    expect((await getChecklist(db, r.checklistId)).entries.map((e) => e.status)).toEqual([...Array(8).fill('JOB ORDER'), 'PERMANENT', 'PERMANENT']);
  });
});

describe('Employees', () => {
  const blank: EmployeeInput = { last: '', first: '', middle: '', ext: '', position: '', officeId: null, statusId: null };
  const input = async (over: Partial<EmployeeInput> = {}): Promise<EmployeeInput> => ({
    ...blank,
    last: 'Lim',
    first: 'Dan',
    officeId: await idOf('offices', 'HRMO'),
    statusId: await idOf('employment_statuses', 'CASUAL'),
    ...over,
  });
  const joanne = async () => (await db.getFirstAsync<{ id: number }>("SELECT id FROM employees WHERE last = 'ESTRADA' AND first = 'JOANNE'"))!.id;
  const count = async () => (await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM employees'))!.n;
  const checklistNames = async (office: string, time: string) => {
    const r = await startChecklist(db, await idOf('offices', office), '2026-12-07', time);
    if (!r.ok) throw new Error(r.error);
    const c = await getChecklist(db, r.checklistId);
    return { office: c.officeName, names: c.entries.map((e) => e.name) };
  };

  test('each missing required field has its own error and nothing is saved', async () => {
    const before = await count();
    expect(await saveEmployee(db, blank)).toEqual({
      ok: false,
      errors: {
        last: 'Last name is required',
        first: 'First name is required',
        officeId: 'Office is required',
        statusId: 'Employment Status is required',
      },
    });
    expect(await count()).toBe(before);
  });

  test('an Employee already active in the same Office is refused, in any case', async () => {
    const r = await saveEmployee(db, await input({ last: ' estrada ', first: 'Joanne', middle: 'm' }));
    expect(r).toEqual({ ok: false, errors: { form: 'This Employee already exists in HRMO.' } });
  });

  test('the same name saves in another Office, or when the one in this Office is archived', async () => {
    expect((await saveEmployee(db, await input({ last: 'ESTRADA', first: 'JOANNE', middle: 'M', officeId: await idOf('offices', 'MSWDO') }))).ok).toBe(true);
    await setEmployeeArchived(db, await joanne(), true);
    expect((await saveEmployee(db, await input({ last: 'ESTRADA', first: 'JOANNE', middle: 'M' }))).ok).toBe(true);
  });

  test('an archived Office or Status cannot be picked for a new Employee', async () => {
    const office = await idOf('offices', 'MSWDO');
    const status = await idOf('employment_statuses', 'CASUAL');
    await setItemArchived(db, 'offices', office, true);
    await setItemArchived(db, 'employment_statuses', status, true);
    expect(await saveEmployee(db, await input({ officeId: office, statusId: status }))).toEqual({
      ok: false,
      errors: { officeId: 'Office is required', statusId: 'Employment Status is required' },
    });
  });

  test('an Employee keeps an archived Status when another field is edited', async () => {
    const id = await joanne();
    const e = (await listEmployees(db, false)).find((r) => r.id === id)!;
    await setItemArchived(db, 'employment_statuses', e.statusId, true);
    const r = await saveEmployee(db, { ...e, position: 'Clerk' });
    expect(r).toEqual({ ok: true, id });
    expect((await listEmployees(db, false)).find((x) => x.id === id)).toMatchObject({ position: 'Clerk', statusId: e.statusId });
  });

  test('a transfer puts the Employee on the new Office\'s new Checklists and keeps past ones under the old Office', async () => {
    const before = await checklistNames('HRMO', '08:00');
    expect(before.names).toContain('JOANNE M. ESTRADA');
    const e = (await listEmployees(db, false)).find((r) => r.name === 'JOANNE M. ESTRADA')!;
    expect((await saveEmployee(db, { ...e, officeId: await idOf('offices', 'MSWDO') })).ok).toBe(true);
    expect((await checklistNames('MSWDO', '09:00')).names).toContain('JOANNE M. ESTRADA');
    expect((await checklistNames('HRMO', '09:00')).names).not.toContain('JOANNE M. ESTRADA');
    const past = await getChecklist(db, (await db.getFirstAsync<{ id: number }>("SELECT id FROM checklists WHERE time = '08:00'"))!.id);
    expect(past.officeName).toBe('HRMO');
    expect(past.entries.map((x) => x.name)).toContain('JOANNE M. ESTRADA');
  });

  test('an archived Employee is left off new Checklists and stays on past ones, restore puts them back', async () => {
    await checklistNames('HRMO', '08:00');
    const id = await joanne();
    await setEmployeeArchived(db, id, true);
    expect((await checklistNames('HRMO', '09:00')).names).not.toContain('JOANNE M. ESTRADA');
    const past = await getChecklist(db, (await db.getFirstAsync<{ id: number }>("SELECT id FROM checklists WHERE time = '08:00'"))!.id);
    expect(past.entries.map((x) => x.name)).toContain('JOANNE M. ESTRADA');
    expect((await listEmployees(db, true)).map((r) => r.id)).toEqual([id]);
    await setEmployeeArchived(db, id, false);
    expect((await checklistNames('HRMO', '10:00')).names).toContain('JOANNE M. ESTRADA');
  });

  test('an Employee on a past Checklist cannot be permanently deleted, a new one can', async () => {
    await checklistNames('HRMO', '08:00');
    expect(await deleteEmployee(db, await joanne())).toEqual({ ok: false, error: 'This Employee is on past Checklists. Archive them instead.' });
    const r = await saveEmployee(db, await input());
    if (!r.ok) throw new Error('expected ok');
    expect(await deleteEmployee(db, r.id)).toEqual({ ok: true });
    expect((await listEmployees(db, false)).map((x) => x.id)).not.toContain(r.id);
  });
});
