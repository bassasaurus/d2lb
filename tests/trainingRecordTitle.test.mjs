import test from 'node:test';
import assert from 'node:assert/strict';
import {trainingRecordTitle} from '../app/lessons/trainingRecordTitle.mjs';

test('training records use the flight sequence instead of the lesson ID', () => {
  assert.equal(trainingRecordTitle({lesson_number: 2, flight_number: 5}), 'Training Record — Flight 5');
  assert.equal(trainingRecordTitle({lesson_number: 99, flight_number: 5}), 'Training Record — Flight 5');
});
test('historical records without a flight number do not expose a database key', () => {
  assert.equal(trainingRecordTitle({id: 789, lesson_number: 3}), 'Training Record');
});
