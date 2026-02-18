# Creative Tax Solution

A full-featured GST Accounting & Inventory Software for Indian MSMEs, built as a desktop application with Electron, React, and SQLite.

Inspired by **Busy Accounting Software Version 21**, this project delivers offline-first accounting with modern technology — local SQLite databases, cloud sync via Supabase, and government-standard GST compliance including E-Invoice and E-Way Bill integration.

## Features

### Accounting
- **Double-Entry Bookkeeping** — Every transaction maintains debit = credit integrity
- **Chart of Accounts** — Hierarchical account groups (Assets, Liabilities, Income, Expense)
- **Ledger Management** — Create parties, bank accounts, tax ledgers with GSTIN, PAN, address
- **Multi-Company** — Manage unlimited companies, each with its own SQLite database
- **Financial Year** — Configurable FY start date with opening balances

### Voucher Entry
- **Sales & Purchase** — Auto GST calculation (CGST+SGST or IGST based on place of supply)
- **Payment, Receipt, Contra, Journal** — Manual debit/credit ledger entries
- **Debit & Credit Notes** — For returns and adjustments
- **Bill-wise Accounting** — Auto FIFO bill settlement for outstanding tracking
- **Day Book** — Chronological view of all transactions

### Inventory
- **Items & Item Groups** — HSN/SAC codes, GST rates with group-level inheritance
- **Units of Measurement** — Custom units with compound unit support
- **Stock Ledger** — FIFO-based stock tracking per item
- **Stock Summary & Valuation** — Real-time stock position and value

### GST Compliance
- **GSTR-1** — Auto-generated from sales (B2B, B2CL, B2CS, CDNR, CDNUR, HSN Summary)
- **GSTR-3B** — Summary return with ITC calculation and tax payable
- **GSTR-2A/2B Reconciliation** — Import portal data, match with purchase books
- **HSN Summary** — Aggregate HSN-wise tax data for returns
- **E-Invoice (IRN)** — NIC portal integration for B2B invoice IRN generation
- **E-Way Bill** — NIC portal integration with transport details, vehicle info

### Reports
- Trial Balance, Profit & Loss, Balance Sheet, Cash Flow Statement
- Ledger-wise detailed reports
- Receivables & Payables (Outstanding) tracking
- All reports support Indian number formatting

### Banking
- Bank statement import (CSV/XLS)
- Auto and manual bank reconciliation
- Pattern-based matching rules

### Data Management
- **Backup & Restore** — SQLite native backup with auto-backup on close
- **Cloud Sync** — Optional Supabase sync with conflict resolution (last-write-wins)
- **Busy 21 Migration** — Import data from Busy .bds files
- **License Management** — Key-based activation with trial period

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Desktop Shell | Electron 28 |
| Frontend | React 18 + TypeScript |
| UI Components | Ant Design 5 |
| State Management | Zustand |
| Build Tool | Vite 5 |
| Local Database | SQLite via better-sqlite3 |
| Cloud Sync | Supabase (PostgreSQL + Realtime) |
| GST APIs | NIC E-Invoice & E-Way Bill portals |

## Project Structure

```
src/
  main/                    # Electron main process
    index.ts               # App entry, window creation, IPC registration
    preload.ts             # Secure IPC bridge (contextBridge)
    db/
      connection.ts        # SQLite connection pool (global, user, company DBs)
      migrations/          # Schema migrations (global + company)
    services/              # Business logic layer
      company.service.ts   # Company CRUD, seeding account groups & voucher types
      ledger.service.ts    # Ledger & account group operations
      voucher.service.ts   # Voucher saving with GST calc, stock updates, GSTR-1
      report.service.ts    # Trial balance, P&L, balance sheet, cash flow, outstanding
      inventory.service.ts # Items, units, groups, stock ledger, valuation
      gst.service.ts       # GSTR-1, GSTR-3B, GSTR-2A reconciliation, HSN summary
      gst-api.service.ts   # NIC E-Invoice & E-Way Bill API integration
      bank.service.ts      # Bank statement import, reconciliation
      sync.service.ts      # Supabase cloud sync (upload/download/conflict resolution)
      backup.service.ts    # SQLite backup/restore
      license.service.ts   # License validation
      migration.service.ts # Busy 21 data migration
      audit.service.ts     # Audit trail logging
    ipc/                   # IPC handler registration (one per service)
    utils/                 # UUID, crypto, date, GSTIN validator, Indian number formatting
  renderer/                # React frontend
    App.tsx                # HashRouter setup
    routes.tsx             # All routes with lazy loading
    store/                 # Zustand stores
    hooks/                 # useCompany, useKeyboardShortcuts, useTrialStatus
    components/
      layout/              # AppLayout, Sidebar, Header, StatusBar
      common/              # AmountInput, LedgerSelect, ItemSelect, StateSelect, ErrorBoundary
      voucher/             # VoucherForm, VoucherItemGrid, BillAllocation, VoucherPrint
    pages/
      Login.tsx, CompanyList.tsx, CompanyCreate.tsx, Dashboard.tsx
      masters/             # Ledgers, AccountGroups, Items, ItemGroups, Units
      vouchers/            # Sales, Purchase, Payment, Receipt, Contra, Journal, DayBook, etc.
      reports/             # TrialBalance, ProfitLoss, BalanceSheet, CashFlow, Outstanding, etc.
      gst/                 # GSTR1, GSTR3B, Reconciliation, HSNSummary, EInvoice, EWayBill
      banking/             # BankReconciliation, StatementImport
      settings/            # CompanySettings, BackupRestore, SyncSettings, BusyMigration
supabase/
  setup.sql                # PostgreSQL schema for cloud sync (19 tables + RLS)
```

## Getting Started

### Prerequisites
- Node.js 18+ (20+ recommended)
- npm or yarn

### Installation

```bash
git clone <repo-url>
cd creative-tax-solution
npm install
```

### Configuration

Copy `.env.example` to `.env` and fill in your values:

```bash
cp .env.example .env
```

Required for cloud sync:
- `SUPABASE_URL` — Your Supabase project URL
- `SUPABASE_ANON_KEY` — Supabase anonymous key

Required for GST API integration:
- `GST_API_SANDBOX` — `true` for sandbox, `false` for production
- `GST_EINVOICE_CLIENT_ID` / `GST_EINVOICE_CLIENT_SECRET` — NIC portal credentials
- `GST_GSTIN` — Your 15-digit GSTIN
- `GST_API_USERNAME` / `GST_API_PASSWORD` — GST portal login

### Running

```bash
# Production mode
npm start

# Development mode (with hot reload)
npm run dev:electron
```

### Supabase Setup (Optional — for cloud sync)

1. Create a project at [supabase.com](https://supabase.com)
2. Open SQL Editor in the Supabase dashboard
3. Run the contents of `supabase/setup.sql`
4. Copy the project URL and anon key to your `.env`

### Building for Distribution

```bash
npm run package
```

This creates an installer in the `release/` directory.

## Default Login

- **Username:** admin
- **Password:** admin

## Database Architecture

The application uses a three-tier SQLite database structure:

1. **Global DB** (`creativetax_global.db`) — Users, licenses, app config, sync log
2. **User Meta DB** (per user) — User-specific metadata
3. **Company DB** (per company) — All company data (ledgers, vouchers, items, GST data)

Each company gets its own SQLite file, ensuring complete data isolation and easy backup/migration.

## License

Proprietary — All rights reserved.
