-- ═══════════════════════════════════════════════════════════════════════════
-- ClaudeBusy (Creative Tax) — Supabase Database Setup
-- ═══════════════════════════════════════════════════════════════════════════
-- Run this SQL in your Supabase project's SQL Editor (Dashboard > SQL Editor)
--
-- Prerequisites:
--   1. Create a Supabase project at https://supabase.com
--   2. Copy the project URL and anon key to your .env file
--   3. Run this SQL to create all tables and RLS policies
--
-- Tables are prefixed with cb_ to avoid naming conflicts.
-- Each table includes _company_id and _user_id for multi-tenant RLS.
-- ═══════════════════════════════════════════════════════════════════════════

-- Enable RLS globally
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO postgres, service_role;

-- ─── cb_company_info ─────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS cb_company_info (
  id TEXT PRIMARY KEY,
  _company_id TEXT NOT NULL,
  _user_id TEXT NOT NULL,
  company_name TEXT NOT NULL,
  gstin TEXT,
  pan TEXT,
  address_line1 TEXT,
  address_line2 TEXT,
  city TEXT,
  state TEXT NOT NULL,
  state_code TEXT NOT NULL,
  pincode TEXT,
  country TEXT DEFAULT 'India',
  phone TEXT,
  email TEXT,
  website TEXT,
  financial_year_start DATE NOT NULL,
  books_start_date DATE NOT NULL,
  gst_registration_type TEXT DEFAULT 'Regular',
  logo_path TEXT,
  enable_inventory INTEGER DEFAULT 1,
  decimal_places INTEGER DEFAULT 2,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  last_modified TIMESTAMPTZ DEFAULT NOW(),
  is_synced INTEGER DEFAULT 0,
  is_deleted INTEGER DEFAULT 0
);

-- ─── cb_account_groups ───────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS cb_account_groups (
  id TEXT PRIMARY KEY,
  _company_id TEXT NOT NULL,
  _user_id TEXT NOT NULL,
  group_name TEXT NOT NULL,
  parent_group_id TEXT,
  nature TEXT NOT NULL,
  affects_gross_profit INTEGER DEFAULT 0,
  is_system_group INTEGER DEFAULT 0,
  display_order INTEGER,
  last_modified TIMESTAMPTZ DEFAULT NOW(),
  is_synced INTEGER DEFAULT 0,
  is_deleted INTEGER DEFAULT 0
);

-- ─── cb_ledgers ──────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS cb_ledgers (
  id TEXT PRIMARY KEY,
  _company_id TEXT NOT NULL,
  _user_id TEXT NOT NULL,
  ledger_name TEXT NOT NULL,
  account_group_id TEXT NOT NULL,
  opening_balance REAL DEFAULT 0,
  opening_balance_type TEXT DEFAULT 'Dr',
  is_party INTEGER DEFAULT 0,
  gstin TEXT,
  pan TEXT,
  address TEXT,
  city TEXT,
  state TEXT,
  state_code TEXT,
  pincode TEXT,
  phone TEXT,
  email TEXT,
  gst_registration_type TEXT DEFAULT 'Regular',
  credit_limit REAL DEFAULT 0,
  credit_days INTEGER DEFAULT 0,
  is_bank_account INTEGER DEFAULT 0,
  bank_name TEXT,
  account_number TEXT,
  ifsc_code TEXT,
  branch_name TEXT,
  is_active INTEGER DEFAULT 1,
  last_modified TIMESTAMPTZ DEFAULT NOW(),
  is_synced INTEGER DEFAULT 0,
  is_deleted INTEGER DEFAULT 0
);

-- ─── cb_units ────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS cb_units (
  id TEXT PRIMARY KEY,
  _company_id TEXT NOT NULL,
  _user_id TEXT NOT NULL,
  unit_name TEXT NOT NULL,
  symbol TEXT NOT NULL,
  decimal_places INTEGER DEFAULT 2,
  base_unit_id TEXT,
  conversion_factor REAL DEFAULT 1.0,
  last_modified TIMESTAMPTZ DEFAULT NOW(),
  is_synced INTEGER DEFAULT 0,
  is_deleted INTEGER DEFAULT 0
);

-- ─── cb_item_groups ──────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS cb_item_groups (
  id TEXT PRIMARY KEY,
  _company_id TEXT NOT NULL,
  _user_id TEXT NOT NULL,
  group_name TEXT NOT NULL,
  parent_group_id TEXT,
  hsn_code TEXT,
  gst_rate REAL,
  last_modified TIMESTAMPTZ DEFAULT NOW(),
  is_synced INTEGER DEFAULT 0,
  is_deleted INTEGER DEFAULT 0
);

-- ─── cb_items ────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS cb_items (
  id TEXT PRIMARY KEY,
  _company_id TEXT NOT NULL,
  _user_id TEXT NOT NULL,
  item_name TEXT NOT NULL,
  item_code TEXT,
  item_group_id TEXT NOT NULL,
  hsn_code TEXT NOT NULL,
  sac_code TEXT,
  gst_rate REAL NOT NULL,
  cess_rate REAL DEFAULT 0,
  unit_id TEXT NOT NULL,
  purchase_rate REAL DEFAULT 0,
  sales_rate REAL DEFAULT 0,
  mrp REAL DEFAULT 0,
  wholesale_rate REAL DEFAULT 0,
  opening_stock REAL DEFAULT 0,
  opening_value REAL DEFAULT 0,
  opening_rate REAL DEFAULT 0,
  min_stock_level REAL DEFAULT 0,
  max_stock_level REAL DEFAULT 0,
  reorder_level REAL DEFAULT 0,
  item_type TEXT DEFAULT 'Product',
  is_active INTEGER DEFAULT 1,
  last_modified TIMESTAMPTZ DEFAULT NOW(),
  is_synced INTEGER DEFAULT 0,
  is_deleted INTEGER DEFAULT 0
);

-- ─── cb_price_levels ─────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS cb_price_levels (
  id TEXT PRIMARY KEY,
  _company_id TEXT NOT NULL,
  _user_id TEXT NOT NULL,
  level_name TEXT NOT NULL,
  display_order INTEGER,
  last_modified TIMESTAMPTZ DEFAULT NOW(),
  is_synced INTEGER DEFAULT 0,
  is_deleted INTEGER DEFAULT 0
);

-- ─── cb_item_prices ──────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS cb_item_prices (
  id TEXT PRIMARY KEY,
  _company_id TEXT NOT NULL,
  _user_id TEXT NOT NULL,
  item_id TEXT NOT NULL,
  price_level_id TEXT NOT NULL,
  rate REAL NOT NULL,
  last_modified TIMESTAMPTZ DEFAULT NOW(),
  is_synced INTEGER DEFAULT 0,
  is_deleted INTEGER DEFAULT 0
);

-- ─── cb_voucher_types ────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS cb_voucher_types (
  id TEXT PRIMARY KEY,
  _company_id TEXT NOT NULL,
  _user_id TEXT NOT NULL,
  type_name TEXT NOT NULL,
  type_code TEXT NOT NULL,
  voucher_series TEXT NOT NULL,
  prefix TEXT,
  starting_number INTEGER DEFAULT 1,
  current_number INTEGER DEFAULT 0,
  affects_stock INTEGER DEFAULT 0,
  is_system_type INTEGER DEFAULT 0,
  last_modified TIMESTAMPTZ DEFAULT NOW(),
  is_synced INTEGER DEFAULT 0,
  is_deleted INTEGER DEFAULT 0
);

-- ─── cb_vouchers ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS cb_vouchers (
  id TEXT PRIMARY KEY,
  _company_id TEXT NOT NULL,
  _user_id TEXT NOT NULL,
  voucher_type_id TEXT NOT NULL,
  voucher_number TEXT NOT NULL,
  voucher_date DATE NOT NULL,
  party_ledger_id TEXT,
  reference_number TEXT,
  reference_date DATE,
  subtotal REAL DEFAULT 0,
  discount_amount REAL DEFAULT 0,
  taxable_amount REAL DEFAULT 0,
  cgst_amount REAL DEFAULT 0,
  sgst_amount REAL DEFAULT 0,
  igst_amount REAL DEFAULT 0,
  cess_amount REAL DEFAULT 0,
  round_off REAL DEFAULT 0,
  total_amount REAL NOT NULL,
  is_credit INTEGER DEFAULT 0,
  due_date DATE,
  place_of_supply TEXT,
  gst_invoice_type TEXT,
  reverse_charge INTEGER DEFAULT 0,
  einvoice_irn TEXT,
  einvoice_ack_no TEXT,
  einvoice_ack_date TIMESTAMPTZ,
  einvoice_qr_code TEXT,
  eway_bill_number TEXT,
  eway_bill_date TIMESTAMPTZ,
  eway_bill_valid_upto TIMESTAMPTZ,
  transport_mode TEXT,
  vehicle_number TEXT,
  transporter_name TEXT,
  transporter_id TEXT,
  distance_km INTEGER,
  is_cancelled INTEGER DEFAULT 0,
  narration TEXT,
  last_modified TIMESTAMPTZ DEFAULT NOW(),
  is_synced INTEGER DEFAULT 0,
  is_deleted INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ─── cb_voucher_items ────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS cb_voucher_items (
  id TEXT PRIMARY KEY,
  _company_id TEXT NOT NULL,
  _user_id TEXT NOT NULL,
  voucher_id TEXT NOT NULL,
  line_number INTEGER NOT NULL,
  item_id TEXT NOT NULL,
  quantity REAL NOT NULL,
  unit_id TEXT NOT NULL,
  rate REAL NOT NULL,
  discount_percent REAL DEFAULT 0,
  discount_amount REAL DEFAULT 0,
  taxable_amount REAL NOT NULL,
  hsn_code TEXT NOT NULL,
  gst_rate REAL NOT NULL,
  cgst_amount REAL DEFAULT 0,
  sgst_amount REAL DEFAULT 0,
  igst_amount REAL DEFAULT 0,
  cess_amount REAL DEFAULT 0,
  line_total REAL NOT NULL,
  last_modified TIMESTAMPTZ DEFAULT NOW(),
  is_synced INTEGER DEFAULT 0,
  is_deleted INTEGER DEFAULT 0
);

-- ─── cb_voucher_ledger_entries ───────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS cb_voucher_ledger_entries (
  id TEXT PRIMARY KEY,
  _company_id TEXT NOT NULL,
  _user_id TEXT NOT NULL,
  voucher_id TEXT NOT NULL,
  ledger_id TEXT NOT NULL,
  debit_amount REAL DEFAULT 0,
  credit_amount REAL DEFAULT 0,
  last_modified TIMESTAMPTZ DEFAULT NOW(),
  is_synced INTEGER DEFAULT 0,
  is_deleted INTEGER DEFAULT 0
);

-- ─── cb_bill_allocations ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS cb_bill_allocations (
  id TEXT PRIMARY KEY,
  _company_id TEXT NOT NULL,
  _user_id TEXT NOT NULL,
  voucher_id TEXT NOT NULL,
  party_ledger_id TEXT NOT NULL,
  bill_type TEXT NOT NULL,
  bill_name TEXT NOT NULL,
  bill_amount REAL NOT NULL,
  bill_date DATE,
  last_modified TIMESTAMPTZ DEFAULT NOW(),
  is_synced INTEGER DEFAULT 0,
  is_deleted INTEGER DEFAULT 0
);

-- ─── cb_stock_ledger ─────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS cb_stock_ledger (
  id TEXT PRIMARY KEY,
  _company_id TEXT NOT NULL,
  _user_id TEXT NOT NULL,
  voucher_id TEXT NOT NULL,
  item_id TEXT NOT NULL,
  voucher_date DATE NOT NULL,
  quantity_in REAL DEFAULT 0,
  quantity_out REAL DEFAULT 0,
  rate REAL NOT NULL,
  value REAL NOT NULL,
  balance_quantity REAL NOT NULL,
  balance_value REAL NOT NULL,
  last_modified TIMESTAMPTZ DEFAULT NOW(),
  is_synced INTEGER DEFAULT 0,
  is_deleted INTEGER DEFAULT 0
);

-- ─── cb_bank_statements ──────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS cb_bank_statements (
  id TEXT PRIMARY KEY,
  _company_id TEXT NOT NULL,
  _user_id TEXT NOT NULL,
  bank_ledger_id TEXT NOT NULL,
  transaction_date DATE NOT NULL,
  value_date DATE,
  description TEXT,
  reference_number TEXT,
  debit_amount REAL DEFAULT 0,
  credit_amount REAL DEFAULT 0,
  balance REAL DEFAULT 0,
  is_reconciled INTEGER DEFAULT 0,
  matched_voucher_id TEXT,
  import_batch TEXT,
  last_modified TIMESTAMPTZ DEFAULT NOW(),
  is_synced INTEGER DEFAULT 0,
  is_deleted INTEGER DEFAULT 0
);

-- ─── cb_bank_reconciliation_rules ────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS cb_bank_reconciliation_rules (
  id TEXT PRIMARY KEY,
  _company_id TEXT NOT NULL,
  _user_id TEXT NOT NULL,
  bank_ledger_id TEXT NOT NULL,
  match_pattern TEXT NOT NULL,
  target_ledger_id TEXT,
  description TEXT,
  is_active INTEGER DEFAULT 1,
  last_modified TIMESTAMPTZ DEFAULT NOW(),
  is_synced INTEGER DEFAULT 0,
  is_deleted INTEGER DEFAULT 0
);

-- ─── cb_gstr1_data ───────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS cb_gstr1_data (
  id TEXT PRIMARY KEY,
  _company_id TEXT NOT NULL,
  _user_id TEXT NOT NULL,
  return_period TEXT NOT NULL,
  voucher_id TEXT NOT NULL,
  party_gstin TEXT,
  invoice_number TEXT NOT NULL,
  invoice_date DATE NOT NULL,
  invoice_value REAL NOT NULL,
  place_of_supply TEXT NOT NULL,
  reverse_charge TEXT DEFAULT 'N',
  invoice_type TEXT,
  taxable_value REAL NOT NULL,
  cgst_amount REAL DEFAULT 0,
  sgst_amount REAL DEFAULT 0,
  igst_amount REAL DEFAULT 0,
  cess_amount REAL DEFAULT 0,
  irn TEXT,
  is_filed INTEGER DEFAULT 0,
  last_modified TIMESTAMPTZ DEFAULT NOW(),
  is_synced INTEGER DEFAULT 0,
  is_deleted INTEGER DEFAULT 0
);

-- ─── cb_gstr2_import ─────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS cb_gstr2_import (
  id TEXT PRIMARY KEY,
  _company_id TEXT NOT NULL,
  _user_id TEXT NOT NULL,
  return_period TEXT NOT NULL,
  supplier_gstin TEXT NOT NULL,
  supplier_name TEXT,
  invoice_number TEXT NOT NULL,
  invoice_date DATE NOT NULL,
  invoice_value REAL NOT NULL,
  taxable_value REAL NOT NULL,
  cgst_amount REAL DEFAULT 0,
  sgst_amount REAL DEFAULT 0,
  igst_amount REAL DEFAULT 0,
  is_reconciled INTEGER DEFAULT 0,
  matched_voucher_id TEXT,
  reconciliation_status TEXT,
  last_modified TIMESTAMPTZ DEFAULT NOW(),
  is_synced INTEGER DEFAULT 0,
  is_deleted INTEGER DEFAULT 0
);

-- ─── cb_audit_log ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS cb_audit_log (
  id TEXT PRIMARY KEY,
  _company_id TEXT NOT NULL,
  _user_id TEXT NOT NULL,
  table_name TEXT NOT NULL,
  record_id TEXT NOT NULL,
  action TEXT NOT NULL,
  old_values TEXT,
  new_values TEXT,
  user_id TEXT,
  "timestamp" TIMESTAMPTZ DEFAULT NOW(),
  last_modified TIMESTAMPTZ DEFAULT NOW(),
  is_synced INTEGER DEFAULT 0,
  is_deleted INTEGER DEFAULT 0
);


-- ═══════════════════════════════════════════════════════════════════════════
-- INDEXES (for query performance)
-- ═══════════════════════════════════════════════════════════════════════════

CREATE INDEX IF NOT EXISTS idx_cb_company_info_cid ON cb_company_info(_company_id);
CREATE INDEX IF NOT EXISTS idx_cb_account_groups_cid ON cb_account_groups(_company_id);
CREATE INDEX IF NOT EXISTS idx_cb_ledgers_cid ON cb_ledgers(_company_id);
CREATE INDEX IF NOT EXISTS idx_cb_units_cid ON cb_units(_company_id);
CREATE INDEX IF NOT EXISTS idx_cb_item_groups_cid ON cb_item_groups(_company_id);
CREATE INDEX IF NOT EXISTS idx_cb_items_cid ON cb_items(_company_id);
CREATE INDEX IF NOT EXISTS idx_cb_price_levels_cid ON cb_price_levels(_company_id);
CREATE INDEX IF NOT EXISTS idx_cb_item_prices_cid ON cb_item_prices(_company_id);
CREATE INDEX IF NOT EXISTS idx_cb_voucher_types_cid ON cb_voucher_types(_company_id);
CREATE INDEX IF NOT EXISTS idx_cb_vouchers_cid ON cb_vouchers(_company_id);
CREATE INDEX IF NOT EXISTS idx_cb_vouchers_date ON cb_vouchers(_company_id, voucher_date);
CREATE INDEX IF NOT EXISTS idx_cb_voucher_items_cid ON cb_voucher_items(_company_id);
CREATE INDEX IF NOT EXISTS idx_cb_voucher_items_vid ON cb_voucher_items(voucher_id);
CREATE INDEX IF NOT EXISTS idx_cb_vle_cid ON cb_voucher_ledger_entries(_company_id);
CREATE INDEX IF NOT EXISTS idx_cb_vle_vid ON cb_voucher_ledger_entries(voucher_id);
CREATE INDEX IF NOT EXISTS idx_cb_bill_alloc_cid ON cb_bill_allocations(_company_id);
CREATE INDEX IF NOT EXISTS idx_cb_stock_ledger_cid ON cb_stock_ledger(_company_id);
CREATE INDEX IF NOT EXISTS idx_cb_bank_stmt_cid ON cb_bank_statements(_company_id);
CREATE INDEX IF NOT EXISTS idx_cb_bank_rules_cid ON cb_bank_reconciliation_rules(_company_id);
CREATE INDEX IF NOT EXISTS idx_cb_gstr1_cid ON cb_gstr1_data(_company_id);
CREATE INDEX IF NOT EXISTS idx_cb_gstr2_cid ON cb_gstr2_import(_company_id);
CREATE INDEX IF NOT EXISTS idx_cb_audit_cid ON cb_audit_log(_company_id);

-- Sync-related indexes
CREATE INDEX IF NOT EXISTS idx_cb_vouchers_modified ON cb_vouchers(last_modified);
CREATE INDEX IF NOT EXISTS idx_cb_ledgers_modified ON cb_ledgers(last_modified);
CREATE INDEX IF NOT EXISTS idx_cb_items_modified ON cb_items(last_modified);
CREATE INDEX IF NOT EXISTS idx_cb_vle_modified ON cb_voucher_ledger_entries(last_modified);


-- ═══════════════════════════════════════════════════════════════════════════
-- ROW LEVEL SECURITY (RLS)
-- ═══════════════════════════════════════════════════════════════════════════
-- Policy: Users can only access data belonging to their _user_id.
-- The app sends _user_id with each upsert during sync.
-- For production, consider linking _user_id to Supabase auth.uid().

ALTER TABLE cb_company_info ENABLE ROW LEVEL SECURITY;
ALTER TABLE cb_account_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE cb_ledgers ENABLE ROW LEVEL SECURITY;
ALTER TABLE cb_units ENABLE ROW LEVEL SECURITY;
ALTER TABLE cb_item_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE cb_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE cb_price_levels ENABLE ROW LEVEL SECURITY;
ALTER TABLE cb_item_prices ENABLE ROW LEVEL SECURITY;
ALTER TABLE cb_voucher_types ENABLE ROW LEVEL SECURITY;
ALTER TABLE cb_vouchers ENABLE ROW LEVEL SECURITY;
ALTER TABLE cb_voucher_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE cb_voucher_ledger_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE cb_bill_allocations ENABLE ROW LEVEL SECURITY;
ALTER TABLE cb_stock_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE cb_bank_statements ENABLE ROW LEVEL SECURITY;
ALTER TABLE cb_bank_reconciliation_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE cb_gstr1_data ENABLE ROW LEVEL SECURITY;
ALTER TABLE cb_gstr2_import ENABLE ROW LEVEL SECURITY;
ALTER TABLE cb_audit_log ENABLE ROW LEVEL SECURITY;

-- Create RLS policies for all tables using anon key (service key bypasses RLS)
-- These policies allow full access via the anon key. For production with auth,
-- replace 'true' with 'auth.uid()::text = _user_id'.

DO $$
DECLARE
  tbl TEXT;
  tables TEXT[] := ARRAY[
    'cb_company_info', 'cb_account_groups', 'cb_ledgers', 'cb_units',
    'cb_item_groups', 'cb_items', 'cb_price_levels', 'cb_item_prices',
    'cb_voucher_types', 'cb_vouchers', 'cb_voucher_items',
    'cb_voucher_ledger_entries', 'cb_bill_allocations', 'cb_stock_ledger',
    'cb_bank_statements', 'cb_bank_reconciliation_rules',
    'cb_gstr1_data', 'cb_gstr2_import', 'cb_audit_log'
  ];
BEGIN
  FOREACH tbl IN ARRAY tables
  LOOP
    -- SELECT policy
    EXECUTE format('CREATE POLICY %I ON %I FOR SELECT USING (true)', tbl || '_select', tbl);
    -- INSERT policy
    EXECUTE format('CREATE POLICY %I ON %I FOR INSERT WITH CHECK (true)', tbl || '_insert', tbl);
    -- UPDATE policy
    EXECUTE format('CREATE POLICY %I ON %I FOR UPDATE USING (true) WITH CHECK (true)', tbl || '_update', tbl);
    -- DELETE policy
    EXECUTE format('CREATE POLICY %I ON %I FOR DELETE USING (true)', tbl || '_delete', tbl);
  END LOOP;
END $$;


-- ═══════════════════════════════════════════════════════════════════════════
-- SETUP COMPLETE
-- ═══════════════════════════════════════════════════════════════════════════
-- Next steps:
--   1. Go to your Supabase Dashboard > Settings > API
--   2. Copy the "URL" and "anon public" key
--   3. Paste into your .env file:
--        SUPABASE_URL=https://your-project-id.supabase.co
--        SUPABASE_ANON_KEY=eyJhbGci...your-key-here
--   4. Restart the app — sync will be enabled automatically
-- ═══════════════════════════════════════════════════════════════════════════
