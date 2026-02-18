import { ipcMain } from 'electron';
import * as bankService from '../services/bank.service';

export function registerBankIPC(): void {
  ipcMain.handle('bank:formats', () => bankService.getBankFormats());
  ipcMain.handle('bank:import', (_e, userId, companyId, bankLedgerId, rows) => bankService.importBankStatement(userId, companyId, bankLedgerId, rows));
  ipcMain.handle('bank:statements', (_e, userId, companyId, bankLedgerId, filters) => bankService.getBankStatements(userId, companyId, bankLedgerId, filters));
  ipcMain.handle('bank:autoReconcile', (_e, userId, companyId, bankLedgerId) => bankService.autoReconcile(userId, companyId, bankLedgerId));
  ipcMain.handle('bank:applyReconciliation', (_e, userId, companyId, matches) => bankService.applyReconciliation(userId, companyId, matches));
  ipcMain.handle('bank:manualReconcile', (_e, userId, companyId, statementId, voucherId) => bankService.manualReconcile(userId, companyId, statementId, voucherId));
  ipcMain.handle('bank:reconSummary', (_e, userId, companyId, bankLedgerId, asOfDate) => bankService.getBankReconciliationSummary(userId, companyId, bankLedgerId, asOfDate));
}
