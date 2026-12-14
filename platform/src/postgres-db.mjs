import { readFileSync } from 'node:fs';
import { AsyncLocalStorage } from 'node:async_hooks';
import pg from 'pg';

// Keep the existing query interface while allowing each transaction to own a
// dedicated connection. Other requests use the pool concurrently.
export async function openPostgresDatabase(connectionString) {
  if (!connectionString) throw new Error('DATABASE_URL is required');
  pg.types.setTypeParser(20, value => Number(value));
  const pool = new pg.Pool({ connectionString, max: 5, connectionTimeoutMillis: 5000 });
  const scope = new AsyncLocalStorage();
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const schema = readFileSync(new URL('./schema.sql', import.meta.url), 'utf8')
      .replace(/^PRAGMA foreign_keys = ON;\s*/i, '');
    await client.query(schema);
    for (const [name, type] of Object.entries({
      vendor_mac: 'TEXT', vendor_address: 'INTEGER', vendor_class_num: 'TEXT', vendor_class_id: 'INTEGER',
      vendor_method: 'INTEGER', vendor_data_class: 'TEXT', vendor_unit: 'TEXT'
    })) await client.query(`ALTER TABLE devices ADD COLUMN IF NOT EXISTS ${name} ${type}`);
    await client.query('CREATE UNIQUE INDEX IF NOT EXISTS devices_vendor_identity ON devices(vendor_device_id) WHERE vendor_device_id IS NOT NULL');
    await client.query('CREATE INDEX IF NOT EXISTS devices_vendor_mac ON devices(vendor_mac)');
    await client.query('ALTER TABLE alerts ADD COLUMN IF NOT EXISTS resolved_at TEXT');
    await client.query("CREATE UNIQUE INDEX IF NOT EXISTS alerts_open_stale_sensor ON alerts(tenant_id,device_id,category) WHERE category='stale_sensor' AND resolved_at IS NULL");
    await client.query(`INSERT INTO alert_acknowledgements (alert_id,user_id,acknowledged_at)
      SELECT id,acknowledged_by,acknowledged_at FROM alerts
      WHERE acknowledged_by IS NOT NULL AND acknowledged_at IS NOT NULL ON CONFLICT DO NOTHING`);
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally { client.release(); }

  // SQLite uses ? parameters; PostgreSQL requires $1, $2, etc.
  const placeholders = sql => { let n = 0; return sql.replace(/\?/g, () => `$${++n}`); };
  const db = {
    backend: 'postgres',
    prepare(sql) {
      const text = placeholders(sql);
      const execute = values => (scope.getStore() || pool).query(text, values);
      return {
        async get(...values) { return (await execute(values)).rows[0]; },
        async all(...values) { return (await execute(values)).rows; },
        async run(...values) { return { changes: (await execute(values)).rowCount }; }
      };
    },
    async transaction(work) {
      const connection = await pool.connect();
      try {
        await connection.query('BEGIN');
        return await scope.run(connection, async () => {
          try { const result = await work(); await connection.query('COMMIT'); return result; }
          catch (error) { await connection.query('ROLLBACK'); throw error; }
        });
      } finally { connection.release(); }
    },
    async close() { await pool.end(); }
  };
  return db;
}
