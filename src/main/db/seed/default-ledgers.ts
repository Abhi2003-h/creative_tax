import Database from 'better-sqlite3';
import { generateId } from '../../utils/uuid';
import { getGroupIdByName, loadGroupIdMap } from './account-groups';

interface LedgerDef {
  name: string;
  groupName: string;
  openingBalanceType?: 'Dr' | 'Cr';
}

const DEFAULT_LEDGERS: LedgerDef[] = [
  { name: 'Cash', groupName: 'Cash-in-Hand', openingBalanceType: 'Dr' },
  { name: 'Profit & Loss A/c', groupName: 'Capital Account', openingBalanceType: 'Cr' },
  { name: 'CGST Input', groupName: 'Duties & Taxes', openingBalanceType: 'Dr' },
  { name: 'CGST Output', groupName: 'Duties & Taxes', openingBalanceType: 'Cr' },
  { name: 'SGST Input', groupName: 'Duties & Taxes', openingBalanceType: 'Dr' },
  { name: 'SGST Output', groupName: 'Duties & Taxes', openingBalanceType: 'Cr' },
  { name: 'IGST Input', groupName: 'Duties & Taxes', openingBalanceType: 'Dr' },
  { name: 'IGST Output', groupName: 'Duties & Taxes', openingBalanceType: 'Cr' },
  { name: 'Cess Input', groupName: 'Duties & Taxes', openingBalanceType: 'Dr' },
  { name: 'Cess Output', groupName: 'Duties & Taxes', openingBalanceType: 'Cr' },
  { name: 'Round Off', groupName: 'Indirect Expenses', openingBalanceType: 'Dr' },
  { name: 'Discount Allowed', groupName: 'Indirect Expenses', openingBalanceType: 'Dr' },
  { name: 'Discount Received', groupName: 'Indirect Incomes', openingBalanceType: 'Cr' },
  { name: 'Sales Account', groupName: 'Sales Accounts', openingBalanceType: 'Cr' },
  { name: 'Purchase Account', groupName: 'Purchase Accounts', openingBalanceType: 'Dr' },
];

export function seedDefaultLedgers(db: Database.Database): void {
  const count = db.prepare('SELECT COUNT(*) as cnt FROM ledgers').get() as any;
  if (count.cnt > 0) return;

  // Ensure group ID map is loaded
  loadGroupIdMap(db);

  const insert = db.prepare(`
    INSERT INTO ledgers (id, ledger_name, account_group_id, opening_balance, opening_balance_type, is_active)
    VALUES (?, ?, ?, 0, ?, 1)
  `);

  db.transaction(() => {
    for (const ledger of DEFAULT_LEDGERS) {
      const groupId = getGroupIdByName(ledger.groupName);
      if (!groupId) {
        console.warn(`Account group '${ledger.groupName}' not found for ledger '${ledger.name}'`);
        continue;
      }
      insert.run(generateId(), ledger.name, groupId, ledger.openingBalanceType || 'Dr');
    }
  })();
}
