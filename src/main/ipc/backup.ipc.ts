import { ipcMain } from 'electron';
import * as backupService from '../services/backup.service';
import * as migrationService from '../services/migration.service';

export function registerBackupIPC(): void {
  ipcMain.handle('backup:create', (_e, userId, companyId, backupDir) => backupService.backupCompany(userId, companyId, backupDir));
  ipcMain.handle('backup:restore', (_e, userId, companyId, backupPath) => backupService.restoreCompany(userId, companyId, backupPath));
  ipcMain.handle('backup:list', (_e, backupDir, companyId) => backupService.listBackups(backupDir, companyId));

  ipcMain.handle('migration:preview', (_e, filePath) => migrationService.previewBDSFile(filePath));
  ipcMain.handle('migration:run', (_e, userId, companyId, filePath, options) => migrationService.migrateBDSToCompany(userId, companyId, filePath, options));
  ipcMain.handle('migration:validate', (_e, userId, companyId) => migrationService.validateMigration(userId, companyId));
}
