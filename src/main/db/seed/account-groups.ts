import Database from 'better-sqlite3';
import { generateId } from '../../utils/uuid';

interface GroupDef {
  name: string;
  nature: 'Asset' | 'Liability' | 'Income' | 'Expense';
  affectsGrossProfit?: boolean;
  children?: GroupDef[];
}

const ACCOUNT_GROUP_TREE: GroupDef[] = [
  {
    name: 'Capital Account',
    nature: 'Liability',
    children: [
      { name: 'Reserves & Surplus', nature: 'Liability' },
    ],
  },
  {
    name: 'Current Liabilities',
    nature: 'Liability',
    children: [
      {
        name: 'Duties & Taxes',
        nature: 'Liability',
        children: [
          { name: 'CGST', nature: 'Liability' },
          { name: 'SGST', nature: 'Liability' },
          { name: 'IGST', nature: 'Liability' },
          { name: 'Cess', nature: 'Liability' },
        ],
      },
      { name: 'Provisions', nature: 'Liability' },
      { name: 'Sundry Creditors', nature: 'Liability' },
    ],
  },
  {
    name: 'Loans (Liability)',
    nature: 'Liability',
    children: [
      { name: 'Bank OD Accounts', nature: 'Liability' },
      { name: 'Secured Loans', nature: 'Liability' },
      { name: 'Unsecured Loans', nature: 'Liability' },
    ],
  },
  { name: 'Suspense A/c', nature: 'Liability' },
  {
    name: 'Current Assets',
    nature: 'Asset',
    children: [
      { name: 'Bank Accounts', nature: 'Asset' },
      { name: 'Cash-in-Hand', nature: 'Asset' },
      { name: 'Deposits (Asset)', nature: 'Asset' },
      { name: 'Loans & Advances (Asset)', nature: 'Asset' },
      { name: 'Stock-in-Hand', nature: 'Asset' },
      { name: 'Sundry Debtors', nature: 'Asset' },
    ],
  },
  { name: 'Fixed Assets', nature: 'Asset' },
  { name: 'Investments', nature: 'Asset' },
  { name: 'Miscellaneous Expenditure', nature: 'Asset' },
  {
    name: 'Direct Incomes',
    nature: 'Income',
    children: [
      { name: 'Sales Accounts', nature: 'Income', affectsGrossProfit: true },
    ],
  },
  { name: 'Indirect Incomes', nature: 'Income' },
  {
    name: 'Direct Expenses',
    nature: 'Expense',
    children: [
      { name: 'Purchase Accounts', nature: 'Expense', affectsGrossProfit: true },
    ],
  },
  { name: 'Indirect Expenses', nature: 'Expense' },
];

// Map to store group name → id for lookups by seed/ledger creation
const groupIdMap: Map<string, string> = new Map();

export function getGroupIdByName(name: string): string | undefined {
  return groupIdMap.get(name);
}

export function seedAccountGroups(db: Database.Database): void {
  // Check if already seeded
  const count = db.prepare('SELECT COUNT(*) as cnt FROM account_groups').get() as any;
  if (count.cnt > 0) return;

  const insert = db.prepare(`
    INSERT INTO account_groups (id, group_name, parent_group_id, nature, affects_gross_profit, is_system_group, display_order)
    VALUES (?, ?, ?, ?, ?, 1, ?)
  `);

  let order = 0;

  function insertGroup(group: GroupDef, parentId: string | null): void {
    const id = generateId();
    groupIdMap.set(group.name, id);
    order++;
    insert.run(id, group.name, parentId, group.nature, group.affectsGrossProfit ? 1 : 0, order);

    if (group.children) {
      for (const child of group.children) {
        insertGroup(child, id);
      }
    }
  }

  db.transaction(() => {
    for (const group of ACCOUNT_GROUP_TREE) {
      insertGroup(group, null);
    }
  })();
}

export function loadGroupIdMap(db: Database.Database): void {
  const groups = db.prepare('SELECT id, group_name FROM account_groups WHERE is_deleted = 0').all() as any[];
  groupIdMap.clear();
  for (const g of groups) {
    groupIdMap.set(g.group_name, g.id);
  }
}
