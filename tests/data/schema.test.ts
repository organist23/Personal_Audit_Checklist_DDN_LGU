import { displayName } from '../../src/data/names';
import { migrate, seedIfEmpty } from '../../src/data/schema';
import { openTestDb } from '../support/nodeDb';

async function freshDb() {
  const db = openTestDb();
  await migrate(db);
  await seedIfEmpty(db);
  return db;
}
const count = async (db: any, sql: string, ...p: any[]) => (await db.getFirstAsync(sql, ...p)).n as number;

test('starting data loads 21 Offices in sheet order and 407 Employees', async () => {
  const db = await freshDb();
  const offices = await db.getAllAsync<{ name: string }>('SELECT name FROM offices ORDER BY sort_order');
  expect(offices).toHaveLength(21);
  expect(offices[0].name).toBe('HRMO');
  expect(offices[1].name).toBe("MAYOR'S OFFICE");
  expect(offices[10].name).toBe('RHU');
  expect(offices[16].name).toBe('SUB OFFICE');
  expect(offices[20].name).toBe('MASSO');
  expect(await count(db, 'SELECT COUNT(*) n FROM employees')).toBe(407);
});

test('HRMO starts with its 10 Employees', async () => {
  const db = await freshDb();
  const rows = await db.getAllAsync<any>(
    `SELECT e.first, e.middle, e.last, e.ext, s.name status FROM employees e
     JOIN offices o ON o.id = e.office_id JOIN employment_statuses s ON s.id = e.status_id WHERE o.name = 'HRMO'`,
  );
  const names = rows.map(displayName);
  expect(names).toHaveLength(10);
  expect(names).toContain('JOANNE M. ESTRADA');
  expect(names).toContain('JENNYVE C. TANGO');
  expect(rows.filter((r) => r.status === 'PERMANENT')).toHaveLength(2);
  expect(rows.filter((r) => r.status === 'JOB ORDER')).toHaveLength(8);
});

test('GSO holds BENEDICK C. BAYLE once', async () => {
  const db = await freshDb();
  expect(
    await count(db, `SELECT COUNT(*) n FROM employees e JOIN offices o ON o.id = e.office_id
      WHERE o.name = 'GSO' AND e.first = 'BENEDICK' AND e.last = 'BAYLE'`),
  ).toBe(1);
});

test('five Employment Statuses exist in order', async () => {
  const db = await freshDb();
  const rows = await db.getAllAsync<{ name: string }>('SELECT name FROM employment_statuses ORDER BY sort_order');
  expect(rows.map((r) => r.name)).toEqual(['PERMANENT', 'CO-TERMINOUS', 'CASUAL', 'CONTRACT', 'JOB ORDER']);
});

test('reopening never loads starting data twice', async () => {
  const db = await freshDb();
  await migrate(db);
  await seedIfEmpty(db);
  expect(await count(db, 'SELECT COUNT(*) n FROM employees')).toBe(407);
  expect(await count(db, 'SELECT COUNT(*) n FROM offices')).toBe(21);
});

test('a setup interrupted halfway leaves no tables behind, so the next launch can finish it', async () => {
  const db = openTestDb();
  await db.execAsync('CREATE TABLE entries (x)'); // makes the setup fail at its last table
  await expect(migrate(db)).rejects.toThrow();
  expect(await db.getFirstAsync("SELECT 1 FROM sqlite_master WHERE name = 'admins'")).toBeNull();
  await db.execAsync('DROP TABLE entries');
  await migrate(db);
  await seedIfEmpty(db);
  expect(await count(db, 'SELECT COUNT(*) n FROM offices')).toBe(21);
});

test('a version 1 database upgrades to version 2 with no Recovery Code pending for existing Admins', async () => {
  const db = openTestDb();
  await migrate(db);
  await db.execAsync('ALTER TABLE admins DROP COLUMN recovery_pending; PRAGMA user_version = 1');
  await db.runAsync("INSERT INTO admins (full_name, username, password_hash, recovery_hash, created_at) VALUES ('A', 'a', 'x', 'y', 'z')");
  await migrate(db);
  expect(await db.getFirstAsync('PRAGMA user_version')).toEqual({ user_version: 2 });
  expect(await db.getFirstAsync('SELECT recovery_pending p FROM admins')).toEqual({ p: 0 });
});
