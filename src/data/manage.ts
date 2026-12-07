import { writeTx, type Db } from './db';
import { displayName } from './names';

// Offices and Employment Statuses have the same columns, so they share these functions.
export type ListTable = 'offices' | 'employment_statuses';
export type ListItem = { id: number; name: string };

const IN_USE: Record<ListTable, string> = {
  offices: 'Checklists or Employees use this Office. Archive it instead.',
  employment_statuses: 'Employees or Checklist Entries use this Employment Status. Archive it instead.',
};
const USES: Record<ListTable, string> = {
  offices: 'SELECT 1 FROM employees WHERE office_id = ? UNION ALL SELECT 1 FROM checklists WHERE office_id = ?',
  employment_statuses: 'SELECT 1 FROM employees WHERE status_id = ? UNION ALL SELECT 1 FROM entries WHERE status_id = ?',
};

export function listItems(db: Db, table: ListTable, archived: boolean): Promise<ListItem[]> {
  return db.getAllAsync(`SELECT id, name FROM ${table} WHERE (archived_at IS NOT NULL) = ? ORDER BY sort_order`, archived ? 1 : 0);
}

export async function saveItem(
  db: Db,
  table: ListTable,
  input: { id?: number; name: string },
): Promise<{ ok: true; id: number } | { ok: false; error: string }> {
  const name = input.name.trim();
  if (!name) return { ok: false, error: 'Name is required' };
  let id = input.id ?? 0;
  let taken = false;
  await writeTx(db, async () => {
    // The name column ignores letter case, so this also catches "hrmo" for "HRMO".
    taken = !!(await db.getFirstAsync(`SELECT 1 FROM ${table} WHERE name = ? AND id <> ?`, name, id));
    if (taken) return;
    if (input.id) await db.runAsync(`UPDATE ${table} SET name = ? WHERE id = ?`, name, input.id);
    else
      id = (
        await db.runAsync(`INSERT INTO ${table} (name, sort_order) VALUES (?, (SELECT COALESCE(MAX(sort_order), -1) + 1 FROM ${table}))`, name)
      ).lastInsertRowId;
  });
  return taken ? { ok: false, error: 'This name is already used' } : { ok: true, id };
}

export async function setItemArchived(db: Db, table: ListTable, id: number, archived: boolean): Promise<void> {
  await db.runAsync(`UPDATE ${table} SET archived_at = ? WHERE id = ?`, archived ? new Date().toISOString() : null, id);
}

// Swaps places with the next active item up (-1) or down (1). Nothing happens at either end.
export async function moveItem(db: Db, table: ListTable, id: number, direction: -1 | 1): Promise<void> {
  await writeTx(db, async () => {
    const me = await db.getFirstAsync<{ sort_order: number }>(`SELECT sort_order FROM ${table} WHERE id = ?`, id);
    if (!me) return;
    const other = await db.getFirstAsync<{ id: number; sort_order: number }>(
      direction < 0
        ? `SELECT id, sort_order FROM ${table} WHERE archived_at IS NULL AND sort_order < ? ORDER BY sort_order DESC LIMIT 1`
        : `SELECT id, sort_order FROM ${table} WHERE archived_at IS NULL AND sort_order > ? ORDER BY sort_order LIMIT 1`,
      me.sort_order,
    );
    if (!other) return;
    await db.runAsync(`UPDATE ${table} SET sort_order = ? WHERE id = ?`, other.sort_order, id);
    await db.runAsync(`UPDATE ${table} SET sort_order = ? WHERE id = ?`, me.sort_order, other.id);
  });
}

export async function itemInUse(db: Db, table: ListTable, id: number): Promise<string | null> {
  return (await db.getFirstAsync(USES[table], id, id)) ? IN_USE[table] : null;
}

export async function deleteItem(db: Db, table: ListTable, id: number): Promise<{ ok: true } | { ok: false; error: string }> {
  let error: string | null = null;
  await writeTx(db, async () => {
    error = await itemInUse(db, table, id);
    if (!error) await db.runAsync(`DELETE FROM ${table} WHERE id = ?`, id);
  });
  return error ? { ok: false, error } : { ok: true };
}

export type EmployeeRow = {
  id: number; name: string; last: string; first: string; middle: string; ext: string; position: string;
  officeId: number; office: string; statusId: number; status: string;
};
export type EmployeeInput = {
  id?: number; last: string; first: string; middle: string; ext: string; position: string; officeId: number | null; statusId: number | null;
};
type EmployeeErrors = Partial<Record<'last' | 'first' | 'officeId' | 'statusId' | 'form', string>>;

export async function listEmployees(db: Db, archived: boolean): Promise<EmployeeRow[]> {
  const rows = await db.getAllAsync<Omit<EmployeeRow, 'name'>>(
    `SELECT e.id, e.last, e.first, e.middle, e.ext, e.position, e.office_id AS officeId, o.name AS office, e.status_id AS statusId, s.name AS status
     FROM employees e JOIN offices o ON o.id = e.office_id JOIN employment_statuses s ON s.id = e.status_id
     WHERE (e.archived_at IS NOT NULL) = ? ORDER BY o.sort_order, e.last, e.first, e.middle`,
    archived ? 1 : 0,
  );
  return rows.map((r) => ({ ...r, name: displayName(r) }));
}

export async function saveEmployee(db: Db, input: EmployeeInput): Promise<{ ok: true; id: number } | { ok: false; errors: EmployeeErrors }> {
  const [last, first, middle, ext, position] = [input.last, input.first, input.middle, input.ext, input.position].map((v) => v.trim());
  const errors: EmployeeErrors = {};
  let id = input.id ?? 0;
  await writeTx(db, async () => {
    // An archived Office or Status can be kept by an Employee who already has it, never newly picked.
    const current = await db.getFirstAsync<{ office_id: number; status_id: number }>('SELECT office_id, status_id FROM employees WHERE id = ?', id);
    const usable = async (table: ListTable, pick: number | null, kept: number | undefined) =>
      pick !== null && (pick === kept || !!(await db.getFirstAsync(`SELECT 1 FROM ${table} WHERE id = ? AND archived_at IS NULL`, pick)));
    if (!last) errors.last = 'Last name is required';
    if (!first) errors.first = 'First name is required';
    if (!(await usable('offices', input.officeId, current?.office_id))) errors.officeId = 'Office is required';
    if (!(await usable('employment_statuses', input.statusId, current?.status_id))) errors.statusId = 'Employment Status is required';
    if (Object.keys(errors).length) return;
    const twin = await db.getFirstAsync<{ office: string }>(
      `SELECT o.name AS office FROM employees e JOIN offices o ON o.id = e.office_id
       WHERE e.office_id = ? AND e.archived_at IS NULL AND e.id <> ?
         AND e.last = ? COLLATE NOCASE AND e.first = ? COLLATE NOCASE AND e.middle = ? COLLATE NOCASE AND e.ext = ? COLLATE NOCASE`,
      input.officeId, id, last, first, middle, ext,
    );
    if (twin) {
      errors.form = `This Employee already exists in ${twin.office}.`;
      return;
    }
    if (input.id)
      await db.runAsync(
        'UPDATE employees SET last = ?, first = ?, middle = ?, ext = ?, position = ?, office_id = ?, status_id = ? WHERE id = ?',
        last, first, middle, ext, position, input.officeId, input.statusId, input.id,
      );
    else
      id = (
        await db.runAsync(
          'INSERT INTO employees (last, first, middle, ext, position, office_id, status_id) VALUES (?, ?, ?, ?, ?, ?, ?)',
          last, first, middle, ext, position, input.officeId, input.statusId,
        )
      ).lastInsertRowId;
  });
  return Object.keys(errors).length ? { ok: false, errors } : { ok: true, id };
}

export async function setEmployeeArchived(db: Db, id: number, archived: boolean): Promise<void> {
  await db.runAsync('UPDATE employees SET archived_at = ? WHERE id = ?', archived ? new Date().toISOString() : null, id);
}

const EMPLOYEE_IN_USE = 'This Employee is on past Checklists. Archive them instead.';

export async function employeeInUse(db: Db, id: number): Promise<string | null> {
  return (await db.getFirstAsync('SELECT 1 FROM entries WHERE employee_id = ? LIMIT 1', id)) ? EMPLOYEE_IN_USE : null;
}

export async function deleteEmployee(db: Db, id: number): Promise<{ ok: true } | { ok: false; error: string }> {
  let error: string | null = null;
  await writeTx(db, async () => {
    error = await employeeInUse(db, id);
    if (!error) await db.runAsync('DELETE FROM employees WHERE id = ?', id);
  });
  return error ? { ok: false, error } : { ok: true };
}
