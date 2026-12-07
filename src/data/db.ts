import type { SQLiteDatabase } from 'expo-sqlite';

// The subset of expo-sqlite the app uses, so tests can run the same SQL on node:sqlite.
export type Db = Pick<SQLiteDatabase, 'execAsync' | 'runAsync' | 'getFirstAsync' | 'getAllAsync' | 'withTransactionAsync'>;
