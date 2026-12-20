export const APPOINTMENT_STATUSES = ['scheduled', 'completed', 'cancelled'];

export function positiveId(value) {
  if (!/^\d+$/.test(String(value))) return null;
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function calendarDate(value) {
  // Stored dates represent a gym-local calendar day, not a UTC instant.
  if (value instanceof Date && Number.isFinite(value.getTime())) {
    return [String(value.getFullYear()).padStart(4, '0'), String(value.getMonth() + 1).padStart(2, '0'), String(value.getDate()).padStart(2, '0')].join('-');
  }
  return typeof value === 'string' ? value.slice(0, 10) : '';
}

export function validateAppointment(body = {}, existing = null) {
  const memberId = positiveId(existing ? existing.member_id : body.member_id);
  if (!memberId) throw new Error('Select a valid member.');
  const date = body.appointment_date ?? calendarDate(existing?.appointment_date);
  const time = body.appointment_time ?? existing?.appointment_time;
  const duration = body.duration_minutes ?? existing?.duration_minutes ?? 60;
  const purpose = body.purpose ?? existing?.purpose ?? '';
  const notes = body.notes ?? existing?.notes ?? '';
  const status = existing ? (body.status ?? existing.status) : 'scheduled';

  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new Error('Enter a valid appointment date.');
  }
  const parsed = new Date(date + 'T00:00:00Z');
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) {
    throw new Error('Enter a valid appointment date.');
  }
  if (typeof time !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(time)) {
    throw new Error('Enter a valid appointment time.');
  }
  const minutes = Number(duration);
  if ((typeof duration !== 'number' && typeof duration !== 'string') ||
      !Number.isInteger(minutes) || minutes < 15 || minutes > 480) {
    throw new Error('Duration must be a whole number from 15 to 480 minutes.');
  }
  if (typeof purpose !== 'string' || purpose.trim().length > 150) {
    throw new Error('Purpose must be text of up to 150 characters.');
  }
  if (typeof notes !== 'string' || notes.length > 3000) throw new Error('Notes must be text of up to 3,000 characters.');
  if (!APPOINTMENT_STATUSES.includes(status)) throw new Error('Invalid appointment status.');
  if (existing && body.member_id != null && positiveId(body.member_id) !== memberId) {
    throw new Error('An existing appointment cannot be moved to another member.');
  }
  return {
    member_id: memberId,
    appointment_date: date,
    appointment_time: time.slice(0, 5),
    duration_minutes: minutes,
    purpose: purpose.trim() || 'Personal Training Session',
    status,
    notes: notes.trim()
  };
}

export function memberAppointmentDetails(row) {
  return {
    id: row.id,
    trainer_id: row.trainer_id,
    trainer_name: row.trainer_name || 'Trainer',
    appointment_date: calendarDate(row.appointment_date),
    appointment_time: String(row.appointment_time || '').slice(0, 5),
    duration_minutes: row.duration_minutes,
    purpose: row.purpose || 'Personal Training Session',
    status: row.status
  };
}
