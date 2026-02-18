import fs from 'fs';
import path from 'path';
import { getCompanyDb, getCompanyDbPath, closeCompanyDb } from '../db/connection';
import { generateId } from '../utils/uuid';

// ─── Backup ──────────────────────────────────────────────────────────────────

export function backupCompany(userId: string, companyId: string, backupDir: string): string {
  const db = getCompanyDb(userId, companyId);
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupFileName = `${companyId}_${timestamp}.db`;
  const backupPath = path.join(backupDir, backupFileName);

  if (!fs.existsSync(backupDir)) {
    fs.mkdirSync(backupDir, { recursive: true });
  }

  // Use SQLite's backup API
  db.backup(backupPath);

  return backupPath;
}

export function backupAllCompanies(userId: string, backupDir: string, companyIds: string[]): string[] {
  const paths: string[] = [];
  for (const companyId of companyIds) {
    try {
      const backupPath = backupCompany(userId, companyId, backupDir);
      paths.push(backupPath);
    } catch (err: any) {
      console.error(`Backup failed for company ${companyId}:`, err.message);
    }
  }
  return paths;
}

// ─── Restore ─────────────────────────────────────────────────────────────────

export function restoreCompany(userId: string, companyId: string, backupPath: string): void {
  if (!fs.existsSync(backupPath)) {
    throw new Error('Backup file not found');
  }

  const dbPath = getCompanyDbPath(userId, companyId);

  // Close existing connection
  closeCompanyDb(userId, companyId);

  // Copy backup over current
  fs.copyFileSync(backupPath, dbPath);

  // Reopen connection (triggers any needed migrations)
  const db = getCompanyDb(userId, companyId);

  // Mark all records as needing re-sync
  const tables = [
    'company_info', 'account_groups', 'ledgers', 'units', 'item_groups', 'items',
    'price_levels', 'item_prices', 'voucher_types', 'vouchers', 'voucher_items',
    'voucher_ledger_entries', 'bill_allocations', 'stock_ledger',
    'bank_statements', 'bank_reconciliation_rules', 'gstr1_data', 'gstr2_import', 'audit_log',
  ];

  db.transaction(() => {
    for (const table of tables) {
      try {
        db.prepare(`UPDATE ${table} SET is_synced = 0`).run();
      } catch {
        // Table might not exist in old backup
      }
    }
  })();
}

// ─── List Backups ────────────────────────────────────────────────────────────

export function listBackups(backupDir: string, companyId?: string): Array<{ fileName: string; filePath: string; size: number; created: Date }> {
  if (!fs.existsSync(backupDir)) return [];

  const files = fs.readdirSync(backupDir);
  return files
    .filter(f => f.endsWith('.db') && (!companyId || f.startsWith(companyId)))
    .map(f => {
      const filePath = path.join(backupDir, f);
      const stats = fs.statSync(filePath);
      return {
        fileName: f,
        filePath,
        size: stats.size,
        created: stats.mtime,
      };
    })
    .sort((a, b) => b.created.getTime() - a.created.getTime());
}

// ─── Auto-backup on App Close ────────────────────────────────────────────────

export function getAutoBackupDir(): string {
  const userDataPath = process.env.APPDATA || '.';
  return path.join(userDataPath, 'CreativeTaxSolution', 'backups', 'auto');
}

export function cleanOldAutoBackups(maxBackups: number = 5): void {
  const dir = getAutoBackupDir();
  const backups = listBackups(dir);

  // Group by company
  const grouped: Record<string, typeof backups> = {};
  for (const b of backups) {
    const companyId = b.fileName.split('_')[0];
    if (!grouped[companyId]) grouped[companyId] = [];
    grouped[companyId].push(b);
  }

  // Keep only latest N per company
  for (const [, companyBackups] of Object.entries(grouped)) {
    if (companyBackups.length > maxBackups) {
      const toDelete = companyBackups.slice(maxBackups);
      for (const b of toDelete) {
        try {
          fs.unlinkSync(b.filePath);
        } catch {
          // Ignore cleanup errors
        }
      }
    }
  }
}
