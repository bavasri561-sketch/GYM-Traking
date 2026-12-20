// Keep editing values separate from the saved directory and its statistics.
export const TRAINER_STATUSES = { active: 'Active', suspended: 'Suspended' };
export const DEFAULT_CAPACITY = 30;

export function parseSpecialties(value) {
  let list = value;
  if (typeof list === 'string') {
    try { list = JSON.parse(list); } catch { list = value.split(','); }
    if (typeof list === 'string') list = list.split(',');
  }
  if (!Array.isArray(list)) return [];
  const seen = new Set();
  return list.filter(item => typeof item === 'string').map(item => item.trim()).filter(item => {
    const key = item.toLowerCase();
    if (!item || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function validNumber(value, fallback, min, max, integer = false) {
  if (value == null || value === '') return fallback;
  const number = Number(value);
  return Number.isFinite(number) && number >= min && number <= max &&
    (!integer || Number.isInteger(number)) ? number : fallback;
}

export function normalizeTrainer(row) {
  return {
    ...row,
    specialties: parseSpecialties(row.specialties),
    experience_years: validNumber(row.experience_years, null, 0, 80, true),
    rating: validNumber(row.rating, null, 0, 5),
    max_clients: validNumber(row.max_clients, DEFAULT_CAPACITY, 1, 1000, true),
    assigned_members: validNumber(row.assigned_members, 0, 0, Number.MAX_SAFE_INTEGER, true),
    bio: typeof row.bio === 'string' ? row.bio : ''
  };
}

export function trainerStats(rows) {
  const rated = rows.filter(row => row.rating != null && row.rating > 0);
  return {
    total: rows.length,
    active: rows.filter(row => row.status === 'active').length,
    suspended: rows.filter(row => row.status === 'suspended').length,
    assignments: rows.reduce((sum, row) => sum + row.assigned_members, 0),
    averageRating: rated.length ? rated.reduce((sum, row) => sum + row.rating, 0) / rated.length : null,
    rated: rated.length
  };
}

export function filterTrainers(rows, { query = '', status = 'all', capacity = 'all', sort = 'name' } = {}) {
  const terms = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  return rows.filter(row => {
    const searchable = [row.name, row.email, row.phone, ...row.specialties].filter(Boolean).join(' ').toLowerCase();
    const isFull = row.assigned_members >= row.max_clients;
    return (status === 'all' || row.status === status) &&
      (capacity === 'all' || (capacity === 'available' ? !isFull : isFull)) &&
      terms.every(term => searchable.includes(term));
  }).sort((a, b) => {
    if (sort === 'workload') return b.assigned_members - a.assigned_members || String(a.name).localeCompare(String(b.name));
    if (sort === 'rating') return (b.rating || 0) - (a.rating || 0) || String(a.name).localeCompare(String(b.name));
    return String(a.name).localeCompare(String(b.name));
  });
}

export function trainerDraft(row) {
  return {
    status: row.status,
    specialties: row.specialties.join(', '),
    experience_years: row.experience_years ?? 0,
    rating: row.rating ?? 0,
    max_clients: row.max_clients,
    bio: row.bio
  };
}

export function buildTrainerPayload(draft) {
  const experience = validNumber(draft.experience_years, null, 0, 80, true);
  const rating = validNumber(draft.rating, null, 0, 5);
  const capacity = validNumber(draft.max_clients, null, 1, 1000, true);
  if (!Object.hasOwn(TRAINER_STATUSES, draft.status)) throw new Error('Choose Active or Suspended.');
  if (experience == null) throw new Error('Experience must be a whole number between 0 and 80.');
  if (rating == null) throw new Error('Rating must be between 0 and 5.');
  if (capacity == null) throw new Error('Maximum clients must be a whole number between 1 and 1,000.');
  const specialties = parseSpecialties(draft.specialties);
  if (specialties.length > 25 || specialties.some(item => item.length > 80)) throw new Error('Enter up to 25 specialties, each at most 80 characters.');
  const bio = draft.bio.trim();
  if (bio.length > 3000) throw new Error('Trainer bio cannot exceed 3,000 characters.');
  return { status: draft.status, specialties, experience_years: experience, rating, max_clients: capacity, bio };
}
