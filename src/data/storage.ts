import * as SQLite from 'expo-sqlite';

import type { Expense } from '@/lib/expense';
import { DEFAULT_SETTINGS, type Settings, type Storage } from './types';

/** Add new steps at the end. Never edit an old one, because phones have already run it. */
const MIGRATIONS = [
  `CREATE TABLE expenses (
     id TEXT PRIMARY KEY NOT NULL,
     amount INTEGER NOT NULL CHECK (amount > 0),
     category TEXT NOT NULL,
     note TEXT NOT NULL,
     day TEXT NOT NULL,
     source TEXT NOT NULL,
     createdAt INTEGER NOT NULL
   );
   CREATE INDEX expenses_day ON expenses (day);
   CREATE TABLE settings (id INTEGER PRIMARY KEY CHECK (id = 1), json TEXT NOT NULL);`,
];

let opening: Promise<SQLite.SQLiteDatabase> | null = null;

function database() {
  opening ??= open().catch((error) => {
    opening = null; // let the next call try again
    throw error;
  });
  return opening;
}

async function open() {
  const db = await SQLite.openDatabaseAsync('viyadam.db');
  await db.execAsync('PRAGMA journal_mode = WAL');
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  for (let version = row?.user_version ?? 0; version < MIGRATIONS.length; version++) {
    await db.withExclusiveTransactionAsync(async (tx) => {
      await tx.execAsync(MIGRATIONS[version]);
      await tx.execAsync(`PRAGMA user_version = ${version + 1}`);
    });
  }
  return db;
}

export const storage: Storage = {
  async load() {
    const db = await database();
    const expenses = await db.getAllAsync<Expense>('SELECT id, amount, category, note, day, source, createdAt FROM expenses');
    const saved = await db.getFirstAsync<{ json: string }>('SELECT json FROM settings WHERE id = 1');
    return { expenses, settings: { ...DEFAULT_SETTINGS, ...(saved ? (JSON.parse(saved.json) as Partial<Settings>) : {}) } };
  },
  async put(expenses) {
    const db = await database();
    await db.withExclusiveTransactionAsync(async (tx) => {
      for (const e of expenses) {
        await tx.runAsync(
          'INSERT OR REPLACE INTO expenses (id, amount, category, note, day, source, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?)',
          [e.id, e.amount, e.category, e.note, e.day, e.source, e.createdAt],
        );
      }
    });
  },
  async remove(id) {
    await (await database()).runAsync('DELETE FROM expenses WHERE id = ?', [id]);
  },
  async saveSettings(settings) {
    await (await database()).runAsync('INSERT OR REPLACE INTO settings (id, json) VALUES (1, ?)', [JSON.stringify(settings)]);
  },
  async clear() {
    await (await database()).execAsync('DELETE FROM expenses');
  },
};
