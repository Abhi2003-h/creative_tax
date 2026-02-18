import { getCompanyDb } from '../db/connection';
import { generateId } from '../utils/uuid';

// ─── Units ───────────────────────────────────────────────────────────────────

export function createUnit(userId: string, companyId: string, input: {
  unitName: string; symbol: string; decimalPlaces?: number;
  baseUnitId?: string; conversionFactor?: number;
}): string {
  const db = getCompanyDb(userId, companyId);
  const id = generateId();
  db.prepare(`
    INSERT INTO units (id, unit_name, symbol, decimal_places, base_unit_id, conversion_factor)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(id, input.unitName, input.symbol, input.decimalPlaces ?? 2, input.baseUnitId || null, input.conversionFactor ?? 1.0);
  return id;
}

export function getUnits(userId: string, companyId: string): any[] {
  const db = getCompanyDb(userId, companyId);
  return db.prepare('SELECT * FROM units WHERE is_deleted = 0 ORDER BY unit_name').all();
}

export function updateUnit(userId: string, companyId: string, unitId: string, input: Partial<{
  unitName: string; symbol: string; decimalPlaces: number;
}>): void {
  const db = getCompanyDb(userId, companyId);
  const fields: string[] = [];
  const values: any[] = [];
  if (input.unitName !== undefined) { fields.push('unit_name = ?'); values.push(input.unitName); }
  if (input.symbol !== undefined) { fields.push('symbol = ?'); values.push(input.symbol); }
  if (input.decimalPlaces !== undefined) { fields.push('decimal_places = ?'); values.push(input.decimalPlaces); }
  if (fields.length > 0) {
    fields.push('last_modified = CURRENT_TIMESTAMP', 'is_synced = 0');
    values.push(unitId);
    db.prepare(`UPDATE units SET ${fields.join(', ')} WHERE id = ?`).run(...values);
  }
}

export function deleteUnit(userId: string, companyId: string, unitId: string): void {
  const db = getCompanyDb(userId, companyId);
  const used = db.prepare('SELECT COUNT(*) as cnt FROM items WHERE unit_id = ? AND is_deleted = 0').get(unitId) as any;
  if (used.cnt > 0) throw new Error('Cannot delete unit in use by items');
  db.prepare('UPDATE units SET is_deleted = 1, is_synced = 0, last_modified = CURRENT_TIMESTAMP WHERE id = ?').run(unitId);
}

// ─── Item Groups ─────────────────────────────────────────────────────────────

export function createItemGroup(userId: string, companyId: string, input: {
  groupName: string; parentGroupId?: string; hsnCode?: string; gstRate?: number;
}): string {
  const db = getCompanyDb(userId, companyId);
  const id = generateId();
  db.prepare(`
    INSERT INTO item_groups (id, group_name, parent_group_id, hsn_code, gst_rate)
    VALUES (?, ?, ?, ?, ?)
  `).run(id, input.groupName, input.parentGroupId || null, input.hsnCode || null, input.gstRate ?? null);
  return id;
}

export function getItemGroups(userId: string, companyId: string): any[] {
  const db = getCompanyDb(userId, companyId);
  return db.prepare('SELECT * FROM item_groups WHERE is_deleted = 0 ORDER BY group_name').all();
}

export function updateItemGroup(userId: string, companyId: string, groupId: string, input: Partial<{
  groupName: string; hsnCode: string; gstRate: number;
}>): void {
  const db = getCompanyDb(userId, companyId);
  const fields: string[] = [];
  const values: any[] = [];
  if (input.groupName !== undefined) { fields.push('group_name = ?'); values.push(input.groupName); }
  if (input.hsnCode !== undefined) { fields.push('hsn_code = ?'); values.push(input.hsnCode); }
  if (input.gstRate !== undefined) { fields.push('gst_rate = ?'); values.push(input.gstRate); }
  if (fields.length > 0) {
    fields.push('last_modified = CURRENT_TIMESTAMP', 'is_synced = 0');
    values.push(groupId);
    db.prepare(`UPDATE item_groups SET ${fields.join(', ')} WHERE id = ?`).run(...values);
  }
}

// ─── Items ───────────────────────────────────────────────────────────────────

export interface CreateItemInput {
  itemName: string;
  itemCode?: string;
  itemGroupId: string;
  hsnCode?: string;
  sacCode?: string;
  gstRate?: number;
  cessRate?: number;
  unitId: string;
  purchaseRate?: number;
  salesRate?: number;
  mrp?: number;
  wholesaleRate?: number;
  openingStock?: number;
  openingValue?: number;
  openingRate?: number;
  minStockLevel?: number;
  maxStockLevel?: number;
  reorderLevel?: number;
  itemType?: 'Product' | 'Service';
}

function resolveHSNAndGST(db: any, input: CreateItemInput): { hsnCode: string; gstRate: number } {
  // HSN Inheritance: Item → Group → Parent Group chain
  let hsnCode = input.hsnCode || '';
  let gstRate = input.gstRate ?? -1;

  if (!hsnCode || gstRate < 0) {
    let groupId: string | null = input.itemGroupId;
    while (groupId) {
      const group = db.prepare('SELECT hsn_code, gst_rate, parent_group_id FROM item_groups WHERE id = ?').get(groupId) as any;
      if (!group) break;
      if (!hsnCode && group.hsn_code) hsnCode = group.hsn_code;
      if (gstRate < 0 && group.gst_rate !== null) gstRate = group.gst_rate;
      if (hsnCode && gstRate >= 0) break;
      groupId = group.parent_group_id;
    }
  }

  return { hsnCode: hsnCode || '0000', gstRate: gstRate >= 0 ? gstRate : 18 };
}

export function createItem(userId: string, companyId: string, input: CreateItemInput): string {
  const db = getCompanyDb(userId, companyId);
  const id = generateId();
  const { hsnCode, gstRate } = resolveHSNAndGST(db, input);

  db.prepare(`
    INSERT INTO items (
      id, item_name, item_code, item_group_id, hsn_code, sac_code, gst_rate, cess_rate, unit_id,
      purchase_rate, sales_rate, mrp, wholesale_rate,
      opening_stock, opening_value, opening_rate,
      min_stock_level, max_stock_level, reorder_level, item_type
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id, input.itemName, input.itemCode || null, input.itemGroupId, hsnCode, input.sacCode || null,
    gstRate, input.cessRate ?? 0, input.unitId,
    input.purchaseRate ?? 0, input.salesRate ?? 0, input.mrp ?? 0, input.wholesaleRate ?? 0,
    input.openingStock ?? 0, input.openingValue ?? 0, input.openingRate ?? 0,
    input.minStockLevel ?? 0, input.maxStockLevel ?? 0, input.reorderLevel ?? 0,
    input.itemType || 'Product'
  );

  return id;
}

export function getItems(userId: string, companyId: string, filters?: { groupId?: string; search?: string }): any[] {
  const db = getCompanyDb(userId, companyId);
  let sql = `
    SELECT i.*, ig.group_name, u.symbol as unit_symbol
    FROM items i
    JOIN item_groups ig ON i.item_group_id = ig.id
    JOIN units u ON i.unit_id = u.id
    WHERE i.is_deleted = 0
  `;
  const params: any[] = [];

  if (filters?.groupId) { sql += ' AND i.item_group_id = ?'; params.push(filters.groupId); }
  if (filters?.search) { sql += ' AND (i.item_name LIKE ? OR i.item_code LIKE ? OR i.hsn_code LIKE ?)'; const s = `%${filters.search}%`; params.push(s, s, s); }

  sql += ' ORDER BY i.item_name';
  return db.prepare(sql).all(...params);
}

export function getItemById(userId: string, companyId: string, itemId: string): any {
  const db = getCompanyDb(userId, companyId);
  return db.prepare(`
    SELECT i.*, ig.group_name, u.symbol as unit_symbol
    FROM items i
    JOIN item_groups ig ON i.item_group_id = ig.id
    JOIN units u ON i.unit_id = u.id
    WHERE i.id = ? AND i.is_deleted = 0
  `).get(itemId);
}

export function updateItem(userId: string, companyId: string, itemId: string, input: Partial<CreateItemInput>): void {
  const db = getCompanyDb(userId, companyId);
  const fieldMap: Record<string, string> = {
    itemName: 'item_name', itemCode: 'item_code', itemGroupId: 'item_group_id',
    hsnCode: 'hsn_code', sacCode: 'sac_code', gstRate: 'gst_rate', cessRate: 'cess_rate',
    unitId: 'unit_id', purchaseRate: 'purchase_rate', salesRate: 'sales_rate', mrp: 'mrp',
    wholesaleRate: 'wholesale_rate', minStockLevel: 'min_stock_level', maxStockLevel: 'max_stock_level',
    reorderLevel: 'reorder_level', itemType: 'item_type',
  };
  const fields: string[] = [];
  const values: any[] = [];
  for (const [key, dbCol] of Object.entries(fieldMap)) {
    if ((input as any)[key] !== undefined) { fields.push(`${dbCol} = ?`); values.push((input as any)[key]); }
  }
  if (fields.length > 0) {
    fields.push('last_modified = CURRENT_TIMESTAMP', 'is_synced = 0');
    values.push(itemId);
    db.prepare(`UPDATE items SET ${fields.join(', ')} WHERE id = ?`).run(...values);
  }
}

export function deleteItem(userId: string, companyId: string, itemId: string): void {
  const db = getCompanyDb(userId, companyId);
  const used = db.prepare('SELECT COUNT(*) as cnt FROM voucher_items WHERE item_id = ? AND is_deleted = 0').get(itemId) as any;
  if (used.cnt > 0) throw new Error('Cannot delete item with existing transactions');
  db.prepare('UPDATE items SET is_deleted = 1, is_synced = 0, last_modified = CURRENT_TIMESTAMP WHERE id = ?').run(itemId);
}

// ─── Stock Reports ───────────────────────────────────────────────────────────

export function getStockSummary(userId: string, companyId: string, asOfDate?: string): any[] {
  const db = getCompanyDb(userId, companyId);
  const date = asOfDate || new Date().toISOString().split('T')[0];

  return db.prepare(`
    SELECT
      i.id, i.item_name, i.item_code, i.hsn_code, u.symbol as unit_symbol,
      COALESCE(sl.balance_quantity, i.opening_stock) as current_stock,
      COALESCE(sl.balance_value, i.opening_value) as current_value,
      CASE WHEN COALESCE(sl.balance_quantity, i.opening_stock) > 0
        THEN COALESCE(sl.balance_value, i.opening_value) / COALESCE(sl.balance_quantity, i.opening_stock)
        ELSE 0 END as avg_rate,
      i.min_stock_level,
      i.reorder_level,
      CASE WHEN COALESCE(sl.balance_quantity, i.opening_stock) <= i.reorder_level THEN 1 ELSE 0 END as below_reorder
    FROM items i
    JOIN units u ON i.unit_id = u.id
    LEFT JOIN (
      SELECT item_id, balance_quantity, balance_value,
        ROW_NUMBER() OVER (PARTITION BY item_id ORDER BY voucher_date DESC, rowid DESC) as rn
      FROM stock_ledger WHERE voucher_date <= ? AND is_deleted = 0
    ) sl ON sl.item_id = i.id AND sl.rn = 1
    WHERE i.is_deleted = 0 AND i.item_type = 'Product'
    ORDER BY i.item_name
  `).all(date);
}

export function getStockLedger(userId: string, companyId: string, itemId: string, fromDate: string, toDate: string): any {
  const db = getCompanyDb(userId, companyId);

  const item = db.prepare('SELECT * FROM items WHERE id = ?').get(itemId) as any;
  const entries = db.prepare(`
    SELECT sl.*, v.voucher_number, vt.type_name
    FROM stock_ledger sl
    JOIN vouchers v ON sl.voucher_id = v.id
    JOIN voucher_types vt ON v.voucher_type_id = vt.id
    WHERE sl.item_id = ? AND sl.voucher_date BETWEEN ? AND ? AND sl.is_deleted = 0
    ORDER BY sl.voucher_date ASC, sl.rowid ASC
  `).all(itemId, fromDate, toDate);

  return { item, entries };
}

export function getStockValuation(userId: string, companyId: string, asOfDate?: string): any {
  const summary = getStockSummary(userId, companyId, asOfDate);
  const totalValue = summary.reduce((s: number, item: any) => s + (item.current_value || 0), 0);
  const totalItems = summary.length;
  const itemsInStock = summary.filter((item: any) => item.current_stock > 0).length;

  return { summary, totalValue, totalItems, itemsInStock };
}

// ─── Price Levels ────────────────────────────────────────────────────────────

export function createPriceLevel(userId: string, companyId: string, levelName: string): string {
  const db = getCompanyDb(userId, companyId);
  const id = generateId();
  const maxOrder = db.prepare('SELECT MAX(display_order) as mx FROM price_levels').get() as any;
  db.prepare('INSERT INTO price_levels (id, level_name, display_order) VALUES (?, ?, ?)').run(id, levelName, (maxOrder.mx || 0) + 1);
  return id;
}

export function setItemPrice(userId: string, companyId: string, itemId: string, priceLevelId: string, rate: number): void {
  const db = getCompanyDb(userId, companyId);
  const existing = db.prepare('SELECT id FROM item_prices WHERE item_id = ? AND price_level_id = ? AND is_deleted = 0').get(itemId, priceLevelId) as any;
  if (existing) {
    db.prepare('UPDATE item_prices SET rate = ?, last_modified = CURRENT_TIMESTAMP, is_synced = 0 WHERE id = ?').run(rate, existing.id);
  } else {
    db.prepare('INSERT INTO item_prices (id, item_id, price_level_id, rate) VALUES (?, ?, ?, ?)').run(generateId(), itemId, priceLevelId, rate);
  }
}
