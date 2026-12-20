export const EQUIPMENT_CATEGORIES = ['Strength', 'Cardio', 'Free Weights', 'Machines', 'Functional', 'Accessories'];
export const EQUIPMENT_STATUS_LABELS = { operational: 'Operational', maintenance: 'Maintenance', out_of_service: 'Out of Service' };

export function equipmentQuantity(row) {
  const number = Number(row?.quantity ?? 1);
  return Number.isSafeInteger(number) && number >= 0 ? number : 0;
}
export function inventoryStats(rows) {
  const stats = { records: rows.length, types: 0, total: 0, operational: 0, maintenance: 0, out_of_service: 0, other: 0, sample_records: 0, sample_units: 0 };
  const names = new Set();
  for (const row of rows) {
    const units = equipmentQuantity(row);
    names.add(String(row.name || '').trim().toLowerCase());
    stats.total += units;
    stats[Object.hasOwn(EQUIPMENT_STATUS_LABELS, row.status) ? row.status : 'other'] += units;
    if (Number(row.is_sample) === 1) { stats.sample_records++; stats.sample_units += units; }
  }
  stats.types = names.size;
  return stats;
}

const normalize = value => String(value ?? '').trim().toLowerCase();
export function filterEquipment(rows, { query = '', status = 'all', category = 'all', sort = 'name' } = {}) {
  const terms = normalize(query).split(/\s+/).filter(Boolean);
  return rows.filter(row => {
    if (status !== 'all' && row.status !== status) return false;
    if (category !== 'all' && normalize(row.category) !== normalize(category)) return false;
    const searchable = normalize([row.name, row.asset_code, row.category, row.location,
      EQUIPMENT_STATUS_LABELS[row.status] || row.status].filter(Boolean).join(' '));
    return terms.every(term => searchable.includes(term));
  }).sort((a,b) => {
    if (sort === 'quantity-desc') {
      const difference = equipmentQuantity(b) - equipmentQuantity(a);
      if (difference) return difference;
    }
    return String(a.name).localeCompare(String(b.name)) || String(a.asset_code).localeCompare(String(b.asset_code));
  });
}
