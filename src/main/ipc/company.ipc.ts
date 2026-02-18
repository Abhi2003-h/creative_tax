import { ipcMain, dialog } from 'electron';
import * as companyService from '../services/company.service';

export function registerCompanyIPC(): void {
  ipcMain.handle('user:create', (_e, input) => companyService.createUser(input));
  ipcMain.handle('user:authenticate', (_e, username, password) => companyService.authenticateUser(username, password));
  ipcMain.handle('user:list', () => companyService.getUsers());
  ipcMain.handle('user:ensureAdmin', () => companyService.ensureDefaultAdmin());

  ipcMain.handle('company:create', (_e, userId, input) => companyService.createCompany(userId, input));
  ipcMain.handle('company:list', (_e, userId) => companyService.getCompanyList(userId));
  ipcMain.handle('company:info', (_e, userId, companyId) => companyService.getCompanyInfo(userId, companyId));
  ipcMain.handle('company:update', (_e, userId, companyId, updates) => companyService.updateCompanyInfo(userId, companyId, updates));
  ipcMain.handle('company:open', (_e, userId, companyId) => companyService.openCompany(userId, companyId));
  ipcMain.handle('company:delete', (_e, userId, companyId) => companyService.deleteCompany(userId, companyId));

  ipcMain.handle('dialog:openFile', async (_e, filters) => {
    const result = await dialog.showOpenDialog({
      properties: ['openFile'],
      filters: filters || [{ name: 'All Files', extensions: ['*'] }],
    });
    return result.canceled ? null : result.filePaths[0];
  });

  ipcMain.handle('dialog:openDirectory', async () => {
    const result = await dialog.showOpenDialog({ properties: ['openDirectory'] });
    return result.canceled ? null : result.filePaths[0];
  });
}
