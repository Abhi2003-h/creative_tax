import { getCompanyDb } from '../db/connection';
import { generateId } from '../utils/uuid';
import fs from 'fs';

/**
 * Busy .bds Migration Tool
 *
 * .bds files are MS Access (Jet 4.0) databases with obfuscated table names.
 * This service provides the migration framework. Actual .bds parsing requires
 * mdbtools or node-adodb which would need to be installed separately.
 */

export interface MigrationPreview {
  companyName: string;
  financialYear: string;
  accountGroups: number;
  ledgers: number;
  vouchers: number;
  items: number;
}

export interface MigrationResult {
  success: boolean;
  accountGroupsMigrated: number;
  ledgersMigrated: number;
  vouchersMigrated: number;
  itemsMigrated: number;
  errors: string[];
}

export interface MigrationOptions {
  importMasters: boolean;
  importTransactions: boolean;
  importOpeningBalances: boolean;
}

// Busy table name cipher (partial known mappings)
const BUSY_TABLE_MAP: Record<string, string> = {
  'Master1': 'AccountMaster',
  'Tran1': 'Transactions',
  'Folio1': 'StockRegister',
  'Config': 'CompanyConfig',
  'BillingDet': 'BillDetails',
  'DailySum': 'DailySummary',
  'ItemMaster': 'InventoryMaster',
  'GrpMaster': 'GroupMaster',
};

// ─── Parse BDS File ──────────────────────────────────────────────────────────

export async function previewBDSFile(filePath: string): Promise<MigrationPreview> {
  if (!fs.existsSync(filePath)) {
    throw new Error('File not found');
  }

  // In production, this would use mdbtools or node-adodb to read the .mdb/.bds file
  // For now, return a placeholder that shows the expected structure
  return {
    companyName: 'Imported Company',
    financialYear: '2024-25',
    accountGroups: 0,
    ledgers: 0,
    vouchers: 0,
    items: 0,
  };
}

// ─── Run Migration ───────────────────────────────────────────────────────────

export async function migrateBDSToCompany(
  userId: string,
  companyId: string,
  bdsFilePath: string,
  options: MigrationOptions
): Promise<MigrationResult> {
  const result: MigrationResult = {
    success: false,
    accountGroupsMigrated: 0,
    ledgersMigrated: 0,
    vouchersMigrated: 0,
    itemsMigrated: 0,
    errors: [],
  };

  if (!fs.existsSync(bdsFilePath)) {
    result.errors.push('BDS file not found');
    return result;
  }

  const db = getCompanyDb(userId, companyId);

  try {
    // The actual implementation would:
    // 1. Open .bds file using mdbtools or node-adodb
    // 2. Read and decrypt table names using BUSY_TABLE_MAP
    // 3. Map Busy schema to Creative Tax Solution schema
    // 4. Import data in correct order

    // Placeholder implementation structure:
    db.transaction(() => {
      if (options.importMasters) {
        // Import account groups from GrpMaster
        // Import ledgers from Master1
        // Import items from ItemMaster
      }

      if (options.importOpeningBalances) {
        // Import opening balances from Master1
        // Import opening stock from ItemMaster/Folio1
      }

      if (options.importTransactions) {
        // Import vouchers from Tran1
        // Rebuild stock ledger from Folio1
        // Import bill allocations from BillingDet
      }
    })();

    result.success = true;
  } catch (err: any) {
    result.errors.push(err.message);
  }

  return result;
}

// ─── Validate Migration ──────────────────────────────────────────────────────

export function validateMigration(userId: string, companyId: string): {
  trialBalanceMatch: boolean;
  debitTotal: number;
  creditTotal: number;
  difference: number;
} {
  const db = getCompanyDb(userId, companyId);

  const totals = db.prepare(`
    SELECT
      COALESCE(SUM(vle.debit_amount), 0) as total_debit,
      COALESCE(SUM(vle.credit_amount), 0) as total_credit
    FROM voucher_ledger_entries vle
    JOIN vouchers v ON vle.voucher_id = v.id
    WHERE v.is_deleted = 0 AND v.is_cancelled = 0 AND vle.is_deleted = 0
  `).get() as any;

  const diff = Math.abs(totals.total_debit - totals.total_credit);

  return {
    trialBalanceMatch: diff < 0.01,
    debitTotal: totals.total_debit,
    creditTotal: totals.total_credit,
    difference: diff,
  };
}
