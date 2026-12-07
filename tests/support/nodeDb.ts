import { DatabaseSync } from 'node:sqlite';
import type { Db } from '../../src/data/db';

// Real SQLite engine (Node built-in) behind the same async methods expo-sqlite exposes.
export function openTestDb(): Db {
  const raw = new DatabaseSync(':memory:');
  raw.exec('PRAGMA foreign_keys = ON');
  const args = (p: any[]) => (p.length === 1 && Array.isArray(p[0]) ? p[0] : p);
  const db = {
    async execAsync(sql: string) {
      raw.exec(sql);
    },
    async runAsync(sql: string, ...params: any[]) {
      const r = raw.prepare(sql).run(...args(params));
      return { lastInsertRowId: Number(r.lastInsertRowid), changes: Number(r.changes) };
    },
    async getFirstAsync(sql: string, ...params: any[]) {
      return (raw.prepare(sql).get(...args(params)) as any) ?? null;
    },
    async getAllAsync(sql: string, ...params: any[]) {
      return raw.prepare(sql).all(...args(params)) as any[];
    },
    async withTransactionAsync(task: () => Promise<void>) {
      raw.exec('BEGIN');
      try {
        await task();
        raw.exec('COMMIT');
      } catch (e) {
        raw.exec('ROLLBACK');
        throw e;
      }
    },
  };
  return db as unknown as Db;
}
