import { ipcMain } from 'electron';
import * as inventoryService from '../services/inventory.service';

export function registerInventoryIPC(): void {
  ipcMain.handle('inventory:createUnit', (_e, userId, companyId, input) => inventoryService.createUnit(userId, companyId, input));
  ipcMain.handle('inventory:units', (_e, userId, companyId) => inventoryService.getUnits(userId, companyId));
  ipcMain.handle('inventory:updateUnit', (_e, userId, companyId, unitId, input) => inventoryService.updateUnit(userId, companyId, unitId, input));
  ipcMain.handle('inventory:deleteUnit', (_e, userId, companyId, unitId) => inventoryService.deleteUnit(userId, companyId, unitId));
  ipcMain.handle('inventory:createItemGroup', (_e, userId, companyId, input) => inventoryService.createItemGroup(userId, companyId, input));
  ipcMain.handle('inventory:itemGroups', (_e, userId, companyId) => inventoryService.getItemGroups(userId, companyId));
  ipcMain.handle('inventory:updateItemGroup', (_e, userId, companyId, groupId, input) => inventoryService.updateItemGroup(userId, companyId, groupId, input));
  ipcMain.handle('inventory:createItem', (_e, userId, companyId, input) => inventoryService.createItem(userId, companyId, input));
  ipcMain.handle('inventory:items', (_e, userId, companyId, filters) => inventoryService.getItems(userId, companyId, filters));
  ipcMain.handle('inventory:item', (_e, userId, companyId, itemId) => inventoryService.getItemById(userId, companyId, itemId));
  ipcMain.handle('inventory:updateItem', (_e, userId, companyId, itemId, input) => inventoryService.updateItem(userId, companyId, itemId, input));
  ipcMain.handle('inventory:deleteItem', (_e, userId, companyId, itemId) => inventoryService.deleteItem(userId, companyId, itemId));
  ipcMain.handle('inventory:stockSummary', (_e, userId, companyId, asOfDate) => inventoryService.getStockSummary(userId, companyId, asOfDate));
  ipcMain.handle('inventory:stockLedger', (_e, userId, companyId, itemId, fromDate, toDate) => inventoryService.getStockLedger(userId, companyId, itemId, fromDate, toDate));
  ipcMain.handle('inventory:stockValuation', (_e, userId, companyId, asOfDate) => inventoryService.getStockValuation(userId, companyId, asOfDate));
}
