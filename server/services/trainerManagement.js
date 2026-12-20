// Validation for admin trainer profile updates. Zero experience and zero
// (unrated) ratings are valid; only empty or invalid input is rejected.
function numericField(value, label, minimum, maximum, { integer = false } = {}) {
  if ((typeof value !== 'number' && typeof value !== 'string') || String(value).trim() === '') {
    throw new Error(`${label} is required.`);
  }
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < minimum || parsed > maximum ||
      (integer && !Number.isInteger(parsed))) {
    throw new Error(`${label} must be ${integer ? 'a whole number ' : ''}between ${minimum} and ${maximum}.`);
  }
  return parsed;
}

function normalizeSpecialties(value) {
  let items = value;
  if (typeof value === 'string') {
    try { items = JSON.parse(value); } catch { items = value.split(','); }
    if (typeof items === 'string') items = items.split(',');
  }
  if (!Array.isArray(items) || items.some(item => typeof item !== 'string')) {
    throw new Error('Specialties must be a list of text values.');
  }
  const seen = new Set();
  const cleaned = items.map(item => item.trim()).filter(item => {
    const key = item.toLowerCase();
    if (!item || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  if (cleaned.length > 25 || cleaned.some(item => item.length > 80)) {
    throw new Error('Enter up to 25 specialties, each at most 80 characters.');
  }
  return cleaned;
}

export function validateTrainerProfile(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error('A trainer profile is required.');
  const { status, specialties, experience_years, rating, max_clients, bio } = body;
  if (!['active', 'suspended'].includes(status)) throw new Error('Choose Active or Suspended.');
  if (typeof bio !== 'string' || bio.trim().length > 3000) {
    throw new Error('Trainer bio must be text of up to 3,000 characters.');
  }
  const parsedRating = numericField(rating, 'Rating', 0, 5);
  return {
    status,
    specialties: normalizeSpecialties(specialties),
    experience_years: numericField(experience_years, 'Experience', 0, 80, { integer: true }),
    rating: Math.round(parsedRating * 100) / 100,
    max_clients: numericField(max_clients, 'Maximum clients', 1, 1000, { integer: true }),
    bio: bio.trim()
  };
}

export function parseTrainerId(value) {
  if (!/^\d+$/.test(String(value))) return null;
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}
