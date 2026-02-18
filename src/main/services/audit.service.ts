import { getCompanyDb } from '../db/connection';
import { generateId } from '../utils/uuid';

export function insertAuditLog(
  userId: string,
  companyId: string,
  tableName: string,
  recordId: string,
  action: 'CREATE' | 'UPDATE' | 'DELETE',
  oldValues?: any,
  newValues?: any,
  auditUserId?: string
): void {
  const db = getCompanyDb(userId, companyId);
  db.prepare(`
    INSERT INTO audit_log (id, table_name, record_id, action, old_values, new_values, user_id)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    generateId(), tableName, recordId, action,
    oldValues ? JSON.stringify(oldValues) : null,
    newValues ? JSON.stringify(newValues) : null,
    auditUserId || null
  );
}

export function getAuditLog(userId: string, companyId: string, filters?: {
  tableName?: string;
  recordId?: string;
  action?: string;
  fromDate?: string;
  toDate?: string;
  limit?: number;
}): any[] {
  const db = getCompanyDb(userId, companyId);
  let sql = 'SELECT * FROM audit_log WHERE is_deleted = 0';
  const params: any[] = [];

  if (filters?.tableName) { sql += ' AND table_name = ?'; params.push(filters.tableName); }
  if (filters?.recordId) { sql += ' AND record_id = ?'; params.push(filters.recordId); }
  if (filters?.action) { sql += ' AND action = ?'; params.push(filters.action); }
  if (filters?.fromDate) { sql += ' AND timestamp >= ?'; params.push(filters.fromDate); }
  if (filters?.toDate) { sql += ' AND timestamp <= ?'; params.push(filters.toDate); }

  sql += ' ORDER BY timestamp DESC';
  if (filters?.limit) { sql += ' LIMIT ?'; params.push(filters.limit); }

  return db.prepare(sql).all(...params);
}
