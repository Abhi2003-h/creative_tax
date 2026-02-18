import Database from 'better-sqlite3';

export function runGlobalMigrations(db: Database.Database): void {
  db.exec(`
    -- Migration tracking
    CREATE TABLE IF NOT EXISTS _migrations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      applied_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

  const applied = db.prepare('SELECT name FROM _migrations').all().map((r: any) => r.name);

  if (!applied.includes('001_initial')) {
    db.transaction(() => {
      db.exec(`
        -- App configuration
        CREATE TABLE IF NOT EXISTS app_config (
          key TEXT PRIMARY KEY,
          value TEXT,
          last_modified DATETIME DEFAULT CURRENT_TIMESTAMP
        );

        -- User accounts
        CREATE TABLE IF NOT EXISTS users (
          id TEXT PRIMARY KEY,
          username TEXT UNIQUE NOT NULL,
          password_hash TEXT NOT NULL,
          full_name TEXT NOT NULL,
          email TEXT,
          role TEXT CHECK(role IN ('Admin','User','Viewer')) DEFAULT 'User',
          is_active INTEGER DEFAULT 1,
          data_folder TEXT NOT NULL,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          last_modified DATETIME DEFAULT CURRENT_TIMESTAMP,
          is_synced INTEGER DEFAULT 0,
          is_deleted INTEGER DEFAULT 0
        );

        -- License management
        CREATE TABLE IF NOT EXISTS licenses (
          id TEXT PRIMARY KEY,
          license_key TEXT UNIQUE NOT NULL,
          user_id TEXT,
          expiry_date DATETIME NOT NULL,
          last_verified DATETIME DEFAULT CURRENT_TIMESTAMP,
          grace_period_days INTEGER DEFAULT 7,
          status TEXT CHECK(status IN ('active','expired','trial','cancelled')) DEFAULT 'trial',
          signature TEXT,
          machine_id TEXT,
          max_companies INTEGER DEFAULT 5,
          features_json TEXT,
          last_modified DATETIME DEFAULT CURRENT_TIMESTAMP,
          is_synced INTEGER DEFAULT 0,
          is_deleted INTEGER DEFAULT 0,
          FOREIGN KEY (user_id) REFERENCES users(id)
        );

        -- Global sync log
        CREATE TABLE IF NOT EXISTS sync_log (
          id TEXT PRIMARY KEY,
          user_id TEXT,
          company_id TEXT,
          sync_timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
          table_name TEXT,
          records_uploaded INTEGER DEFAULT 0,
          records_downloaded INTEGER DEFAULT 0,
          status TEXT CHECK(status IN ('success','partial','failed')),
          error_message TEXT,
          last_modified DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (user_id) REFERENCES users(id)
        );

        -- Initial seed
        INSERT OR IGNORE INTO app_config (key, value) VALUES
          ('install_date', datetime('now')),
          ('last_run_date', datetime('now')),
          ('app_version', '1.0.0');
      `);

      db.prepare('INSERT INTO _migrations (name) VALUES (?)').run('001_initial');
    })();
  }
}
