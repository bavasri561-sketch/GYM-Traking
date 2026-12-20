import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { DEFAULT_EQUIPMENT, initializeEquipmentInventory, EQUIPMENT_MIGRATION } from '../config/equipmentInventory.js';
import { summarizeEquipment, validateEquipment } from '../services/equipmentInventory.js';

function legacyDatabase() {
  const db = new DatabaseSync(':memory:');
  db.exec(`CREATE TABLE equipment (
    id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, category TEXT NOT NULL, asset_code TEXT NOT NULL UNIQUE,
    status TEXT NOT NULL DEFAULT 'operational', location TEXT, last_service_date TEXT, next_service_date TEXT, notes TEXT
  ); CREATE TABLE app_migrations (name TEXT PRIMARY KEY);`);
  const query = async (sql, params=[]) => {
    const statement = db.prepare(sql);
    return /^(SELECT|PRAGMA|SHOW)/i.test(sql.trim()) ? statement.all(...params) : statement.run(...params);
  };
  return { db, query };
}

test('empty legacy database gains 28 starter types (125 units), only once', async () => {
  const {db,query} = legacyDatabase();
  assert.deepEqual(await initializeEquipmentInventory(query,true),{initialized:true,seeded:28});
  const rows = db.prepare('SELECT * FROM equipment').all();
  assert.equal(rows.length,28);
  const summary = summarizeEquipment(rows);
  assert.equal(summary.total,125);
  assert.equal(summary.operational,125);
  assert.equal(summary.sample_records,28);
  const treadmill=rows.find(row=>row.asset_code==='EQ-TM-001');
  assert.equal(treadmill.quantity,4);
  assert.equal(treadmill.is_sample,1);
  assert(db.prepare('SELECT name FROM app_migrations WHERE name=?').get(EQUIPMENT_MIGRATION));
  db.exec("DELETE FROM equipment WHERE asset_code='EQ-TM-001'");
  assert.deepEqual(await initializeEquipmentInventory(query,true),{initialized:false,seeded:0});
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM equipment').get().n,27);
  db.exec('DELETE FROM equipment');
  await initializeEquipmentInventory(query,true);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM equipment').get().n,0);
  db.close();
});

test('legacy nonempty inventory is preserved with quantity 1, never mixed with samples', async () => {
  const {db,query}=legacyDatabase();
  db.exec("INSERT INTO equipment(name,category,asset_code,status,location) VALUES ('Existing','Strength','REAL-01','maintenance','Room A')");
  assert.deepEqual(await initializeEquipmentInventory(query,true),{initialized:true,seeded:0});
  const rows=db.prepare('SELECT * FROM equipment').all();
  assert.equal(rows.length,1);assert.equal(rows[0].quantity,1);assert.equal(rows[0].is_sample,0);
  assert.equal(rows[0].asset_code,'REAL-01');assert.equal(rows[0].status,'maintenance');
  db.close();
});

const base={name:'Bench',category:'Strength',asset_code:' test-001 ',quantity:3,status:'operational',location:'Zone A',notes:''};
test('valid quantity, format and dates are normalized; invalid values rejected',()=>{
  const record=validateEquipment({...base,quantity:'12',last_service_date:'2026-12-01',next_service_date:'2027-01-01'});
  assert.equal(record.quantity,12);assert.equal(record.asset_code,'TEST-001');assert.equal(record.is_sample,0);
  assert.equal(validateEquipment({...base,quantity:0}).quantity,0);
  for(const value of [-1,1.5,'abc','',null,true,100001]) assert.throws(()=>validateEquipment({...base,quantity:value}),/Quantity/);
  assert.throws(()=>validateEquipment({...base,status:'broken'}),/status/);
  assert.throws(()=>validateEquipment({...base,last_service_date:'2026-02-30'}),/calendar dates/);
  assert.throws(()=>validateEquipment({...base,last_service_date:'2026-12-02',next_service_date:'2026-12-01'}),/earlier/);
  assert.equal(validateEquipment({name:'Legacy',category:'Strength',asset_code:'OLD'}).quantity,1);
});


test('sample badge is retained until explicit confirmation; totals sum units not records',()=>{
  const sample={...base,quantity:4,is_sample:1};
  assert.equal(validateEquipment({...base},sample).is_sample,1);
  assert.equal(validateEquipment({...base,confirm_stock:true},sample).is_sample,0);
  const summary=summarizeEquipment([
    {...base,quantity:4,is_sample:1},
    {...base,name:'bench',quantity:2,status:'maintenance',is_sample:0},
    {...base,name:'Bike',quantity:1,status:'out_of_service',is_sample:0}
  ]);
  assert.equal(summary.total,7);assert.equal(summary.types,2);
  assert.equal(summary.operational,4);assert.equal(summary.maintenance,2);assert.equal(summary.out_of_service,1);assert.equal(summary.sample_units,4);
});
