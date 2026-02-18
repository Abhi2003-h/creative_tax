import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';
import { app } from 'electron';
import { runGlobalMigrations } from './migrations/global/001_initial';
import { runCompanyMigrations } from './migrations/company/001_initial';

/**
 * Three-level database architecture:
 * 1. Global DB: app config, users, licenses, sync log
 * 2. User Meta DB: company registry per user
 * 3. Company DB: all accounting data per company
 */

let globalDb: Database.Database | null = null;
const userMetaDbs: Map<string, Database.Database> = new Map();
const companyDbs: Map<string, Database.Database> = new Map();

function getDataPath(): string {
  const userDataPath = app?.getPath?.('userData') || path.join(process.env.APPDATA || '.', 'CreativeTaxSolution');
  return userDataPath;
}

function ensureDir(dirPath: string): void {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}

function configurePragmas(db: Database.Database): void {
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.pragma('busy_timeout = 5000');
}

// ─── Global Database ─────────────────────────────────────────────────────────

export function getGlobalDb(): Database.Database {
  if (globalDb) return globalDb;

  const dataPath = getDataPath();
  ensureDir(dataPath);

  const dbPath = path.join(dataPath, 'creativetax_global.db');
  globalDb = new Database(dbPath);
  configurePragmas(globalDb);
  runGlobalMigrations(globalDb);

  return globalDb;
}

// ─── User Meta Database ──────────────────────────────────────────────────────

export function getUserMetaDb(userId: string): Database.Database {
  const existing = userMetaDbs.get(userId);
  if (existing) return existing;

  const dataPath = getDataPath();
  const userDir = path.join(dataPath, 'data', userId);
  ensureDir(userDir);
  ensureDir(path.join(userDir, 'companies'));

  const dbPath = path.join(userDir, 'user_meta.db');
  const db = new Database(dbPath);
  configurePragmas(db);

  // Create company registry table
  db.exec(`
    CREATE TABLE IF NOT EXISTS company_registry (
      id TEXT PRIMARY KEY,
      company_name TEXT NOT NULL,
      db_filename TEXT NOT NULL UNIQUE,
      gstin TEXT,
      financial_year_start DATE NOT NULL,
      state TEXT NOT NULL,
      state_code TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      last_opened DATETIME,
      is_deleted INTEGER DEFAULT 0,
      last_modified DATETIME DEFAULT CURRENT_TIMESTAMP,
      is_synced INTEGER DEFAULT 0
    );
  `);

  userMetaDbs.set(userId, db);
  return db;
}

// ─── Company Database ────────────────────────────────────────────────────────

export function getCompanyDb(userId: string, companyId: string): Database.Database {
  const key = `${userId}:${companyId}`;
  const existing = companyDbs.get(key);
  if (existing) return existing;

  const dataPath = getDataPath();
  const companiesDir = path.join(dataPath, 'data', userId, 'companies');
  ensureDir(companiesDir);

  const dbPath = path.join(companiesDir, `${companyId}.db`);
  const db = new Database(dbPath);
  configurePragmas(db);
  runCompanyMigrations(db);

  companyDbs.set(key, db);
  return db;
}

export function getCompanyDbPath(userId: string, companyId: string): string {
  const dataPath = getDataPath();
  return path.join(dataPath, 'data', userId, 'companies', `${companyId}.db`);
}

// ─── Connection Management ───────────────────────────────────────────────────

export function closeCompanyDb(userId: string, companyId: string): void {
  const key = `${userId}:${companyId}`;
  const db = companyDbs.get(key);
  if (db) {
    db.close();
    companyDbs.delete(key);
  }
}

export function closeUserMetaDb(userId: string): void {
  const db = userMetaDbs.get(userId);
  if (db) {
    db.close();
    userMetaDbs.delete(userId);
  }
}

export function closeAllDatabases(): void {
  for (const [key, db] of companyDbs) {
    db.close();
  }
  companyDbs.clear();

  for (const [key, db] of userMetaDbs) {
    db.close();
  }
  userMetaDbs.clear();

  if (globalDb) {
    globalDb.close();
    globalDb = null;
  }
}
