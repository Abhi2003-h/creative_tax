import { contextBridge, ipcRenderer } from 'electron';

// Secure IPC bridge between renderer and main process
contextBridge.exposeInMainWorld('api', {
  // ─── Company ─────────────────────────────────────────
  createUser: (input: any) => ipcRenderer.invoke('user:create', input),
  authenticateUser: (username: string, password: string) => ipcRenderer.invoke('user:authenticate', username, password),
  getUsers: () => ipcRenderer.invoke('user:list'),
  ensureDefaultAdmin: () => ipcRenderer.invoke('user:ensureAdmin'),
  createCompany: (userId: string, input: any) => ipcRenderer.invoke('company:create', userId, input),
  getCompanyList: (userId: string) => ipcRenderer.invoke('company:list', userId),
  getCompanyInfo: (userId: string, companyId: string) => ipcRenderer.invoke('company:info', userId, companyId),
  updateCompanyInfo: (userId: string, companyId: string, updates: any) => ipcRenderer.invoke('company:update', userId, companyId, updates),
  openCompany: (userId: string, companyId: string) => ipcRenderer.invoke('company:open', userId, companyId),
  deleteCompany: (userId: string, companyId: string) => ipcRenderer.invoke('company:delete', userId, companyId),

  // ─── Ledgers & Account Groups ────────────────────────
  createLedger: (userId: string, companyId: string, input: any) => ipcRenderer.invoke('ledger:create', userId, companyId, input),
  updateLedger: (userId: string, companyId: string, ledgerId: string, input: any) => ipcRenderer.invoke('ledger:update', userId, companyId, ledgerId, input),
  deleteLedger: (userId: string, companyId: string, ledgerId: string) => ipcRenderer.invoke('ledger:delete', userId, companyId, ledgerId),
  getLedgers: (userId: string, companyId: string, filters?: any) => ipcRenderer.invoke('ledger:list', userId, companyId, filters),
  getLedgerById: (userId: string, companyId: string, ledgerId: string) => ipcRenderer.invoke('ledger:get', userId, companyId, ledgerId),
  getLedgerByName: (userId: string, companyId: string, name: string) => ipcRenderer.invoke('ledger:getByName', userId, companyId, name),
  getAccountGroups: (userId: string, companyId: string) => ipcRenderer.invoke('accountGroup:list', userId, companyId),
  createAccountGroup: (userId: string, companyId: string, input: any) => ipcRenderer.invoke('accountGroup:create', userId, companyId, input),
  updateAccountGroup: (userId: string, companyId: string, groupId: string, input: any) => ipcRenderer.invoke('accountGroup:update', userId, companyId, groupId, input),

  // ─── Vouchers ────────────────────────────────────────
  saveVoucher: (userId: string, companyId: string, input: any) => ipcRenderer.invoke('voucher:save', userId, companyId, input),
  getVouchers: (userId: string, companyId: string, filters?: any) => ipcRenderer.invoke('voucher:list', userId, companyId, filters),
  getVoucherById: (userId: string, companyId: string, voucherId: string) => ipcRenderer.invoke('voucher:get', userId, companyId, voucherId),
  cancelVoucher: (userId: string, companyId: string, voucherId: string) => ipcRenderer.invoke('voucher:cancel', userId, companyId, voucherId),
  getVoucherTypes: (userId: string, companyId: string) => ipcRenderer.invoke('voucher:types', userId, companyId),
  getDayBook: (userId: string, companyId: string, fromDate: string, toDate: string) => ipcRenderer.invoke('voucher:daybook', userId, companyId, fromDate, toDate),

  // ─── Reports ─────────────────────────────────────────
  getTrialBalance: (userId: string, companyId: string, fromDate: string, toDate: string) => ipcRenderer.invoke('report:trialBalance', userId, companyId, fromDate, toDate),
  getProfitAndLoss: (userId: string, companyId: string, fromDate: string, toDate: string) => ipcRenderer.invoke('report:profitLoss', userId, companyId, fromDate, toDate),
  getBalanceSheet: (userId: string, companyId: string, asOfDate: string) => ipcRenderer.invoke('report:balanceSheet', userId, companyId, asOfDate),
  getCashFlow: (userId: string, companyId: string, fromDate: string, toDate: string) => ipcRenderer.invoke('report:cashFlow', userId, companyId, fromDate, toDate),
  getLedgerReport: (userId: string, companyId: string, ledgerId: string, fromDate: string, toDate: string) => ipcRenderer.invoke('report:ledger', userId, companyId, ledgerId, fromDate, toDate),
  getReceivables: (userId: string, companyId: string) => ipcRenderer.invoke('report:receivables', userId, companyId),
  getPayables: (userId: string, companyId: string) => ipcRenderer.invoke('report:payables', userId, companyId),

  // ─── Inventory ───────────────────────────────────────
  createUnit: (userId: string, companyId: string, input: any) => ipcRenderer.invoke('inventory:createUnit', userId, companyId, input),
  getUnits: (userId: string, companyId: string) => ipcRenderer.invoke('inventory:units', userId, companyId),
  updateUnit: (userId: string, companyId: string, unitId: string, input: any) => ipcRenderer.invoke('inventory:updateUnit', userId, companyId, unitId, input),
  deleteUnit: (userId: string, companyId: string, unitId: string) => ipcRenderer.invoke('inventory:deleteUnit', userId, companyId, unitId),
  createItemGroup: (userId: string, companyId: string, input: any) => ipcRenderer.invoke('inventory:createItemGroup', userId, companyId, input),
  getItemGroups: (userId: string, companyId: string) => ipcRenderer.invoke('inventory:itemGroups', userId, companyId),
  updateItemGroup: (userId: string, companyId: string, groupId: string, input: any) => ipcRenderer.invoke('inventory:updateItemGroup', userId, companyId, groupId, input),
  createItem: (userId: string, companyId: string, input: any) => ipcRenderer.invoke('inventory:createItem', userId, companyId, input),
  getItems: (userId: string, companyId: string, filters?: any) => ipcRenderer.invoke('inventory:items', userId, companyId, filters),
  getItemById: (userId: string, companyId: string, itemId: string) => ipcRenderer.invoke('inventory:item', userId, companyId, itemId),
  updateItem: (userId: string, companyId: string, itemId: string, input: any) => ipcRenderer.invoke('inventory:updateItem', userId, companyId, itemId, input),
  deleteItem: (userId: string, companyId: string, itemId: string) => ipcRenderer.invoke('inventory:deleteItem', userId, companyId, itemId),
  getStockSummary: (userId: string, companyId: string, asOfDate?: string) => ipcRenderer.invoke('inventory:stockSummary', userId, companyId, asOfDate),
  getStockLedger: (userId: string, companyId: string, itemId: string, fromDate: string, toDate: string) => ipcRenderer.invoke('inventory:stockLedger', userId, companyId, itemId, fromDate, toDate),
  getStockValuation: (userId: string, companyId: string, asOfDate?: string) => ipcRenderer.invoke('inventory:stockValuation', userId, companyId, asOfDate),

  // ─── GST ─────────────────────────────────────────────
  getGSTR1: (userId: string, companyId: string, returnPeriod: string) => ipcRenderer.invoke('gst:gstr1', userId, companyId, returnPeriod),
  getGSTR3B: (userId: string, companyId: string, fromDate: string, toDate: string) => ipcRenderer.invoke('gst:gstr3b', userId, companyId, fromDate, toDate),
  importGSTR2Data: (userId: string, companyId: string, returnPeriod: string, data: any[]) => ipcRenderer.invoke('gst:importGstr2', userId, companyId, returnPeriod, data),
  reconcileGSTR2: (userId: string, companyId: string, returnPeriod: string) => ipcRenderer.invoke('gst:reconcileGstr2', userId, companyId, returnPeriod),
  getHSNSummary: (userId: string, companyId: string, fromDate: string, toDate: string, type?: string) => ipcRenderer.invoke('gst:hsnSummary', userId, companyId, fromDate, toDate, type),
  isGSTAPIConfigured: () => ipcRenderer.invoke('gst:isApiConfigured'),
  generateIRN: (userId: string, companyId: string, voucherId: string) => ipcRenderer.invoke('gst:generateIRN', userId, companyId, voucherId),
  cancelIRN: (userId: string, companyId: string, voucherId: string, reason: string) => ipcRenderer.invoke('gst:cancelIRN', userId, companyId, voucherId, reason),
  generateEWB: (userId: string, companyId: string, voucherId: string, input: any) => ipcRenderer.invoke('gst:generateEWB', userId, companyId, voucherId, input),
  cancelEWB: (userId: string, companyId: string, voucherId: string, reason: string) => ipcRenderer.invoke('gst:cancelEWB', userId, companyId, voucherId, reason),
  updateEWBVehicle: (userId: string, companyId: string, voucherId: string, vehicleNo: string, mode: string, reason: string) => ipcRenderer.invoke('gst:updateEWBVehicle', userId, companyId, voucherId, vehicleNo, mode, reason),

  // ─── Banking ─────────────────────────────────────────
  getBankFormats: () => ipcRenderer.invoke('bank:formats'),
  importBankStatement: (userId: string, companyId: string, bankLedgerId: string, rows: any[]) => ipcRenderer.invoke('bank:import', userId, companyId, bankLedgerId, rows),
  getBankStatements: (userId: string, companyId: string, bankLedgerId: string, filters?: any) => ipcRenderer.invoke('bank:statements', userId, companyId, bankLedgerId, filters),
  autoReconcile: (userId: string, companyId: string, bankLedgerId: string) => ipcRenderer.invoke('bank:autoReconcile', userId, companyId, bankLedgerId),
  applyReconciliation: (userId: string, companyId: string, matches: any[]) => ipcRenderer.invoke('bank:applyReconciliation', userId, companyId, matches),
  manualReconcile: (userId: string, companyId: string, statementId: string, voucherId: string) => ipcRenderer.invoke('bank:manualReconcile', userId, companyId, statementId, voucherId),
  getBankReconciliationSummary: (userId: string, companyId: string, bankLedgerId: string, asOfDate: string) => ipcRenderer.invoke('bank:reconSummary', userId, companyId, bankLedgerId, asOfDate),

  // ─── License ─────────────────────────────────────────
  checkLicense: (userId?: string) => ipcRenderer.invoke('license:check', userId),
  activateLicense: (licenseKey: string, userId: string) => ipcRenderer.invoke('license:activate', licenseKey, userId),

  // ─── Sync ────────────────────────────────────────────
  syncUpload: (userId: string, companyId: string) => ipcRenderer.invoke('sync:upload', userId, companyId),
  syncDownload: (userId: string, companyId: string) => ipcRenderer.invoke('sync:download', userId, companyId),
  fullSync: (userId: string, companyId: string) => ipcRenderer.invoke('sync:full', userId, companyId),
  getSyncHistory: (userId: string, companyId?: string) => ipcRenderer.invoke('sync:history', userId, companyId),
  isSyncConfigured: () => ipcRenderer.invoke('sync:isConfigured'),

  // ─── Backup ──────────────────────────────────────────
  backupCompany: (userId: string, companyId: string, backupDir: string) => ipcRenderer.invoke('backup:create', userId, companyId, backupDir),
  restoreCompany: (userId: string, companyId: string, backupPath: string) => ipcRenderer.invoke('backup:restore', userId, companyId, backupPath),
  listBackups: (backupDir: string, companyId?: string) => ipcRenderer.invoke('backup:list', backupDir, companyId),

  // ─── Migration ───────────────────────────────────────
  previewBDS: (filePath: string) => ipcRenderer.invoke('migration:preview', filePath),
  migrateBDS: (userId: string, companyId: string, filePath: string, options: any) => ipcRenderer.invoke('migration:run', userId, companyId, filePath, options),
  validateMigration: (userId: string, companyId: string) => ipcRenderer.invoke('migration:validate', userId, companyId),

  // ─── Electron Utils ──────────────────────────────────
  selectFile: (filters?: any) => ipcRenderer.invoke('dialog:openFile', filters),
  selectDirectory: () => ipcRenderer.invoke('dialog:openDirectory'),
});
