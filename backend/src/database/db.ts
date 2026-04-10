import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';

const DB_PATH = path.join(__dirname, '..', '..', 'data', 'aviation_stt.db');

/**
 * Open (or create) the SQLite database and initialise the schema.
 * Uses WAL mode for concurrent read performance.
 */
export function createDatabase(): Database.Database {
  const dir = path.dirname(DB_PATH);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  const db = new Database(DB_PATH);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  initSchema(db);
  return db;
}

function initSchema(db: Database.Database): void {
  db.exec(`
    -- How many times each expected phrase has been presented
    CREATE TABLE IF NOT EXISTS phrase_exposure (
      id               INTEGER PRIMARY KEY AUTOINCREMENT,
      expected_phrase  TEXT UNIQUE NOT NULL,
      exposures        INTEGER DEFAULT 0,
      last_seen        DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    -- How often a specific actual token was seen where an expected token was required
    CREATE TABLE IF NOT EXISTS token_mismatch (
      id               INTEGER PRIMARY KEY AUTOINCREMENT,
      expected_phrase  TEXT NOT NULL,
      expected_token   TEXT NOT NULL,
      actual_token     TEXT NOT NULL,
      occurrences      INTEGER DEFAULT 0,
      UNIQUE(expected_phrase, expected_token, actual_token)
    );

    -- Stable corrections derived from token_mismatch once confidence >= threshold
    CREATE TABLE IF NOT EXISTS learned_correction (
      id               INTEGER PRIMARY KEY AUTOINCREMENT,
      actual_token     TEXT NOT NULL UNIQUE,
      corrected_token  TEXT NOT NULL,
      confidence       REAL NOT NULL,
      occurrences      INTEGER NOT NULL,
      last_updated     DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);
}
