import { ipcMain } from 'electron';
import { machineIdSync } from 'node-machine-id';
import * as licenseService from '../services/license.service';

export function registerLicenseIPC(): void {
  ipcMain.handle('license:check', (_e, userId) => licenseService.checkLicense(userId));
  ipcMain.handle('license:activate', (_e, licenseKey, userId) => {
    const machineId = machineIdSync(true);
    return licenseService.activateLicense(licenseKey, userId, machineId);
  });
}
