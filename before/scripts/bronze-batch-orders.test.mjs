import test from 'node:test';
import assert from 'node:assert/strict';
import {applyEngineCommand} from '../src/game/engineDispatch.ts';
import {serveBatchOrders,stockForOrder} from '../src/game/batchOrders.ts';
import {adoptCopperMetallurgy} from '../src/game/copperMetallurgy.ts';
import {decodeGame,encodeGame,validateGameSave} from '../src/game/persistence.ts';
import {nativeDairyVillage} from './helpers/native-dairy-village.mjs';

function fixture() {
  const g = decodeGame(nativeDairyVillage().save);
  const home = g.campOf(0);
  const tribe = g.tribe(0);
  delete tribe.copperMetallurgyVersion;
  g.state.age = tribe.age = 1;
  g.clearSelect();
  let forge;
  for (const type of ['kiln', 'forge']) {
    let point;
    for (let radius = 16; radius <= 72 && !point; radius += 4) {
      for (let i = 0; i < 24 && !point; i++) {
        const x = home.x + Math.cos(i * Math.PI / 12) * radius;
        const z = home.z + Math.sin(i * Math.PI / 12) * radius;
        if (g.placementIssue(type, x, z, 0) === null && g.workBoard.connected(g, home.x, home.z, x, z)) point = {x, z};
      }
    }
    assert.ok(point, 'legal, reachable ' + type);
    const site = g.makeBld(type, point.x, point.z, 0);
    g.state.buildings.push(site);
    g.rebuildWalk();
    if (type === 'forge') forge = site.id;
  }
  Object.assign(tribe, {copper: 0, items: {...tribe.items, tinOre: 6, copperOre: 16, charcoal: 8}});
  return {g, forge};
}

function order(g, site, recipe, amount) {
  const result = applyEngineCommand(g, {
    kind: 'begin-production', workplaceId: site, recipe, plan: {mode: 'reserve', amount, priority: 2}
  }, {selectedUnitIds: []});
  assert.equal(result.accepted, true, result.reason);
}

function drive(g, until, seconds) {
  const end = g.state.time + seconds;
  while (!until() && g.state.time < end) {
    g.state.paused = false;
    g.step(.2);
    assert.deepEqual(g.simulationErrors, []);
    assert.ok(!g.state.ended);
  }
  assert.ok(until(), JSON.stringify({
    time: g.state.time, items: g.tribe(0).items, copper: g.tribe(0).copper,
    projects: g.state.production?.projects.map(({recipe, phase, blockedReason}) => ({recipe, phase, blockedReason}))
  }));
}

test('a Bronze blade reserve pays for both metals and two casts, survives reload and stops at target', () => {
  let {g, forge} = fixture();
  assert.equal(adoptCopperMetallurgy(g), true);
  order(g, forge, 'castBronzeBlades', 2);
  assert.equal(stockForOrder(g, 'castBronzeBlades'), 0);
  drive(g, () => g.state.production?.projects.some(p => p.recipe === 'smeltTin' && p.phase !== 'complete'), 20);
  assert.equal(g.tribe(0).items.tinOre, 0, 'the smelting packet paid once');
  const saved = encodeGame(g);
  validateGameSave(saved);
  g = decodeGame(saved);
  assert.equal(g.state.batchOrders[0].plan.amount, 2);
  assert.equal(g.tribe(0).items.tinOre, 0);
  drive(g, () => g.state.production?.projects.some(p => p.recipe === 'castBronzeBlades' && p.phase === 'complete'), 1000);
  const completed = g.state.production.projects.filter(p => p.team === 0);
  const counts = {};
  for (const project of completed) {
    assert.equal(project.phase, 'complete');
    counts[project.recipe] = (counts[project.recipe] ?? 0) + 1;
  }
  assert.deepEqual(counts, {smeltTin: 1, smeltCopper: 2, castBronze: 2, castBronzeBlades: 1});
  const tribe = g.tribe(0);
  assert.equal(tribe.copper, 0);
  for (const kind of ['charcoal', 'tinOre', 'copperOre', 'bronze']) assert.equal(tribe.items[kind] ?? 0, 0);
  assert.equal(stockForOrder(g, 'castBronzeBlades'), 2);
  assert.equal(g.state.production.metrics.consumed.bronze, 10);
  assert.equal(g.state.production.metrics.produced.bronzeBlade, 2);
  const later = g.state.time + 12;
  drive(g, () => g.state.time >= later, 13);
  assert.equal(g.state.production.projects.filter(p => p.team === 0).length, completed.length);
  validateGameSave(encodeGame(g));
  console.log(JSON.stringify({counts, time: g.state.time, blades: stockForOrder(g, 'castBronzeBlades')}));
});

test('a copper prerequisite respects adoption and leaves the order and unused materials intact', () => {
  const {g, forge} = fixture();
  const tribe = g.tribe(0);
  tribe.items = {tin: 1, copperOre: 8, charcoal: 1};
  const wood = tribe.wood;
  order(g, forge, 'castBronze', 5);
  serveBatchOrders(g);
  assert.equal(g.state.production?.projects.length ?? 0, 0);
  assert.equal(tribe.wood, wood);
  assert.deepEqual(tribe.items, {tin: 1, copperOre: 8, charcoal: 1});
  assert.equal(g.state.batchOrders.length, 1);
});
