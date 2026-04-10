import Database from 'better-sqlite3';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { existsSync, mkdirSync } from 'fs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const DATA_DIR = join(__dirname, '..', 'data');
if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true });

const DB_PATH = join(DATA_DIR, 'crm.sqlite');
export const db = new Database(DB_PATH);

// Enable WAL mode for better concurrent read performance
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

export function initDb() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS leads (
      id          TEXT PRIMARY KEY,
      name        TEXT NOT NULL,
      email       TEXT NOT NULL,
      phone       TEXT,
      title       TEXT,
      company     TEXT,
      industry    TEXT,
      lead_source TEXT,
      status      TEXT DEFAULT 'new',
      lead_score  INTEGER DEFAULT 0,
      assigned_rep TEXT,
      account_id  TEXT,
      tags        TEXT DEFAULT '[]',
      created_at  TEXT DEFAULT (datetime('now')),
      updated_at  TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS accounts (
      id              TEXT PRIMARY KEY,
      company_name    TEXT NOT NULL,
      industry        TEXT,
      company_size    TEXT,
      location        TEXT,
      revenue_estimate REAL DEFAULT 0,
      website         TEXT,
      created_at      TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS deals (
      id          TEXT PRIMARY KEY,
      account_id  TEXT,
      lead_id     TEXT,
      title       TEXT,
      value       REAL DEFAULT 0,
      stage       TEXT DEFAULT 'New Lead',
      probability INTEGER DEFAULT 10,
      close_date  TEXT,
      created_at  TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS activities (
      id        TEXT PRIMARY KEY,
      lead_id   TEXT NOT NULL,
      type      TEXT NOT NULL,
      notes     TEXT,
      timestamp TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS tasks (
      id                TEXT PRIMARY KEY,
      lead_id           TEXT NOT NULL,
      task_type         TEXT,
      description       TEXT,
      due_date          TEXT,
      status            TEXT DEFAULT 'pending',
      created_by        TEXT DEFAULT 'user',
      automation_rule_id TEXT,
      created_at        TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS notes (
      id         TEXT PRIMARY KEY,
      lead_id    TEXT NOT NULL,
      content    TEXT NOT NULL,
      created_by TEXT DEFAULT 'user',
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS automation_rules (
      id         TEXT PRIMARY KEY,
      name       TEXT NOT NULL,
      trigger    TEXT NOT NULL,
      action     TEXT NOT NULL,
      is_active  INTEGER DEFAULT 1,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id         TEXT PRIMARY KEY,
      title      TEXT NOT NULL,
      message    TEXT NOT NULL,
      type       TEXT DEFAULT 'info',
      lead_id    TEXT,
      read       INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS email_queue (
      id                TEXT PRIMARY KEY,
      lead_id           TEXT,
      subject           TEXT,
      body              TEXT,
      status            TEXT DEFAULT 'queued',
      automation_rule_id TEXT,
      scheduled_at      TEXT DEFAULT (datetime('now')),
      created_at        TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS workspaces (
      id         TEXT PRIMARY KEY,
      name       TEXT NOT NULL,
      slug       TEXT UNIQUE NOT NULL,
      owner      TEXT NOT NULL,
      plan       TEXT DEFAULT 'solo',
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS workspace_members (
      id           TEXT PRIMARY KEY,
      workspace_id TEXT NOT NULL,
      email        TEXT NOT NULL,
      role         TEXT DEFAULT 'member',
      invited_by   TEXT,
      joined_at    TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS lead_relationships (
      id           TEXT PRIMARY KEY,
      from_lead_id TEXT NOT NULL,
      to_lead_id   TEXT NOT NULL,
      type         TEXT NOT NULL,
      strength     REAL DEFAULT 1.0,
      notes        TEXT,
      created_at   TEXT DEFAULT (datetime('now')),
      UNIQUE(from_lead_id, to_lead_id, type)
    );
  `);

  console.log('✅ SQLite database ready at', DB_PATH);
}
