import { DatabaseSync } from 'node:sqlite';
import { readFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

export function openDatabase(path = ':memory:') {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec(readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'));
  const columns=new Set(db.prepare('PRAGMA table_info(devices)').all().map(column=>column.name));
  for(const [name,type] of Object.entries({
    vendor_mac:'TEXT',vendor_address:'INTEGER',vendor_class_num:'TEXT',vendor_class_id:'INTEGER',
    vendor_method:'INTEGER',vendor_data_class:'TEXT',vendor_unit:'TEXT'
  })) if(!columns.has(name)) db.exec(`ALTER TABLE devices ADD COLUMN ${name} ${type}`);
  db.exec('CREATE UNIQUE INDEX IF NOT EXISTS devices_vendor_identity ON devices(vendor_device_id) WHERE vendor_device_id IS NOT NULL');
  db.exec('CREATE INDEX IF NOT EXISTS devices_vendor_mac ON devices(vendor_mac)');
  db.transaction = async work => {
    db.exec('BEGIN');
    try { const result = await work(); db.exec('COMMIT'); return result; }
    catch (error) { db.exec('ROLLBACK'); throw error; }
  };
  return db;
}
