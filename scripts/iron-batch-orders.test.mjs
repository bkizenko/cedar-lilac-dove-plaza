import test from 'node:test';
import assert from 'node:assert/strict';
import {applyEngineCommand} from '../src/game/engineDispatch.ts';
import {serveBatchOrders,stockForOrder} from '../src/game/batchOrders.ts';
import {adoptIronMetallurgy} from '../src/game/ironMetallurgy.ts';
import {decodeGame,encodeGame,validateGameSave} from '../src/game/persistence.ts';
import {nativeDairyVillage} from './helpers/native-dairy-village.mjs';

let opening;
let forgeId;
test.before(() => {
  const g = decodeGame(nativeDairyVillage().save);
  const home = g.campOf(0);
  const tribe = g.tribe(0);
  g.state.age = tribe.age = 2;
  g.clearSelect();
  let point;
  for (let radius = 16; radius <= 72 && !point; radius += 4) {
    for (let i = 0; i < 24 && !point; i++) {
      const x = home.x + Math.cos(i * Math.PI / 12) * radius;
      const z = home.z + Math.sin(i * Math.PI / 12) * radius;
      if (g.placementIssue('forge', x, z, 0) === null && g.workBoard.connected(g, home.x, home.z, x, z)) point = {x, z};
    }
  }
  assert.ok(point, 'reachable, legal forge');
  const forge = g.makeBld('forge', point.x, point.z, 0);
  g.state.buildings.push(forge);
  g.rebuildWalk();
  forgeId = forge.id;
  delete tribe.ironMetallurgyVersion;
  Object.assign(tribe, {iron: 0, items: {...tribe.items, ironOre: 16, charcoal: 11}});
  opening = encodeGame(g);
  validateGameSave(opening);
});

function orderSwords(g) {
  const result = applyEngineCommand(g, {
    kind: 'begin-production', workplaceId: forgeId, recipe: 'forgeIronSwords',
    plan: {mode: 'reserve', amount: 2, priority: 2}
  }, {selectedUnitIds: []});
  assert.equal(result.accepted, true, result.reason);
}

function drive(g, until, seconds) {
  const end = g.state.time + seconds;
  while (!until() && g.state.time < end) {
    g.state.paused = false;
    g.step(.2);
    assert.deepEqual(g.simulationErrors, []);
    assert.equal(g.state.ended, null);
  }
  assert.ok(until(), JSON.stringify({
    time: g.state.time, items: g.tribe(0).items, iron: g.tribe(0).iron,
    projects: g.state.production?.projects.map(({recipe, phase, blockedReason}) => ({recipe, phase, blockedReason}))
  }));
}

test('an Iron sword reserve produces two paid blooms, consolidates them, and survives reload in transit', () => {
  let g = decodeGame(opening);
  assert.ok(adoptIronMetallurgy(g));
  orderSwords(g);
  const projects = () => (g.state.production?.projects ?? []).filter(p => p.team === 0);
  drive(g, () => projects().some(p => p.recipe === 'smeltIron'), 20);
  drive(g, () => projects().some(p => p.recipe === 'smeltIron' && p.phase === 'returning'), 210);
  const inTransit = projects().find(p => p.recipe === 'smeltIron');
  assert.equal(g.tribe(0).items.ironOre, 8);
  assert.equal(g.tribe(0).items.ironBloom ?? 0, 0);
  const raw = encodeGame(g);
  validateGameSave(raw);
  g = decodeGame(raw);
  assert.equal(projects()[0].id, inTransit.id);
  assert.equal(projects()[0].phase, 'returning');
  assert.equal(g.tribe(0).items.ironOre, 8);
  assert.equal(g.state.batchOrders[0].plan.amount, 2);
  drive(g, () => projects().some(p => p.recipe === 'forgeIronSwords' && p.phase === 'complete'), 1000);
  assert.deepEqual(projects().map(p => [p.recipe, p.phase]), [
    ['smeltIron', 'complete'], ['consolidateIron', 'complete'],
    ['smeltIron', 'complete'], ['consolidateIron', 'complete'],
    ['forgeIronSwords', 'complete']
  ]);
  assert.equal(g.tribe(0).iron, 2, 'eight metal delivered, six paid into the swords');
  const {produced, consumed} = g.state.production.metrics;
  assert.equal(consumed.ironOre, 16);
  assert.equal(consumed.charcoal, 11);
  assert.equal(consumed.ironBloom, 8);
  assert.equal(produced.ironMetal, 8);
  assert.equal(produced.ironBlade, 2);
  assert.equal(stockForOrder(g, 'forgeIronSwords'), 2);
  const later = g.state.time + 10;
  drive(g, () => g.state.time >= later, 11);
  assert.equal(projects().length, 5, 'no duplicate order after the target is stocked');
  validateGameSave(encodeGame(g));
  console.log(JSON.stringify({time: g.state.time, swords: stockForOrder(g, 'forgeIronSwords'), remainingIron: g.tribe(0).iron, projects: projects().map(p => p.recipe)}));
});

test('without adoption the reserve waits and can still spend previously owned usable iron', () => {
  const g = decodeGame(opening);
  orderSwords(g);
  serveBatchOrders(g);
  assert.equal(g.state.production?.projects.length ?? 0, 0);
  assert.equal(g.tribe(0).items.ironOre, 16);
  assert.equal(g.tribe(0).items.charcoal, 11);
  assert.equal(g.state.batchOrders.length, 1);
  g.tribe(0).iron = 6;
  g.state.time += 3;
  serveBatchOrders(g);
  assert.equal(g.state.production.projects[0].recipe, 'forgeIronSwords');
  assert.equal(g.tribe(0).iron, 0);
  assert.equal(g.tribe(0).items.ironOre, 16);
  assert.equal(g.tribe(0).items.charcoal, 10);
});
