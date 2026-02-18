import React, { Suspense, lazy } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { Spin } from 'antd';
import AppLayout from './components/layout/AppLayout';

// Lazy-loaded pages
const Login = lazy(() => import('./pages/Login'));
const LicenseActivation = lazy(() => import('./pages/LicenseActivation'));
const CompanyList = lazy(() => import('./pages/CompanyList'));
const CompanyCreate = lazy(() => import('./pages/CompanyCreate'));
const Dashboard = lazy(() => import('./pages/Dashboard'));

// Masters
const Ledgers = lazy(() => import('./pages/masters/Ledgers'));
const AccountGroups = lazy(() => import('./pages/masters/AccountGroups'));
const Items = lazy(() => import('./pages/masters/Items'));
const ItemGroups = lazy(() => import('./pages/masters/ItemGroups'));
const Units = lazy(() => import('./pages/masters/Units'));

// Vouchers
const Sales = lazy(() => import('./pages/vouchers/Sales'));
const Purchase = lazy(() => import('./pages/vouchers/Purchase'));
const Payment = lazy(() => import('./pages/vouchers/Payment'));
const Receipt = lazy(() => import('./pages/vouchers/Receipt'));
const Contra = lazy(() => import('./pages/vouchers/Contra'));
const Journal = lazy(() => import('./pages/vouchers/Journal'));
const DebitNote = lazy(() => import('./pages/vouchers/DebitNote'));
const CreditNote = lazy(() => import('./pages/vouchers/CreditNote'));
const DayBook = lazy(() => import('./pages/vouchers/DayBook'));

// Reports
const TrialBalance = lazy(() => import('./pages/reports/TrialBalance'));
const ProfitLoss = lazy(() => import('./pages/reports/ProfitLoss'));
const BalanceSheet = lazy(() => import('./pages/reports/BalanceSheet'));
const CashFlow = lazy(() => import('./pages/reports/CashFlow'));
const LedgerReport = lazy(() => import('./pages/reports/LedgerReport'));
const StockSummary = lazy(() => import('./pages/reports/StockSummary'));
const StockLedger = lazy(() => import('./pages/reports/StockLedger'));
const StockValuation = lazy(() => import('./pages/reports/StockValuation'));
const Outstanding = lazy(() => import('./pages/reports/Outstanding'));

// GST
const GSTR1 = lazy(() => import('./pages/gst/GSTR1'));
const GSTR3B = lazy(() => import('./pages/gst/GSTR3B'));
const Reconciliation = lazy(() => import('./pages/gst/Reconciliation'));
const HSNSummary = lazy(() => import('./pages/gst/HSNSummary'));
const EInvoice = lazy(() => import('./pages/gst/EInvoice'));
const EWayBill = lazy(() => import('./pages/gst/EWayBill'));

// Banking
const BankReconciliation = lazy(() => import('./pages/banking/BankReconciliation'));
const StatementImport = lazy(() => import('./pages/banking/StatementImport'));

// Settings
const CompanySettings = lazy(() => import('./pages/settings/CompanySettings'));
const BackupRestore = lazy(() => import('./pages/settings/BackupRestore'));
const SyncSettings = lazy(() => import('./pages/settings/SyncSettings'));
const BusyMigration = lazy(() => import('./pages/settings/BusyMigration'));

const Loading = () => (
  <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
    <Spin size="large" />
  </div>
);

const AppRoutes: React.FC = () => {
  return (
    <Suspense fallback={<Loading />}>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/license" element={<LicenseActivation />} />
        <Route path="/companies" element={<CompanyList />} />
        <Route path="/company/create" element={<CompanyCreate />} />

        <Route path="/app" element={<AppLayout />}>
          <Route index element={<Dashboard />} />

          {/* Masters */}
          <Route path="ledgers" element={<Ledgers />} />
          <Route path="account-groups" element={<AccountGroups />} />
          <Route path="items" element={<Items />} />
          <Route path="item-groups" element={<ItemGroups />} />
          <Route path="units" element={<Units />} />

          {/* Vouchers */}
          <Route path="sales" element={<Sales />} />
          <Route path="purchase" element={<Purchase />} />
          <Route path="payment" element={<Payment />} />
          <Route path="receipt" element={<Receipt />} />
          <Route path="contra" element={<Contra />} />
          <Route path="journal" element={<Journal />} />
          <Route path="debit-note" element={<DebitNote />} />
          <Route path="credit-note" element={<CreditNote />} />
          <Route path="daybook" element={<DayBook />} />

          {/* Reports */}
          <Route path="trial-balance" element={<TrialBalance />} />
          <Route path="profit-loss" element={<ProfitLoss />} />
          <Route path="balance-sheet" element={<BalanceSheet />} />
          <Route path="cash-flow" element={<CashFlow />} />
          <Route path="ledger-report" element={<LedgerReport />} />
          <Route path="stock-summary" element={<StockSummary />} />
          <Route path="stock-ledger" element={<StockLedger />} />
          <Route path="stock-valuation" element={<StockValuation />} />
          <Route path="outstanding" element={<Outstanding />} />

          {/* GST */}
          <Route path="gstr1" element={<GSTR1 />} />
          <Route path="gstr3b" element={<GSTR3B />} />
          <Route path="gst-reconciliation" element={<Reconciliation />} />
          <Route path="hsn-summary" element={<HSNSummary />} />
          <Route path="e-invoice" element={<EInvoice />} />
          <Route path="e-way-bill" element={<EWayBill />} />

          {/* Banking */}
          <Route path="bank-reconciliation" element={<BankReconciliation />} />
          <Route path="statement-import" element={<StatementImport />} />

          {/* Settings */}
          <Route path="company-settings" element={<CompanySettings />} />
          <Route path="backup-restore" element={<BackupRestore />} />
          <Route path="sync-settings" element={<SyncSettings />} />
          <Route path="busy-migration" element={<BusyMigration />} />
        </Route>

        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </Suspense>
  );
};

export default AppRoutes;
