import Database from 'better-sqlite3';
import { getCompanyDb } from '../db/connection';
import { generateId } from '../utils/uuid';
import { getGSTReturnPeriod } from '../utils/date';

// ─── Types ───────────────────────────────────────────────────────────────────

export interface GSTResult {
  cgst: number;
  sgst: number;
  igst: number;
  cess: number;
  isInterState: boolean;
}

export interface VoucherItemInput {
  itemId: string;
  quantity: number;
  unitId: string;
  rate: number;
  discountPercent?: number;
  discountAmount?: number;
  hsnCode: string;
  gstRate: number;
  cessRate?: number;
}

export interface LedgerEntryInput {
  ledgerId: string;
  debitAmount: number;
  creditAmount: number;
}

export interface BillAllocationInput {
  billType: 'New Ref' | 'Against Ref' | 'Advance' | 'On Account';
  billName: string;
  billAmount: number;
  billDate?: string;
}

export interface VoucherInput {
  voucherTypeId: string;
  voucherDate: string;
  partyLedgerId?: string;
  referenceNumber?: string;
  referenceDate?: string;
  items?: VoucherItemInput[];
  manualLedgerEntries?: LedgerEntryInput[];
  manualBillAllocations?: BillAllocationInput[];
  placeOfSupply?: string;
  gstInvoiceType?: string;
  reverseCharge?: boolean;
  isCredit?: boolean;
  dueDate?: string;
  narration?: string;
  // E-Invoice / E-Way fields
  transportMode?: string;
  vehicleNumber?: string;
  transporterName?: string;
  transporterId?: string;
  distanceKm?: number;
}

// ─── GST Calculation ─────────────────────────────────────────────────────────

export function calculateGST(params: {
  companyStateCode: string;
  partyStateCode: string;
  taxableAmount: number;
  gstRate: number;
  cessRate: number;
}): GSTResult {
  const { companyStateCode, partyStateCode, taxableAmount, gstRate, cessRate } = params;
  const isInterState = companyStateCode !== partyStateCode;
  const cessAmount = round2(taxableAmount * (cessRate / 100));

  if (isInterState) {
    return {
      cgst: 0,
      sgst: 0,
      igst: round2(taxableAmount * (gstRate / 100)),
      cess: cessAmount,
      isInterState: true,
    };
  } else {
    const halfRate = gstRate / 2;
    return {
      cgst: round2(taxableAmount * (halfRate / 100)),
      sgst: round2(taxableAmount * (halfRate / 100)),
      igst: 0,
      cess: cessAmount,
      isInterState: false,
    };
  }
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

// ─── Voucher Number Generation ───────────────────────────────────────────────

function generateNextVoucherNumber(db: Database.Database, voucherTypeId: string): string {
  const vt = db.prepare('SELECT prefix, current_number FROM voucher_types WHERE id = ?').get(voucherTypeId) as any;
  if (!vt) throw new Error(`Voucher type not found: ${voucherTypeId}`);

  const nextNum = (vt.current_number || 0) + 1;
  const padded = String(nextNum).padStart(4, '0');
  const voucherNumber = `${vt.prefix || ''}${padded}`;

  db.prepare('UPDATE voucher_types SET current_number = ?, last_modified = CURRENT_TIMESTAMP WHERE id = ?').run(nextNum, voucherTypeId);

  return voucherNumber;
}

// ─── Stock Ledger Update ─────────────────────────────────────────────────────

function updateStockLedger(
  db: Database.Database,
  voucherId: string,
  itemId: string,
  voucherDate: string,
  quantity: number,
  rate: number,
  taxableAmount: number,
  voucherTypeCode: string
): void {
  const currentBalance = db.prepare(`
    SELECT balance_quantity, balance_value
    FROM stock_ledger
    WHERE item_id = ?
    ORDER BY voucher_date DESC, rowid DESC
    LIMIT 1
  `).get(itemId) as any;

  // If no stock ledger entry, check opening stock from items table
  let prevQty = 0;
  let prevVal = 0;
  if (currentBalance) {
    prevQty = currentBalance.balance_quantity;
    prevVal = currentBalance.balance_value;
  } else {
    const item = db.prepare('SELECT opening_stock, opening_value FROM items WHERE id = ?').get(itemId) as any;
    if (item) {
      prevQty = item.opening_stock || 0;
      prevVal = item.opening_value || 0;
    }
  }

  let qtyIn = 0, qtyOut = 0, value = 0;

  if (['PURCHASE', 'CREDIT_NOTE'].includes(voucherTypeCode)) {
    qtyIn = quantity;
    value = taxableAmount;
  } else if (['SALES', 'DEBIT_NOTE'].includes(voucherTypeCode)) {
    qtyOut = quantity;
    const avgRate = prevQty > 0 ? prevVal / prevQty : rate;
    value = round2(qtyOut * avgRate);
  }

  const newBalanceQty = prevQty + qtyIn - qtyOut;
  const newBalanceVal = round2(prevVal + (qtyIn > 0 ? value : 0) - (qtyOut > 0 ? value : 0));

  db.prepare(`
    INSERT INTO stock_ledger (id, voucher_id, item_id, voucher_date, quantity_in, quantity_out, rate, value, balance_quantity, balance_value)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(generateId(), voucherId, itemId, voucherDate, qtyIn, qtyOut, rate, value, newBalanceQty, newBalanceVal);
}

// ─── Bill Settlement (FIFO) ─────────────────────────────────────────────────

function autoSettleBillsFIFO(
  db: Database.Database,
  partyLedgerId: string,
  paymentAmount: number,
  paymentVoucherId: string
): void {
  const outstandingBills = db.prepare(`
    SELECT bill_name, bill_date,
      SUM(CASE WHEN bill_type = 'New Ref' THEN bill_amount ELSE 0 END) -
      SUM(CASE WHEN bill_type = 'Against Ref' THEN bill_amount ELSE 0 END) as outstanding
    FROM bill_allocations
    WHERE party_ledger_id = ? AND is_deleted = 0
    GROUP BY bill_name
    HAVING outstanding > 0
    ORDER BY bill_date ASC
  `).all(partyLedgerId) as any[];

  let remaining = paymentAmount;

  for (const bill of outstandingBills) {
    if (remaining <= 0) break;
    const settleAmount = Math.min(remaining, bill.outstanding);

    db.prepare(`
      INSERT INTO bill_allocations (id, voucher_id, party_ledger_id, bill_type, bill_name, bill_amount, bill_date)
      VALUES (?, ?, ?, 'Against Ref', ?, ?, ?)
    `).run(generateId(), paymentVoucherId, partyLedgerId, bill.bill_name, settleAmount, bill.bill_date);

    remaining -= settleAmount;
  }

  if (remaining > 0) {
    db.prepare(`
      INSERT INTO bill_allocations (id, voucher_id, party_ledger_id, bill_type, bill_name, bill_amount, bill_date)
      VALUES (?, ?, ?, 'On Account', 'On Account', ?, ?)
    `).run(generateId(), paymentVoucherId, partyLedgerId, remaining, new Date().toISOString().split('T')[0]);
  }
}

// ─── GSTR-1 Data Insert ─────────────────────────────────────────────────────

function insertGSTR1Data(
  db: Database.Database,
  voucherId: string,
  voucherNumber: string,
  voucherDate: string,
  partyGstin: string | null,
  placeOfSupply: string,
  taxableAmount: number,
  cgst: number,
  sgst: number,
  igst: number,
  cess: number,
  totalAmount: number,
  reverseCharge: boolean
): void {
  const returnPeriod = getGSTReturnPeriod(new Date(voucherDate));

  // Determine invoice type
  let invoiceType = 'B2CS';
  if (partyGstin) {
    invoiceType = 'B2B';
  } else if (!partyGstin && totalAmount > 250000) {
    invoiceType = 'B2CL';
  }

  db.prepare(`
    INSERT INTO gstr1_data (id, return_period, voucher_id, party_gstin, invoice_number, invoice_date, invoice_value,
      place_of_supply, reverse_charge, invoice_type, taxable_value, cgst_amount, sgst_amount, igst_amount, cess_amount)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    generateId(), returnPeriod, voucherId, partyGstin, voucherNumber, voucherDate,
    totalAmount, placeOfSupply, reverseCharge ? 'Y' : 'N', invoiceType,
    taxableAmount, cgst, sgst, igst, cess
  );
}

// ─── Build Ledger Entries ────────────────────────────────────────────────────

function buildLedgerEntries(
  db: Database.Database,
  voucherTypeCode: string,
  partyLedgerId: string | null,
  totalAmount: number,
  taxableAmount: number,
  cgst: number,
  sgst: number,
  igst: number,
  cess: number,
  roundOff: number
): LedgerEntryInput[] {
  const entries: LedgerEntryInput[] = [];

  function findLedgerId(name: string): string {
    const l = db.prepare("SELECT id FROM ledgers WHERE ledger_name = ? AND is_deleted = 0").get(name) as any;
    if (!l) throw new Error(`System ledger '${name}' not found`);
    return l.id;
  }

  switch (voucherTypeCode) {
    case 'SALES': {
      // Dr Party, Cr Sales + GST
      if (partyLedgerId) entries.push({ ledgerId: partyLedgerId, debitAmount: totalAmount, creditAmount: 0 });
      entries.push({ ledgerId: findLedgerId('Sales Account'), debitAmount: 0, creditAmount: taxableAmount });
      if (cgst > 0) entries.push({ ledgerId: findLedgerId('CGST Output'), debitAmount: 0, creditAmount: cgst });
      if (sgst > 0) entries.push({ ledgerId: findLedgerId('SGST Output'), debitAmount: 0, creditAmount: sgst });
      if (igst > 0) entries.push({ ledgerId: findLedgerId('IGST Output'), debitAmount: 0, creditAmount: igst });
      if (cess > 0) entries.push({ ledgerId: findLedgerId('Cess Output'), debitAmount: 0, creditAmount: cess });
      if (roundOff > 0) entries.push({ ledgerId: findLedgerId('Round Off'), debitAmount: 0, creditAmount: roundOff });
      else if (roundOff < 0) entries.push({ ledgerId: findLedgerId('Round Off'), debitAmount: Math.abs(roundOff), creditAmount: 0 });
      break;
    }
    case 'PURCHASE': {
      // Dr Purchase + GST, Cr Party
      entries.push({ ledgerId: findLedgerId('Purchase Account'), debitAmount: taxableAmount, creditAmount: 0 });
      if (cgst > 0) entries.push({ ledgerId: findLedgerId('CGST Input'), debitAmount: cgst, creditAmount: 0 });
      if (sgst > 0) entries.push({ ledgerId: findLedgerId('SGST Input'), debitAmount: sgst, creditAmount: 0 });
      if (igst > 0) entries.push({ ledgerId: findLedgerId('IGST Input'), debitAmount: igst, creditAmount: 0 });
      if (cess > 0) entries.push({ ledgerId: findLedgerId('Cess Input'), debitAmount: cess, creditAmount: 0 });
      if (partyLedgerId) entries.push({ ledgerId: partyLedgerId, debitAmount: 0, creditAmount: totalAmount });
      if (roundOff < 0) entries.push({ ledgerId: findLedgerId('Round Off'), debitAmount: Math.abs(roundOff), creditAmount: 0 });
      else if (roundOff > 0) entries.push({ ledgerId: findLedgerId('Round Off'), debitAmount: 0, creditAmount: roundOff });
      break;
    }
    case 'CREDIT_NOTE': {
      // Dr Sales + GST, Cr Party
      entries.push({ ledgerId: findLedgerId('Sales Account'), debitAmount: taxableAmount, creditAmount: 0 });
      if (cgst > 0) entries.push({ ledgerId: findLedgerId('CGST Output'), debitAmount: cgst, creditAmount: 0 });
      if (sgst > 0) entries.push({ ledgerId: findLedgerId('SGST Output'), debitAmount: sgst, creditAmount: 0 });
      if (igst > 0) entries.push({ ledgerId: findLedgerId('IGST Output'), debitAmount: igst, creditAmount: 0 });
      if (partyLedgerId) entries.push({ ledgerId: partyLedgerId, debitAmount: 0, creditAmount: totalAmount });
      break;
    }
    case 'DEBIT_NOTE': {
      // Dr Party, Cr Purchase + GST
      if (partyLedgerId) entries.push({ ledgerId: partyLedgerId, debitAmount: totalAmount, creditAmount: 0 });
      entries.push({ ledgerId: findLedgerId('Purchase Account'), debitAmount: 0, creditAmount: taxableAmount });
      if (cgst > 0) entries.push({ ledgerId: findLedgerId('CGST Input'), debitAmount: 0, creditAmount: cgst });
      if (sgst > 0) entries.push({ ledgerId: findLedgerId('SGST Input'), debitAmount: 0, creditAmount: sgst });
      if (igst > 0) entries.push({ ledgerId: findLedgerId('IGST Input'), debitAmount: 0, creditAmount: igst });
      break;
    }
    default:
      // PAYMENT, RECEIPT, CONTRA, JOURNAL — handled via manualLedgerEntries
      break;
  }

  return entries;
}

// ─── SAVE VOUCHER (Atomic Transaction) ───────────────────────────────────────

export function saveVoucher(userId: string, companyId: string, input: VoucherInput): string {
  const db = getCompanyDb(userId, companyId);

  const voucherType = db.prepare('SELECT * FROM voucher_types WHERE id = ?').get(input.voucherTypeId) as any;
  if (!voucherType) throw new Error('Invalid voucher type');

  const company = db.prepare('SELECT * FROM company_info LIMIT 1').get() as any;
  if (!company) throw new Error('Company info not found');

  let partyStateCode = company.state_code;
  if (input.partyLedgerId) {
    const party = db.prepare('SELECT state_code FROM ledgers WHERE id = ?').get(input.partyLedgerId) as any;
    if (party?.state_code) partyStateCode = party.state_code;
  }

  const saveTransaction = db.transaction(() => {
    // 1. Generate voucher number
    const voucherNumber = generateNextVoucherNumber(db, input.voucherTypeId);

    // 2. Calculate item-level GST and totals
    let subtotal = 0;
    let totalTaxable = 0;
    let totalCgst = 0;
    let totalSgst = 0;
    let totalIgst = 0;
    let totalCess = 0;
    let totalDiscount = 0;

    const processedItems: Array<VoucherItemInput & GSTResult & { taxableAmt: number; lineTotal: number; discountAmt: number }> = [];

    if (input.items && input.items.length > 0) {
      for (const item of input.items) {
        const lineSubtotal = round2(item.quantity * item.rate);
        const discountAmt = item.discountAmount || round2(lineSubtotal * (item.discountPercent || 0) / 100);
        const taxableAmt = round2(lineSubtotal - discountAmt);

        const gst = calculateGST({
          companyStateCode: company.state_code,
          partyStateCode: input.placeOfSupply || partyStateCode,
          taxableAmount: taxableAmt,
          gstRate: item.gstRate,
          cessRate: item.cessRate || 0,
        });

        const lineTotal = round2(taxableAmt + gst.cgst + gst.sgst + gst.igst + gst.cess);

        processedItems.push({ ...item, ...gst, taxableAmt, lineTotal, discountAmt });

        subtotal += lineSubtotal;
        totalTaxable += taxableAmt;
        totalCgst += gst.cgst;
        totalSgst += gst.sgst;
        totalIgst += gst.igst;
        totalCess += gst.cess;
        totalDiscount += discountAmt;
      }
    }

    const preRoundTotal = round2(totalTaxable + totalCgst + totalSgst + totalIgst + totalCess);
    const roundedTotal = Math.round(preRoundTotal);
    const roundOff = round2(roundedTotal - preRoundTotal);
    const totalAmount = roundedTotal;

    // 3. Insert voucher header
    const voucherId = generateId();
    db.prepare(`
      INSERT INTO vouchers (
        id, voucher_type_id, voucher_number, voucher_date, party_ledger_id,
        reference_number, reference_date, subtotal, discount_amount, taxable_amount,
        cgst_amount, sgst_amount, igst_amount, cess_amount, round_off, total_amount,
        is_credit, due_date, place_of_supply, gst_invoice_type, reverse_charge,
        transport_mode, vehicle_number, transporter_name, transporter_id, distance_km,
        narration
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      voucherId, input.voucherTypeId, voucherNumber, input.voucherDate,
      input.partyLedgerId || null, input.referenceNumber || null, input.referenceDate || null,
      round2(subtotal), round2(totalDiscount), round2(totalTaxable),
      round2(totalCgst), round2(totalSgst), round2(totalIgst), round2(totalCess),
      roundOff, totalAmount,
      input.isCredit ? 1 : 0, input.dueDate || null,
      input.placeOfSupply || partyStateCode, input.gstInvoiceType || null,
      input.reverseCharge ? 1 : 0,
      input.transportMode || null, input.vehicleNumber || null,
      input.transporterName || null, input.transporterId || null, input.distanceKm || null,
      input.narration || null
    );

    // 4. Insert voucher items
    if (processedItems.length > 0) {
      const insertItem = db.prepare(`
        INSERT INTO voucher_items (
          id, voucher_id, line_number, item_id, quantity, unit_id, rate,
          discount_percent, discount_amount, taxable_amount, hsn_code, gst_rate,
          cgst_amount, sgst_amount, igst_amount, cess_amount, line_total
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      processedItems.forEach((item, idx) => {
        insertItem.run(
          generateId(), voucherId, idx + 1, item.itemId, item.quantity, item.unitId, item.rate,
          item.discountPercent || 0, item.discountAmt, item.taxableAmt, item.hsnCode, item.gstRate,
          item.cgst, item.sgst, item.igst, item.cess, item.lineTotal
        );
      });
    }

    // 5. Create ledger entries
    let ledgerEntries: LedgerEntryInput[];

    if (input.manualLedgerEntries && input.manualLedgerEntries.length > 0) {
      // For PAYMENT, RECEIPT, CONTRA, JOURNAL — entries provided manually
      ledgerEntries = input.manualLedgerEntries;
    } else {
      // For SALES, PURCHASE, CN, DN — auto-build from totals
      ledgerEntries = buildLedgerEntries(
        db, voucherType.type_code, input.partyLedgerId || null,
        totalAmount, round2(totalTaxable),
        round2(totalCgst), round2(totalSgst), round2(totalIgst), round2(totalCess),
        roundOff
      );
    }

    // Validate double-entry balance
    const totalDebit = round2(ledgerEntries.reduce((sum, e) => sum + e.debitAmount, 0));
    const totalCredit = round2(ledgerEntries.reduce((sum, e) => sum + e.creditAmount, 0));
    if (Math.abs(totalDebit - totalCredit) > 0.01) {
      throw new Error(`Double-entry mismatch: Dr=${totalDebit} Cr=${totalCredit}`);
    }

    const insertEntry = db.prepare(`
      INSERT INTO voucher_ledger_entries (id, voucher_id, ledger_id, debit_amount, credit_amount)
      VALUES (?, ?, ?, ?, ?)
    `);
    for (const entry of ledgerEntries) {
      insertEntry.run(generateId(), voucherId, entry.ledgerId, entry.debitAmount, entry.creditAmount);
    }

    // 6. Update stock ledger
    if (voucherType.affects_stock && processedItems.length > 0) {
      for (const item of processedItems) {
        updateStockLedger(db, voucherId, item.itemId, input.voucherDate, item.quantity, item.rate, item.taxableAmt, voucherType.type_code);
      }
    }

    // 7. Bill allocations
    if (input.manualBillAllocations && input.manualBillAllocations.length > 0) {
      // Manual bill allocation (for payments/receipts)
      const insertBill = db.prepare(`
        INSERT INTO bill_allocations (id, voucher_id, party_ledger_id, bill_type, bill_name, bill_amount, bill_date)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `);
      for (const ba of input.manualBillAllocations) {
        insertBill.run(generateId(), voucherId, input.partyLedgerId, ba.billType, ba.billName, ba.billAmount, ba.billDate || input.voucherDate);
      }
    } else if (['SALES', 'PURCHASE'].includes(voucherType.type_code) && input.partyLedgerId) {
      // Auto: New Ref for sales/purchase
      db.prepare(`
        INSERT INTO bill_allocations (id, voucher_id, party_ledger_id, bill_type, bill_name, bill_amount, bill_date)
        VALUES (?, ?, ?, 'New Ref', ?, ?, ?)
      `).run(generateId(), voucherId, input.partyLedgerId, voucherNumber, totalAmount, input.voucherDate);
    } else if (['PAYMENT', 'RECEIPT'].includes(voucherType.type_code) && input.partyLedgerId) {
      // Auto FIFO settlement
      autoSettleBillsFIFO(db, input.partyLedgerId, totalAmount, voucherId);
    } else if (['CREDIT_NOTE', 'DEBIT_NOTE'].includes(voucherType.type_code) && input.partyLedgerId && input.referenceNumber) {
      // Settle against original invoice
      db.prepare(`
        INSERT INTO bill_allocations (id, voucher_id, party_ledger_id, bill_type, bill_name, bill_amount, bill_date)
        VALUES (?, ?, ?, 'Against Ref', ?, ?, ?)
      `).run(generateId(), voucherId, input.partyLedgerId, input.referenceNumber, totalAmount, input.voucherDate);
    }

    // 8. Auto-generate GSTR-1 data for sales
    if (voucherType.type_code === 'SALES') {
      const partyGstin = input.partyLedgerId
        ? (db.prepare('SELECT gstin FROM ledgers WHERE id = ?').get(input.partyLedgerId) as any)?.gstin
        : null;

      insertGSTR1Data(
        db, voucherId, voucherNumber, input.voucherDate,
        partyGstin, input.placeOfSupply || partyStateCode,
        round2(totalTaxable), round2(totalCgst), round2(totalSgst),
        round2(totalIgst), round2(totalCess), totalAmount,
        input.reverseCharge || false
      );
    }

    // 9. GSTR-1 for credit notes
    if (voucherType.type_code === 'CREDIT_NOTE') {
      const partyGstin = input.partyLedgerId
        ? (db.prepare('SELECT gstin FROM ledgers WHERE id = ?').get(input.partyLedgerId) as any)?.gstin
        : null;

      const returnPeriod = getGSTReturnPeriod(new Date(input.voucherDate));
      db.prepare(`
        INSERT INTO gstr1_data (id, return_period, voucher_id, party_gstin, invoice_number, invoice_date, invoice_value,
          place_of_supply, reverse_charge, invoice_type, taxable_value, cgst_amount, sgst_amount, igst_amount, cess_amount)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'N', ?, ?, ?, ?, ?, ?)
      `).run(
        generateId(), returnPeriod, voucherId, partyGstin, voucherNumber, input.voucherDate,
        totalAmount, input.placeOfSupply || partyStateCode,
        partyGstin ? 'CDNR' : 'CDNUR',
        round2(totalTaxable), round2(totalCgst), round2(totalSgst), round2(totalIgst), round2(totalCess)
      );
    }

    // 10. Audit log
    db.prepare(`
      INSERT INTO audit_log (id, table_name, record_id, action, new_values)
      VALUES (?, 'vouchers', ?, 'CREATE', ?)
    `).run(generateId(), voucherId, JSON.stringify({ voucherNumber, totalAmount, type: voucherType.type_code }));

    return voucherId;
  });

  return saveTransaction();
}

// ─── Get Vouchers ────────────────────────────────────────────────────────────

export function getVouchers(userId: string, companyId: string, filters?: {
  voucherTypeCode?: string;
  fromDate?: string;
  toDate?: string;
  partyLedgerId?: string;
  limit?: number;
  offset?: number;
}): any[] {
  const db = getCompanyDb(userId, companyId);
  let sql = `
    SELECT v.*, vt.type_name, vt.type_code, l.ledger_name as party_name
    FROM vouchers v
    JOIN voucher_types vt ON v.voucher_type_id = vt.id
    LEFT JOIN ledgers l ON v.party_ledger_id = l.id
    WHERE v.is_deleted = 0 AND v.is_cancelled = 0
  `;
  const params: any[] = [];

  if (filters?.voucherTypeCode) {
    sql += ' AND vt.type_code = ?';
    params.push(filters.voucherTypeCode);
  }
  if (filters?.fromDate) {
    sql += ' AND v.voucher_date >= ?';
    params.push(filters.fromDate);
  }
  if (filters?.toDate) {
    sql += ' AND v.voucher_date <= ?';
    params.push(filters.toDate);
  }
  if (filters?.partyLedgerId) {
    sql += ' AND v.party_ledger_id = ?';
    params.push(filters.partyLedgerId);
  }

  sql += ' ORDER BY v.voucher_date DESC, v.created_at DESC';

  if (filters?.limit) {
    sql += ' LIMIT ?';
    params.push(filters.limit);
  }
  if (filters?.offset) {
    sql += ' OFFSET ?';
    params.push(filters.offset);
  }

  return db.prepare(sql).all(...params);
}

export function getVoucherById(userId: string, companyId: string, voucherId: string): any {
  const db = getCompanyDb(userId, companyId);

  const voucher = db.prepare(`
    SELECT v.*, vt.type_name, vt.type_code, l.ledger_name as party_name
    FROM vouchers v
    JOIN voucher_types vt ON v.voucher_type_id = vt.id
    LEFT JOIN ledgers l ON v.party_ledger_id = l.id
    WHERE v.id = ? AND v.is_deleted = 0
  `).get(voucherId);

  if (!voucher) return null;

  const items = db.prepare(`
    SELECT vi.*, i.item_name, u.symbol as unit_symbol
    FROM voucher_items vi
    JOIN items i ON vi.item_id = i.id
    JOIN units u ON vi.unit_id = u.id
    WHERE vi.voucher_id = ? AND vi.is_deleted = 0
    ORDER BY vi.line_number
  `).all(voucherId);

  const ledgerEntries = db.prepare(`
    SELECT vle.*, l.ledger_name
    FROM voucher_ledger_entries vle
    JOIN ledgers l ON vle.ledger_id = l.id
    WHERE vle.voucher_id = ? AND vle.is_deleted = 0
  `).all(voucherId);

  const billAllocations = db.prepare(`
    SELECT * FROM bill_allocations WHERE voucher_id = ? AND is_deleted = 0
  `).all(voucherId);

  return { ...voucher, items, ledgerEntries, billAllocations };
}

export function cancelVoucher(userId: string, companyId: string, voucherId: string): void {
  const db = getCompanyDb(userId, companyId);

  db.transaction(() => {
    db.prepare('UPDATE vouchers SET is_cancelled = 1, last_modified = CURRENT_TIMESTAMP, is_synced = 0 WHERE id = ?').run(voucherId);
    db.prepare('UPDATE voucher_items SET is_deleted = 1, is_synced = 0 WHERE voucher_id = ?').run(voucherId);
    db.prepare('UPDATE voucher_ledger_entries SET is_deleted = 1, is_synced = 0 WHERE voucher_id = ?').run(voucherId);
    db.prepare('UPDATE bill_allocations SET is_deleted = 1, is_synced = 0 WHERE voucher_id = ?').run(voucherId);
    db.prepare('UPDATE stock_ledger SET is_deleted = 1, is_synced = 0 WHERE voucher_id = ?').run(voucherId);
    db.prepare('UPDATE gstr1_data SET is_deleted = 1, is_synced = 0 WHERE voucher_id = ?').run(voucherId);

    db.prepare(`
      INSERT INTO audit_log (id, table_name, record_id, action, new_values)
      VALUES (?, 'vouchers', ?, 'DELETE', '{"reason":"cancelled"}')
    `).run(generateId(), voucherId);
  })();
}

export function getVoucherTypes(userId: string, companyId: string): any[] {
  const db = getCompanyDb(userId, companyId);
  return db.prepare('SELECT * FROM voucher_types WHERE is_deleted = 0 ORDER BY type_name').all();
}

export function getDayBook(userId: string, companyId: string, fromDate: string, toDate: string): any[] {
  const db = getCompanyDb(userId, companyId);
  return db.prepare(`
    SELECT v.*, vt.type_name, vt.type_code, l.ledger_name as party_name
    FROM vouchers v
    JOIN voucher_types vt ON v.voucher_type_id = vt.id
    LEFT JOIN ledgers l ON v.party_ledger_id = l.id
    WHERE v.voucher_date BETWEEN ? AND ?
      AND v.is_deleted = 0 AND v.is_cancelled = 0
    ORDER BY v.voucher_date ASC, v.created_at ASC
  `).all(fromDate, toDate);
}
