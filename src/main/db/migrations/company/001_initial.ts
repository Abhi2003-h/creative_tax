import Database from 'better-sqlite3';

export function runCompanyMigrations(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS _migrations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      applied_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

  const applied = db.prepare('SELECT name FROM _migrations').all().map((r: any) => r.name);

  if (!applied.includes('001_initial')) {
    db.transaction(() => {
      db.exec(`
        -- ═══════════════════════════════════════════════════════════════
        -- COMPANY INFO
        -- ═══════════════════════════════════════════════════════════════
        CREATE TABLE company_info (
          id TEXT PRIMARY KEY,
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
          gst_registration_type TEXT CHECK(gst_registration_type IN
            ('Regular','Composition','Unregistered')) DEFAULT 'Regular',
          logo_path TEXT,
          enable_inventory INTEGER DEFAULT 1,
          decimal_places INTEGER DEFAULT 2,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          last_modified DATETIME DEFAULT CURRENT_TIMESTAMP,
          is_synced INTEGER DEFAULT 0,
          is_deleted INTEGER DEFAULT 0
        );

        -- ═══════════════════════════════════════════════════════════════
        -- ACCOUNT GROUPS (Hierarchical Chart of Accounts)
        -- ═══════════════════════════════════════════════════════════════
        CREATE TABLE account_groups (
          id TEXT PRIMARY KEY,
          group_name TEXT NOT NULL,
          parent_group_id TEXT,
          nature TEXT CHECK(nature IN ('Asset','Liability','Income','Expense')) NOT NULL,
          affects_gross_profit INTEGER DEFAULT 0,
          is_system_group INTEGER DEFAULT 0,
          display_order INTEGER,
          last_modified DATETIME DEFAULT CURRENT_TIMESTAMP,
          is_synced INTEGER DEFAULT 0,
          is_deleted INTEGER DEFAULT 0,
          FOREIGN KEY (parent_group_id) REFERENCES account_groups(id)
        );
        CREATE INDEX idx_ag_parent ON account_groups(parent_group_id);

        -- ═══════════════════════════════════════════════════════════════
        -- LEDGERS
        -- ═══════════════════════════════════════════════════════════════
        CREATE TABLE ledgers (
          id TEXT PRIMARY KEY,
          ledger_name TEXT NOT NULL,
          account_group_id TEXT NOT NULL,
          opening_balance REAL DEFAULT 0,
          opening_balance_type TEXT CHECK(opening_balance_type IN ('Dr','Cr')) DEFAULT 'Dr',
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
          last_modified DATETIME DEFAULT CURRENT_TIMESTAMP,
          is_synced INTEGER DEFAULT 0,
          is_deleted INTEGER DEFAULT 0,
          FOREIGN KEY (account_group_id) REFERENCES account_groups(id)
        );
        CREATE INDEX idx_ledgers_group ON ledgers(account_group_id);
        CREATE INDEX idx_ledgers_party ON ledgers(is_party);

        -- ═══════════════════════════════════════════════════════════════
        -- INVENTORY: UNITS
        -- ═══════════════════════════════════════════════════════════════
        CREATE TABLE units (
          id TEXT PRIMARY KEY,
          unit_name TEXT NOT NULL,
          symbol TEXT NOT NULL,
          decimal_places INTEGER DEFAULT 2,
          base_unit_id TEXT,
          conversion_factor REAL DEFAULT 1.0,
          last_modified DATETIME DEFAULT CURRENT_TIMESTAMP,
          is_synced INTEGER DEFAULT 0,
          is_deleted INTEGER DEFAULT 0,
          FOREIGN KEY (base_unit_id) REFERENCES units(id)
        );

        -- ═══════════════════════════════════════════════════════════════
        -- INVENTORY: ITEM GROUPS
        -- ═══════════════════════════════════════════════════════════════
        CREATE TABLE item_groups (
          id TEXT PRIMARY KEY,
          group_name TEXT NOT NULL,
          parent_group_id TEXT,
          hsn_code TEXT,
          gst_rate REAL,
          last_modified DATETIME DEFAULT CURRENT_TIMESTAMP,
          is_synced INTEGER DEFAULT 0,
          is_deleted INTEGER DEFAULT 0,
          FOREIGN KEY (parent_group_id) REFERENCES item_groups(id)
        );

        -- ═══════════════════════════════════════════════════════════════
        -- INVENTORY: ITEMS
        -- ═══════════════════════════════════════════════════════════════
        CREATE TABLE items (
          id TEXT PRIMARY KEY,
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
          item_type TEXT CHECK(item_type IN ('Product','Service')) DEFAULT 'Product',
          is_active INTEGER DEFAULT 1,
          last_modified DATETIME DEFAULT CURRENT_TIMESTAMP,
          is_synced INTEGER DEFAULT 0,
          is_deleted INTEGER DEFAULT 0,
          FOREIGN KEY (item_group_id) REFERENCES item_groups(id),
          FOREIGN KEY (unit_id) REFERENCES units(id)
        );
        CREATE INDEX idx_items_group ON items(item_group_id);
        CREATE INDEX idx_items_hsn ON items(hsn_code);

        -- ═══════════════════════════════════════════════════════════════
        -- PRICE LEVELS & ITEM PRICES
        -- ═══════════════════════════════════════════════════════════════
        CREATE TABLE price_levels (
          id TEXT PRIMARY KEY,
          level_name TEXT NOT NULL,
          display_order INTEGER,
          last_modified DATETIME DEFAULT CURRENT_TIMESTAMP,
          is_synced INTEGER DEFAULT 0,
          is_deleted INTEGER DEFAULT 0
        );

        CREATE TABLE item_prices (
          id TEXT PRIMARY KEY,
          item_id TEXT NOT NULL,
          price_level_id TEXT NOT NULL,
          rate REAL NOT NULL,
          last_modified DATETIME DEFAULT CURRENT_TIMESTAMP,
          is_synced INTEGER DEFAULT 0,
          is_deleted INTEGER DEFAULT 0,
          FOREIGN KEY (item_id) REFERENCES items(id),
          FOREIGN KEY (price_level_id) REFERENCES price_levels(id)
        );

        -- ═══════════════════════════════════════════════════════════════
        -- VOUCHER TYPES
        -- ═══════════════════════════════════════════════════════════════
        CREATE TABLE voucher_types (
          id TEXT PRIMARY KEY,
          type_name TEXT NOT NULL,
          type_code TEXT NOT NULL,
          voucher_series TEXT NOT NULL,
          prefix TEXT,
          starting_number INTEGER DEFAULT 1,
          current_number INTEGER DEFAULT 0,
          affects_stock INTEGER DEFAULT 0,
          is_system_type INTEGER DEFAULT 0,
          last_modified DATETIME DEFAULT CURRENT_TIMESTAMP,
          is_synced INTEGER DEFAULT 0,
          is_deleted INTEGER DEFAULT 0
        );

        -- ═══════════════════════════════════════════════════════════════
        -- VOUCHERS (Main transaction table)
        -- ═══════════════════════════════════════════════════════════════
        CREATE TABLE vouchers (
          id TEXT PRIMARY KEY,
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
          gst_invoice_type TEXT CHECK(gst_invoice_type IN ('B2B','B2C','Export','Deemed Export')),
          reverse_charge INTEGER DEFAULT 0,
          einvoice_irn TEXT,
          einvoice_ack_no TEXT,
          einvoice_ack_date DATETIME,
          einvoice_qr_code TEXT,
          eway_bill_number TEXT,
          eway_bill_date DATETIME,
          eway_bill_valid_upto DATETIME,
          transport_mode TEXT,
          vehicle_number TEXT,
          transporter_name TEXT,
          transporter_id TEXT,
          distance_km INTEGER,
          is_cancelled INTEGER DEFAULT 0,
          narration TEXT,
          last_modified DATETIME DEFAULT CURRENT_TIMESTAMP,
          is_synced INTEGER DEFAULT 0,
          is_deleted INTEGER DEFAULT 0,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (voucher_type_id) REFERENCES voucher_types(id),
          FOREIGN KEY (party_ledger_id) REFERENCES ledgers(id)
        );
        CREATE INDEX idx_vouchers_type ON vouchers(voucher_type_id);
        CREATE INDEX idx_vouchers_date ON vouchers(voucher_date);
        CREATE INDEX idx_vouchers_party ON vouchers(party_ledger_id);
        CREATE INDEX idx_vouchers_number ON vouchers(voucher_number);

        -- ═══════════════════════════════════════════════════════════════
        -- VOUCHER ITEMS (line items for stock vouchers)
        -- ═══════════════════════════════════════════════════════════════
        CREATE TABLE voucher_items (
          id TEXT PRIMARY KEY,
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
          last_modified DATETIME DEFAULT CURRENT_TIMESTAMP,
          is_synced INTEGER DEFAULT 0,
          is_deleted INTEGER DEFAULT 0,
          FOREIGN KEY (voucher_id) REFERENCES vouchers(id) ON DELETE CASCADE,
          FOREIGN KEY (item_id) REFERENCES items(id),
          FOREIGN KEY (unit_id) REFERENCES units(id)
        );
        CREATE INDEX idx_vi_voucher ON voucher_items(voucher_id);

        -- ═══════════════════════════════════════════════════════════════
        -- VOUCHER LEDGER ENTRIES (double-entry postings)
        -- ═══════════════════════════════════════════════════════════════
        CREATE TABLE voucher_ledger_entries (
          id TEXT PRIMARY KEY,
          voucher_id TEXT NOT NULL,
          ledger_id TEXT NOT NULL,
          debit_amount REAL DEFAULT 0,
          credit_amount REAL DEFAULT 0,
          last_modified DATETIME DEFAULT CURRENT_TIMESTAMP,
          is_synced INTEGER DEFAULT 0,
          is_deleted INTEGER DEFAULT 0,
          FOREIGN KEY (voucher_id) REFERENCES vouchers(id) ON DELETE CASCADE,
          FOREIGN KEY (ledger_id) REFERENCES ledgers(id)
        );
        CREATE INDEX idx_vle_voucher ON voucher_ledger_entries(voucher_id);
        CREATE INDEX idx_vle_ledger ON voucher_ledger_entries(ledger_id);

        -- ═══════════════════════════════════════════════════════════════
        -- BILL ALLOCATIONS (outstanding tracking)
        -- ═══════════════════════════════════════════════════════════════
        CREATE TABLE bill_allocations (
          id TEXT PRIMARY KEY,
          voucher_id TEXT NOT NULL,
          party_ledger_id TEXT NOT NULL,
          bill_type TEXT CHECK(bill_type IN ('New Ref','Against Ref','Advance','On Account')) NOT NULL,
          bill_name TEXT NOT NULL,
          bill_amount REAL NOT NULL,
          bill_date DATE,
          last_modified DATETIME DEFAULT CURRENT_TIMESTAMP,
          is_synced INTEGER DEFAULT 0,
          is_deleted INTEGER DEFAULT 0,
          FOREIGN KEY (voucher_id) REFERENCES vouchers(id) ON DELETE CASCADE,
          FOREIGN KEY (party_ledger_id) REFERENCES ledgers(id)
        );
        CREATE INDEX idx_ba_party ON bill_allocations(party_ledger_id);
        CREATE INDEX idx_ba_bill ON bill_allocations(bill_name);

        -- ═══════════════════════════════════════════════════════════════
        -- STOCK LEDGER (inventory movement tracking)
        -- ═══════════════════════════════════════════════════════════════
        CREATE TABLE stock_ledger (
          id TEXT PRIMARY KEY,
          voucher_id TEXT NOT NULL,
          item_id TEXT NOT NULL,
          voucher_date DATE NOT NULL,
          quantity_in REAL DEFAULT 0,
          quantity_out REAL DEFAULT 0,
          rate REAL NOT NULL,
          value REAL NOT NULL,
          balance_quantity REAL NOT NULL,
          balance_value REAL NOT NULL,
          last_modified DATETIME DEFAULT CURRENT_TIMESTAMP,
          is_synced INTEGER DEFAULT 0,
          is_deleted INTEGER DEFAULT 0,
          FOREIGN KEY (voucher_id) REFERENCES vouchers(id),
          FOREIGN KEY (item_id) REFERENCES items(id)
        );
        CREATE INDEX idx_sl_item ON stock_ledger(item_id);
        CREATE INDEX idx_sl_date ON stock_ledger(voucher_date);

        -- ═══════════════════════════════════════════════════════════════
        -- GST: GSTR-1 DATA (auto-populated on sales)
        -- ═══════════════════════════════════════════════════════════════
        CREATE TABLE gstr1_data (
          id TEXT PRIMARY KEY,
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
          last_modified DATETIME DEFAULT CURRENT_TIMESTAMP,
          is_synced INTEGER DEFAULT 0,
          is_deleted INTEGER DEFAULT 0,
          FOREIGN KEY (voucher_id) REFERENCES vouchers(id)
        );
        CREATE INDEX idx_gstr1_period ON gstr1_data(return_period);
        CREATE INDEX idx_gstr1_voucher ON gstr1_data(voucher_id);

        -- ═══════════════════════════════════════════════════════════════
        -- GST: GSTR-2 IMPORT (for reconciliation)
        -- ═══════════════════════════════════════════════════════════════
        CREATE TABLE gstr2_import (
          id TEXT PRIMARY KEY,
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
          reconciliation_status TEXT CHECK(reconciliation_status IN
            ('Matched','Missing in Books','Amount Mismatch','Date Mismatch','GSTIN Mismatch')),
          last_modified DATETIME DEFAULT CURRENT_TIMESTAMP,
          is_synced INTEGER DEFAULT 0,
          is_deleted INTEGER DEFAULT 0
        );

        -- ═══════════════════════════════════════════════════════════════
        -- BANKING: STATEMENTS & RECONCILIATION
        -- ═══════════════════════════════════════════════════════════════
        CREATE TABLE bank_statements (
          id TEXT PRIMARY KEY,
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
          last_modified DATETIME DEFAULT CURRENT_TIMESTAMP,
          is_synced INTEGER DEFAULT 0,
          is_deleted INTEGER DEFAULT 0,
          FOREIGN KEY (bank_ledger_id) REFERENCES ledgers(id),
          FOREIGN KEY (matched_voucher_id) REFERENCES vouchers(id)
        );
        CREATE INDEX idx_bs_ledger ON bank_statements(bank_ledger_id);
        CREATE INDEX idx_bs_date ON bank_statements(transaction_date);

        CREATE TABLE bank_reconciliation_rules (
          id TEXT PRIMARY KEY,
          bank_ledger_id TEXT NOT NULL,
          match_pattern TEXT NOT NULL,
          target_ledger_id TEXT,
          description TEXT,
          is_active INTEGER DEFAULT 1,
          last_modified DATETIME DEFAULT CURRENT_TIMESTAMP,
          is_synced INTEGER DEFAULT 0,
          is_deleted INTEGER DEFAULT 0,
          FOREIGN KEY (bank_ledger_id) REFERENCES ledgers(id),
          FOREIGN KEY (target_ledger_id) REFERENCES ledgers(id)
        );

        -- ═══════════════════════════════════════════════════════════════
        -- AUDIT LOG
        -- ═══════════════════════════════════════════════════════════════
        CREATE TABLE audit_log (
          id TEXT PRIMARY KEY,
          table_name TEXT NOT NULL,
          record_id TEXT NOT NULL,
          action TEXT CHECK(action IN ('CREATE','UPDATE','DELETE')) NOT NULL,
          old_values TEXT,
          new_values TEXT,
          user_id TEXT,
          timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
          last_modified DATETIME DEFAULT CURRENT_TIMESTAMP,
          is_synced INTEGER DEFAULT 0,
          is_deleted INTEGER DEFAULT 0
        );
        CREATE INDEX idx_audit_table ON audit_log(table_name, record_id);
        CREATE INDEX idx_audit_timestamp ON audit_log(timestamp);
      `);

      db.prepare('INSERT INTO _migrations (name) VALUES (?)').run('001_initial');
    })();
  }
}
