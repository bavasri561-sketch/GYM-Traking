// Illustrative starter inventory for an empty gym database, not audited stock.
// One row is a type/batch of equipment sharing a location and condition.
const item = (name, code, category, quantity, location) => ({
  name, asset_code: 'EQ-' + code + '-001', category, quantity, location
});
export const DEFAULT_EQUIPMENT = [
  item('Commercial Treadmill', 'TM', 'Cardio', 4, 'Cardio Zone'),
  item('Stationary Exercise Bike', 'BK', 'Cardio', 3, 'Cardio Zone'),
  item('Elliptical Trainer', 'EL', 'Cardio', 2, 'Cardio Zone'),
  item('Rowing Machine', 'RW', 'Cardio', 2, 'Cardio Zone'),
  item('Stair Climber', 'SC', 'Cardio', 1, 'Cardio Zone'),
  item('Power Rack', 'PR', 'Strength', 2, 'Strength Zone'),
  item('Adjustable Weight Bench', 'WB', 'Strength', 4, 'Strength Zone'),
  item('Flat Bench Press Station', 'BP', 'Strength', 2, 'Strength Zone'),
  item('Smith Machine', 'SM', 'Machines', 1, 'Machine Zone'),
  item('Leg Press Machine', 'LP', 'Machines', 1, 'Machine Zone'),
  item('Lat Pulldown Machine', 'LD', 'Machines', 2, 'Machine Zone'),
  item('Seated Cable Row Machine', 'CR', 'Machines', 1, 'Machine Zone'),
  item('Cable Crossover Machine', 'CC', 'Machines', 1, 'Machine Zone'),
  item('Leg Extension Machine', 'LE', 'Machines', 1, 'Machine Zone'),
  item('Leg Curl Machine', 'LC', 'Machines', 1, 'Machine Zone'),
  item('Chest Press Machine', 'CP', 'Machines', 1, 'Machine Zone'),
  item('Shoulder Press Machine', 'SP', 'Machines', 1, 'Machine Zone'),
  item('Dumbbell (Individual)', 'DB', 'Free Weights', 20, 'Free Weights Zone'),
  item('Olympic Barbell', 'BB', 'Free Weights', 5, 'Free Weights Zone'),
  item('Olympic Weight Plate', 'WP', 'Free Weights', 24, 'Free Weights Zone'),
  item('Kettlebell', 'KB', 'Free Weights', 8, 'Free Weights Zone'),
  item('EZ Curl Bar', 'EZ', 'Free Weights', 2, 'Free Weights Zone'),
  item('Resistance Band', 'RB', 'Functional', 10, 'Functional Zone'),
  item('Medicine Ball', 'MB', 'Functional', 4, 'Functional Zone'),
  item('Battle Rope', 'BR', 'Functional', 2, 'Functional Zone'),
  item('Plyometric Box', 'PX', 'Functional', 2, 'Functional Zone'),
  item('Exercise Mat', 'EM', 'Accessories', 12, 'Stretching Zone'),
  item('Foam Roller', 'FR', 'Accessories', 6, 'Stretching Zone')
];

export const EQUIPMENT_MIGRATION = 'equipment_inventory_quantity_v1';

export async function initializeEquipmentInventory(dbQuery, sqlite) {
  // ALTER only missing columns so existing installations retain their records.
  const columns = await dbQuery(sqlite ? 'PRAGMA table_info(equipment)' : 'SHOW COLUMNS FROM equipment');
  const names = new Set(columns.map(column => String(sqlite ? column.name : column.Field).toLowerCase()));
  if (!names.has('quantity')) await dbQuery('ALTER TABLE equipment ADD COLUMN quantity INT NOT NULL DEFAULT 1');
  if (!names.has('is_sample')) await dbQuery('ALTER TABLE equipment ADD COLUMN is_sample INT NOT NULL DEFAULT 0');

  const migrated = await dbQuery('SELECT name FROM app_migrations WHERE name = ?', [EQUIPMENT_MIGRATION]);
  if (migrated.length) return { initialized: false, seeded: 0 };
  const existing = await dbQuery('SELECT COUNT(*) AS count FROM equipment');
  let seeded = 0;
  // Never mix starter quantities into a real, nonempty inventory.
  if (Number(existing[0]?.count || 0) === 0) {
    const placeholders = DEFAULT_EQUIPMENT.map(() => "(?,?,?,?,?, 'operational', 1, ?)").join(', ');
    const params = DEFAULT_EQUIPMENT.flatMap(row => [row.name, row.category, row.asset_code, row.quantity, row.location, 'Starter inventory: verify actual stock, condition and location.']);
    await dbQuery(
      'INSERT INTO equipment (name,category,asset_code,quantity,location,status,is_sample,notes) VALUES ' + placeholders,
      params
    );
    seeded = DEFAULT_EQUIPMENT.length;
  }
  await dbQuery('INSERT INTO app_migrations (name) VALUES (?)', [EQUIPMENT_MIGRATION]);
  return { initialized: true, seeded };
}
