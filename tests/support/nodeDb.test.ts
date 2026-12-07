import { openTestDb } from './nodeDb';

test('test database runs SQL like expo-sqlite', async () => {
  const db = openTestDb();
  await db.execAsync('CREATE TABLE t (x INTEGER)');
  await db.runAsync('INSERT INTO t VALUES (?)', 5);
  expect(await db.getFirstAsync('SELECT x FROM t')).toEqual({ x: 5 });
  expect(await db.getAllAsync('SELECT x FROM t')).toHaveLength(1);
});

test('an error inside a transaction leaves nothing written', async () => {
  const db = openTestDb();
  await db.execAsync('CREATE TABLE t (x INTEGER)');
  await expect(
    db.withTransactionAsync(async () => {
      await db.runAsync('INSERT INTO t VALUES (?)', 1);
      throw new Error('boom');
    }),
  ).rejects.toThrow('boom');
  expect(await db.getAllAsync('SELECT x FROM t')).toHaveLength(0);
});
