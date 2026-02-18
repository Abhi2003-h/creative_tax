import Database from 'better-sqlite3';
import { getGlobalDb, getUserMetaDb, getCompanyDb, closeCompanyDb } from '../db/connection';
import { seedAccountGroups } from '../db/seed/account-groups';
import { seedDefaultLedgers } from '../db/seed/default-ledgers';
import { seedVoucherTypes } from '../db/seed/voucher-types';
import { generateId } from '../utils/uuid';
import { hashPassword, verifyPassword } from '../utils/crypto';

// ─── User Management ─────────────────────────────────────────────────────────

export interface CreateUserInput {
  username: string;
  password: string;
  fullName: string;
  email?: string;
  role?: 'Admin' | 'User' | 'Viewer';
}

export function createUser(input: CreateUserInput): string {
  const db = getGlobalDb();
  const userId = generateId();
  const dataFolder = `data/${userId}`;

  db.prepare(`
    INSERT INTO users (id, username, password_hash, full_name, email, role, data_folder)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(userId, input.username, hashPassword(input.password), input.fullName, input.email || null, input.role || 'Admin', dataFolder);

  // Initialize user meta DB
  getUserMetaDb(userId);

  return userId;
}

export function authenticateUser(username: string, password: string): any | null {
  const db = getGlobalDb();
  const user = db.prepare('SELECT * FROM users WHERE username = ? AND is_active = 1 AND is_deleted = 0').get(username) as any;
  if (!user) return null;
  if (!verifyPassword(password, user.password_hash)) return null;
  return { id: user.id, username: user.username, fullName: user.full_name, email: user.email, role: user.role, dataFolder: user.data_folder };
}

export function getUsers(): any[] {
  const db = getGlobalDb();
  return db.prepare('SELECT id, username, full_name, email, role, is_active, created_at FROM users WHERE is_deleted = 0').all();
}

export function ensureDefaultAdmin(): string {
  const db = getGlobalDb();
  const admin = db.prepare('SELECT id FROM users WHERE role = ? AND is_deleted = 0 LIMIT 1').get('Admin') as any;
  if (admin) return admin.id;
  return createUser({ username: 'admin', password: 'admin', fullName: 'Administrator', role: 'Admin' });
}

// ─── Company Management ──────────────────────────────────────────────────────

export interface CreateCompanyInput {
  companyName: string;
  gstin?: string;
  pan?: string;
  addressLine1?: string;
  addressLine2?: string;
  city?: string;
  state: string;
  stateCode: string;
  pincode?: string;
  phone?: string;
  email?: string;
  website?: string;
  financialYearStart: string;
  booksStartDate?: string;
  gstRegistrationType?: 'Regular' | 'Composition' | 'Unregistered';
  enableInventory?: boolean;
}

export function createCompany(userId: string, input: CreateCompanyInput): string {
  const companyId = generateId();
  const dbFilename = `${companyId}.db`;
  const booksStartDate = input.booksStartDate || input.financialYearStart;

  // Step 1: Register in user meta DB
  const userMetaDb = getUserMetaDb(userId);
  userMetaDb.prepare(`
    INSERT INTO company_registry (id, company_name, db_filename, gstin, financial_year_start, state, state_code)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(companyId, input.companyName, dbFilename, input.gstin || null, input.financialYearStart, input.state, input.stateCode);

  // Step 2: Create company DB (triggers migration)
  const companyDb = getCompanyDb(userId, companyId);

  // Step 3: Insert company info
  companyDb.prepare(`
    INSERT INTO company_info (id, company_name, gstin, pan, address_line1, address_line2, city, state, state_code, pincode, phone, email, website, financial_year_start, books_start_date, gst_registration_type, enable_inventory)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    companyId, input.companyName, input.gstin || null, input.pan || null,
    input.addressLine1 || null, input.addressLine2 || null, input.city || null,
    input.state, input.stateCode, input.pincode || null,
    input.phone || null, input.email || null, input.website || null,
    input.financialYearStart, booksStartDate,
    input.gstRegistrationType || 'Regular', input.enableInventory !== false ? 1 : 0
  );

  // Step 4: Seed account groups
  seedAccountGroups(companyDb);

  // Step 5: Seed default ledgers
  seedDefaultLedgers(companyDb);

  // Step 6: Seed voucher types
  seedVoucherTypes(companyDb);

  return companyId;
}

export function getCompanyList(userId: string): any[] {
  const userMetaDb = getUserMetaDb(userId);
  return userMetaDb.prepare(
    'SELECT id, company_name, gstin, financial_year_start, state, state_code, last_opened FROM company_registry WHERE is_deleted = 0 ORDER BY last_opened DESC'
  ).all();
}

export function getCompanyInfo(userId: string, companyId: string): any {
  const db = getCompanyDb(userId, companyId);
  return db.prepare('SELECT * FROM company_info WHERE id = ? AND is_deleted = 0').get(companyId);
}

export function updateCompanyInfo(userId: string, companyId: string, updates: Partial<CreateCompanyInput>): void {
  const db = getCompanyDb(userId, companyId);
  const fields: string[] = [];
  const values: any[] = [];

  const fieldMap: Record<string, string> = {
    companyName: 'company_name', gstin: 'gstin', pan: 'pan',
    addressLine1: 'address_line1', addressLine2: 'address_line2',
    city: 'city', state: 'state', stateCode: 'state_code',
    pincode: 'pincode', phone: 'phone', email: 'email', website: 'website',
    gstRegistrationType: 'gst_registration_type',
  };

  for (const [key, dbCol] of Object.entries(fieldMap)) {
    if ((updates as any)[key] !== undefined) {
      fields.push(`${dbCol} = ?`);
      values.push((updates as any)[key]);
    }
  }

  if (fields.length > 0) {
    fields.push('last_modified = CURRENT_TIMESTAMP');
    fields.push('is_synced = 0');
    values.push(companyId);
    db.prepare(`UPDATE company_info SET ${fields.join(', ')} WHERE id = ?`).run(...values);
  }
}

export function openCompany(userId: string, companyId: string): any {
  // Update last_opened timestamp
  const userMetaDb = getUserMetaDb(userId);
  userMetaDb.prepare('UPDATE company_registry SET last_opened = CURRENT_TIMESTAMP WHERE id = ?').run(companyId);

  return getCompanyInfo(userId, companyId);
}

export function deleteCompany(userId: string, companyId: string): void {
  const userMetaDb = getUserMetaDb(userId);
  userMetaDb.prepare('UPDATE company_registry SET is_deleted = 1, is_synced = 0, last_modified = CURRENT_TIMESTAMP WHERE id = ?').run(companyId);
  closeCompanyDb(userId, companyId);
}
