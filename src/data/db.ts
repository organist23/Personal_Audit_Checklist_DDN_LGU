import type { SQLiteDatabase } from 'expo-sqlite';

// The subset of expo-sqlite the app uses, so tests can run the same SQL on node:sqlite.
export type Db = Pick<SQLiteDatabase, 'execAsync' | 'runAsync' | 'getFirstAsync' | 'getAllAsync' | 'withTransactionAsync'>;

let queue: Promise<unknown> = Promise.resolve();

// One write transaction at a time: withTransactionAsync does not stop another async write from interleaving.
export function writeTx(db: Db, task: () => Promise<void>): Promise<void> {
  const run = queue.then(() => db.withTransactionAsync(task));
  queue = run.catch(() => undefined);
  return run;
}
