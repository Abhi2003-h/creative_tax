import { app, BrowserWindow, ipcMain } from 'electron';
import path from 'path';
import { closeAllDatabases } from './db/connection';
import { registerCompanyIPC } from './ipc/company.ipc';
import { registerLedgerIPC } from './ipc/ledger.ipc';
import { registerVoucherIPC } from './ipc/voucher.ipc';
import { registerReportIPC } from './ipc/report.ipc';
import { registerInventoryIPC } from './ipc/inventory.ipc';
import { registerGSTIPC } from './ipc/gst.ipc';
import { registerBankIPC } from './ipc/bank.ipc';
import { registerLicenseIPC } from './ipc/license.ipc';
import { registerSyncIPC } from './ipc/sync.ipc';
import { registerBackupIPC } from './ipc/backup.ipc';

let mainWindow: BrowserWindow | null = null;

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 1024,
    minHeight: 700,
    title: 'Creative Tax Solution - GST Accounting',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
    show: false,
  });

  // In development, load from Vite dev server
  if (process.env.NODE_ENV === 'development' || process.argv.includes('--dev')) {
    mainWindow.loadURL('http://localhost:5173');
    mainWindow.webContents.openDevTools();
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));
  }

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// Register all IPC handlers
function registerAllIPC(): void {
  registerCompanyIPC();
  registerLedgerIPC();
  registerVoucherIPC();
  registerReportIPC();
  registerInventoryIPC();
  registerGSTIPC();
  registerBankIPC();
  registerLicenseIPC();
  registerSyncIPC();
  registerBackupIPC();
}

app.whenReady().then(() => {
  registerAllIPC();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  closeAllDatabases();
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('before-quit', () => {
  closeAllDatabases();
});
