import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { getGlobalDb, getCompanyDb } from '../db/connection';
import { generateId } from '../utils/uuid';

let supabase: SupabaseClient | null = null;

function getSupabase(): SupabaseClient | null {
  if (supabase) return supabase;
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_ANON_KEY;
  if (!url || !key || url === 'https://your-project.supabase.co') return null;
  supabase = createClient(url, key);
  return supabase;
}

// Tables in sync order (respecting foreign keys)
const COMPANY_SYNC_TABLES = [
  'company_info',
  'account_groups',
  'ledgers',
  'units',
  'item_groups',
  'items',
  'price_levels',
  'item_prices',
  'voucher_types',
  'vouchers',
  'voucher_items',
  'voucher_ledger_entries',
  'bill_allocations',
  'stock_ledger',
  'bank_statements',
  'bank_reconciliation_rules',
  'gstr1_data',
  'gstr2_import',
  'audit_log',
];

const BATCH_SIZE = 200;

export interface SyncResult {
  success: boolean;
  tablesProcessed: number;
  recordsUploaded: number;
  recordsDownloaded: number;
  errors: string[];
}

// ─── Upload (Local → Cloud) ──────────────────────────────────────────────────

export async function syncUpload(userId: string, companyId: string): Promise<SyncResult> {
  const client = getSupabase();
  if (!client) {
    return { success: false, tablesProcessed: 0, recordsUploaded: 0, recordsDownloaded: 0, errors: ['Supabase not configured'] };
  }

  const db = getCompanyDb(userId, companyId);
  const result: SyncResult = { success: true, tablesProcessed: 0, recordsUploaded: 0, recordsDownloaded: 0, errors: [] };

  for (const table of COMPANY_SYNC_TABLES) {
    try {
      const unsynced = db.prepare(`SELECT * FROM ${table} WHERE is_synced = 0`).all() as any[];
      if (unsynced.length === 0) {
        result.tablesProcessed++;
        continue;
      }

      // Batch upload
      for (let i = 0; i < unsynced.length; i += BATCH_SIZE) {
        const batch = unsynced.slice(i, i + BATCH_SIZE);
        const prefixed = batch.map((row: any) => ({
          ...row,
          _company_id: companyId,
          _user_id: userId,
        }));

        const { error } = await client
          .from(`cb_${table}`)
          .upsert(prefixed, { onConflict: 'id' });

        if (error) {
          result.errors.push(`${table}: ${error.message}`);
          result.success = false;
        } else {
          const ids = batch.map((r: any) => r.id);
          db.prepare(
            `UPDATE ${table} SET is_synced = 1 WHERE id IN (${ids.map(() => '?').join(',')})`
          ).run(...ids);
          result.recordsUploaded += batch.length;
        }
      }

      // Clean up soft-deleted and synced records
      db.prepare(`DELETE FROM ${table} WHERE is_deleted = 1 AND is_synced = 1`).run();

      result.tablesProcessed++;
    } catch (err: any) {
      result.errors.push(`${table}: ${err.message}`);
      result.success = false;
    }
  }

  // Log sync
  logSync(userId, companyId, result);

  return result;
}

// ─── Download (Cloud → Local) ────────────────────────────────────────────────

export async function syncDownload(userId: string, companyId: string): Promise<SyncResult> {
  const client = getSupabase();
  if (!client) {
    return { success: false, tablesProcessed: 0, recordsUploaded: 0, recordsDownloaded: 0, errors: ['Supabase not configured'] };
  }

  const db = getCompanyDb(userId, companyId);
  const result: SyncResult = { success: true, tablesProcessed: 0, recordsUploaded: 0, recordsDownloaded: 0, errors: [] };

  // Get last sync timestamp
  const globalDb = getGlobalDb();
  const lastSync = globalDb.prepare(
    "SELECT MAX(sync_timestamp) as ts FROM sync_log WHERE company_id = ? AND status = 'success'"
  ).get(companyId) as any;
  const since = lastSync?.ts || '2000-01-01T00:00:00Z';

  for (const table of COMPANY_SYNC_TABLES) {
    try {
      const { data, error } = await client
        .from(`cb_${table}`)
        .select('*')
        .eq('_company_id', companyId)
        .gte('last_modified', since);

      if (error) {
        result.errors.push(`${table}: ${error.message}`);
        continue;
      }

      if (!data || data.length === 0) {
        result.tablesProcessed++;
        continue;
      }

      // Upsert into local DB with conflict resolution (newer wins)
      const columns = Object.keys(data[0]).filter(k => !k.startsWith('_'));

      db.transaction(() => {
        for (const row of data) {
          const localRow = db.prepare(`SELECT last_modified FROM ${table} WHERE id = ?`).get(row.id) as any;

          if (localRow) {
            // Conflict resolution: newer timestamp wins
            if (new Date(row.last_modified) > new Date(localRow.last_modified)) {
              const setClauses = columns.filter(c => c !== 'id').map(c => `${c} = ?`).join(', ');
              const values = columns.filter(c => c !== 'id').map(c => row[c]);
              db.prepare(`UPDATE ${table} SET ${setClauses}, is_synced = 1 WHERE id = ?`).run(...values, row.id);
              result.recordsDownloaded++;
            }
          } else {
            const placeholders = columns.map(() => '?').join(', ');
            const values = columns.map(c => row[c]);
            db.prepare(`INSERT INTO ${table} (${columns.join(', ')}) VALUES (${placeholders})`).run(...values);
            db.prepare(`UPDATE ${table} SET is_synced = 1 WHERE id = ?`).run(row.id);
            result.recordsDownloaded++;
          }
        }
      })();

      result.tablesProcessed++;
    } catch (err: any) {
      result.errors.push(`${table}: ${err.message}`);
      result.success = false;
    }
  }

  logSync(userId, companyId, result);

  return result;
}

// ─── Full Sync ───────────────────────────────────────────────────────────────

export async function fullSync(userId: string, companyId: string): Promise<SyncResult> {
  const uploadResult = await syncUpload(userId, companyId);
  const downloadResult = await syncDownload(userId, companyId);

  return {
    success: uploadResult.success && downloadResult.success,
    tablesProcessed: uploadResult.tablesProcessed + downloadResult.tablesProcessed,
    recordsUploaded: uploadResult.recordsUploaded,
    recordsDownloaded: downloadResult.recordsDownloaded,
    errors: [...uploadResult.errors, ...downloadResult.errors],
  };
}

// ─── Sync Log ────────────────────────────────────────────────────────────────

function logSync(userId: string, companyId: string, result: SyncResult): void {
  const globalDb = getGlobalDb();
  globalDb.prepare(`
    INSERT INTO sync_log (id, user_id, company_id, table_name, records_uploaded, records_downloaded, status, error_message)
    VALUES (?, ?, ?, 'all', ?, ?, ?, ?)
  `).run(
    generateId(), userId, companyId,
    result.recordsUploaded, result.recordsDownloaded,
    result.success ? 'success' : (result.errors.length < result.tablesProcessed ? 'partial' : 'failed'),
    result.errors.length > 0 ? result.errors.join('; ') : null
  );
}

export function getSyncHistory(userId: string, companyId?: string): any[] {
  const globalDb = getGlobalDb();
  let sql = 'SELECT * FROM sync_log WHERE user_id = ?';
  const params: any[] = [userId];
  if (companyId) { sql += ' AND company_id = ?'; params.push(companyId); }
  sql += ' ORDER BY sync_timestamp DESC LIMIT 50';
  return globalDb.prepare(sql).all(...params);
}

export function isSyncConfigured(): boolean {
  return getSupabase() !== null;
}
