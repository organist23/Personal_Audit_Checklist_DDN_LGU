import type { Db } from './db';
import { splitName } from './names';
import seed from './seed.json';

const V1 = `
CREATE TABLE admins (
  id INTEGER PRIMARY KEY, full_name TEXT NOT NULL, username TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL, recovery_hash TEXT NOT NULL, archived_at TEXT, created_at TEXT NOT NULL
);
CREATE TABLE session (id INTEGER PRIMARY KEY CHECK (id = 1), admin_id INTEGER NOT NULL REFERENCES admins(id));
CREATE TABLE offices (id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE COLLATE NOCASE, sort_order INTEGER NOT NULL, archived_at TEXT);
CREATE TABLE employment_statuses (id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE COLLATE NOCASE, sort_order INTEGER NOT NULL, archived_at TEXT);
CREATE TABLE employees (
  id INTEGER PRIMARY KEY, last TEXT NOT NULL, first TEXT NOT NULL, middle TEXT NOT NULL DEFAULT '', ext TEXT NOT NULL DEFAULT '',
  position TEXT NOT NULL DEFAULT '', office_id INTEGER NOT NULL REFERENCES offices(id),
  status_id INTEGER NOT NULL REFERENCES employment_statuses(id), archived_at TEXT
);
CREATE TABLE checklists (
  id INTEGER PRIMARY KEY, office_id INTEGER NOT NULL REFERENCES offices(id), date TEXT NOT NULL, time TEXT NOT NULL,
  edited_by INTEGER REFERENCES admins(id), edited_at TEXT, UNIQUE (office_id, date, time)
);
CREATE TABLE entries (
  id INTEGER PRIMARY KEY, checklist_id INTEGER NOT NULL REFERENCES checklists(id) ON DELETE CASCADE,
  employee_id INTEGER NOT NULL REFERENCES employees(id), status_id INTEGER NOT NULL REFERENCES employment_statuses(id),
  sort_no INTEGER NOT NULL,
  mark TEXT CHECK (mark IN ('P','A','TO','PLS','LEAVE','OFFSET')), late TEXT CHECK (late IN ('LATE','UT')),
  time_in TEXT, time_out TEXT, remarks TEXT NOT NULL DEFAULT ''
);
PRAGMA user_version = 1;
`;

// Recovery Code shown but not yet confirmed as written down (a killed app gets a new one).
const V2 = `ALTER TABLE admins ADD COLUMN recovery_pending INTEGER NOT NULL DEFAULT 0;
PRAGMA user_version = 2;`;

export async function migrate(db: Db): Promise<void> {
  await db.execAsync('PRAGMA foreign_keys = ON');
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  // All-or-nothing, so an app killed mid-setup can finish it on the next launch.
  if ((row?.user_version ?? 0) < 1) await db.withTransactionAsync(() => db.execAsync(V1));
  if ((row?.user_version ?? 0) < 2) await db.withTransactionAsync(() => db.execAsync(V2));
}

type SeedEmployee =
  | { name: string; status: string }
  | { last: string; first: string; middle: string; ext: string; position: string; status: string };

export async function seedIfEmpty(db: Db): Promise<void> {
  await db.withTransactionAsync(async () => {
    const has = await db.getFirstAsync('SELECT 1 FROM offices LIMIT 1');
    if (has) return;
    const statusId: Record<string, number> = {};
    for (const [i, name] of seed.statuses.entries()) {
      statusId[name] = (await db.runAsync('INSERT INTO employment_statuses (name, sort_order) VALUES (?, ?)', name, i)).lastInsertRowId;
    }
    for (const [i, office] of seed.offices.entries()) {
      const officeId = (await db.runAsync('INSERT INTO offices (name, sort_order) VALUES (?, ?)', office.name, i)).lastInsertRowId;
      for (const e of office.employees as SeedEmployee[]) {
        // Sheet rows hold one "FIRST M. LAST" name. 2026 list rows are already split and have a Position.
        const n = 'name' in e ? { ...splitName(e.name), position: '' } : e;
        await db.runAsync(
          'INSERT INTO employees (last, first, middle, ext, position, office_id, status_id) VALUES (?, ?, ?, ?, ?, ?, ?)',
          n.last, n.first, n.middle, n.ext, n.position, officeId, statusId[e.status],
        );
      }
    }
  });
}
