import { ipcMain } from 'electron';
import * as reportService from '../services/report.service';

export function registerReportIPC(): void {
  ipcMain.handle('report:trialBalance', (_e, userId, companyId, fromDate, toDate) => reportService.getTrialBalance(userId, companyId, fromDate, toDate));
  ipcMain.handle('report:profitLoss', (_e, userId, companyId, fromDate, toDate) => reportService.getProfitAndLoss(userId, companyId, fromDate, toDate));
  ipcMain.handle('report:balanceSheet', (_e, userId, companyId, asOfDate) => reportService.getBalanceSheet(userId, companyId, asOfDate));
  ipcMain.handle('report:cashFlow', (_e, userId, companyId, fromDate, toDate) => reportService.getCashFlow(userId, companyId, fromDate, toDate));
  ipcMain.handle('report:ledger', (_e, userId, companyId, ledgerId, fromDate, toDate) => reportService.getLedgerReport(userId, companyId, ledgerId, fromDate, toDate));
  ipcMain.handle('report:receivables', (_e, userId, companyId) => reportService.getReceivables(userId, companyId));
  ipcMain.handle('report:payables', (_e, userId, companyId) => reportService.getPayables(userId, companyId));
}
