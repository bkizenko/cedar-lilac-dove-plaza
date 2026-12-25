import test from 'node:test';
import assert from 'node:assert/strict';
import { HOSTILITY } from '../src/game/societyRelations.ts';
import { traceInterruption } from './defense-interruption.mjs';

test('the second alarm observer chains callbacks and records only real damage between the selected teams', (t) => {
  const original = HOSTILITY.seen;
  t.after(() => {
    if (original) HOSTILITY.seen = original;
    else delete HOSTILITY.seen;
  });
  const pairs = [],
    deliveries = [],
    events = [];
  HOSTILITY.seen = (a, b) => pairs.push([a, b]);
  const host = { id: 1, team: 0, hp: 20 },
    visitor = { id: 2, team: 1, hp: 12, visit: { phase: 'return' } };
  const g = Object.create({
    applyCombatDamage(side, target, damage) {
      assert.equal(this, g);
      return (target.hp -= damage);
    },
  });
  g.state = { units: [host, visitor], buildings: [], time: 17 };
  g.isFoe = () => true;
  g.onProductionDelivery = (d) => deliveries.push(d.projectId);
  const delivery = g.onProductionDelivery,
    seen = HOSTILITY.seen;
  const trace = traceInterruption(g, (e) => events.push(e), 2, 45);
  try {
    trace.observe();
    trace.observe();
    HOSTILITY.seen(3, 1);
    HOSTILITY.seen(1, 0);
    g.applyCombatDamage(3, visitor, 2, 3);
    g.applyCombatDamage(0, visitor, 0, 1);
    assert.equal(g.applyCombatDamage(0, visitor, 3, 1), 7);
    g.onProductionDelivery({ projectId: 44 });
    g.onProductionDelivery({ projectId: 45 });
  } finally {
    trace.finish();
  }
  assert.deepEqual(
    events.map((e) => e.event),
    ['visitor', 'batch', 'hostility', 'hit', 'batch-delivered'],
  );
  assert.equal(events[3].before.hp, 10);
  assert.equal(events[3].source.id, 1);
  assert.deepEqual(pairs, [
    [3, 1],
    [1, 0],
  ]);
  assert.deepEqual(deliveries, [44, 45]);
  assert.equal(HOSTILITY.seen, seen);
  assert.equal(g.onProductionDelivery, delivery);
  assert.equal(Object.hasOwn(g, 'applyCombatDamage'), false);
});
