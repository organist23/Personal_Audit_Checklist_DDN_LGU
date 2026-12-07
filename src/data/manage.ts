import { writeTx, type Db } from './db';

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
