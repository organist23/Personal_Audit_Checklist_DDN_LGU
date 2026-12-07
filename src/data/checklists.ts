import { writeTx, type Db } from './db';
import { displayName } from './names';

export type Mark = 'P' | 'A' | 'TO' | 'PLS' | 'LEAVE' | 'OFFSET';
export type Late = 'LATE' | 'UT';
export type Entry = {
  id: number;
  no: number;
  employeeId: number;
  name: string;
  status: string;
  mark: Mark | null;
  late: Late | null;
  timeIn: string | null;
  timeOut: string | null;
  remarks: string;
};
export type EntryEdit = Pick<Entry, 'id' | 'mark' | 'late' | 'timeIn' | 'timeOut' | 'remarks'>;
export type Checklist = {
  id: number;
  officeName: string;
  date: string;
  time: string;
  editedBy: string | null;
  editedAt: string | null;
  entries: Entry[];
};

const NO_EMPLOYEES = 'This Office has no active Employees' as const;

export function listActiveOffices(db: Db): Promise<{ id: number; name: string; employeeCount: number }[]> {
  return db.getAllAsync(
    `SELECT o.id, o.name, COUNT(e.id) AS employeeCount FROM offices o
     LEFT JOIN employees e ON e.office_id = o.id AND e.archived_at IS NULL
     WHERE o.archived_at IS NULL GROUP BY o.id ORDER BY o.sort_order`,
  );
}

export async function startChecklist(
  db: Db,
  officeId: number,
  date: string,
  time: string,
): Promise<{ ok: true; checklistId: number; existed: boolean } | { ok: false; error: typeof NO_EMPLOYEES }> {
  let result: { ok: true; checklistId: number; existed: boolean } | { ok: false; error: typeof NO_EMPLOYEES } = {
    ok: false,
    error: NO_EMPLOYEES,
  };
  await writeTx(db, async () => {
    const existing = await db.getFirstAsync<{ id: number }>(
      'SELECT id FROM checklists WHERE office_id = ? AND date = ? AND time = ?', officeId, date, time,
    );
    if (existing) {
      result = { ok: true, checklistId: existing.id, existed: true };
      return;
    }
    const active = await db.getFirstAsync('SELECT 1 FROM employees WHERE office_id = ? AND archived_at IS NULL LIMIT 1', officeId);
    if (!active) return;
    const id = (await db.runAsync('INSERT INTO checklists (office_id, date, time) VALUES (?, ?, ?)', officeId, date, time)).lastInsertRowId;
    await db.runAsync(
      `INSERT INTO entries (checklist_id, employee_id, status_id, sort_no)
       SELECT ?, e.id, e.status_id, ROW_NUMBER() OVER (ORDER BY s.sort_order, e.last, e.first, e.middle)
       FROM employees e JOIN employment_statuses s ON s.id = e.status_id
       WHERE e.office_id = ? AND e.archived_at IS NULL`,
      id, officeId,
    );
    result = { ok: true, checklistId: id, existed: false };
  });
  return result;
}

export async function getChecklist(db: Db, id: number): Promise<Checklist> {
  const c = await db.getFirstAsync<Omit<Checklist, 'entries'>>(
    `SELECT c.id, o.name AS officeName, c.date, c.time, a.full_name AS editedBy, c.edited_at AS editedAt
     FROM checklists c JOIN offices o ON o.id = c.office_id LEFT JOIN admins a ON a.id = c.edited_by WHERE c.id = ?`,
    id,
  );
  if (!c) throw new Error(`Checklist ${id} not found`);
  const rows = await db.getAllAsync<any>(
    `SELECT n.id, n.sort_no AS no, n.employee_id AS employeeId, e.first, e.middle, e.last, e.ext, s.name AS status,
            n.mark, n.late, n.time_in AS timeIn, n.time_out AS timeOut, n.remarks
     FROM entries n JOIN employees e ON e.id = n.employee_id JOIN employment_statuses s ON s.id = n.status_id
     WHERE n.checklist_id = ? ORDER BY n.sort_no`,
    id,
  );
  const entries = rows.map(({ first, middle, last, ext, ...r }) => ({ ...r, name: displayName({ first, middle, last, ext }) }));
  return { ...c, entries };
}

// The latest Checklist of each Office on the date, in Office order (All-Offices export, US-15).
export async function latestChecklists(db: Db, date: string): Promise<Checklist[]> {
  const ids = await db.getAllAsync<{ id: number }>(
    `SELECT c.id FROM checklists c JOIN offices o ON o.id = c.office_id
     WHERE c.date = ? AND c.time = (SELECT MAX(c2.time) FROM checklists c2 WHERE c2.office_id = c.office_id AND c2.date = c.date)
     ORDER BY o.sort_order`,
    date,
  );
  return Promise.all(ids.map((r) => getChecklist(db, r.id)));
}

export async function saveEntries(
  db: Db,
  checklistId: number,
  adminId: number,
  entries: EntryEdit[],
): Promise<{ ok: true } | { ok: false; errors: Record<number, string> }> {
  const errors: Record<number, string> = {};
  for (const e of entries) {
    if (e.timeIn && e.timeOut && e.timeOut < e.timeIn) errors[e.id] = 'Time Out is earlier than Time In';
  }
  if (Object.keys(errors).length) return { ok: false, errors };
  await writeTx(db, async () => {
    for (const e of entries) {
      await db.runAsync(
        'UPDATE entries SET mark = ?, late = ?, time_in = ?, time_out = ?, remarks = ? WHERE id = ? AND checklist_id = ?',
        e.mark, e.mark === 'P' ? e.late : null, e.timeIn, e.timeOut, e.remarks.trim(), e.id, checklistId,
      );
    }
    await db.runAsync('UPDATE checklists SET edited_by = ?, edited_at = ? WHERE id = ?', adminId, new Date().toISOString(), checklistId);
  });
  return { ok: true };
}

export type ChecklistRow = {
  id: number;
  officeName: string;
  date: string;
  time: string;
  employeeCount: number;
  markedCount: number;
  editedBy: string | null;
  editedAt: string | null;
};

export function listChecklists(db: Db, filter: { officeId?: number; date?: string }): Promise<ChecklistRow[]> {
  return db.getAllAsync<ChecklistRow>(
    `SELECT c.id, o.name AS officeName, c.date, c.time, COUNT(n.id) AS employeeCount, COUNT(n.mark) AS markedCount,
            a.full_name AS editedBy, c.edited_at AS editedAt
     FROM checklists c JOIN offices o ON o.id = c.office_id LEFT JOIN entries n ON n.checklist_id = c.id
     LEFT JOIN admins a ON a.id = c.edited_by
     WHERE (? IS NULL OR c.office_id = ?) AND (? IS NULL OR c.date = ?)
     GROUP BY c.id ORDER BY c.date DESC, c.time DESC, o.sort_order`,
    filter.officeId ?? null, filter.officeId ?? null, filter.date ?? null, filter.date ?? null,
  );
}

const SLOT_TAKEN = 'This Office already has a Checklist at that date and time.' as const;

export async function moveChecklist(
  db: Db,
  id: number,
  date: string,
  time: string,
  adminId: number,
): Promise<{ ok: true } | { ok: false; error: typeof SLOT_TAKEN }> {
  let taken = false;
  await writeTx(db, async () => {
    taken = !!(await db.getFirstAsync(
      'SELECT 1 FROM checklists WHERE office_id = (SELECT office_id FROM checklists WHERE id = ?) AND date = ? AND time = ? AND id <> ?',
      id, date, time, id,
    ));
    // A move is an edit (US-11), so it updates last edited by / at.
    if (!taken) {
      await db.runAsync(
        'UPDATE checklists SET date = ?, time = ?, edited_by = ?, edited_at = ? WHERE id = ?',
        date, time, adminId, new Date().toISOString(), id,
      );
    }
  });
  return taken ? { ok: false, error: SLOT_TAKEN } : { ok: true };
}

// Permanent Delete: Entries go with it (ON DELETE CASCADE).
export async function deleteChecklist(db: Db, id: number): Promise<void> {
  await writeTx(db, async () => {
    await db.runAsync('DELETE FROM checklists WHERE id = ?', id);
  });
}
