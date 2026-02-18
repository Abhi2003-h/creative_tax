import { getCompanyDb } from '../db/connection';
import { generateId } from '../utils/uuid';
import { loadGroupIdMap, getGroupIdByName } from '../db/seed/account-groups';

export interface CreateLedgerInput {
  ledgerName: string;
  accountGroupId: string;
  openingBalance?: number;
  openingBalanceType?: 'Dr' | 'Cr';
  isParty?: boolean;
  gstin?: string;
  pan?: string;
  address?: string;
  city?: string;
  state?: string;
  stateCode?: string;
  pincode?: string;
  phone?: string;
  email?: string;
  gstRegistrationType?: string;
  creditLimit?: number;
  creditDays?: number;
  isBankAccount?: boolean;
  bankName?: string;
  accountNumber?: string;
  ifscCode?: string;
  branchName?: string;
}

export function createLedger(userId: string, companyId: string, input: CreateLedgerInput): string {
  const db = getCompanyDb(userId, companyId);
  const id = generateId();

  db.prepare(`
    INSERT INTO ledgers (
      id, ledger_name, account_group_id, opening_balance, opening_balance_type,
      is_party, gstin, pan, address, city, state, state_code, pincode, phone, email,
      gst_registration_type, credit_limit, credit_days,
      is_bank_account, bank_name, account_number, ifsc_code, branch_name
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id, input.ledgerName, input.accountGroupId,
    input.openingBalance || 0, input.openingBalanceType || 'Dr',
    input.isParty ? 1 : 0, input.gstin || null, input.pan || null,
    input.address || null, input.city || null, input.state || null,
    input.stateCode || null, input.pincode || null, input.phone || null,
    input.email || null, input.gstRegistrationType || 'Regular',
    input.creditLimit || 0, input.creditDays || 0,
    input.isBankAccount ? 1 : 0, input.bankName || null,
    input.accountNumber || null, input.ifscCode || null, input.branchName || null
  );

  return id;
}

export function updateLedger(userId: string, companyId: string, ledgerId: string, input: Partial<CreateLedgerInput>): void {
  const db = getCompanyDb(userId, companyId);
  const fields: string[] = [];
  const values: any[] = [];

  const fieldMap: Record<string, string> = {
    ledgerName: 'ledger_name', accountGroupId: 'account_group_id',
    openingBalance: 'opening_balance', openingBalanceType: 'opening_balance_type',
    isParty: 'is_party', gstin: 'gstin', pan: 'pan', address: 'address',
    city: 'city', state: 'state', stateCode: 'state_code', pincode: 'pincode',
    phone: 'phone', email: 'email', gstRegistrationType: 'gst_registration_type',
    creditLimit: 'credit_limit', creditDays: 'credit_days',
    isBankAccount: 'is_bank_account', bankName: 'bank_name',
    accountNumber: 'account_number', ifscCode: 'ifsc_code', branchName: 'branch_name',
  };

  for (const [key, dbCol] of Object.entries(fieldMap)) {
    if ((input as any)[key] !== undefined) {
      let val = (input as any)[key];
      if (typeof val === 'boolean') val = val ? 1 : 0;
      fields.push(`${dbCol} = ?`);
      values.push(val);
    }
  }

  if (fields.length > 0) {
    fields.push('last_modified = CURRENT_TIMESTAMP', 'is_synced = 0');
    values.push(ledgerId);
    db.prepare(`UPDATE ledgers SET ${fields.join(', ')} WHERE id = ?`).run(...values);
  }
}

export function deleteLedger(userId: string, companyId: string, ledgerId: string): void {
  const db = getCompanyDb(userId, companyId);
  // Check if ledger has transactions
  const txnCount = db.prepare(
    'SELECT COUNT(*) as cnt FROM voucher_ledger_entries WHERE ledger_id = ? AND is_deleted = 0'
  ).get(ledgerId) as any;

  if (txnCount.cnt > 0) {
    throw new Error('Cannot delete ledger with existing transactions');
  }

  db.prepare('UPDATE ledgers SET is_deleted = 1, is_synced = 0, last_modified = CURRENT_TIMESTAMP WHERE id = ?').run(ledgerId);
}

export function getLedgers(userId: string, companyId: string, filters?: { groupId?: string; isParty?: boolean; isBankAccount?: boolean }): any[] {
  const db = getCompanyDb(userId, companyId);
  let sql = `
    SELECT l.*, ag.group_name, ag.nature
    FROM ledgers l
    JOIN account_groups ag ON l.account_group_id = ag.id
    WHERE l.is_deleted = 0
  `;
  const params: any[] = [];

  if (filters?.groupId) {
    sql += ' AND l.account_group_id = ?';
    params.push(filters.groupId);
  }
  if (filters?.isParty !== undefined) {
    sql += ' AND l.is_party = ?';
    params.push(filters.isParty ? 1 : 0);
  }
  if (filters?.isBankAccount !== undefined) {
    sql += ' AND l.is_bank_account = ?';
    params.push(filters.isBankAccount ? 1 : 0);
  }

  sql += ' ORDER BY l.ledger_name';
  return db.prepare(sql).all(...params);
}

export function getLedgerById(userId: string, companyId: string, ledgerId: string): any {
  const db = getCompanyDb(userId, companyId);
  return db.prepare(`
    SELECT l.*, ag.group_name, ag.nature
    FROM ledgers l
    JOIN account_groups ag ON l.account_group_id = ag.id
    WHERE l.id = ? AND l.is_deleted = 0
  `).get(ledgerId);
}

export function getAccountGroups(userId: string, companyId: string): any[] {
  const db = getCompanyDb(userId, companyId);
  return db.prepare('SELECT * FROM account_groups WHERE is_deleted = 0 ORDER BY display_order').all();
}

export function createAccountGroup(userId: string, companyId: string, input: {
  groupName: string;
  parentGroupId?: string;
  nature: 'Asset' | 'Liability' | 'Income' | 'Expense';
  affectsGrossProfit?: boolean;
}): string {
  const db = getCompanyDb(userId, companyId);
  const id = generateId();
  const maxOrder = db.prepare('SELECT MAX(display_order) as mx FROM account_groups').get() as any;

  db.prepare(`
    INSERT INTO account_groups (id, group_name, parent_group_id, nature, affects_gross_profit, is_system_group, display_order)
    VALUES (?, ?, ?, ?, ?, 0, ?)
  `).run(id, input.groupName, input.parentGroupId || null, input.nature, input.affectsGrossProfit ? 1 : 0, (maxOrder.mx || 0) + 1);

  return id;
}

export function updateAccountGroup(userId: string, companyId: string, groupId: string, input: Partial<{
  groupName: string;
  parentGroupId: string;
  nature: 'Asset' | 'Liability' | 'Income' | 'Expense';
}>): void {
  const db = getCompanyDb(userId, companyId);
  const fields: string[] = [];
  const values: any[] = [];
  if (input.groupName !== undefined) { fields.push('group_name = ?'); values.push(input.groupName); }
  if (input.parentGroupId !== undefined) { fields.push('parent_group_id = ?'); values.push(input.parentGroupId || null); }
  if (input.nature !== undefined) { fields.push('nature = ?'); values.push(input.nature); }
  if (fields.length > 0) {
    fields.push('last_modified = CURRENT_TIMESTAMP', 'is_synced = 0');
    values.push(groupId);
    db.prepare(`UPDATE account_groups SET ${fields.join(', ')} WHERE id = ?`).run(...values);
  }
}

export function getLedgerByName(userId: string, companyId: string, name: string): any {
  const db = getCompanyDb(userId, companyId);
  return db.prepare(`
    SELECT l.*, ag.group_name, ag.nature
    FROM ledgers l
    JOIN account_groups ag ON l.account_group_id = ag.id
    WHERE l.ledger_name = ? AND l.is_deleted = 0
  `).get(name);
}
