import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/game/sim.ts';
import { farmWork } from '../src/game/settlement.ts';
import { digStone } from '../src/game/mining.ts';
import { traceDefenseCargo } from './defense-cargo.mjs';

test('quarry records each new increment after extraction, including a short final dig, never old stone', () => {
  const events = [];
  const g = {
    height: () => 100,
    state: { seed: 7 },
    workBoard: { reset() {} },
    onSfx() {},
    observeGatheredLoad: (u, resource, n, id) => events.push([u.team, resource, n, id, u.carry]),
  };
  const u = { team: 1, carry: 4, carryType: 'stone', order: 'gather' };
  const b = { type: 'quarry', id: 54, x: 1, z: 2, excavation: { remaining: 3, dug: 0, quality: 1.5 } };
  digStone(g, u, b);
  digStone(g, u, b);
  digStone(g, u, b);
  assert.deepEqual(events, [
    [1, 'stone', 2, 54, 6],
    [1, 'stone', 1, 54, 7],
  ]);
  assert.equal(b.excavation.remaining, 0);
  assert.equal(u.order, 'return');
});

test('cargo diagnostics follow borrowers after a new call and keep failed unloads separate from actual receipts', () => {
  const u = { id: 1, carry: 4, carryType: 'wood', itemCargo: { bone: 3 } };
  const log = { recent: [], nextSequence: 1 },
    events = [],
    calls = [],
    episodes = [];
  const g = {
    state: { units: [u], time: 5, simulationEvents: log },
    observeGatheredLoad: () => calls.push('gather'),
    observeUnloading: () => calls.push('unload'),
    onProductionDelivery: () => calls.push('production'),
  };
  const { observeGatheredLoad, observeUnloading, onProductionDelivery } = g;
  const trace = traceDefenseCargo(g, episodes, (e) => events.push(e));
  trace.observe();
  episodes.push({ actor: 1, stop: 'new call' });
  trace.observe();
  u.itemCargo.bone = 0;
  g.observeGatheredLoad(u, 'wood', 1, 24);
  g.observeUnloading(u, { id: 7 });
  trace.observe();
  assert.equal(events[0].items.bone, 3);
  assert.equal(events.filter((e) => e.event === 'receipt').length, 0);
  log.recent.push({
    sequence: 1,
    kind: 'cargo_delivered',
    actorId: 1,
    timeSeconds: 6,
    amount: 4,
    resource: 'wood',
    storeId: 7,
  });
  log.nextSequence++;
  trace.observe();
  trace.observe();
  assert.deepEqual(
    events.filter((e) => e.event === 'receipt'),
    [{ cargoWatch: 1, at: 6, event: 'receipt', store: 7, resource: 'wood', amount: 4 }],
  );
  for (const [carrierId, readyFood] of [
    [1, {}],
    [2, {}],
    [2, { bread: 4 }],
  ])
    g.onProductionDelivery({ carrierId, team: 0, readyFood, deliveredAt: 10 });
  assert.deepEqual(
    events.filter((e) => e.event === 'production').map((e) => e.borrower),
    [true, false],
  );
  assert.deepEqual(calls, ['gather', 'unload', 'production', 'production', 'production']);
  trace.finish();
  assert.equal(g.observeGatheredLoad, observeGatheredLoad);
  assert.equal(g.observeUnloading, observeUnloading);
  assert.equal(g.onProductionDelivery, onProductionDelivery);
});

test('farm observations include only the food harvested this tick and exclude raw sheaves', () => {
  const g = new Game();
  g.reset(42, 10);
  g.enterIsland();
  g.state.time = 950;
  const events = [];
  g.observeGatheredLoad = (u, resource, amount, id) => events.push([resource, amount, id, u.carry]);
  for (const kind of ['grain', 'pulses']) {
    const b = g.makeBld('farm', 20, 40, 0);
    b.cropType = kind;
    b.cerealProcessingVersion = 1;
    b.crop = { year: 0, planted: 1, tended: 1, ripened: true, kind, remaining: 3, water: 1 };
    g.state.buildings.push(b);
    const u = g.spawnUnit('worker', 20, 40, 0);
    u.node = b;
    u.order = 'gather';
    u.job = 'food';
    for (let i = 0; i < 5; i++) farmWork(g, u, b, 1);
    assert.equal(b.crop.remaining, 0);
    if (kind === 'grain') {
      assert.equal(u.itemCargo.grainSheaves, 6);
      assert.deepEqual(events, []);
    } else
      assert.deepEqual(events, [
        ['food', 2, b.id, 2],
        ['food', 1, b.id, 3],
      ]);
  }
});
