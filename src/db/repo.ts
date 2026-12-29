import { openDatabaseSync } from 'expo-sqlite';
import type { Status } from '@/library/types';

export type LogEntry = { batch: number; assetId: string; prev: Status | null; next: Status; at: number };
export type Day = { day: string; reviewed: number; binned: number };
export type Deletion = { at: number; count: number; bytes: number };

const LOG_LIMIT = 500;

export function createRepo(name = 'vistara.db') {
  const db = openDatabaseSync(name);
  db.execSync(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS decisions (asset_id TEXT PRIMARY KEY, status TEXT NOT NULL, decided_at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS log (seq INTEGER PRIMARY KEY AUTOINCREMENT, batch INTEGER NOT NULL, asset_id TEXT NOT NULL, prev TEXT, next TEXT NOT NULL, at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS days (day TEXT PRIMARY KEY, reviewed INTEGER NOT NULL, binned INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS deletions (id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, count INTEGER NOT NULL, bytes INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS hashes (asset_id TEXT PRIMARY KEY, hash TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS sizes (asset_id TEXT PRIMARY KEY, bytes INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
  `);

  const setDecision = (id: string, status: Status | null, at: number) =>
    status === null
      ? db.runSync('DELETE FROM decisions WHERE asset_id = ?', id)
      : db.runSync('INSERT OR REPLACE INTO decisions VALUES (?, ?, ?)', id, status, at);

  const saveDay = (d: Day) =>
    d.reviewed > 0
      ? db.runSync('INSERT OR REPLACE INTO days VALUES (?, ?, ?)', d.day, d.reviewed, d.binned)
      : db.runSync('DELETE FROM days WHERE day = ?', d.day);

  return {
    load() {
      const settings: Record<string, string> = {};
      for (const r of db.getAllSync<{ key: string; value: string }>('SELECT * FROM settings')) settings[r.key] = r.value;
      db.runSync('DELETE FROM log WHERE seq <= (SELECT MAX(seq) FROM log) - ?', LOG_LIMIT);
      return {
        decisions: new Map(
          db.getAllSync<{ asset_id: string; status: Status }>('SELECT asset_id, status FROM decisions').map((r) => [r.asset_id, r.status]),
        ),
        log: db.getAllSync<LogEntry>('SELECT batch, asset_id AS assetId, prev, next, at FROM log ORDER BY seq'),
        days: db.getAllSync<Day>('SELECT day, reviewed, binned FROM days ORDER BY day'),
        deletions: db.getAllSync<Deletion>('SELECT at, count, bytes FROM deletions ORDER BY id'),
        hashes: new Map(db.getAllSync<{ asset_id: string; hash: string }>('SELECT * FROM hashes').map((r) => [r.asset_id, r.hash])),
        sizes: new Map(db.getAllSync<{ asset_id: string; bytes: number }>('SELECT * FROM sizes').map((r) => [r.asset_id, r.bytes])),
        settings,
      };
    },
    decide(entries: readonly LogEntry[], day: Day) {
      db.withTransactionSync(() => {
        for (const e of entries) {
          setDecision(e.assetId, e.next, e.at);
          db.runSync('INSERT INTO log (batch, asset_id, prev, next, at) VALUES (?, ?, ?, ?, ?)', e.batch, e.assetId, e.prev, e.next, e.at);
        }
        saveDay(day);
      });
    },
    undo(entries: readonly LogEntry[], day: Day) {
      db.withTransactionSync(() => {
        for (const e of entries) setDecision(e.assetId, e.prev, e.at);
        if (entries[0]) db.runSync('DELETE FROM log WHERE batch = ?', entries[0].batch);
        saveDay(day);
      });
    },
    /** Takes something out of the bin. It is no longer undoable from the deck. */
    restore(ids: readonly string[], at: number) {
      db.withTransactionSync(() => {
        for (const id of ids) {
          setDecision(id, 'keep', at);
          db.runSync('DELETE FROM log WHERE asset_id = ?', id);
        }
      });
    },
    /** Call only after iOS confirms the deletion. */
    recordDeletion(ids: readonly string[], deletion: Deletion) {
      db.withTransactionSync(() => {
        for (const id of ids)
          for (const table of ['decisions', 'log', 'hashes', 'sizes']) db.runSync(`DELETE FROM ${table} WHERE asset_id = ?`, id);
        db.runSync('INSERT INTO deletions (at, count, bytes) VALUES (?, ?, ?)', deletion.at, deletion.count, deletion.bytes);
      });
    },
    saveHash: (id: string, hash: string) => void db.runSync('INSERT OR REPLACE INTO hashes VALUES (?, ?)', id, hash),
    saveSize: (id: string, bytes: number) => void db.runSync('INSERT OR REPLACE INTO sizes VALUES (?, ?)', id, bytes),
    saveSetting: (key: string, value: string) => void db.runSync('INSERT OR REPLACE INTO settings VALUES (?, ?)', key, value),
    /** Forgets keep/bin choices. Totals and streaks stay. */
    resetProgress: () => db.execSync('DELETE FROM decisions; DELETE FROM log;'),
  };
}

export type Repo = ReturnType<typeof createRepo>;
