import test from 'node:test';
import assert from 'node:assert/strict';
import { gymDateTime, appointmentSummary, selectAppointments, formatAppointmentDate, formatAppointmentTime } from '../src/data/memberAppointmentsUtils.js';
const now = '2026-12-19T14:00';
const rows = [
  { id: 1, appointment_date: '2026-12-20', appointment_time: '09:00', status: 'scheduled' },
  { id: 2, appointment_date: '2026-12-19', appointment_time: '15:00', status: 'scheduled' },
  { id: 3, appointment_date: '2026-12-19', appointment_time: '13:00', status: 'scheduled' },
  { id: 4, appointment_date: '2026-12-18', appointment_time: '08:00', status: 'completed' },
  { id: 5, appointment_date: '2026-12-21', appointment_time: '08:00', status: 'cancelled' },
];
test('Sri Lanka timezone correctly handles local midnight', () => {
  assert.equal(gymDateTime(new Date('2026-12-19T19:00:00Z')), '2026-12-20T00:30');
});
test('dashboard shows earliest upcoming sessions first, followed by recent history', () => {
  assert.deepEqual(selectAppointments(rows, 'all', now).map(x => x.id), [2, 1, 5, 3, 4]);
  assert.deepEqual(selectAppointments(rows, 'upcoming', now).map(x => x.id), [2, 1]);
  assert.deepEqual(selectAppointments(rows, 'cancelled', now).map(x => x.id), [5]);
  assert.deepEqual(appointmentSummary(rows, now), { upcoming: 2, scheduled: 3, completed: 1, cancelled: 1 });
});
test('date and time are displayed without UTC day shifts', () => {
  assert.equal(formatAppointmentDate('2026-12-25'), 'Fri, 25 Dec 2026');
  assert.equal(formatAppointmentTime('00:15'), '12:15 AM');
  assert.equal(formatAppointmentTime('15:30'), '3:30 PM');
});
