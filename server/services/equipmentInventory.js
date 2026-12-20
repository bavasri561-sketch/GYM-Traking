export const EQUIPMENT_STATUSES = ['operational','maintenance','out_of_service'];
const MAX_QUANTITY = 100000;
const text = value => typeof value === 'string' ? value.trim() : '';
function date(value) {
  if (value == null || value === '') return null;
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error('Service dates must be valid calendar dates.');
  const parsed = new Date(value + 'T00:00:00Z');
  if (Number.isNaN(parsed.valueOf()) || parsed.toISOString().slice(0,10) !== value) throw new Error('Service dates must be valid calendar dates.');
  return value;
}
export function validateEquipment(input, previous = null) {
  const name = text(input?.name);
  const category = text(input?.category);
  const asset_code = text(input?.asset_code).toUpperCase();
  const status = input?.status ?? previous?.status ?? 'operational';
  const rawQuantity = input && Object.hasOwn(input, 'quantity') ? input.quantity : (previous?.quantity ?? 1);
  const quantity = (typeof rawQuantity === 'number' || (typeof rawQuantity === 'string' && /^\d+$/.test(rawQuantity.trim()))) ? Number(rawQuantity) : NaN;
  const location = text(input?.location);
  let notes = text(input?.notes);
  if (!name || !category || !asset_code) throw new Error('Name, category and asset code are required.');
  if (name.length > 120 || category.length > 80 || asset_code.length > 50 || location.length > 100 || notes.length > 3000) throw new Error('One or more fields are too long.');
  if (!EQUIPMENT_STATUSES.includes(status)) throw new Error('Select a valid equipment status.');
  if (!Number.isSafeInteger(quantity) || quantity < 0 || quantity > MAX_QUANTITY) throw new Error('Quantity must be a whole number from 0 to 100,000.');
  const last_service_date = date(input?.last_service_date);
  const next_service_date = date(input?.next_service_date);
  if (last_service_date && next_service_date && next_service_date < last_service_date) throw new Error('Next service cannot be earlier than last service.');
  // Only explicit confirmation clears the starter label; creating a real record
  // cannot set it to sample through the API.
  if (input?.confirm_stock != null && typeof input.confirm_stock !== 'boolean') throw new Error('Invalid stock confirmation.');
  const is_sample = previous && Number(previous.is_sample) === 1 && input?.confirm_stock !== true ? 1 : 0;
  if (previous && Number(previous.is_sample) === 1 && input?.confirm_stock === true && notes === 'Starter inventory: verify actual stock, condition and location.') notes = '';
  return {name,category,asset_code,quantity,status,location,last_service_date,next_service_date,notes:notes || '',is_sample};
}

export function summarizeEquipment(rows) {
  const summary = { records: rows.length, types: 0, total: 0, operational: 0, maintenance: 0, out_of_service: 0, other: 0, sample_records: 0, sample_units: 0 };
  const names = new Set();
  for (const row of rows) {
    const quantity = Number(row.quantity ?? 1);
    const units = Number.isSafeInteger(quantity) && quantity >= 0 ? quantity : 0;
    names.add(String(row.name || '').trim().toLowerCase());
    summary.total += units;
    summary[EQUIPMENT_STATUSES.includes(row.status) ? row.status : 'other'] += units;
    if (Number(row.is_sample) === 1) { summary.sample_records++; summary.sample_units += units; }
  }
  summary.types = names.size;
  return summary;
}
