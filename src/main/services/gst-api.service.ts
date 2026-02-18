/**
 * GST API Integration Service
 * Handles E-Invoice (IRN) and E-Way Bill generation through NIC portals.
 *
 * E-Invoice API: https://einv-apisandbox.nic.in (sandbox) / https://einvoice1.gst.gov.in (production)
 * E-Way Bill API: https://gsp.adaequare.com/test (sandbox) / https://asp.ewaybillgst.gov.in (production)
 */

import https from 'https';
import crypto from 'crypto';
import { getCompanyDb } from '../db/connection';

// ─── Configuration ──────────────────────────────────────────────────────────

interface GSTAPIConfig {
  einvoiceBaseUrl: string;
  ewayBillBaseUrl: string;
  clientId: string;
  clientSecret: string;
  gstin: string;
  username: string;
  password: string;
  isSandbox: boolean;
}

// Auth token cache
let authTokenCache: { token: string; expiry: number } | null = null;
let ewbAuthTokenCache: { token: string; expiry: number } | null = null;

function getConfig(): GSTAPIConfig {
  const isSandbox = process.env.GST_API_SANDBOX !== 'false';
  return {
    einvoiceBaseUrl: isSandbox
      ? 'https://einv-apisandbox.nic.in'
      : 'https://einvoice1.gst.gov.in',
    ewayBillBaseUrl: isSandbox
      ? 'https://gsp.adaequare.com/test'
      : 'https://asp.ewaybillgst.gov.in',
    clientId: process.env.GST_EINVOICE_CLIENT_ID || '',
    clientSecret: process.env.GST_EINVOICE_CLIENT_SECRET || '',
    gstin: process.env.GST_GSTIN || '',
    username: process.env.GST_API_USERNAME || '',
    password: process.env.GST_API_PASSWORD || '',
    isSandbox,
  };
}

export function isGSTAPIConfigured(): boolean {
  const config = getConfig();
  return !!(config.clientId && config.clientSecret && config.gstin && config.username && config.password);
}

// ─── HTTP Helper ────────────────────────────────────────────────────────────

function httpRequest(url: string, method: string, headers: Record<string, string>, body?: string): Promise<any> {
  return new Promise((resolve, reject) => {
    const parsed = new URL(url);
    const options = {
      hostname: parsed.hostname,
      port: 443,
      path: parsed.pathname + parsed.search,
      method,
      headers: {
        'Content-Type': 'application/json',
        ...headers,
        ...(body ? { 'Content-Length': Buffer.byteLength(body).toString() } : {}),
      },
    };

    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => {
        try {
          const parsed = JSON.parse(data);
          resolve({ status: res.statusCode, data: parsed });
        } catch {
          resolve({ status: res.statusCode, data: data });
        }
      });
    });

    req.on('error', reject);
    req.setTimeout(30000, () => {
      req.destroy();
      reject(new Error('Request timeout'));
    });

    if (body) req.write(body);
    req.end();
  });
}

// ─── E-Invoice Authentication ───────────────────────────────────────────────

async function getEInvoiceAuthToken(): Promise<string> {
  if (authTokenCache && authTokenCache.expiry > Date.now()) {
    return authTokenCache.token;
  }

  const config = getConfig();
  const url = `${config.einvoiceBaseUrl}/eivital/v1.04/auth`;

  const payload = {
    UserName: config.username,
    Password: config.password,
    AppKey: crypto.randomBytes(32).toString('base64'),
    ForceRefreshAccessToken: false,
  };

  const response = await httpRequest(url, 'POST', {
    'client_id': config.clientId,
    'client_secret': config.clientSecret,
    'gstin': config.gstin,
  }, JSON.stringify(payload));

  if (response.status !== 200 || !response.data?.Data?.AuthToken) {
    throw new Error(`E-Invoice auth failed: ${JSON.stringify(response.data?.Error || response.data)}`);
  }

  const token = response.data.Data.AuthToken;
  // Token valid for ~6 hours, cache for 5
  authTokenCache = { token, expiry: Date.now() + 5 * 60 * 60 * 1000 };
  return token;
}

// ─── E-Way Bill Authentication ──────────────────────────────────────────────

async function getEWBAuthToken(): Promise<string> {
  if (ewbAuthTokenCache && ewbAuthTokenCache.expiry > Date.now()) {
    return ewbAuthTokenCache.token;
  }

  const config = getConfig();
  const url = `${config.ewayBillBaseUrl}/ewbapi/Authenticate`;

  const response = await httpRequest(url, 'POST', {
    'client_id': config.clientId,
    'client_secret': config.clientSecret,
    'gstin': config.gstin,
  }, JSON.stringify({
    action: 'ACCESSTOKEN',
    username: config.username,
    password: config.password,
  }));

  if (response.status !== 200 || !response.data?.authtoken) {
    throw new Error(`E-Way Bill auth failed: ${JSON.stringify(response.data?.error || response.data)}`);
  }

  const token = response.data.authtoken;
  ewbAuthTokenCache = { token, expiry: Date.now() + 5 * 60 * 60 * 1000 };
  return token;
}

// ─── E-Invoice: Generate IRN ────────────────────────────────────────────────

interface EInvoiceResult {
  success: boolean;
  irn?: string;
  ackNo?: string;
  ackDate?: string;
  qrCode?: string;
  signedInvoice?: string;
  error?: string;
}

export async function generateIRN(userId: string, companyId: string, voucherId: string): Promise<EInvoiceResult> {
  const config = getConfig();
  if (!isGSTAPIConfigured()) {
    return { success: false, error: 'GST API credentials not configured. Please set up credentials in Settings.' };
  }

  const db = getCompanyDb(userId, companyId);

  // Get voucher details
  const voucher = db.prepare(`
    SELECT v.*, vt.type_code, l.ledger_name as party_name, l.gstin as party_gstin,
      l.address as party_address, l.state_code as party_state_code, l.pincode as party_pincode
    FROM vouchers v
    JOIN voucher_types vt ON v.voucher_type_id = vt.id
    LEFT JOIN ledgers l ON v.party_ledger_id = l.id
    WHERE v.id = ? AND v.is_deleted = 0
  `).get(voucherId) as any;

  if (!voucher) return { success: false, error: 'Voucher not found' };
  if (voucher.einvoice_irn) return { success: false, error: 'IRN already generated for this invoice' };

  // Get company info
  const company = db.prepare('SELECT * FROM company_info LIMIT 1').get() as any;
  if (!company?.gstin) return { success: false, error: 'Company GSTIN not set' };

  // Get voucher items
  const items = db.prepare(`
    SELECT vi.*, i.item_name, u.symbol as unit_symbol
    FROM voucher_items vi
    JOIN items i ON vi.item_id = i.id
    JOIN units u ON vi.unit_id = u.id
    WHERE vi.voucher_id = ? AND vi.is_deleted = 0
    ORDER BY vi.line_number
  `).all(voucherId) as any[];

  // Build NIC E-Invoice JSON payload (Government standard format)
  const invoicePayload = {
    Version: '1.1',
    TranDtls: {
      TaxSch: 'GST',
      SupTyp: voucher.reverse_charge ? 'B2B' : 'B2B',
      RegRev: voucher.reverse_charge ? 'Y' : 'N',
      IgstOnIntra: 'N',
    },
    DocDtls: {
      Typ: voucher.type_code === 'CREDIT_NOTE' ? 'CRN' : voucher.type_code === 'DEBIT_NOTE' ? 'DBN' : 'INV',
      No: voucher.voucher_number,
      Dt: formatDateForGST(voucher.voucher_date),
    },
    SellerDtls: {
      Gstin: company.gstin,
      LglNm: company.company_name,
      Addr1: company.address_line1 || company.city || 'NA',
      Loc: company.city || 'NA',
      Pin: parseInt(company.pincode) || 100000,
      Stcd: company.state_code,
    },
    BuyerDtls: {
      Gstin: voucher.party_gstin || 'URP',
      LglNm: voucher.party_name || 'NA',
      Pos: voucher.place_of_supply || voucher.party_state_code || company.state_code,
      Addr1: voucher.party_address || 'NA',
      Loc: 'NA',
      Pin: parseInt(voucher.party_pincode) || 100000,
      Stcd: voucher.party_state_code || company.state_code,
    },
    ItemList: items.map((item: any, idx: number) => ({
      SlNo: String(idx + 1),
      PrdDesc: item.item_name,
      IsServc: 'N',
      HsnCd: item.hsn_code,
      Qty: item.quantity,
      Unit: mapUnitToGSTCode(item.unit_symbol),
      UnitPrice: item.rate,
      TotAmt: item.quantity * item.rate,
      Discount: item.discount_amount || 0,
      AssAmt: item.taxable_amount,
      GstRt: item.gst_rate,
      IgstAmt: item.igst_amount || 0,
      CgstAmt: item.cgst_amount || 0,
      SgstAmt: item.sgst_amount || 0,
      CesAmt: item.cess_amount || 0,
      TotItemVal: item.line_total,
    })),
    ValDtls: {
      AssVal: voucher.taxable_amount,
      CgstVal: voucher.cgst_amount || 0,
      SgstVal: voucher.sgst_amount || 0,
      IgstVal: voucher.igst_amount || 0,
      CesVal: voucher.cess_amount || 0,
      RndOffAmt: voucher.round_off || 0,
      TotInvVal: voucher.total_amount,
    },
  };

  try {
    const authToken = await getEInvoiceAuthToken();

    const response = await httpRequest(
      `${config.einvoiceBaseUrl}/eivital/v1.04/Invoice`,
      'POST',
      {
        'client_id': config.clientId,
        'client_secret': config.clientSecret,
        'gstin': config.gstin,
        'AuthToken': authToken,
      },
      JSON.stringify(invoicePayload)
    );

    if (response.data?.Status === 1 && response.data?.Data) {
      const data = response.data.Data;

      // Update voucher with IRN details
      db.prepare(`
        UPDATE vouchers SET
          einvoice_irn = ?, einvoice_ack_no = ?, einvoice_ack_date = ?, einvoice_qr_code = ?,
          last_modified = CURRENT_TIMESTAMP, is_synced = 0
        WHERE id = ?
      `).run(data.Irn, data.AckNo, data.AckDt, data.SignedQRCode || '', voucherId);

      return {
        success: true,
        irn: data.Irn,
        ackNo: data.AckNo,
        ackDate: data.AckDt,
        qrCode: data.SignedQRCode,
        signedInvoice: data.SignedInvoice,
      };
    } else {
      const errorMsg = response.data?.Error?.Message || response.data?.ErrorDetails?.[0]?.ErrorMessage || 'Unknown error from E-Invoice portal';
      return { success: false, error: errorMsg };
    }
  } catch (err: any) {
    return { success: false, error: `E-Invoice API error: ${err.message}` };
  }
}

// ─── E-Invoice: Cancel IRN ──────────────────────────────────────────────────

export async function cancelIRN(userId: string, companyId: string, voucherId: string, reason: string): Promise<{ success: boolean; error?: string }> {
  const config = getConfig();
  if (!isGSTAPIConfigured()) {
    return { success: false, error: 'GST API credentials not configured' };
  }

  const db = getCompanyDb(userId, companyId);
  const voucher = db.prepare('SELECT einvoice_irn, voucher_number FROM vouchers WHERE id = ? AND is_deleted = 0').get(voucherId) as any;

  if (!voucher?.einvoice_irn) return { success: false, error: 'No IRN found for this invoice' };

  try {
    const authToken = await getEInvoiceAuthToken();

    const response = await httpRequest(
      `${config.einvoiceBaseUrl}/eivital/v1.04/Invoice/Cancel`,
      'POST',
      {
        'client_id': config.clientId,
        'client_secret': config.clientSecret,
        'gstin': config.gstin,
        'AuthToken': authToken,
      },
      JSON.stringify({
        Irn: voucher.einvoice_irn,
        CnlRsn: '1', // 1=Duplicate, 2=Data entry error, 3=Order cancelled, 4=Others
        CnlRem: reason || 'Cancelled',
      })
    );

    if (response.data?.Status === 1) {
      db.prepare(`
        UPDATE vouchers SET einvoice_irn = NULL, einvoice_ack_no = NULL,
          einvoice_ack_date = NULL, einvoice_qr_code = NULL,
          is_cancelled = 1, last_modified = CURRENT_TIMESTAMP, is_synced = 0
        WHERE id = ?
      `).run(voucherId);
      return { success: true };
    } else {
      return { success: false, error: response.data?.Error?.Message || 'Cancel failed' };
    }
  } catch (err: any) {
    return { success: false, error: `Cancel IRN error: ${err.message}` };
  }
}

// ─── E-Way Bill: Generate ───────────────────────────────────────────────────

interface EWayBillInput {
  transportMode: 'Road' | 'Rail' | 'Air' | 'Ship';
  vehicleNumber?: string;
  transporterName?: string;
  transporterId?: string;
  distanceKm: number;
}

interface EWayBillResult {
  success: boolean;
  ewbNumber?: string;
  ewbDate?: string;
  validUpto?: string;
  error?: string;
}

export async function generateEWayBill(
  userId: string, companyId: string, voucherId: string, input: EWayBillInput
): Promise<EWayBillResult> {
  const config = getConfig();
  if (!isGSTAPIConfigured()) {
    return { success: false, error: 'GST API credentials not configured. Please set up credentials in Settings.' };
  }

  const db = getCompanyDb(userId, companyId);

  const voucher = db.prepare(`
    SELECT v.*, l.ledger_name as party_name, l.gstin as party_gstin,
      l.state_code as party_state_code, l.pincode as party_pincode
    FROM vouchers v
    LEFT JOIN ledgers l ON v.party_ledger_id = l.id
    WHERE v.id = ? AND v.is_deleted = 0
  `).get(voucherId) as any;

  if (!voucher) return { success: false, error: 'Voucher not found' };
  if (voucher.eway_bill_number) return { success: false, error: 'E-Way Bill already generated' };
  if (voucher.total_amount <= 50000) return { success: false, error: 'E-Way Bill not required for invoices below Rs. 50,000' };

  const company = db.prepare('SELECT * FROM company_info LIMIT 1').get() as any;
  if (!company?.gstin) return { success: false, error: 'Company GSTIN not set' };

  // Get items for HSN details
  const items = db.prepare(`
    SELECT vi.hsn_code, SUM(vi.taxable_amount) as taxable_value,
      SUM(vi.cgst_amount) as cgst, SUM(vi.sgst_amount) as sgst,
      SUM(vi.igst_amount) as igst, SUM(vi.cess_amount) as cess
    FROM voucher_items vi
    WHERE vi.voucher_id = ? AND vi.is_deleted = 0
    GROUP BY vi.hsn_code
  `).all(voucherId) as any[];

  const transportModeCode = { Road: '1', Rail: '2', Air: '3', Ship: '4' }[input.transportMode] || '1';

  const ewbPayload = {
    supplyType: 'O', // Outward
    subSupplyType: '1', // Supply
    docType: 'INV',
    docNo: voucher.voucher_number,
    docDate: formatDateForGST(voucher.voucher_date),
    fromGstin: company.gstin,
    fromTrdName: company.company_name,
    fromAddr1: company.address_line1 || 'NA',
    fromPlace: company.city || 'NA',
    fromPincode: parseInt(company.pincode) || 100000,
    fromStateCode: parseInt(company.state_code),
    toGstin: voucher.party_gstin || 'URP',
    toTrdName: voucher.party_name || 'NA',
    toAddr1: 'NA',
    toPlace: 'NA',
    toPincode: parseInt(voucher.party_pincode) || 100000,
    toStateCode: parseInt(voucher.party_state_code || company.state_code),
    totalValue: voucher.taxable_amount,
    cgstValue: voucher.cgst_amount || 0,
    sgstValue: voucher.sgst_amount || 0,
    igstValue: voucher.igst_amount || 0,
    cessValue: voucher.cess_amount || 0,
    totInvValue: voucher.total_amount,
    transporterId: input.transporterId || '',
    transporterName: input.transporterName || '',
    transMode: transportModeCode,
    transDistance: String(input.distanceKm || 0),
    vehicleNo: input.vehicleNumber || '',
    vehicleType: 'R', // Regular
    itemList: items.map((item: any) => ({
      hsnCode: parseInt(item.hsn_code),
      taxableAmount: item.taxable_value,
      cgstRate: item.cgst > 0 ? Math.round((item.cgst / item.taxable_value) * 100 * 100) / 100 : 0,
      sgstRate: item.sgst > 0 ? Math.round((item.sgst / item.taxable_value) * 100 * 100) / 100 : 0,
      igstRate: item.igst > 0 ? Math.round((item.igst / item.taxable_value) * 100 * 100) / 100 : 0,
      cessRate: 0,
    })),
  };

  try {
    const authToken = await getEWBAuthToken();

    const response = await httpRequest(
      `${config.ewayBillBaseUrl}/ewbapi/Generate`,
      'POST',
      {
        'client_id': config.clientId,
        'client_secret': config.clientSecret,
        'gstin': config.gstin,
        'authtoken': authToken,
      },
      JSON.stringify(ewbPayload)
    );

    if (response.data?.ewayBillNo) {
      const data = response.data;

      db.prepare(`
        UPDATE vouchers SET
          eway_bill_number = ?, eway_bill_date = ?, eway_bill_valid_upto = ?,
          transport_mode = ?, vehicle_number = ?, transporter_name = ?,
          transporter_id = ?, distance_km = ?,
          last_modified = CURRENT_TIMESTAMP, is_synced = 0
        WHERE id = ?
      `).run(
        String(data.ewayBillNo), data.ewayBillDate || new Date().toISOString(),
        data.validUpto || '', input.transportMode, input.vehicleNumber || '',
        input.transporterName || '', input.transporterId || '', input.distanceKm || 0,
        voucherId
      );

      return {
        success: true,
        ewbNumber: String(data.ewayBillNo),
        ewbDate: data.ewayBillDate,
        validUpto: data.validUpto,
      };
    } else {
      return { success: false, error: response.data?.error || response.data?.errorMessage || 'E-Way Bill generation failed' };
    }
  } catch (err: any) {
    return { success: false, error: `E-Way Bill API error: ${err.message}` };
  }
}

// ─── E-Way Bill: Cancel ─────────────────────────────────────────────────────

export async function cancelEWayBill(
  userId: string, companyId: string, voucherId: string, reason: string
): Promise<{ success: boolean; error?: string }> {
  const config = getConfig();
  if (!isGSTAPIConfigured()) {
    return { success: false, error: 'GST API credentials not configured' };
  }

  const db = getCompanyDb(userId, companyId);
  const voucher = db.prepare('SELECT eway_bill_number FROM vouchers WHERE id = ? AND is_deleted = 0').get(voucherId) as any;

  if (!voucher?.eway_bill_number) return { success: false, error: 'No E-Way Bill found for this invoice' };

  try {
    const authToken = await getEWBAuthToken();

    const response = await httpRequest(
      `${config.ewayBillBaseUrl}/ewbapi/Cancel`,
      'POST',
      {
        'client_id': config.clientId,
        'client_secret': config.clientSecret,
        'gstin': config.gstin,
        'authtoken': authToken,
      },
      JSON.stringify({
        ewbNo: parseInt(voucher.eway_bill_number),
        cancelRsnCode: 2, // 1=Duplicate, 2=Data entry error, 3=Order cancelled, 4=Others
        cancelRmrk: reason || 'Cancelled',
      })
    );

    if (response.data?.ewayBillNo || response.status === 200) {
      db.prepare(`
        UPDATE vouchers SET eway_bill_number = NULL, eway_bill_date = NULL,
          eway_bill_valid_upto = NULL, last_modified = CURRENT_TIMESTAMP, is_synced = 0
        WHERE id = ?
      `).run(voucherId);
      return { success: true };
    } else {
      return { success: false, error: response.data?.error || 'Cancel failed' };
    }
  } catch (err: any) {
    return { success: false, error: `Cancel E-Way Bill error: ${err.message}` };
  }
}

// ─── E-Way Bill: Update Vehicle/Transporter ─────────────────────────────────

export async function updateEWayBillVehicle(
  userId: string, companyId: string, voucherId: string,
  vehicleNumber: string, transportMode: string, reason: string
): Promise<{ success: boolean; error?: string }> {
  const config = getConfig();
  if (!isGSTAPIConfigured()) return { success: false, error: 'GST API credentials not configured' };

  const db = getCompanyDb(userId, companyId);
  const voucher = db.prepare('SELECT eway_bill_number FROM vouchers WHERE id = ? AND is_deleted = 0').get(voucherId) as any;
  if (!voucher?.eway_bill_number) return { success: false, error: 'No E-Way Bill found' };

  const transportModeCode = { Road: '1', Rail: '2', Air: '3', Ship: '4' }[transportMode] || '1';

  try {
    const authToken = await getEWBAuthToken();

    const response = await httpRequest(
      `${config.ewayBillBaseUrl}/ewbapi/UpdateVehicle`,
      'POST',
      {
        'client_id': config.clientId,
        'client_secret': config.clientSecret,
        'gstin': config.gstin,
        'authtoken': authToken,
      },
      JSON.stringify({
        ewbNo: parseInt(voucher.eway_bill_number),
        vehicleNo: vehicleNumber,
        fromPlace: '',
        fromState: 0,
        reasonCode: '1',
        reasonRem: reason || 'Vehicle changed',
        transDocNo: '',
        transDocDate: '',
        transMode: transportModeCode,
      })
    );

    if (response.status === 200) {
      db.prepare(`
        UPDATE vouchers SET vehicle_number = ?, transport_mode = ?,
          last_modified = CURRENT_TIMESTAMP, is_synced = 0
        WHERE id = ?
      `).run(vehicleNumber, transportMode, voucherId);
      return { success: true };
    } else {
      return { success: false, error: response.data?.error || 'Update failed' };
    }
  } catch (err: any) {
    return { success: false, error: `Update vehicle error: ${err.message}` };
  }
}

// ─── Helpers ────────────────────────────────────────────────────────────────

function formatDateForGST(dateStr: string): string {
  // Convert YYYY-MM-DD to DD/MM/YYYY
  if (!dateStr) return '';
  const parts = dateStr.split('-');
  if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`;
  return dateStr;
}

function mapUnitToGSTCode(symbol: string): string {
  const unitMap: Record<string, string> = {
    'NOS': 'NOS', 'Nos': 'NOS', 'nos': 'NOS', 'PCS': 'PCS', 'pcs': 'PCS',
    'KG': 'KGS', 'KGS': 'KGS', 'kg': 'KGS', 'kgs': 'KGS',
    'GMS': 'GMS', 'gm': 'GMS', 'g': 'GMS',
    'LTR': 'LTR', 'ltr': 'LTR', 'L': 'LTR',
    'MTR': 'MTR', 'mtr': 'MTR', 'm': 'MTR',
    'SQM': 'SQM', 'sqm': 'SQM',
    'BOX': 'BOX', 'box': 'BOX',
    'BAG': 'BAG', 'bag': 'BAG',
    'TON': 'MTT', 'ton': 'MTT',
    'QTL': 'QTL', 'qtl': 'QTL',
    'DOZ': 'DOZ', 'doz': 'DOZ',
    'SET': 'SET', 'set': 'SET',
    'PAC': 'PAC', 'pac': 'PAC',
    'ROL': 'ROL', 'rol': 'ROL',
    'BTL': 'BTL', 'btl': 'BTL',
    'BDL': 'BDL', 'bdl': 'BDL',
  };
  return unitMap[symbol] || 'OTH';
}
