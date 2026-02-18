import { getCompanyDb } from '../db/connection';

// ─── Trial Balance ───────────────────────────────────────────────────────────

export interface TrialBalanceRow {
  ledgerId: string;
  ledgerName: string;
  groupName: string;
  nature: string;
  openingBalance: number;
  openingBalanceType: string;
  totalDebit: number;
  totalCredit: number;
  closingBalance: number;
  closingBalanceType: string;
}

export function getTrialBalance(userId: string, companyId: string, fromDate: string, toDate: string): TrialBalanceRow[] {
  const db = getCompanyDb(userId, companyId);

  const rows = db.prepare(`
    SELECT
      l.id as ledger_id,
      l.ledger_name,
      ag.group_name,
      ag.nature,
      l.opening_balance,
      l.opening_balance_type,
      COALESCE(SUM(vle.debit_amount), 0) as total_debit,
      COALESCE(SUM(vle.credit_amount), 0) as total_credit
    FROM ledgers l
    LEFT JOIN account_groups ag ON l.account_group_id = ag.id
    LEFT JOIN voucher_ledger_entries vle ON vle.ledger_id = l.id AND vle.is_deleted = 0
    LEFT JOIN vouchers v ON vle.voucher_id = v.id
      AND v.voucher_date BETWEEN ? AND ?
      AND v.is_deleted = 0 AND v.is_cancelled = 0
    WHERE l.is_deleted = 0
    GROUP BY l.id
    HAVING total_debit != 0 OR total_credit != 0 OR l.opening_balance != 0
    ORDER BY ag.nature, ag.display_order, l.ledger_name
  `).all(fromDate, toDate) as any[];

  return rows.map(row => {
    const openingSign = row.opening_balance_type === 'Dr' ? 1 : -1;
    const netBalance = (row.opening_balance * openingSign) + row.total_debit - row.total_credit;

    return {
      ledgerId: row.ledger_id,
      ledgerName: row.ledger_name,
      groupName: row.group_name,
      nature: row.nature,
      openingBalance: row.opening_balance,
      openingBalanceType: row.opening_balance_type,
      totalDebit: row.total_debit,
      totalCredit: row.total_credit,
      closingBalance: Math.abs(netBalance),
      closingBalanceType: netBalance >= 0 ? 'Dr' : 'Cr',
    };
  });
}

// ─── Profit & Loss ───────────────────────────────────────────────────────────

export interface ProfitLossData {
  tradingAccount: {
    revenue: { ledgerName: string; amount: number }[];
    totalRevenue: number;
    openingStock: number;
    purchases: { ledgerName: string; amount: number }[];
    totalPurchases: number;
    directExpenses: { ledgerName: string; amount: number }[];
    totalDirectExpenses: number;
    closingStock: number;
    grossProfit: number;
  };
  profitLossAccount: {
    indirectIncomes: { ledgerName: string; amount: number }[];
    totalIndirectIncome: number;
    indirectExpenses: { ledgerName: string; amount: number }[];
    totalIndirectExpenses: number;
    netProfit: number;
  };
}

export function getProfitAndLoss(userId: string, companyId: string, fromDate: string, toDate: string): ProfitLossData {
  const tb = getTrialBalance(userId, companyId, fromDate, toDate);
  const db = getCompanyDb(userId, companyId);

  // Opening stock from items
  const openingStockRow = db.prepare('SELECT COALESCE(SUM(opening_value), 0) as val FROM items WHERE is_deleted = 0').get() as any;
  const openingStock = openingStockRow.val;

  // Closing stock from stock ledger
  const closingStockRow = db.prepare(`
    SELECT COALESCE(SUM(latest.balance_value), 0) as val
    FROM (
      SELECT item_id, balance_value,
        ROW_NUMBER() OVER (PARTITION BY item_id ORDER BY voucher_date DESC, rowid DESC) as rn
      FROM stock_ledger
      WHERE voucher_date <= ? AND is_deleted = 0
    ) latest
    WHERE latest.rn = 1
  `).get(toDate) as any;
  const closingStock = closingStockRow.val;

  // Group TB rows by nature and group
  const revenue: { ledgerName: string; amount: number }[] = [];
  const purchases: { ledgerName: string; amount: number }[] = [];
  const directExpenses: { ledgerName: string; amount: number }[] = [];
  const indirectIncomes: { ledgerName: string; amount: number }[] = [];
  const indirectExpenses: { ledgerName: string; amount: number }[] = [];

  for (const row of tb) {
    const amount = row.closingBalanceType === 'Cr' ? row.closingBalance : -row.closingBalance;

    if (row.nature === 'Income') {
      if (row.groupName === 'Sales Accounts' || row.groupName === 'Direct Incomes') {
        revenue.push({ ledgerName: row.ledgerName, amount: Math.abs(amount) });
      } else {
        indirectIncomes.push({ ledgerName: row.ledgerName, amount: Math.abs(amount) });
      }
    } else if (row.nature === 'Expense') {
      const drAmount = row.closingBalanceType === 'Dr' ? row.closingBalance : -row.closingBalance;
      if (row.groupName === 'Purchase Accounts' || row.groupName === 'Direct Expenses') {
        if (row.groupName === 'Purchase Accounts') {
          purchases.push({ ledgerName: row.ledgerName, amount: Math.abs(drAmount) });
        } else {
          directExpenses.push({ ledgerName: row.ledgerName, amount: Math.abs(drAmount) });
        }
      } else {
        indirectExpenses.push({ ledgerName: row.ledgerName, amount: Math.abs(drAmount) });
      }
    }
  }

  const totalRevenue = revenue.reduce((s, r) => s + r.amount, 0);
  const totalPurchases = purchases.reduce((s, r) => s + r.amount, 0);
  const totalDirectExpenses = directExpenses.reduce((s, r) => s + r.amount, 0);
  const cogs = openingStock + totalPurchases + totalDirectExpenses - closingStock;
  const grossProfit = totalRevenue - cogs;

  const totalIndirectIncome = indirectIncomes.reduce((s, r) => s + r.amount, 0);
  const totalIndirectExpenses = indirectExpenses.reduce((s, r) => s + r.amount, 0);
  const netProfit = grossProfit + totalIndirectIncome - totalIndirectExpenses;

  return {
    tradingAccount: {
      revenue, totalRevenue,
      openingStock,
      purchases, totalPurchases,
      directExpenses, totalDirectExpenses,
      closingStock,
      grossProfit,
    },
    profitLossAccount: {
      indirectIncomes, totalIndirectIncome,
      indirectExpenses, totalIndirectExpenses,
      netProfit,
    },
  };
}

// ─── Balance Sheet ───────────────────────────────────────────────────────────

export interface BalanceSheetData {
  liabilities: {
    capitalAccount: { ledgerName: string; amount: number }[];
    currentLiabilities: { ledgerName: string; amount: number }[];
    loans: { ledgerName: string; amount: number }[];
    netProfit: number;
    totalLiabilities: number;
  };
  assets: {
    fixedAssets: { ledgerName: string; amount: number }[];
    currentAssets: { ledgerName: string; amount: number }[];
    investments: { ledgerName: string; amount: number }[];
    closingStock: number;
    totalAssets: number;
  };
}

export function getBalanceSheet(userId: string, companyId: string, asOfDate: string): BalanceSheetData {
  const db = getCompanyDb(userId, companyId);
  const company = db.prepare('SELECT financial_year_start FROM company_info LIMIT 1').get() as any;
  const fromDate = company.financial_year_start;

  const pl = getProfitAndLoss(userId, companyId, fromDate, asOfDate);
  const tb = getTrialBalance(userId, companyId, fromDate, asOfDate);

  const capitalAccount: { ledgerName: string; amount: number }[] = [];
  const currentLiabilities: { ledgerName: string; amount: number }[] = [];
  const loans: { ledgerName: string; amount: number }[] = [];
  const fixedAssets: { ledgerName: string; amount: number }[] = [];
  const currentAssets: { ledgerName: string; amount: number }[] = [];
  const investments: { ledgerName: string; amount: number }[] = [];

  for (const row of tb) {
    if (row.nature === 'Income' || row.nature === 'Expense') continue;
    if (row.ledgerName === 'Profit & Loss A/c') continue;

    const amount = row.closingBalance;
    if (amount === 0) continue;

    if (row.nature === 'Liability') {
      const crAmount = row.closingBalanceType === 'Cr' ? amount : -amount;
      if (['Capital Account', 'Reserves & Surplus'].includes(row.groupName)) {
        capitalAccount.push({ ledgerName: row.ledgerName, amount: crAmount });
      } else if (['Loans (Liability)', 'Bank OD Accounts', 'Secured Loans', 'Unsecured Loans'].includes(row.groupName)) {
        loans.push({ ledgerName: row.ledgerName, amount: crAmount });
      } else {
        currentLiabilities.push({ ledgerName: row.ledgerName, amount: crAmount });
      }
    } else if (row.nature === 'Asset') {
      const drAmount = row.closingBalanceType === 'Dr' ? amount : -amount;
      if (row.groupName === 'Fixed Assets') {
        fixedAssets.push({ ledgerName: row.ledgerName, amount: drAmount });
      } else if (row.groupName === 'Investments') {
        investments.push({ ledgerName: row.ledgerName, amount: drAmount });
      } else if (row.groupName !== 'Stock-in-Hand') {
        currentAssets.push({ ledgerName: row.ledgerName, amount: drAmount });
      }
    }
  }

  const closingStock = pl.tradingAccount.closingStock;
  const netProfit = pl.profitLossAccount.netProfit;

  const totalLiabilities =
    capitalAccount.reduce((s, r) => s + r.amount, 0) +
    currentLiabilities.reduce((s, r) => s + r.amount, 0) +
    loans.reduce((s, r) => s + r.amount, 0) +
    netProfit;

  const totalAssets =
    fixedAssets.reduce((s, r) => s + r.amount, 0) +
    currentAssets.reduce((s, r) => s + r.amount, 0) +
    investments.reduce((s, r) => s + r.amount, 0) +
    closingStock;

  return {
    liabilities: { capitalAccount, currentLiabilities, loans, netProfit, totalLiabilities },
    assets: { fixedAssets, currentAssets, investments, closingStock, totalAssets },
  };
}

// ─── Cash Flow Statement ─────────────────────────────────────────────────────

export function getCashFlow(userId: string, companyId: string, fromDate: string, toDate: string): any {
  const db = getCompanyDb(userId, companyId);

  // Get all cash/bank ledger movements
  const cashBankMovements = db.prepare(`
    SELECT
      vle.ledger_id,
      l.ledger_name,
      COALESCE(SUM(vle.debit_amount), 0) as total_in,
      COALESCE(SUM(vle.credit_amount), 0) as total_out
    FROM voucher_ledger_entries vle
    JOIN ledgers l ON vle.ledger_id = l.id
    JOIN account_groups ag ON l.account_group_id = ag.id
    JOIN vouchers v ON vle.voucher_id = v.id
    WHERE ag.group_name IN ('Cash-in-Hand', 'Bank Accounts')
      AND v.voucher_date BETWEEN ? AND ?
      AND v.is_deleted = 0 AND v.is_cancelled = 0
      AND vle.is_deleted = 0
    GROUP BY vle.ledger_id
  `).all(fromDate, toDate) as any[];

  const openingCash = db.prepare(`
    SELECT COALESCE(SUM(
      CASE WHEN l.opening_balance_type = 'Dr' THEN l.opening_balance ELSE -l.opening_balance END
    ), 0) as val
    FROM ledgers l
    JOIN account_groups ag ON l.account_group_id = ag.id
    WHERE ag.group_name IN ('Cash-in-Hand', 'Bank Accounts') AND l.is_deleted = 0
  `).get() as any;

  return {
    openingBalance: openingCash.val,
    movements: cashBankMovements,
    totalInflow: cashBankMovements.reduce((s: number, m: any) => s + m.total_in, 0),
    totalOutflow: cashBankMovements.reduce((s: number, m: any) => s + m.total_out, 0),
    closingBalance: openingCash.val +
      cashBankMovements.reduce((s: number, m: any) => s + m.total_in - m.total_out, 0),
  };
}

// ─── Ledger Report ───────────────────────────────────────────────────────────

export function getLedgerReport(userId: string, companyId: string, ledgerId: string, fromDate: string, toDate: string): any {
  const db = getCompanyDb(userId, companyId);

  const ledger = db.prepare('SELECT * FROM ledgers WHERE id = ?').get(ledgerId) as any;
  if (!ledger) throw new Error('Ledger not found');

  const entries = db.prepare(`
    SELECT
      v.voucher_date,
      v.voucher_number,
      vt.type_name,
      vle.debit_amount,
      vle.credit_amount,
      v.narration,
      l2.ledger_name as contra_ledger
    FROM voucher_ledger_entries vle
    JOIN vouchers v ON vle.voucher_id = v.id
    JOIN voucher_types vt ON v.voucher_type_id = vt.id
    LEFT JOIN voucher_ledger_entries vle2 ON vle2.voucher_id = v.id AND vle2.ledger_id != ? AND vle2.is_deleted = 0
    LEFT JOIN ledgers l2 ON vle2.ledger_id = l2.id
    WHERE vle.ledger_id = ?
      AND v.voucher_date BETWEEN ? AND ?
      AND v.is_deleted = 0 AND v.is_cancelled = 0
      AND vle.is_deleted = 0
    ORDER BY v.voucher_date ASC, v.created_at ASC
  `).all(ledgerId, ledgerId, fromDate, toDate) as any[];

  // Calculate running balance
  let balance = ledger.opening_balance_type === 'Dr' ? ledger.opening_balance : -ledger.opening_balance;
  const enrichedEntries = entries.map((e: any) => {
    balance += e.debit_amount - e.credit_amount;
    return {
      ...e,
      runningBalance: Math.abs(balance),
      runningBalanceType: balance >= 0 ? 'Dr' : 'Cr',
    };
  });

  return {
    ledger,
    entries: enrichedEntries,
    openingBalance: ledger.opening_balance,
    openingBalanceType: ledger.opening_balance_type,
    closingBalance: Math.abs(balance),
    closingBalanceType: balance >= 0 ? 'Dr' : 'Cr',
  };
}

// ─── Outstanding Reports ─────────────────────────────────────────────────────

export function getReceivables(userId: string, companyId: string): any[] {
  const db = getCompanyDb(userId, companyId);
  return db.prepare(`
    SELECT
      l.ledger_name as party_name,
      l.id as party_ledger_id,
      ba.bill_name,
      ba.bill_date,
      SUM(CASE WHEN ba.bill_type = 'New Ref' THEN ba.bill_amount ELSE 0 END) as billed,
      SUM(CASE WHEN ba.bill_type IN ('Against Ref','Advance') THEN ba.bill_amount ELSE 0 END) as received,
      SUM(CASE WHEN ba.bill_type = 'New Ref' THEN ba.bill_amount ELSE 0 END) -
      SUM(CASE WHEN ba.bill_type IN ('Against Ref','Advance') THEN ba.bill_amount ELSE 0 END) as outstanding,
      CAST(julianday('now') - julianday(ba.bill_date) AS INTEGER) as age_days
    FROM bill_allocations ba
    JOIN ledgers l ON ba.party_ledger_id = l.id
    JOIN account_groups ag ON l.account_group_id = ag.id
    WHERE ag.group_name = 'Sundry Debtors' AND ba.is_deleted = 0
    GROUP BY ba.party_ledger_id, ba.bill_name
    HAVING outstanding > 0.01
    ORDER BY age_days DESC
  `).all();
}

export function getPayables(userId: string, companyId: string): any[] {
  const db = getCompanyDb(userId, companyId);
  return db.prepare(`
    SELECT
      l.ledger_name as party_name,
      l.id as party_ledger_id,
      ba.bill_name,
      ba.bill_date,
      SUM(CASE WHEN ba.bill_type = 'New Ref' THEN ba.bill_amount ELSE 0 END) as billed,
      SUM(CASE WHEN ba.bill_type IN ('Against Ref','Advance') THEN ba.bill_amount ELSE 0 END) as paid,
      SUM(CASE WHEN ba.bill_type = 'New Ref' THEN ba.bill_amount ELSE 0 END) -
      SUM(CASE WHEN ba.bill_type IN ('Against Ref','Advance') THEN ba.bill_amount ELSE 0 END) as outstanding,
      CAST(julianday('now') - julianday(ba.bill_date) AS INTEGER) as age_days
    FROM bill_allocations ba
    JOIN ledgers l ON ba.party_ledger_id = l.id
    JOIN account_groups ag ON l.account_group_id = ag.id
    WHERE ag.group_name = 'Sundry Creditors' AND ba.is_deleted = 0
    GROUP BY ba.party_ledger_id, ba.bill_name
    HAVING outstanding > 0.01
    ORDER BY age_days DESC
  `).all();
}
