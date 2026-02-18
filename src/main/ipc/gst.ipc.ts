import { ipcMain } from 'electron';
import * as gstService from '../services/gst.service';
import * as gstApiService from '../services/gst-api.service';

export function registerGSTIPC(): void {
  ipcMain.handle('gst:gstr1', (_e, userId, companyId, returnPeriod) => gstService.getGSTR1(userId, companyId, returnPeriod));
  ipcMain.handle('gst:gstr3b', (_e, userId, companyId, fromDate, toDate) => gstService.getGSTR3B(userId, companyId, fromDate, toDate));
  ipcMain.handle('gst:importGstr2', (_e, userId, companyId, returnPeriod, data) => gstService.importGSTR2Data(userId, companyId, returnPeriod, data));
  ipcMain.handle('gst:reconcileGstr2', (_e, userId, companyId, returnPeriod) => gstService.reconcileGSTR2(userId, companyId, returnPeriod));
  ipcMain.handle('gst:hsnSummary', (_e, userId, companyId, fromDate, toDate, type) => gstService.getHSNSummary(userId, companyId, fromDate, toDate, type));

  // E-Invoice API
  ipcMain.handle('gst:isApiConfigured', () => gstApiService.isGSTAPIConfigured());
  ipcMain.handle('gst:generateIRN', (_e, userId, companyId, voucherId) => gstApiService.generateIRN(userId, companyId, voucherId));
  ipcMain.handle('gst:cancelIRN', (_e, userId, companyId, voucherId, reason) => gstApiService.cancelIRN(userId, companyId, voucherId, reason));

  // E-Way Bill API
  ipcMain.handle('gst:generateEWB', (_e, userId, companyId, voucherId, input) => gstApiService.generateEWayBill(userId, companyId, voucherId, input));
  ipcMain.handle('gst:cancelEWB', (_e, userId, companyId, voucherId, reason) => gstApiService.cancelEWayBill(userId, companyId, voucherId, reason));
  ipcMain.handle('gst:updateEWBVehicle', (_e, userId, companyId, voucherId, vehicleNo, mode, reason) => gstApiService.updateEWayBillVehicle(userId, companyId, voucherId, vehicleNo, mode, reason));
}
