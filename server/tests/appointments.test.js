import test from 'node:test';
import assert from 'node:assert/strict';
import { validateAppointment, memberAppointmentDetails, positiveId } from '../services/appointments.js';
const form = { member_id: '2', appointment_date: '2026-12-25', appointment_time: '09:30', duration_minutes: '60', purpose: 'Strength session', notes: 'Private' };
test('valid appointment normalizes input and starts scheduled', () => {
  const result = validateAppointment({ ...form, status: 'completed' });
  assert.deepEqual(result, { ...form, member_id: 2, duration_minutes: 60, status: 'scheduled' });
});
test('rejects invalid dates, times, durations and member identifiers', () => {
  for (const patch of [
    { member_id: -2 }, { member_id: 'abc' }, { appointment_date: '2026-02-30' },
    { appointment_date: '2026-12-25T09:30:00' }, { appointment_time: '24:00' },
    { duration_minutes: 0 }, { duration_minutes: 481 }, { duration_minutes: 45.5 },
    { purpose: 'x'.repeat(151) }, { notes: 'x'.repeat(3001) }
  ]) assert.throws(() => validateAppointment({ ...form, ...patch }));
  assert.equal(positiveId('1e2'), null);
});
test('status-only update preserves all appointment details and member', () => {
  const existing = validateAppointment(form);
  assert.deepEqual(validateAppointment({ status: 'cancelled' }, existing), { ...existing, status: 'cancelled' });
  assert.throws(() => validateAppointment({ member_id: 99 }, existing));
  assert.throws(() => validateAppointment({ status: 'invalid' }, existing));
});
test('member-facing response excludes private trainer notes and internal member details', () => {
  const row = memberAppointmentDetails({ ...validateAppointment(form), id: 7, trainer_id: 9, trainer_name: 'QA Trainer' });
  assert.equal(row.purpose, form.purpose);
  assert.equal(row.trainer_name, 'QA Trainer');
  assert.equal(row.appointment_date, '2026-12-25');
  assert(!('notes' in row));
  assert(!('member_id' in row));
});
