import { ipcMain } from 'electron';
import * as voucherService from '../services/voucher.service';

function safe<T>(fn: () => T): T | { error: string } {
  try {
    return fn();
  } catch (err: any) {
    console.error('IPC voucher error:', err.message);
    throw err;
  }
}

export function registerVoucherIPC(): void {
  ipcMain.handle('voucher:save', (_e, userId, companyId, input) => {
    if (!userId || !companyId) throw new Error('userId and companyId are required');
    return safe(() => voucherService.saveVoucher(userId, companyId, input));
  });
  ipcMain.handle('voucher:list', (_e, userId, companyId, filters) => {
    if (!userId || !companyId) return [];
    return safe(() => voucherService.getVouchers(userId, companyId, filters));
  });
  ipcMain.handle('voucher:get', (_e, userId, companyId, voucherId) => {
    if (!userId || !companyId) return null;
    return safe(() => voucherService.getVoucherById(userId, companyId, voucherId));
  });
  ipcMain.handle('voucher:cancel', (_e, userId, companyId, voucherId) => {
    if (!userId || !companyId) throw new Error('userId and companyId are required');
    return safe(() => voucherService.cancelVoucher(userId, companyId, voucherId));
  });
  ipcMain.handle('voucher:types', (_e, userId, companyId) => {
    if (!userId || !companyId) return [];
    return safe(() => voucherService.getVoucherTypes(userId, companyId));
  });
  ipcMain.handle('voucher:daybook', (_e, userId, companyId, fromDate, toDate) => {
    if (!userId || !companyId) return [];
    return safe(() => voucherService.getDayBook(userId, companyId, fromDate, toDate));
  });
}
