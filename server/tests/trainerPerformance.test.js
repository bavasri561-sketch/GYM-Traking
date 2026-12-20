import test from 'node:test';
import assert from 'node:assert/strict';
import { aggregateTrainerPerformance, dateKey, performanceRange } from '../services/trainerPerformance.js';

const now = new Date('2026-12-18T12:00:00Z');
const plans = [
  { id: 1, member_id: 10, member_name: 'Alex', created_at: '2026-11-19 00:00:00' },
  { id: 2, member_id: 10, member_name: 'Alex', created_at: '2026-12-09 00:00:00' },
  { id: 3, member_id: 20, member_name: 'Sam', created_at: '2025-01-01' }
];
const session = (id, plan_id, member_id, date, percent, status = 'completed', total_volume = 100) => ({
  id, plan_id, member_id, member_name: member_id === 10 ? 'Alex' : 'Sam',
  plan_name: 'Training plan', started_at: date + ' 10:00:00', completed_at: status === 'completed' ? date + 'T10:30:00Z' : null,
  status, completion_percent: percent, total_volume, duration_seconds: 1800
});
const sessions = [
  session(1, 1, 10, '2026-11-19', 40),
  session(2, 2, 10, '2026-12-18', 100, 'completed', 200),
  session(3, 3, 20, '2026-12-17', 0, 'active'),
  session(4, 3, 20, '2026-11-18', 80, 'completed', 300), // outside 30 days
  session(5, 1, 20, '2026-12-18', 100), // mismatched member excluded
  session(6, 999, 10, '2026-12-18', 100), // foreign plan excluded
  session(7, 1, 10, '2026-12-19', 100) // future completion excluded
];
const appointments = [
  { id: 1, member_id: 10, member_name: 'Alex', appointment_date: '2026-11-19', status: 'completed' },
  { id: 2, member_id: 20, member_name: 'Sam', appointment_date: '2026-12-18', status: 'scheduled' },
  { id: 3, member_id: 20, member_name: 'Sam', appointment_date: '2026-12-17', status: 'cancelled' },
  { id: 4, member_id: 30, member_name: 'Appointment only', appointment_date: '2026-12-12', status: 'completed' },
  { id: 5, member_id: 10, member_name: 'Alex', appointment_date: '2026-12-19', status: 'scheduled' },
  { id: 6, member_id: 10, member_name: 'Alex', appointment_date: '2026-11-18', status: 'completed' }
];

test('inclusive reporting dates, validated period and stored date formats', () => {
  assert.deepEqual(performanceRange('30', now), { period: '30', start: '2026-11-19', end: '2026-12-18' });
  assert.equal(performanceRange('all', now).start, null);
  assert.throws(() => performanceRange('bogus', now), /Choose a period/);
  assert.equal(dateKey('2026-02-30'), null);
  assert.equal(dateKey('2026-12-18 12:00:00'), '2026-12-18');
  assert.equal(dateKey(new Date('2026-12-18T01:00:00Z')), '2026-12-18');
});

test('filters activity, keeps all-time plan totals, and excludes invalid plan/member links', () => {
  const result = aggregateTrainerPerformance({ plans, sessions, appointments, period: '30', now });
  assert.deepEqual(result.summary, {
    assigned_members: 2, plans_created: 3, plans_created_in_period: 2,
    completed_sessions: 2, active_sessions: 1, active_members: 1, avg_completion: 70,
    total_volume: 300, avg_duration_minutes: 30, total_appointments: 4,
    completed_appointments: 2, upcoming_appointments: 2, appointment_completion: 50
  });
  assert.deepEqual(result.monthly, [
    { month: '2026-11', sessions: 1, appointments: 1 },
    { month: '2026-12', sessions: 1, appointments: 1 }
  ]);
  assert.deepEqual(result.recentSessions.map(row => row.id), [2, 1]);
  assert.equal(result.members.find(row => row.member_id === 10).avg_completion, 70);
  assert.equal(result.members.find(row => row.member_id === 20).avg_completion, null);
  assert.equal(result.members.find(row => row.member_id === 30).plans_created, 0);
  assert.equal(result.members.find(row => row.member_id === 30).completed_appointments, 1);
  assert.deepEqual(result.appointmentStatus.map(item => item.count), [2, 1, 1, 0]);
});

test('all-time totals include older records but monthly series is limited to 12 months', () => {
  const result = aggregateTrainerPerformance({ plans, sessions, appointments, period: 'all', now });
  assert.equal(result.summary.completed_sessions, 3);
  assert.equal(result.summary.total_volume, 600);
  assert.equal(result.summary.avg_completion, 73);
  assert.equal(result.summary.total_appointments, 5);
  assert.equal(result.monthly.length, 12);
  assert.equal(result.monthly[0].month, '2026-01');
  assert.equal(result.monthly[11].month, '2026-12');
  assert.equal(result.monthly[0].sessions, 0);
  assert.equal(result.recentSessions.length, 3);
});

test('empty metrics use null rates rather than fabricated success/failure percentages', () => {
  const result = aggregateTrainerPerformance({ period: '90', now });
  assert.equal(result.summary.assigned_members, 0);
  assert.equal(result.summary.completed_sessions, 0);
  assert.equal(result.summary.avg_completion, null);
  assert.equal(result.summary.appointment_completion, null);
  assert.equal(result.summary.avg_duration_minutes, null);
  assert.equal(result.members.length, 0);
  assert.equal(result.recentSessions.length, 0);
  assert(result.monthly.every(row => !row.sessions && !row.appointments));
});

test('recent session list is sorted chronologically and capped at 12', () => {
  const many = Array.from({length: 20}, (_, index) => session(index + 1, 1, 10, '2026-12-18', index));
  const result = aggregateTrainerPerformance({ plans, sessions: many, period: 'all', now });
  assert.equal(result.summary.completed_sessions, 20);
  assert.equal(result.recentSessions.length, 12);
  assert.deepEqual(result.recentSessions.map(row => row.id), Array.from({length: 12}, (_, index) => 20 - index));
});
