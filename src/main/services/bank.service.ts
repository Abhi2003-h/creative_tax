import { getCompanyDb } from '../db/connection';
import { generateId } from '../utils/uuid';
import { daysBetween } from '../utils/date';

// ─── Bank Format Definitions ─────────────────────────────────────────────────

interface BankFormat {
  dateCol: string;
  descCol: string;
  debitCol: string;
  creditCol: string;
  balanceCol: string;
  dateFormat: string;
}

const BANK_FORMATS: Record<string, BankFormat> = {
  HDFC: {
    dateCol: 'Date', descCol: 'Narration',
    debitCol: 'Withdrawal Amt.', creditCol: 'Deposit Amt.',
    balanceCol: 'Closing Balance', dateFormat: 'dd/MM/yy',
  },
  SBI: {
    dateCol: 'Txn Date', descCol: 'Description',
    debitCol: 'Debit', creditCol: 'Credit',
    balanceCol: 'Balance', dateFormat: 'dd MMM yyyy',
  },
  ICICI: {
    dateCol: 'Transaction Date', descCol: 'Transaction Remarks',
    debitCol: 'Withdrawal Amount (INR)', creditCol: 'Deposit Amount (INR)',
    balanceCol: 'Balance (INR)', dateFormat: 'dd-MM-yyyy',
  },
  AXIS: {
    dateCol: 'Tran Date', descCol: 'PARTICULARS',
    debitCol: 'DR', creditCol: 'CR',
    balanceCol: 'BAL', dateFormat: 'dd-MM-yyyy',
  },
};

export function getBankFormats(): string[] {
  return Object.keys(BANK_FORMATS);
}

// ─── Import Bank Statement ───────────────────────────────────────────────────

export interface BankStatementRow {
  transactionDate: string;
  valueDate?: string;
  description: string;
  referenceNumber?: string;
  debitAmount: number;
  creditAmount: number;
  balance: number;
}

export function importBankStatement(
  userId: string,
  companyId: string,
  bankLedgerId: string,
  rows: BankStatementRow[],
  importBatch?: string
): number {
  const db = getCompanyDb(userId, companyId);
  const batch = importBatch || generateId();
  let imported = 0;

  const insert = db.prepare(`
    INSERT INTO bank_statements (id, bank_ledger_id, transaction_date, value_date, description, reference_number, debit_amount, credit_amount, balance, import_batch)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  db.transaction(() => {
    for (const row of rows) {
      insert.run(
        generateId(), bankLedgerId, row.transactionDate, row.valueDate || null,
        row.description, row.referenceNumber || null,
        row.debitAmount, row.creditAmount, row.balance, batch
      );
      imported++;
    }
  })();

  return imported;
}

// ─── Get Bank Statements ─────────────────────────────────────────────────────

export function getBankStatements(userId: string, companyId: string, bankLedgerId: string, filters?: {
  fromDate?: string; toDate?: string; unreconciledOnly?: boolean;
}): any[] {
  const db = getCompanyDb(userId, companyId);
  let sql = `
    SELECT bs.*, v.voucher_number as matched_voucher_number
    FROM bank_statements bs
    LEFT JOIN vouchers v ON bs.matched_voucher_id = v.id
    WHERE bs.bank_ledger_id = ? AND bs.is_deleted = 0
  `;
  const params: any[] = [bankLedgerId];

  if (filters?.fromDate) { sql += ' AND bs.transaction_date >= ?'; params.push(filters.fromDate); }
  if (filters?.toDate) { sql += ' AND bs.transaction_date <= ?'; params.push(filters.toDate); }
  if (filters?.unreconciledOnly) { sql += ' AND bs.is_reconciled = 0'; }

  sql += ' ORDER BY bs.transaction_date ASC';
  return db.prepare(sql).all(...params);
}

// ─── Auto Reconciliation ─────────────────────────────────────────────────────

export interface ReconciliationMatch {
  statementId: string;
  voucherId: string;
  confidence: 'HIGH' | 'MEDIUM' | 'LOW';
  statementAmount: number;
  voucherAmount: number;
}

export function autoReconcile(userId: string, companyId: string, bankLedgerId: string): ReconciliationMatch[] {
  const db = getCompanyDb(userId, companyId);

  const statements = db.prepare(`
    SELECT * FROM bank_statements WHERE bank_ledger_id = ? AND is_reconciled = 0 AND is_deleted = 0
    ORDER BY transaction_date
  `).all(bankLedgerId) as any[];

  const voucherEntries = db.prepare(`
    SELECT vle.*, v.voucher_date, v.voucher_number, v.id as voucher_id
    FROM voucher_ledger_entries vle
    JOIN vouchers v ON vle.voucher_id = v.id
    WHERE vle.ledger_id = ? AND vle.is_deleted = 0
      AND v.is_deleted = 0 AND v.is_cancelled = 0
      AND v.id NOT IN (SELECT matched_voucher_id FROM bank_statements WHERE matched_voucher_id IS NOT NULL AND is_deleted = 0)
  `).all(bankLedgerId) as any[];

  const matches: ReconciliationMatch[] = [];
  const matchedVoucherIds = new Set<string>();

  for (const stmt of statements) {
    const stmtAmount = stmt.debit_amount > 0 ? stmt.debit_amount : stmt.credit_amount;
    const isDebit = stmt.debit_amount > 0;

    const candidates = voucherEntries.filter((ve: any) => {
      if (matchedVoucherIds.has(ve.voucher_id)) return false;
      const veAmount = isDebit ? ve.credit_amount : ve.debit_amount;
      const amountMatch = Math.abs(veAmount - stmtAmount) < 0.01;
      const dateDiff = Math.abs(daysBetween(new Date(ve.voucher_date), new Date(stmt.transaction_date)));
      return amountMatch && dateDiff <= 3;
    });

    if (candidates.length === 1) {
      matches.push({
        statementId: stmt.id,
        voucherId: candidates[0].voucher_id,
        confidence: 'HIGH',
        statementAmount: stmtAmount,
        voucherAmount: isDebit ? candidates[0].credit_amount : candidates[0].debit_amount,
      });
      matchedVoucherIds.add(candidates[0].voucher_id);
    } else if (candidates.length > 1) {
      const best = candidates.sort((a: any, b: any) =>
        Math.abs(daysBetween(new Date(a.voucher_date), new Date(stmt.transaction_date))) -
        Math.abs(daysBetween(new Date(b.voucher_date), new Date(stmt.transaction_date)))
      )[0];
      matches.push({
        statementId: stmt.id,
        voucherId: best.voucher_id,
        confidence: 'MEDIUM',
        statementAmount: stmtAmount,
        voucherAmount: isDebit ? best.credit_amount : best.debit_amount,
      });
      matchedVoucherIds.add(best.voucher_id);
    }
  }

  return matches;
}

export function applyReconciliation(userId: string, companyId: string, matches: ReconciliationMatch[]): number {
  const db = getCompanyDb(userId, companyId);
  let applied = 0;

  db.transaction(() => {
    for (const match of matches) {
      db.prepare(`
        UPDATE bank_statements SET is_reconciled = 1, matched_voucher_id = ?,
          last_modified = CURRENT_TIMESTAMP, is_synced = 0
        WHERE id = ?
      `).run(match.voucherId, match.statementId);
      applied++;
    }
  })();

  return applied;
}

export function manualReconcile(userId: string, companyId: string, statementId: string, voucherId: string): void {
  const db = getCompanyDb(userId, companyId);
  db.prepare(`
    UPDATE bank_statements SET is_reconciled = 1, matched_voucher_id = ?,
      last_modified = CURRENT_TIMESTAMP, is_synced = 0
    WHERE id = ?
  `).run(voucherId, statementId);
}

export function unreconcile(userId: string, companyId: string, statementId: string): void {
  const db = getCompanyDb(userId, companyId);
  db.prepare(`
    UPDATE bank_statements SET is_reconciled = 0, matched_voucher_id = NULL,
      last_modified = CURRENT_TIMESTAMP, is_synced = 0
    WHERE id = ?
  `).run(statementId);
}

// ─── Bank Reconciliation Summary ─────────────────────────────────────────────

export function getBankReconciliationSummary(userId: string, companyId: string, bankLedgerId: string, asOfDate: string): any {
  const db = getCompanyDb(userId, companyId);

  const bankBalance = db.prepare(`
    SELECT balance FROM bank_statements
    WHERE bank_ledger_id = ? AND transaction_date <= ? AND is_deleted = 0
    ORDER BY transaction_date DESC, rowid DESC LIMIT 1
  `).get(bankLedgerId, asOfDate) as any;

  const booksBalance = db.prepare(`
    SELECT
      l.opening_balance,
      l.opening_balance_type,
      COALESCE(SUM(vle.debit_amount), 0) as total_debit,
      COALESCE(SUM(vle.credit_amount), 0) as total_credit
    FROM ledgers l
    LEFT JOIN voucher_ledger_entries vle ON vle.ledger_id = l.id AND vle.is_deleted = 0
    LEFT JOIN vouchers v ON vle.voucher_id = v.id AND v.voucher_date <= ? AND v.is_deleted = 0 AND v.is_cancelled = 0
    WHERE l.id = ?
  `).get(asOfDate, bankLedgerId) as any;

  const unreconciledCount = db.prepare(`
    SELECT COUNT(*) as cnt FROM bank_statements
    WHERE bank_ledger_id = ? AND is_reconciled = 0 AND is_deleted = 0
  `).get(bankLedgerId) as any;

  const booksBal = booksBalance
    ? (booksBalance.opening_balance_type === 'Dr' ? booksBalance.opening_balance : -booksBalance.opening_balance) +
      booksBalance.total_debit - booksBalance.total_credit
    : 0;

  return {
    bankBalance: bankBalance?.balance || 0,
    booksBalance: booksBal,
    difference: (bankBalance?.balance || 0) - booksBal,
    unreconciledCount: unreconciledCount.cnt,
  };
}
