# Creative Tax Solution — Detailed Project Report

## 1. Project Overview

**Creative Tax Solution** is a desktop accounting application built for Indian MSMEs (Micro, Small & Medium Enterprises). It is modelled after **Busy Accounting Software Version 21** and delivers full GST-compliant double-entry bookkeeping in an offline-first Electron desktop app with optional cloud sync.

### What Problem It Solves
- Indian businesses need to maintain accounts under the GST regime (GSTR-1, GSTR-3B, E-Invoice, E-Way Bill)
- Most cloud-only accounting software requires internet and a subscription
- This app works entirely offline with local SQLite, syncs to the cloud when available
- It stores each company in its own SQLite file, making backup/migration trivial

### Target Users
- Small traders, shopkeepers, manufacturers, service businesses in India
- Accountants managing multiple client companies
- Businesses turning over ₹1.5 Cr+ requiring E-Invoice compliance

---

## 2. Architecture Overview

```
┌─────────────────────────────────────────────────────────┐
│                    Electron App                          │
│                                                         │
│  ┌──────────────────────┐   ┌──────────────────────┐   │
│  │   Renderer Process   │   │    Main Process      │   │
│  │   (React + Vite)     │   │    (Node.js)         │   │
│  │                      │   │                      │   │
│  │  ┌────────────────┐  │   │  ┌────────────────┐  │   │
│  │  │ React UI       │  │   │  │ IPC Handlers   │  │   │
│  │  │ (Ant Design)   │  │IPC│  │ (ipcMain)      │  │   │
│  │  └───────┬────────┘  │◄──►  └───────┬────────┘  │   │
│  │          │           │   │          │            │   │
│  │  ┌───────▼────────┐  │   │  ┌───────▼────────┐  │   │
│  │  │ window.api.*   │  │   │  │ Services       │  │   │
│  │  │ (preload.ts)   │  │   │  │ (Business      │  │   │
│  │  └────────────────┘  │   │  │  Logic)        │  │   │
│  │                      │   │  └───────┬────────┘  │   │
│  │  ┌────────────────┐  │   │          │            │   │
│  │  │ Zustand Store  │  │   │  ┌───────▼────────┐  │   │
│  │  └────────────────┘  │   │  │ SQLite DBs     │  │   │
│  └──────────────────────┘   │  │ (better-sqlite3│  │   │
│                             │  └───────┬────────┘  │   │
│                             │          │            │   │
│                             │  ┌───────▼────────┐  │   │
│                             │  │ Supabase SDK   │  │   │
│                             │  │ (Cloud Sync)   │  │   │
│                             │  └────────────────┘  │   │
│                             └──────────────────────┘   │
└─────────────────────────────────────────────────────────┘
```

### Key Architectural Principles
1. **Renderer is sandboxed** — `contextIsolation: true`, `nodeIntegration: false`. The renderer cannot access Node.js directly.
2. **IPC bridge** — All backend calls go through `preload.ts` which exposes `window.api.*` methods. Each method does `ipcRenderer.invoke(channel, ...args)`.
3. **Main process owns all data** — SQLite queries, file I/O, and external API calls happen only in the main process.
4. **Offline-first** — The app is fully functional without internet. Supabase sync is optional and gracefully skipped when unconfigured.

---

## 3. Database Architecture

### Three-Tier Database System

```
AppData/Roaming/CreativeTaxSolution/
├── creativetax_global.db          ← Global DB
└── data/
    └── {userId}/
        └── companies/
            ├── {companyId-1}.db   ← Company DB
            ├── {companyId-2}.db   ← Company DB
            └── {companyId-N}.db
```

**Global DB** (`creativetax_global.db`) contains:
- `users` — Username, password hash, role, full name
- `companies` — Company registry linking userId → companyId, name
- `licenses` — License key, status, expiry, signature
- `app_config` — Key-value config (install date, app version)
- `sync_log` — History of every sync operation

**Company DB** (one per company, `{companyId}.db`) contains all accounting data:
- `company_info` — GSTIN, address, state code, FY start
- `account_groups` — Hierarchical chart of accounts
- `ledgers` — Individual accounts with balances
- `vouchers` — All transactions (sales, purchase, payment, etc.)
- `voucher_items` — Line items in stock vouchers
- `voucher_ledger_entries` — Double-entry posting (debit/credit per ledger)
- `bill_allocations` — Outstanding bill tracking
- `stock_ledger` — FIFO inventory movement
- `gstr1_data` — Auto-generated GST return data
- `gstr2_import` — Uploaded GSTR-2A data for reconciliation
- `bank_statements` — Imported bank transactions
- `audit_log` — Who changed what, when

### Why Per-Company SQLite Files
- Complete data isolation between companies
- Simple backup — copy one file
- Easy migration to new machines
- No shared locking issues between companies
- Trivial restore — replace file, reset `is_synced` flags

### Migration System
Each DB has a `_migrations` table. On every connection, `runGlobalMigrations(db)` / `runCompanyMigrations(db)` check which migrations have run and apply pending ones in order. This allows schema evolution without data loss.

### Connection Pool (`src/main/db/connection.ts`)
```typescript
// Global DB — one instance for the app lifetime
let globalDb: Database.Database | null = null;

// Company DBs — one per (userId, companyId) pair
const companyDbs: Map<string, Database.Database> = new Map();

export function getCompanyDb(userId: string, companyId: string): Database.Database {
  const key = `${userId}:${companyId}`;
  // Returns cached connection or opens new one (runs migrations on first open)
}
```
SQLite WAL mode (`PRAGMA journal_mode = WAL`) is enabled on all DBs for better concurrent read performance.

---

## 4. Main Process — Services

### 4.1 Company Service (`company.service.ts`)

**`createCompany(userId, input)`** does five things atomically:
1. Creates the company record in the global DB
2. Opens the company-specific SQLite file (runs schema migrations)
3. Seeds **Account Groups** — 40+ predefined groups (Capital Account, Reserves, Sundry Debtors, etc.) in correct hierarchical order matching Busy 21 chart of accounts
4. Seeds **Default Ledgers** — Cash, Bank, CGST Payable, SGST Payable, IGST Payable, Opening Stock, Sales, Purchase, etc.
5. Seeds **Voucher Types** — Sales, Purchase, Payment, Receipt, Contra, Journal, Debit Note, Credit Note — each with auto-numbering series

**`getCompanyList(userId)`** returns snake_case columns directly from the global DB. The frontend (`CompanyList.tsx`) maps them to camelCase before storing in Zustand.

### 4.2 Ledger Service (`ledger.service.ts`)

**Account Groups** form a tree. Each group has:
- `nature` — Asset, Liability, Income, Expense
- `affects_gross_profit` — Whether it appears in Trading Account vs P&L Account
- `parent_group_id` — Self-referential hierarchy

**Ledgers** are leaf nodes in the account tree. Key fields:
- `is_party` — Marks customer/supplier (eligible for outstanding tracking)
- `gstin` / `pan` — For GST compliance
- `is_bank_account` — Shows in bank reconciliation
- `opening_balance` + `opening_balance_type` (Dr/Cr) — Starting balance for trial balance

**`getLedgers(userId, companyId, filters?)`** joins ledgers with account_groups to return `group_name` and `nature` alongside ledger fields. Filters support `isParty`, `isBankAccount`, and `groupId`.

### 4.3 Voucher Service (`voucher.service.ts`) — The Core Engine

This is the most complex service. **`saveVoucher(userId, companyId, input)`** performs a single SQLite transaction that:

#### Step 1: Validate
- Checks `voucherTypeId` exists and is not deleted
- For manual entries (Payment/Receipt/Journal), checks that `debit total == credit total`

#### Step 2: Generate Voucher Number
```typescript
const current = db.prepare('SELECT current_number FROM voucher_types WHERE id = ?').get(id);
const number = (current.current_number || 0) + 1;
const voucherNumber = `${prefix}${number}`;
// Updates current_number atomically in the same transaction
```

#### Step 3: Calculate GST
**`calculateGST(items, companyStateCode, placeOfSupply)`**
- If `placeOfSupply == companyStateCode` → intra-state → CGST + SGST (each = rate/2)
- If different → inter-state → IGST (= full rate)
- Cess is always separate, not split

```typescript
function calculateGST(items, companyStateCode, placeOfSupply) {
  const isInterState = placeOfSupply !== companyStateCode;
  return items.map(item => {
    const taxable = item.quantity * item.rate * (1 - discount/100);
    const gstAmount = taxable * item.gstRate / 100;
    return {
      ...item,
      taxableAmount: taxable,
      cgstAmount: isInterState ? 0 : gstAmount / 2,
      sgstAmount: isInterState ? 0 : gstAmount / 2,
      igstAmount: isInterState ? gstAmount : 0,
    };
  });
}
```

#### Step 4: Build Ledger Entries
**`buildLedgerEntries(voucher, items, voucherType)`** creates the double-entry postings:
- For SALES: Debit the party (total amount), Credit Sales, Credit CGST Payable, Credit SGST Payable / IGST Payable
- For PURCHASE: Debit Purchase, Debit CGST Input, Debit SGST Input, Credit the supplier
- For PAYMENT: Direct debit/credit from the manual ledger entries array

#### Step 5: Insert into DB
1. Insert into `vouchers` table
2. Insert into `voucher_items` (for stock vouchers)
3. Insert into `voucher_ledger_entries` (double-entry postings)

#### Step 6: Update Stock Ledger
**`updateStockLedger(db, voucherId, items, voucherDate, isInward)`**
- For each item, computes cumulative `balance_quantity` and `balance_value`
- FIFO tracking: new entries add to the running balance
- Stock out entries reduce balance at the oldest FIFO cost

#### Step 7: Auto-Settle Bills (FIFO)
**`autoSettleBillsFIFO(db, voucher)`**
- When a Payment voucher is saved, looks for outstanding Sales bills for the same party
- Allocates payment amount against oldest bills first (FIFO)
- Creates `bill_allocations` entries linking payment to invoice

#### Step 8: Generate GSTR-1 Data
**`insertGSTR1Data(db, voucher, items)`**
- Only runs for SALES vouchers
- Determines invoice type: B2B (party has GSTIN), B2CL (B2C, value > 2.5 lakh, inter-state), B2CS (other B2C)
- Return period = `MMYYYY` format from voucher date
- Inserts into `gstr1_data` table

### 4.4 Report Service (`report.service.ts`)

#### Trial Balance
Queries all ledgers and aggregates `voucher_ledger_entries` to compute:
```
opening_balance (Dr/Cr) + total_debit - total_credit = closing_balance
```
Returns `{ ledgerId, ledgerName, groupName, nature, openingBalance, openingBalanceType, totalDebit, totalCredit, closingBalance, closingBalanceType }` — all camelCase.

#### Profit & Loss
Separates ledgers into:
- **Trading Account**: Revenue (Sales group), COGS (Purchase, Direct Expenses groups)
- **P&L Account**: Indirect Incomes (grouped under Indirect Income), Indirect Expenses

Uses `affects_gross_profit` flag on account groups to split Trading vs P&L sections.

#### Balance Sheet
Organises ledgers into:
- **Sources of Funds**: Capital, Reserves, Loans (Liability groups)
- **Application of Funds**: Fixed Assets, Current Assets, Current Liabilities (net)

#### Outstanding (Receivables & Payables)
Queries `bill_allocations` table grouped by `party_ledger_id` and `bill_name`. Subtracts "Against Ref" allocations from "New Ref" amounts to compute what's still outstanding.

#### Cash Flow
Computes net cash flows by querying Payment/Receipt/Contra vouchers against bank and cash ledgers.

### 4.5 Inventory Service (`inventory.service.ts`)

**HSN/GST Inheritance**: When creating items, you can leave HSN/GST rate blank and they inherit from the item group. `resolveHSNAndGST(db, itemGroupId)` walks up the item group hierarchy until it finds a non-null value:
```typescript
function resolveHSNAndGST(db, itemGroupId) {
  let group = db.prepare('SELECT * FROM item_groups WHERE id = ?').get(itemGroupId);
  while (group) {
    if (group.hsn_code && group.gst_rate !== null) return { hsnCode: group.hsn_code, gstRate: group.gst_rate };
    if (!group.parent_group_id) break;
    group = db.prepare('SELECT * FROM item_groups WHERE id = ?').get(group.parent_group_id);
  }
  return { hsnCode: null, gstRate: null };
}
```

**Stock Valuation**: `getStockValuation` uses weighted average cost from stock_ledger entries.

**Stock Summary**: Aggregates `quantity_in - quantity_out` per item from stock_ledger up to a given date.

### 4.6 GST Service (`gst.service.ts`)

**GSTR-1** reads from `gstr1_data` table (auto-populated on every sale) and groups by invoice type. HSN Summary is computed live from `voucher_items` joined with the items and units tables.

**GSTR-3B** is computed live from vouchers:
- Table 3.1: Sums SALES voucher tax amounts, splits into taxable vs zero-rated
- Table 4: Sums PURCHASE voucher tax amounts for ITC, subtracts DEBIT_NOTE reversals
- Table 6: Tax Payable = Outward Tax − Net ITC (floored at 0)

**GSTR-2A Reconciliation**: User uploads portal JSON → stored in `gstr2_import` table → `reconcileGSTR2()` matches by `supplier_gstin + invoice_number` against purchase vouchers. Amount difference ≤ ₹1 = Matched, > ₹1 = Amount Mismatch, not found = Missing in Books.

### 4.7 GST API Service (`gst-api.service.ts`)

Integrates with India's NIC (National Informatics Centre) portals.

**Authentication** uses a token cache:
```typescript
let authTokenCache: { token: string; expiry: number } | null = null;

async function getEInvoiceAuthToken(): Promise<string> {
  if (authTokenCache && authTokenCache.expiry > Date.now()) return authTokenCache.token;
  // POST /eivital/v1.04/auth with client_id, client_secret, gstin, username, password
  // Cache token for 5 hours
}
```

**IRN Generation** (`generateIRN`):
1. Fetches voucher + party details + company info + voucher items from SQLite
2. Builds the NIC-standard JSON payload with:
   - `TranDtls` (tax scheme, supply type)
   - `DocDtls` (invoice number, date, type: INV/CRN/DBN)
   - `SellerDtls` + `BuyerDtls` (GSTIN, address, state code)
   - `ItemList` (HSN, quantity, rate, tax amounts)
   - `ValDtls` (totals)
3. POSTs to `/eivital/v1.04/Invoice`
4. On success, saves IRN, Ack No, QR code back to the `vouchers` table

**E-Way Bill** (`generateEWayBill`): Similar flow but adds transport details (vehicle number, transporter GSTIN, distance, transport mode: Road/Rail/Air/Ship).

### 4.8 Sync Service (`sync.service.ts`)

**Upload** (`syncUpload`):
1. For each of 19 tables (in dependency order), query `WHERE is_synced = 0`
2. Batch 200 records at a time
3. Upsert to Supabase table `cb_{tableName}` with `_company_id` and `_user_id` added
4. Mark uploaded records `is_synced = 1`
5. Clean up soft-deleted synced records locally

**Download** (`syncDownload`):
1. Get last successful sync timestamp from `sync_log`
2. For each table, fetch from Supabase `WHERE last_modified >= lastSyncTime`
3. **Conflict Resolution**: Last-write-wins based on `last_modified` timestamp
4. Upsert into local SQLite within a transaction

**Graceful Degradation**: `isSyncConfigured()` checks if SUPABASE_URL is set and not the placeholder value. All sync calls are no-ops if unconfigured.

### 4.9 Backup Service (`backup.service.ts`)

Uses SQLite's native `.backup()` API which creates a consistent point-in-time snapshot even while the DB is in use:
```typescript
db.backup(backupPath);  // Atomic, consistent, fast
```

Auto-backup directory: `%APPDATA%/CreativeTaxSolution/backups/auto/`

**Restore** closes the existing connection, copies the backup file over the current DB, reopens, and resets `is_synced = 0` on all tables so everything re-syncs to the cloud.

---

## 5. IPC Layer

### The Bridge Pattern

**Renderer (frontend)** calls:
```typescript
window.api.getLedgers(userId, companyId, { isParty: true })
```

**Preload** (`src/main/preload.ts`) translates:
```typescript
contextBridge.exposeInMainWorld('api', {
  getLedgers: (userId, companyId, filters) =>
    ipcRenderer.invoke('ledger:list', userId, companyId, filters),
});
```

**Main Process** (`src/main/ipc/ledger.ipc.ts`) handles:
```typescript
ipcMain.handle('ledger:list', (_e, userId, companyId, filters) =>
  ledgerService.getLedgers(userId, companyId, filters)
);
```

### Why This Pattern
- Renderer process cannot access Node.js APIs (security)
- `contextIsolation: true` ensures renderer JS cannot access preload JS directly
- The only API surface is what's explicitly exposed in `contextBridge.exposeInMainWorld`
- Returning values from `ipcMain.handle` serialises them through Electron's structured clone algorithm (essentially JSON)

### Null Guards in IPC
All IPC handlers validate `userId` and `companyId` before calling services:
```typescript
ipcMain.handle('voucher:list', (_e, userId, companyId, filters) => {
  if (!userId || !companyId) return [];
  return voucherService.getVouchers(userId, companyId, filters);
});
```
This prevents crashes when pages render before a company is selected.

---

## 6. Frontend Architecture

### React App Entry
```
index.html → main.tsx → App.tsx → HashRouter → AppRoutes → ...
```

**HashRouter** is used (not BrowserRouter) because Electron loads files via `file://` URLs. Hash-based routing (`/#/app/ledgers`) avoids the need for a web server to handle HTML5 history API.

### Route Structure
All routes are lazy-loaded with `React.lazy()` to reduce initial bundle size:
```typescript
const Sales = lazy(() => import('./pages/vouchers/Sales'));
```
The `<Suspense fallback={<Loading />}>` wrapper shows a spinner during chunk loading.

Route hierarchy:
- `/login` — Login page
- `/companies` — Company list
- `/company/create` — New company form
- `/app/*` — Main app (wrapped in `<AppLayout>`)
  - `/app` (index) — Dashboard
  - `/app/ledgers`, `/app/items`, etc. — Master pages
  - `/app/sales`, `/app/purchase`, etc. — Voucher pages
  - `/app/trial-balance`, `/app/profit-loss`, etc. — Reports

### Zustand Store (`store/app.store.ts`)
Flat state structure for the currently active context:
```typescript
{
  userId: string | null,          // Logged-in user
  companyId: string | null,       // Selected company
  companyName: string | null,
  companyStateCode: string | null, // For GST intra/inter-state logic
  financialYearStart: string | null,
  licenseStatus: string | null,
  isSyncing: boolean,
}
```
`useCompany()` hook returns `{ userId, companyId, companyName, companyStateCode }` — used by every data-fetching page.

### Navigation Fix
The Sidebar uses Ant Design Menu with nested `children`. Clicking a parent item (like "Vouchers") fires `onClick` with key `"vouchers"`. Without a guard, `navigate("vouchers")` would navigate to a non-existent route causing a redirect to login.

Fixed with:
```typescript
const onClick: MenuProps['onClick'] = (e) => {
  if (e.key.startsWith('/')) navigate(e.key);  // Only navigate for actual routes
};
```

---

## 7. Key Component Design

### VoucherForm (`components/voucher/VoucherForm.tsx`)
The universal voucher entry form supporting all voucher types:
- **Stock vouchers** (SALES, PURCHASE, CREDIT_NOTE, DEBIT_NOTE): Shows item grid with HSN, quantity, rate, GST % columns. Auto-fills item details when item is selected via `getItemById`.
- **Manual entry vouchers** (PAYMENT, RECEIPT, CONTRA, JOURNAL): Shows a ledger entry grid with Debit/Credit columns.

On save, builds the `input` object and calls `window.api.saveVoucher(userId, companyId, input)`. The backend handles all GST calculation, ledger entries, stock updates.

### LedgerSelect (`components/common/LedgerSelect.tsx`)
A reusable searchable dropdown for selecting ledgers. Supports filters (`isParty`, `isBankAccount`, `groupId`). Used in:
- VoucherForm Party field
- Bank Reconciliation
- Report filters

The `filters` prop uses primitive dependency values in the useEffect (not the object reference) to avoid infinite re-renders:
```typescript
}, [userId, companyId, filters?.groupId, filters?.isParty, filters?.isBankAccount]);
```

### AmountInput (`components/common/AmountInput.tsx`)
Wraps Ant Design `InputNumber` with Indian number formatting (12,34,567.00 format with lakh/crore grouping). The `formatter` function converts to Indian number format, and `parser` strips commas before storing the numeric value.

### ErrorBoundary (`components/common/ErrorBoundary.tsx`)
A React class component that catches render errors in the component tree and shows a user-friendly error card instead of a white screen. Placed in `AppLayout` wrapping the `<Outlet>` so any page crash is caught and displayed with a "Try Again" button.

---

## 8. GST Compliance Logic

### Intra-State vs Inter-State Determination
```
Company State Code === Place of Supply → Intra-State → CGST + SGST
Company State Code !== Place of Supply → Inter-State → IGST
```
`place_of_supply` is stored on the voucher. Defaults to the party's state code.

### GSTR-1 Auto-Generation
Every time a SALES voucher is saved, `insertGSTR1Data()` runs in the same transaction:

| Invoice Type | Condition |
|---|---|
| B2B | Party has GSTIN |
| B2CL | No GSTIN, inter-state, invoice value > ₹2.5 lakh |
| B2CS | All other B2C |
| CDNR | Credit Note for B2B |
| CDNUR | Credit Note for B2C |

Return period is calculated as `MMYYYY` from voucher date (e.g., `012026` for January 2026).

### GSTR-3B Computation
```
Table 3.1 (Outward Supplies):
  Outward Taxable = SUM(SALES vouchers: taxable_amount, cgst, sgst, igst, cess)
  Zero-Rated = SUM(SALES items with gst_rate = 0: taxable_amount)

Table 4 (ITC):
  ITC Available = SUM(PURCHASE vouchers: igst, cgst, sgst, cess)
  ITC Reversed = SUM(DEBIT_NOTE vouchers: igst, cgst, sgst, cess)
  Net ITC = Available − Reversed

Table 6 (Tax Payable):
  IGST Payable = MAX(0, Outward IGST − Net IGST ITC)
  CGST Payable = MAX(0, Outward CGST − Net CGST ITC)
  SGST Payable = MAX(0, Outward SGST − Net SGST ITC)
```

---

## 9. Security

### Electron Security Configuration
```typescript
webPreferences: {
  contextIsolation: true,   // Isolates renderer from preload
  nodeIntegration: false,   // No direct Node.js access in renderer
  sandbox: false,           // Needed for better-sqlite3 in preload
}
```

### Password Hashing
```typescript
// SHA-256 with a secret salt
CryptoJS.SHA256(password + SECRET_SALT).toString()
```
Passwords are never stored in plain text. The `SECRET_SALT` is loaded from the `.env` file.

### License Validation
License keys are validated with a HMAC-style signature:
```typescript
signature = SHA256(licenseKey + expiryDate + status + SECRET_SALT)
```
The signature is stored alongside the license. Tampering with status/expiry invalidates the signature.

### API Security
The `.env` file (containing Supabase keys and GST API credentials) is never committed to git (listed in `.gitignore`). The `contextBridge` ensures renderer code cannot access these environment variables directly.

---

## 10. Supabase Cloud Sync

### Table Schema
All 19 company tables are mirrored to Supabase with the `cb_` prefix and two additional columns:
- `_company_id` — For multi-tenancy isolation
- `_user_id` — For row-level security

### Row Level Security (RLS)
RLS is enabled on all tables. The current policies allow full access via the anon key (suitable for single-user or trusted environments). For production multi-tenant use, policies should be updated to:
```sql
USING (auth.uid()::text = _user_id)
```

### Conflict Resolution
Last-write-wins based on `last_modified` timestamp:
```typescript
// During download, only update if remote record is newer
if (remoteRecord.last_modified > localRecord.last_modified) {
  db.prepare('UPDATE ... SET ... WHERE id = ?').run(...);
}
```

### Sync Order (Dependency Order)
Tables are synced in dependency order to maintain referential integrity:
1. company_info
2. account_groups
3. ledgers
4. units, item_groups
5. items, price_levels
6. item_prices, voucher_types
7. vouchers
8. voucher_items, voucher_ledger_entries, bill_allocations
9. stock_ledger, bank_statements, bank_reconciliation_rules
10. gstr1_data, gstr2_import, audit_log

---

## 11. File-by-File Reference

### Main Process (`src/main/`)

| File | Purpose |
|------|---------|
| `index.ts` | Electron entry — creates BrowserWindow, registers IPC handlers, handles app lifecycle |
| `preload.ts` | Security bridge — exposes 100+ `window.api.*` methods via contextBridge |
| `db/connection.ts` | SQLite connection pool for global + company databases |
| `db/migrations/global/001_initial.ts` | Global DB schema: users, companies, licenses, sync_log |
| `db/migrations/company/001_initial.ts` | Company DB schema: all 17 accounting tables with indexes |
| `services/company.service.ts` | Company CRUD + seeding (account groups, ledgers, voucher types) |
| `services/ledger.service.ts` | Ledger & account group CRUD with group hierarchy queries |
| `services/voucher.service.ts` | Core transaction engine (GST calc, double-entry, stock, GSTR-1) |
| `services/report.service.ts` | Trial Balance, P&L, Balance Sheet, Cash Flow, Outstanding |
| `services/inventory.service.ts` | Items, units, groups, stock summary, stock valuation |
| `services/gst.service.ts` | GSTR-1, GSTR-3B, GSTR-2A reconciliation, HSN Summary |
| `services/gst-api.service.ts` | NIC E-Invoice IRN generation, E-Way Bill API integration |
| `services/bank.service.ts` | Bank statement import, auto/manual reconciliation |
| `services/sync.service.ts` | Supabase upload/download sync with conflict resolution |
| `services/backup.service.ts` | SQLite backup/restore, auto-backup management |
| `services/license.service.ts` | License key validation, trial period management |
| `services/migration.service.ts` | Busy 21 (.bds file) to Creative Tax data migration |
| `services/audit.service.ts` | Audit trail logging for all data changes |
| `ipc/company.ipc.ts` | IPC handlers for company operations |
| `ipc/ledger.ipc.ts` | IPC handlers for ledger & account group operations |
| `ipc/voucher.ipc.ts` | IPC handlers for voucher operations (with null guards) |
| `ipc/report.ipc.ts` | IPC handlers for report queries |
| `ipc/inventory.ipc.ts` | IPC handlers for inventory operations |
| `ipc/gst.ipc.ts` | IPC handlers for GST reports and E-Invoice/E-Way Bill APIs |
| `ipc/bank.ipc.ts` | IPC handlers for banking operations |
| `ipc/license.ipc.ts` | IPC handlers for license check and activation |
| `ipc/sync.ipc.ts` | IPC handlers for sync operations |
| `ipc/backup.ipc.ts` | IPC handlers for backup, restore, migration |
| `utils/uuid.ts` | UUID v4 generation for all primary keys |
| `utils/crypto.ts` | Password hashing, license signature generation (CryptoJS SHA-256) |
| `utils/date.ts` | Date formatting utilities (YYYY-MM-DD, Indian format) |
| `utils/gstin-validator.ts` | GSTIN format validation (15-char checksum logic) |
| `utils/indian-number.ts` | Indian number formatting (lakhs/crores) |

### Renderer (`src/renderer/`)

| File | Purpose |
|------|---------|
| `index.html` | HTML shell with `<div id="root">` |
| `main.tsx` | React 18 root render with Ant Design ConfigProvider |
| `App.tsx` | HashRouter wrapper |
| `routes.tsx` | All route definitions with lazy loading |
| `store/app.store.ts` | Zustand store: userId, companyId, license, sync state |
| `hooks/useCompany.ts` | Returns `{userId, companyId, ...}` from Zustand |
| `hooks/useKeyboardShortcuts.ts` | F4-F9 keyboard shortcuts for voucher navigation |
| `hooks/useTrialStatus.ts` | Polls license status, shows trial warnings |
| `components/layout/AppLayout.tsx` | Main layout: Sidebar + Header + Content + StatusBar |
| `components/layout/Sidebar.tsx` | Ant Design Menu with route navigation |
| `components/layout/Header.tsx` | Top bar with company name, sync button, logout |
| `components/layout/StatusBar.tsx` | Footer with FY, license status, sync indicator |
| `components/common/ErrorBoundary.tsx` | React error boundary — prevents white screens |
| `components/common/LedgerSelect.tsx` | Searchable ledger dropdown with filter support |
| `components/common/ItemSelect.tsx` | Searchable item/product dropdown |
| `components/common/AmountInput.tsx` | Indian number formatted amount input |
| `components/common/StateSelect.tsx` | Indian state dropdown with state codes |
| `components/voucher/VoucherForm.tsx` | Universal voucher entry form (stock + manual entry) |
| `pages/Login.tsx` | Login form with default admin credentials |
| `pages/CompanyList.tsx` | Company selection with snake_case → camelCase mapping |
| `pages/CompanyCreate.tsx` | Multi-step company creation form |
| `pages/Dashboard.tsx` | Overview with receivables, payables, recent transactions |
| `pages/masters/Ledgers.tsx` | Ledger CRUD with GSTIN, bank account fields |
| `pages/masters/AccountGroups.tsx` | Account group CRUD with parent group selection |
| `pages/masters/Items.tsx` | Item CRUD with HSN, GST rate, stock rates |
| `pages/masters/ItemGroups.tsx` | Item group hierarchy with HSN inheritance |
| `pages/masters/Units.tsx` | Unit of measurement CRUD |
| `pages/vouchers/Sales.tsx` | Sales voucher list + VoucherForm |
| `pages/vouchers/Purchase.tsx` | Purchase voucher list + VoucherForm |
| `pages/vouchers/Payment.tsx` | Payment voucher list + VoucherForm |
| `pages/vouchers/Receipt.tsx` | Receipt voucher list + VoucherForm |
| `pages/vouchers/Contra.tsx` | Contra entry (bank↔cash transfers) |
| `pages/vouchers/Journal.tsx` | Journal voucher for adjustments |
| `pages/vouchers/DebitNote.tsx` | Debit note for purchase returns |
| `pages/vouchers/CreditNote.tsx` | Credit note for sales returns |
| `pages/vouchers/DayBook.tsx` | All transactions for a date range |
| `pages/reports/TrialBalance.tsx` | Trial balance with opening/closing balances |
| `pages/reports/ProfitLoss.tsx` | P&L with trading and P&L sections |
| `pages/reports/BalanceSheet.tsx` | Balance sheet with capital/assets layout |
| `pages/reports/CashFlow.tsx` | Cash flow statement |
| `pages/reports/LedgerReport.tsx` | Ledger-wise detailed transaction report |
| `pages/reports/Outstanding.tsx` | Receivables and payables with bill-wise breakup |
| `pages/reports/StockSummary.tsx` | Item-wise stock position |
| `pages/reports/StockLedger.tsx` | Item transaction history with running balance |
| `pages/reports/StockValuation.tsx` | Stock value at weighted average cost |
| `pages/gst/GSTR1.tsx` | GSTR-1 with B2B, B2CL, B2CS, CDNR, CDNUR, HSN tabs |
| `pages/gst/GSTR3B.tsx` | GSTR-3B summary return with Tables 3.1, 4, 6 |
| `pages/gst/GSTR4.tsx` | GSTR-4 placeholder (composition scheme) |
| `pages/gst/Reconciliation.tsx` | GSTR-2A/2B import and matching |
| `pages/gst/HSNSummary.tsx` | HSN-wise tax summary for sales/purchase |
| `pages/gst/EInvoice.tsx` | E-Invoice IRN generation/cancellation |
| `pages/gst/EWayBill.tsx` | E-Way Bill generation with transport details |
| `pages/banking/BankReconciliation.tsx` | Bank reconciliation dashboard |
| `pages/banking/StatementImport.tsx` | CSV/XLS bank statement import |
| `pages/settings/CompanySettings.tsx` | Edit company GSTIN, address, FY settings |
| `pages/settings/BackupRestore.tsx` | Manual backup/restore UI |
| `pages/settings/SyncSettings.tsx` | Supabase sync configuration and history |
| `pages/settings/BusyMigration.tsx` | Busy 21 data import wizard |
| `pages/LicenseActivation.tsx` | License key entry and activation |

### Configuration Files

| File | Purpose |
|------|---------|
| `package.json` | npm config, scripts, dependencies, electron-builder config |
| `tsconfig.json` | TypeScript config for renderer (React + DOM types) |
| `tsconfig.main.json` | TypeScript config for main process (Node.js types) |
| `vite.config.ts` | Vite bundler config: React plugin, lib mode for Electron |
| `electron-builder.yml` | Installer config: app ID, NSIS installer, Windows target |
| `.env` | Environment variables (never committed): Supabase URL/key, GST API credentials |
| `.env.example` | Template for `.env` with placeholder values |
| `.gitignore` | Excludes: node_modules, dist, .env, *.db, .claude/ files |
| `supabase/setup.sql` | SQL script to create all 19 cloud tables with RLS |
| `PROGRESS.md` | Development session tracker for resuming Claude Code sessions |

---

## 12. Data Flow Example — Saving a Sales Invoice

```
User fills VoucherForm (Sales) and clicks "Save Voucher"
  │
  ▼
VoucherForm.handleSave()
  - form.validateFields() → { voucherDate, partyLedgerId, ... }
  - Build input: { voucherTypeId, voucherDate, partyLedgerId, items: [...] }
  │
  ▼
window.api.saveVoucher(userId, companyId, input)
  │  (IPC: ipcRenderer.invoke → ipcMain.handle)
  ▼
voucher.ipc.ts → voucherService.saveVoucher(userId, companyId, input)
  │
  ▼  [SQLite Transaction]
  ├─ 1. Fetch voucherType (get prefix, current_number)
  ├─ 2. Generate voucherNumber = "SAL-1"
  ├─ 3. Fetch company stateCode for GST determination
  ├─ 4. calculateGST(items, stateCode, placeOfSupply)
  │     → CGST/SGST (intra-state) or IGST (inter-state)
  ├─ 5. buildLedgerEntries() → Dr: Party, Cr: Sales + Tax ledgers
  ├─ 6. INSERT INTO vouchers (main record)
  ├─ 7. INSERT INTO voucher_items (line items)
  ├─ 8. INSERT INTO voucher_ledger_entries (double-entry)
  ├─ 9. updateStockLedger() → reduce stock for each item
  ├─ 10. insertGSTR1Data() → add to GSTR-1 B2B/B2CL/B2CS
  └─ 11. UPDATE voucher_types SET current_number = current_number + 1
  [Commit transaction]
  │
  ▼
Return voucherId → Frontend shows "Voucher saved successfully"
  │
  ▼ (Background, on next sync trigger)
syncService.syncUpload()
  - SELECT * FROM vouchers WHERE is_synced = 0
  - Upsert to cb_vouchers on Supabase
  - UPDATE is_synced = 1
```

---

*Report generated: February 2026 | Creative Tax Solution v1.0.0*
