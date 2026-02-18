import { getCompanyDb } from '../db/connection';
import { generateId } from '../utils/uuid';

// ─── GSTR-1 Report ───────────────────────────────────────────────────────────

export interface GSTR1Summary {
  b2b: any[];
  b2cl: any[];
  b2cs: any[];
  cdnr: any[];
  cdnur: any[];
  hsnSummary: any[];
  totalTaxableValue: number;
  totalCgst: number;
  totalSgst: number;
  totalIgst: number;
  totalCess: number;
  totalInvoiceValue: number;
}

export function getGSTR1(userId: string, companyId: string, returnPeriod: string): GSTR1Summary {
  const db = getCompanyDb(userId, companyId);

  const b2b = db.prepare(`
    SELECT party_gstin, invoice_number, invoice_date, invoice_value,
      place_of_supply, reverse_charge, taxable_value,
      cgst_amount, sgst_amount, igst_amount, cess_amount
    FROM gstr1_data
    WHERE return_period = ? AND invoice_type = 'B2B' AND is_deleted = 0
    ORDER BY invoice_date
  `).all(returnPeriod);

  const b2cl = db.prepare(`
    SELECT invoice_number, invoice_date, invoice_value,
      place_of_supply, taxable_value, igst_amount, cess_amount
    FROM gstr1_data
    WHERE return_period = ? AND invoice_type = 'B2CL' AND is_deleted = 0
    ORDER BY invoice_date
  `).all(returnPeriod);

  const b2cs = db.prepare(`
    SELECT place_of_supply,
      SUM(taxable_value) as taxable_value,
      SUM(cgst_amount) as cgst_amount,
      SUM(sgst_amount) as sgst_amount,
      SUM(igst_amount) as igst_amount,
      SUM(cess_amount) as cess_amount
    FROM gstr1_data
    WHERE return_period = ? AND invoice_type = 'B2CS' AND is_deleted = 0
    GROUP BY place_of_supply
  `).all(returnPeriod);

  const cdnr = db.prepare(`
    SELECT party_gstin, invoice_number, invoice_date, invoice_value,
      place_of_supply, taxable_value,
      cgst_amount, sgst_amount, igst_amount, cess_amount
    FROM gstr1_data
    WHERE return_period = ? AND invoice_type = 'CDNR' AND is_deleted = 0
    ORDER BY invoice_date
  `).all(returnPeriod);

  const cdnur = db.prepare(`
    SELECT invoice_number, invoice_date, invoice_value,
      place_of_supply, taxable_value,
      cgst_amount, sgst_amount, igst_amount, cess_amount
    FROM gstr1_data
    WHERE return_period = ? AND invoice_type = 'CDNUR' AND is_deleted = 0
    ORDER BY invoice_date
  `).all(returnPeriod);

  // HSN Summary
  const hsnSummary = db.prepare(`
    SELECT vi.hsn_code, vi.gst_rate,
      COUNT(*) as total_invoices,
      SUM(vi.quantity) as total_quantity,
      SUM(vi.taxable_amount) as taxable_value,
      SUM(vi.cgst_amount) as cgst_amount,
      SUM(vi.sgst_amount) as sgst_amount,
      SUM(vi.igst_amount) as igst_amount,
      SUM(vi.cess_amount) as cess_amount,
      SUM(vi.line_total) as total_value
    FROM voucher_items vi
    JOIN vouchers v ON vi.voucher_id = v.id
    JOIN voucher_types vt ON v.voucher_type_id = vt.id
    WHERE vt.type_code = 'SALES'
      AND strftime('%m%Y', v.voucher_date) = ?
      AND v.is_deleted = 0 AND v.is_cancelled = 0
      AND vi.is_deleted = 0
    GROUP BY vi.hsn_code, vi.gst_rate
    ORDER BY vi.hsn_code
  `).all(returnPeriod);

  const totals = db.prepare(`
    SELECT
      COALESCE(SUM(taxable_value), 0) as total_taxable,
      COALESCE(SUM(cgst_amount), 0) as total_cgst,
      COALESCE(SUM(sgst_amount), 0) as total_sgst,
      COALESCE(SUM(igst_amount), 0) as total_igst,
      COALESCE(SUM(cess_amount), 0) as total_cess,
      COALESCE(SUM(invoice_value), 0) as total_invoice
    FROM gstr1_data
    WHERE return_period = ? AND is_deleted = 0
  `).get(returnPeriod) as any;

  return {
    b2b, b2cl, b2cs, cdnr, cdnur, hsnSummary,
    totalTaxableValue: totals.total_taxable,
    totalCgst: totals.total_cgst,
    totalSgst: totals.total_sgst,
    totalIgst: totals.total_igst,
    totalCess: totals.total_cess,
    totalInvoiceValue: totals.total_invoice,
  };
}

// ─── GSTR-3B Summary ─────────────────────────────────────────────────────────

export interface GSTR3BSummary {
  table3_1: {
    outwardTaxable: { taxableValue: number; igst: number; cgst: number; sgst: number; cess: number };
    outwardZeroRated: { taxableValue: number; igst: number; cgst: number; sgst: number; cess: number };
    outwardNilExempt: { taxableValue: number };
    outwardNonGST: { taxableValue: number };
  };
  table4: {
    itcAvailable: { igst: number; cgst: number; sgst: number; cess: number };
    itcReversed: { igst: number; cgst: number; sgst: number; cess: number };
    netItc: { igst: number; cgst: number; sgst: number; cess: number };
  };
  table6: {
    igstPayable: number;
    cgstPayable: number;
    sgstPayable: number;
    cessPayable: number;
    totalPayable: number;
  };
}

export function getGSTR3B(userId: string, companyId: string, fromDate: string, toDate: string): GSTR3BSummary {
  const db = getCompanyDb(userId, companyId);

  // Table 3.1: Outward supplies
  const outward = db.prepare(`
    SELECT
      COALESCE(SUM(v.taxable_amount), 0) as taxable_value,
      COALESCE(SUM(v.igst_amount), 0) as igst,
      COALESCE(SUM(v.cgst_amount), 0) as cgst,
      COALESCE(SUM(v.sgst_amount), 0) as sgst,
      COALESCE(SUM(v.cess_amount), 0) as cess
    FROM vouchers v
    JOIN voucher_types vt ON v.voucher_type_id = vt.id
    WHERE vt.type_code = 'SALES'
      AND v.voucher_date BETWEEN ? AND ?
      AND v.is_deleted = 0 AND v.is_cancelled = 0
      AND v.taxable_amount > 0
  `).get(fromDate, toDate) as any;

  // Nil/Exempt/Zero rated
  const zeroRated = db.prepare(`
    SELECT COALESCE(SUM(vi.taxable_amount), 0) as taxable_value
    FROM voucher_items vi
    JOIN vouchers v ON vi.voucher_id = v.id
    JOIN voucher_types vt ON v.voucher_type_id = vt.id
    WHERE vt.type_code = 'SALES' AND vi.gst_rate = 0
      AND v.voucher_date BETWEEN ? AND ?
      AND v.is_deleted = 0 AND v.is_cancelled = 0 AND vi.is_deleted = 0
  `).get(fromDate, toDate) as any;

  // Table 4: ITC from purchases
  const itc = db.prepare(`
    SELECT
      COALESCE(SUM(v.igst_amount), 0) as igst,
      COALESCE(SUM(v.cgst_amount), 0) as cgst,
      COALESCE(SUM(v.sgst_amount), 0) as sgst,
      COALESCE(SUM(v.cess_amount), 0) as cess
    FROM vouchers v
    JOIN voucher_types vt ON v.voucher_type_id = vt.id
    WHERE vt.type_code = 'PURCHASE'
      AND v.voucher_date BETWEEN ? AND ?
      AND v.is_deleted = 0 AND v.is_cancelled = 0
  `).get(fromDate, toDate) as any;

  // ITC from credit notes received (debit notes in our system reduce ITC)
  const itcReversed = db.prepare(`
    SELECT
      COALESCE(SUM(v.igst_amount), 0) as igst,
      COALESCE(SUM(v.cgst_amount), 0) as cgst,
      COALESCE(SUM(v.sgst_amount), 0) as sgst,
      COALESCE(SUM(v.cess_amount), 0) as cess
    FROM vouchers v
    JOIN voucher_types vt ON v.voucher_type_id = vt.id
    WHERE vt.type_code = 'DEBIT_NOTE'
      AND v.voucher_date BETWEEN ? AND ?
      AND v.is_deleted = 0 AND v.is_cancelled = 0
  `).get(fromDate, toDate) as any;

  const netItc = {
    igst: itc.igst - itcReversed.igst,
    cgst: itc.cgst - itcReversed.cgst,
    sgst: itc.sgst - itcReversed.sgst,
    cess: itc.cess - itcReversed.cess,
  };

  // Table 6: Tax payable
  const igstPayable = outward.igst - netItc.igst;
  const cgstPayable = outward.cgst - netItc.cgst;
  const sgstPayable = outward.sgst - netItc.sgst;
  const cessPayable = outward.cess - netItc.cess;

  return {
    table3_1: {
      outwardTaxable: outward,
      outwardZeroRated: { taxableValue: zeroRated.taxable_value, igst: 0, cgst: 0, sgst: 0, cess: 0 },
      outwardNilExempt: { taxableValue: 0 },
      outwardNonGST: { taxableValue: 0 },
    },
    table4: {
      itcAvailable: itc,
      itcReversed,
      netItc,
    },
    table6: {
      igstPayable: Math.max(0, igstPayable),
      cgstPayable: Math.max(0, cgstPayable),
      sgstPayable: Math.max(0, sgstPayable),
      cessPayable: Math.max(0, cessPayable),
      totalPayable: Math.max(0, igstPayable) + Math.max(0, cgstPayable) + Math.max(0, sgstPayable) + Math.max(0, cessPayable),
    },
  };
}

// ─── GSTR-2A/2B Reconciliation ───────────────────────────────────────────────

export function importGSTR2Data(userId: string, companyId: string, returnPeriod: string, data: any[]): number {
  const db = getCompanyDb(userId, companyId);
  let imported = 0;

  const insert = db.prepare(`
    INSERT INTO gstr2_import (id, return_period, supplier_gstin, supplier_name, invoice_number, invoice_date,
      invoice_value, taxable_value, cgst_amount, sgst_amount, igst_amount)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  db.transaction(() => {
    for (const row of data) {
      insert.run(
        generateId(), returnPeriod, row.supplierGstin, row.supplierName || null,
        row.invoiceNumber, row.invoiceDate, row.invoiceValue,
        row.taxableValue, row.cgstAmount || 0, row.sgstAmount || 0, row.igstAmount || 0
      );
      imported++;
    }
  })();

  return imported;
}

export function reconcileGSTR2(userId: string, companyId: string, returnPeriod: string): any {
  const db = getCompanyDb(userId, companyId);

  // Get imported GSTR-2 data
  const portalData = db.prepare(
    'SELECT * FROM gstr2_import WHERE return_period = ? AND is_deleted = 0'
  ).all(returnPeriod) as any[];

  // Get purchase vouchers for the period
  const purchaseVouchers = db.prepare(`
    SELECT v.*, l.gstin as party_gstin, l.ledger_name as party_name
    FROM vouchers v
    JOIN voucher_types vt ON v.voucher_type_id = vt.id
    LEFT JOIN ledgers l ON v.party_ledger_id = l.id
    WHERE vt.type_code = 'PURCHASE'
      AND v.is_deleted = 0 AND v.is_cancelled = 0
  `).all() as any[];

  const results = { matched: 0, missingInBooks: 0, amountMismatch: 0, total: portalData.length };

  const updateRecon = db.prepare(`
    UPDATE gstr2_import SET is_reconciled = 1, matched_voucher_id = ?, reconciliation_status = ?,
      last_modified = CURRENT_TIMESTAMP WHERE id = ?
  `);

  db.transaction(() => {
    for (const portal of portalData) {
      // Try to match by GSTIN + invoice number
      const match = purchaseVouchers.find((v: any) =>
        v.party_gstin === portal.supplier_gstin &&
        v.reference_number === portal.invoice_number
      );

      if (match) {
        const amountDiff = Math.abs(match.total_amount - portal.invoice_value);
        if (amountDiff <= 1) {
          updateRecon.run(match.id, 'Matched', portal.id);
          results.matched++;
        } else {
          updateRecon.run(match.id, 'Amount Mismatch', portal.id);
          results.amountMismatch++;
        }
      } else {
        updateRecon.run(null, 'Missing in Books', portal.id);
        results.missingInBooks++;
      }
    }
  })();

  return results;
}

// ─── HSN Summary ─────────────────────────────────────────────────────────────

export function getHSNSummary(userId: string, companyId: string, fromDate: string, toDate: string, type: 'sales' | 'purchase' = 'sales'): any[] {
  const db = getCompanyDb(userId, companyId);
  const typeCode = type === 'sales' ? 'SALES' : 'PURCHASE';

  return db.prepare(`
    SELECT vi.hsn_code, vi.gst_rate,
      u.symbol as unit_symbol,
      SUM(vi.quantity) as total_quantity,
      SUM(vi.taxable_amount) as taxable_value,
      SUM(vi.cgst_amount) as cgst_amount,
      SUM(vi.sgst_amount) as sgst_amount,
      SUM(vi.igst_amount) as igst_amount,
      SUM(vi.cess_amount) as cess_amount,
      SUM(vi.line_total) as total_value
    FROM voucher_items vi
    JOIN vouchers v ON vi.voucher_id = v.id
    JOIN voucher_types vt ON v.voucher_type_id = vt.id
    JOIN items i ON vi.item_id = i.id
    JOIN units u ON i.unit_id = u.id
    WHERE vt.type_code = ?
      AND v.voucher_date BETWEEN ? AND ?
      AND v.is_deleted = 0 AND v.is_cancelled = 0
      AND vi.is_deleted = 0
    GROUP BY vi.hsn_code, vi.gst_rate
    ORDER BY vi.hsn_code
  `).all(typeCode, fromDate, toDate);
}
