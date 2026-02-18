import { getGlobalDb } from '../db/connection';
import { generateId } from '../utils/uuid';
import { generateLicenseSignature, verifyLicenseSignature } from '../utils/crypto';
import { daysBetween } from '../utils/date';

const TRIAL_DAYS = 7;
const GRACE_PERIOD_DAYS = 7;

export type LicenseStatus = 'active' | 'expired' | 'trial' | 'cancelled' | 'locked' | 'tampered';

export interface LicenseCheckResult {
  status: LicenseStatus;
  daysRemaining: number;
  message: string;
  allowAccess: boolean;
  showWarning: boolean;
}

// ─── Trial Check ─────────────────────────────────────────────────────────────

export function checkTrialStatus(): LicenseCheckResult {
  const db = getGlobalDb();

  const installDate = db.prepare("SELECT value FROM app_config WHERE key = 'install_date'").get() as any;
  const lastRunDate = db.prepare("SELECT value FROM app_config WHERE key = 'last_run_date'").get() as any;

  if (!installDate) {
    // First run
    db.prepare("INSERT OR REPLACE INTO app_config (key, value) VALUES ('install_date', datetime('now'))").run();
    db.prepare("INSERT OR REPLACE INTO app_config (key, value) VALUES ('last_run_date', datetime('now'))").run();
    return { status: 'trial', daysRemaining: TRIAL_DAYS, message: `Trial: ${TRIAL_DAYS} days remaining`, allowAccess: true, showWarning: false };
  }

  // Clock tampering check
  const now = new Date();
  const lastRun = new Date(lastRunDate.value);
  if (lastRun > now) {
    return { status: 'locked', daysRemaining: 0, message: 'Clock tampering detected. Please correct system date.', allowAccess: false, showWarning: false };
  }

  // Update last run date
  db.prepare("UPDATE app_config SET value = datetime('now'), last_modified = CURRENT_TIMESTAMP WHERE key = 'last_run_date'").run();

  const install = new Date(installDate.value);
  const daysSinceInstall = daysBetween(now, install);

  if (daysSinceInstall < TRIAL_DAYS - 2) {
    return { status: 'trial', daysRemaining: TRIAL_DAYS - daysSinceInstall, message: `Trial: ${TRIAL_DAYS - daysSinceInstall} days remaining`, allowAccess: true, showWarning: false };
  } else if (daysSinceInstall < TRIAL_DAYS) {
    const remaining = TRIAL_DAYS - daysSinceInstall;
    return { status: 'trial', daysRemaining: remaining, message: `Trial expires in ${remaining} day(s)!`, allowAccess: true, showWarning: true };
  } else {
    return { status: 'expired', daysRemaining: 0, message: 'Trial expired. Please activate a license.', allowAccess: false, showWarning: false };
  }
}

// ─── License Validation ──────────────────────────────────────────────────────

export function checkLicense(userId?: string): LicenseCheckResult {
  const db = getGlobalDb();

  let query = 'SELECT * FROM licenses WHERE status = ? AND is_deleted = 0';
  const params: any[] = ['active'];
  if (userId) {
    query += ' AND user_id = ?';
    params.push(userId);
  }
  query += ' LIMIT 1';

  const license = db.prepare(query).get(...params) as any;

  if (!license) {
    // No active license, check trial
    return checkTrialStatus();
  }

  // Verify signature (tamper detection)
  if (license.signature) {
    const isValid = verifyLicenseSignature(
      license.license_key, license.expiry_date, license.status, license.signature
    );
    if (!isValid) {
      return { status: 'tampered', daysRemaining: 0, message: 'License tampering detected.', allowAccess: false, showWarning: false };
    }
  }

  // Check expiry
  const now = new Date();
  const expiry = new Date(license.expiry_date);
  if (now > expiry) {
    return { status: 'expired', daysRemaining: 0, message: 'Subscription expired. Please renew.', allowAccess: false, showWarning: false };
  }

  // Check grace period for online verification
  if (license.last_verified) {
    const lastVerified = new Date(license.last_verified);
    const daysSinceVerify = daysBetween(now, lastVerified);
    if (daysSinceVerify > (license.grace_period_days || GRACE_PERIOD_DAYS)) {
      return { status: 'locked', daysRemaining: 0, message: 'Please connect to internet to verify license.', allowAccess: false, showWarning: false };
    }
  }

  const daysRemaining = daysBetween(expiry, now);
  const showWarning = daysRemaining <= 7;

  return {
    status: 'active',
    daysRemaining,
    message: showWarning ? `License expires in ${daysRemaining} day(s)` : 'License active',
    allowAccess: true,
    showWarning,
  };
}

// ─── Activate License ────────────────────────────────────────────────────────

export function activateLicense(licenseKey: string, userId: string, machineId: string): LicenseCheckResult {
  const db = getGlobalDb();

  // Check if key already exists
  const existing = db.prepare('SELECT * FROM licenses WHERE license_key = ?').get(licenseKey) as any;
  if (existing) {
    if (existing.status === 'active') {
      return { status: 'active', daysRemaining: 0, message: 'License already active.', allowAccess: true, showWarning: false };
    }
  }

  // In a real implementation, this would verify with Supabase
  // For now, generate a 1-year license
  const expiryDate = new Date();
  expiryDate.setFullYear(expiryDate.getFullYear() + 1);
  const expiryStr = expiryDate.toISOString();

  const signature = generateLicenseSignature(licenseKey, expiryStr, 'active');

  if (existing) {
    db.prepare(`
      UPDATE licenses SET user_id = ?, expiry_date = ?, status = 'active', signature = ?,
        machine_id = ?, last_verified = CURRENT_TIMESTAMP, last_modified = CURRENT_TIMESTAMP, is_synced = 0
      WHERE id = ?
    `).run(userId, expiryStr, signature, machineId, existing.id);
  } else {
    db.prepare(`
      INSERT INTO licenses (id, license_key, user_id, expiry_date, status, signature, machine_id, max_companies, last_verified)
      VALUES (?, ?, ?, ?, 'active', ?, ?, 5, CURRENT_TIMESTAMP)
    `).run(generateId(), licenseKey, userId, expiryStr, signature, machineId);
  }

  return { status: 'active', daysRemaining: 365, message: 'License activated successfully.', allowAccess: true, showWarning: false };
}

// ─── Update License from Cloud ───────────────────────────────────────────────

export function updateLicenseFromCloud(licenseKey: string, cloudData: {
  status: string; expiryDate: string; maxCompanies?: number; features?: string;
}): void {
  const db = getGlobalDb();
  const signature = generateLicenseSignature(licenseKey, cloudData.expiryDate, cloudData.status);

  db.prepare(`
    UPDATE licenses SET
      expiry_date = ?, status = ?, signature = ?, last_verified = CURRENT_TIMESTAMP,
      max_companies = COALESCE(?, max_companies), features_json = COALESCE(?, features_json),
      last_modified = CURRENT_TIMESTAMP, is_synced = 0
    WHERE license_key = ?
  `).run(cloudData.expiryDate, cloudData.status, signature, cloudData.maxCompanies ?? null, cloudData.features ?? null, licenseKey);
}

export function getMaxCompanies(userId: string): number {
  const db = getGlobalDb();
  const license = db.prepare(
    "SELECT max_companies FROM licenses WHERE user_id = ? AND status = 'active' AND is_deleted = 0 LIMIT 1"
  ).get(userId) as any;
  return license?.max_companies || 5;
}
