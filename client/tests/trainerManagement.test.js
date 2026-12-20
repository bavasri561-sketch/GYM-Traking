import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeTrainer, trainerStats, filterTrainers, trainerDraft, buildTrainerPayload } from '../src/data/trainerManagementUtils.js';

const rows = [
  normalizeTrainer({ id: 1, name: 'A Trainer', email: 'a@example.invalid', phone: '12345', status: 'active', specialties: '["Strength"]', assigned_members: 2, max_clients: 2, rating: 4.5, experience_years: 0 }),
  normalizeTrainer({ id: 2, name: 'B Trainer', status: 'suspended', specialties: 'Cardio, Flexibility', assigned_members: 1, max_clients: 5, rating: 0 }),
  normalizeTrainer({ id: 3, name: 'C Trainer', status: 'active', specialties: '{"unexpected":true}', assigned_members: 0 })
];

test('saved directory statistics exclude unrated and missing profiles', () => {
  assert.deepEqual(trainerStats(rows), { total: 3, active: 2, suspended: 1, assignments: 3, averageRating: 4.5, rated: 1 });
  assert.equal(rows[0].experience_years, 0);
  assert.deepEqual(rows[2].specialties, []);
});
test('search, filters and sorting are combined consistently', () => {
  assert.deepEqual(filterTrainers(rows, { query: '12345', capacity: 'full' }).map(x => x.id), [1]);
  assert.deepEqual(filterTrainers(rows, { query: 'Cardio', status: 'suspended', capacity: 'available' }).map(x => x.id), [2]);
  assert.deepEqual(filterTrainers(rows, { query: 'Cardio', status: 'active' }), []);
  assert.deepEqual(filterTrainers([...rows].reverse(), { sort: 'workload' }).map(x => x.id), [1, 2, 3]);
});
test('comma-separated draft is retained until validated and submitted', () => {
  const draft = trainerDraft(rows[0]);
  draft.specialties = 'Strength, Cardio, ';
  draft.rating = '0';
  const payload = buildTrainerPayload(draft);
  assert.deepEqual(payload.specialties, ['Strength', 'Cardio']);
  assert.equal(payload.experience_years, 0);
  assert.equal(payload.rating, 0);
  assert.equal(draft.specialties, 'Strength, Cardio, ');
  assert.throws(() => buildTrainerPayload({ ...draft, max_clients: '' }));
});
