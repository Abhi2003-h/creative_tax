import { ipcMain } from 'electron';
import * as syncService from '../services/sync.service';

export function registerSyncIPC(): void {
  ipcMain.handle('sync:upload', (_e, userId, companyId) => syncService.syncUpload(userId, companyId));
  ipcMain.handle('sync:download', (_e, userId, companyId) => syncService.syncDownload(userId, companyId));
  ipcMain.handle('sync:full', (_e, userId, companyId) => syncService.fullSync(userId, companyId));
  ipcMain.handle('sync:history', (_e, userId, companyId) => syncService.getSyncHistory(userId, companyId));
  ipcMain.handle('sync:isConfigured', () => syncService.isSyncConfigured());
}
