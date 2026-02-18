import Database from 'better-sqlite3';
import { generateId } from '../../utils/uuid';

interface VoucherTypeDef {
  typeCode: string;
  typeName: string;
  voucherSeries: string;
  prefix: string;
  affectsStock: boolean;
}

const DEFAULT_VOUCHER_TYPES: VoucherTypeDef[] = [
  { typeCode: 'SALES', typeName: 'Sales', voucherSeries: 'INV', prefix: 'INV-', affectsStock: true },
  { typeCode: 'PURCHASE', typeName: 'Purchase', voucherSeries: 'PUR', prefix: 'PUR-', affectsStock: true },
  { typeCode: 'PAYMENT', typeName: 'Payment', voucherSeries: 'PMT', prefix: 'PMT-', affectsStock: false },
  { typeCode: 'RECEIPT', typeName: 'Receipt', voucherSeries: 'RCT', prefix: 'RCT-', affectsStock: false },
  { typeCode: 'CONTRA', typeName: 'Contra', voucherSeries: 'CTR', prefix: 'CTR-', affectsStock: false },
  { typeCode: 'JOURNAL', typeName: 'Journal', voucherSeries: 'JRN', prefix: 'JRN-', affectsStock: false },
  { typeCode: 'DEBIT_NOTE', typeName: 'Debit Note', voucherSeries: 'DN', prefix: 'DN-', affectsStock: true },
  { typeCode: 'CREDIT_NOTE', typeName: 'Credit Note', voucherSeries: 'CN', prefix: 'CN-', affectsStock: true },
];

export function seedVoucherTypes(db: Database.Database): void {
  const count = db.prepare('SELECT COUNT(*) as cnt FROM voucher_types').get() as any;
  if (count.cnt > 0) return;

  const insert = db.prepare(`
    INSERT INTO voucher_types (id, type_name, type_code, voucher_series, prefix, starting_number, current_number, affects_stock, is_system_type)
    VALUES (?, ?, ?, ?, ?, 1, 0, ?, 1)
  `);

  db.transaction(() => {
    for (const vt of DEFAULT_VOUCHER_TYPES) {
      insert.run(generateId(), vt.typeName, vt.typeCode, vt.voucherSeries, vt.prefix, vt.affectsStock ? 1 : 0);
    }
  })();
}
