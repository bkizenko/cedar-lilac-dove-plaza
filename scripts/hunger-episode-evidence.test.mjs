import assert from 'node:assert/strict';
import test from 'node:test';
import {summarizeHungerTrace} from './hunger-episode-evidence.mjs';

const header = {seed: 2012, start: 0, Y: 600, pop: 3};
const hand = (id, hunger, independent = false) => ({id, hunger, independent, order: 'gather', job: 'food'});
const frame = (time, fields = {}) => ({
  time, pop: 3, ready: 20, food: 60, meals: {mouths: 2, exposed: 0, max: 0, awayMax: 0},
  hands: [hand(1, 0), hand(2, 0, true)], fatal: [], ...fields,
});
const lines = (...rows) => [header, ...rows].map(row => JSON.stringify(row));

test('empty ready stock and hunger away from the village are independent observations', async () => {
  const result = await summarizeHungerTrace(lines(
    frame(10, {ready: 0, meals: {mouths: 2, exposed: 0, max: 0, awayMax: 50}, hands: [hand(1, 0), hand(2, 50, true)]}),
    frame(20),
    {end: 20.001, pop: 3},
  ));
  assert.equal(result.finalStrictReloadObserved, true);
  assert.equal(result.lowestReadyFood.readyFood, 0);
  assert.equal(result.windows.emptyReadyFood[0].first.time, 10);
  assert.equal(result.windows.emptyReadyFood[0].nextSample.time, 20);
  assert.equal(result.windows.awayHunger[0].samples, 1);
  assert.deepEqual(result.windows.villageHunger, []);
  assert.equal(result.firstRisingVillageAdults, null);
});

test('links rising hunger only across the same locally fed adult and keeps unfinished exposure open', async () => {
  const result = await summarizeHungerTrace(lines(
    frame(10, {hands: [hand(1, 10), hand(2, 15, true)]}),
    frame(20, {hands: [hand(1, 10), hand(2, 25)]}),
    frame(30, {meals: {mouths: 3, exposed: 1, max: 45, awayMax: 0}, hands: [hand(1, 12), hand(2, 25)]}),
  ));
  assert.equal(result.finalStrictReloadObserved, false);
  assert.deepEqual(result.firstRisingVillageAdults.actors.map(actor => actor.id), [1]);
  assert.equal(result.firstRisingVillageAdults.from, 20);
  assert.equal(result.windows.villageHunger[0].before.time, 20);
  assert.equal(result.windows.villageHunger[0].nextSample, null);
});

test('keeps fatal events separate from inferred deaths and rejects mixed or incomplete-shaped input', async () => {
  const event = {cause: 'hunger', count: 1, at: 9.5};
  const result = await summarizeHungerTrace(lines(
    frame(10, {fatal: [event]}),
    frame(20, {fatal: [{...event, count: 2}], deaths: {wildlife: 3}}),
  ));
  assert.deepEqual(result.recordedFatalEvents, [{...event, count: 2}]);
  assert.deepEqual(result.inferredDeaths, {wildlife: 3});
  await assert.rejects(summarizeHungerTrace(lines(frame(10), frame(5))), /one ordered trace segment/);
  await assert.rejects(summarizeHungerTrace(lines(frame(10, {meals: undefined}))), /HUNGER_DETAILS=1/);
  await assert.rejects(summarizeHungerTrace(lines(frame(10), {end: 20, pop: 3})), /disagrees/);
});
