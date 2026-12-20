import test from 'node:test';
import assert from 'node:assert/strict';
import { parseTrainerId, validateTrainerProfile } from '../services/trainerManagement.js';

const valid = {
  status: 'active', specialties: [' Strength ', 'Cardio', 'strength'],
  experience_years: 0, rating: 0, max_clients: 30, bio: ' Coaching profile '
};
test('normalizes specialties and preserves zero experience / unrated rating', () => {
  assert.deepEqual(validateTrainerProfile(valid), {
    status: 'active', specialties: ['Strength', 'Cardio'],
    experience_years: 0, rating: 0, max_clients: 30, bio: 'Coaching profile'
  });
  assert.deepEqual(validateTrainerProfile({ ...valid, specialties: 'Strength, Cardio' }).specialties, ['Strength', 'Cardio']);
});
test('rejects invalid profile fields before database writes', () => {
  for (const patch of [
    { status: 'admin' }, { experience_years: -1 }, { experience_years: 1.5 },
    { experience_years: '' }, { rating: 5.1 }, { rating: null }, { rating: true },
    { max_clients: 0 }, { max_clients: 2.5 }, { max_clients: 1001 },
    { specialties: {} }, { specialties: [1] }, { bio: 'a'.repeat(3001) }
  ]) assert.throws(() => validateTrainerProfile({ ...valid, ...patch }));
});
test('accepts only positive safe integer trainer identifiers', () => {
  assert.equal(parseTrainerId('12'), 12);
  for (const value of ['0', '-1', 'abc', '1.5', '1e3', '9007199254740992']) assert.equal(parseTrainerId(value), null);
});
