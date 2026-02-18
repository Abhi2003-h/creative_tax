import { ipcMain } from 'electron';
import * as ledgerService from '../services/ledger.service';

export function registerLedgerIPC(): void {
  ipcMain.handle('ledger:create', (_e, userId, companyId, input) => ledgerService.createLedger(userId, companyId, input));
  ipcMain.handle('ledger:update', (_e, userId, companyId, ledgerId, input) => ledgerService.updateLedger(userId, companyId, ledgerId, input));
  ipcMain.handle('ledger:delete', (_e, userId, companyId, ledgerId) => ledgerService.deleteLedger(userId, companyId, ledgerId));
  ipcMain.handle('ledger:list', (_e, userId, companyId, filters) => ledgerService.getLedgers(userId, companyId, filters));
  ipcMain.handle('ledger:get', (_e, userId, companyId, ledgerId) => ledgerService.getLedgerById(userId, companyId, ledgerId));
  ipcMain.handle('ledger:getByName', (_e, userId, companyId, name) => ledgerService.getLedgerByName(userId, companyId, name));
  ipcMain.handle('accountGroup:list', (_e, userId, companyId) => ledgerService.getAccountGroups(userId, companyId));
  ipcMain.handle('accountGroup:create', (_e, userId, companyId, input) => ledgerService.createAccountGroup(userId, companyId, input));
  ipcMain.handle('accountGroup:update', (_e, userId, companyId, groupId, input) => ledgerService.updateAccountGroup(userId, companyId, groupId, input));
}
