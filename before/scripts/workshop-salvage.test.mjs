import test from 'node:test';
import assert from 'node:assert/strict';
import {nativeDairyVillage} from './helpers/native-dairy-village.mjs';
import {encodeGame, decodeGame, validateGameSave} from '../src/game/persistence.ts';
import {buildingStore, bufferOutput} from '../src/game/buildingStores.ts';
import {applyEngineCommand} from '../src/game/engineDispatch.ts';
import {enableRuins, lootRuins, ruinViews, tickRuins} from '../src/game/ruinsWorld.ts';

let opening, ids;
test.before(() => {
  const start = nativeDairyVillage();
  const g = decodeGame(start.save);
  const home = g.campOf(0);
  const u = g.state.units.find(person => person.id === start.worker);
  let point;
  for (let radius = 22; radius <= 70 && !point; radius += 4) {
    for (let i = 0; i < 24 && !point; i++) {
      const x = home.x + Math.cos(i * Math.PI / 12) * radius;
      const z = home.z + Math.sin(i * Math.PI / 12) * radius;
      if (g.placementIssue('workshop', x, z, 0) === null && g.workBoard.connected(g, u.x, u.z, x, z) &&
          !g.world.megaliths.some(m => Math.hypot(x - m.x, z - m.z) < 20)) point = {x, z};
    }
  }
  assert.ok(point, 'naturally reachable workshop');
  const site = g.makeBld('workshop', point.x, point.z, 0);
  const hall = g.makeBld('townhall', point.x, point.z + 35, 0);
  g.state.buildings.push(site, hall);
  buildingStore(g, site.id, true).inputs.cordage = 2;
  assert.equal(bufferOutput(g, site, 'bone', 2), 2);
  Object.assign(g.tribe(0).items, {bone: 7, cordage: 9});
  site.hp = 0;
  g.rebuildWalk();
  enableRuins(g);
  tickRuins(g, 21);
  const ruin = g.state.ruins.sites.find(r => r.src === site.id);
  assert.ok(ruin);
  ruin.loot = []; // Earlier search left only the real workshop goods.
  ids = {site: site.id, hall: hall.id, worker: u.id, ruin: ruin.id, ...point};
  opening = encodeGame(g);
  validateGameSave(opening);
});

function drive(g, seconds, until) {
  const end = g.state.time + seconds;
  while (!until() && g.state.time < end) {
    g.state.paused = false;
    g.step(.2);
    assert.deepEqual(g.simulationErrors, []);
    assert.equal(g.state.ended, null);
  }
  const u = g.state.units.find(person => person.id === ids.worker);
  assert.ok(until(), JSON.stringify({
    time: g.state.time, x: u?.x, z: u?.z, cargo: u?.itemCargo, order: u?.order,
    reason: u?.workReason, stock: g.tribe(0).items
  }));
}

function clearDebris(g) {
  return applyEngineCommand(g, {kind: 'clear-debris', buildingId: ids.hall, ruinId: ids.ruin}, {selectedUnitIds: []});
}

test('clearing debris preserves untouched workshop goods until a worker carries them out', () => {
  let g = decodeGame(opening);
  const refused = clearDebris(g);
  assert.equal(refused.accepted, false, 'clearing must leave finite goods reachable');
  assert.match(refused.reason, /send a worker/i);
  assert.ok(g.state.ruins.sites.some(site => site.id === ids.ruin));
  assert.equal(g.state.buildings.find(site => site.id === ids.site).dismantled, undefined);
  g = decodeGame(encodeGame(g));
  assert.equal(ruinViews(g).find(site => site.id === ids.ruin).salvageUnits, 4);

  const u = g.state.units.find(person => person.id === ids.worker);
  g.clearSelect();
  u.selected = true;
  g.issueMove(ids.x, ids.z);
  drive(g, 90, () => u.itemCargo?.bone === 2);
  assert.deepEqual(u.itemCargo, {bone: 2, cordage: 2});
  assert.equal(g.tribe(0).items.bone, 7);
  assert.equal(g.tribe(0).items.cordage, 9);
  assert.equal(clearDebris(g).accepted, true);
  assert.equal(g.state.ruins.sites.some(site => site.id === ids.ruin), false);

  const saved = encodeGame(g);
  validateGameSave(saved);
  g = decodeGame(saved);
  drive(g, 90, () => g.tribe(0).items.bone === 9);
  assert.equal(g.tribe(0).items.cordage, 11);
  assert.equal(g.state.units.find(person => person.id === ids.worker).itemCargo, undefined);
  assert.equal(clearDebris(g).accepted, false);
  assert.equal(g.tribe(0).items.bone, 9);
});

test('a worker walks to a known workshop wreck and delivers its stock once after reload', () => {
  let g = decodeGame(opening);
  let u = g.state.units.find(person => person.id === ids.worker);
  g.clearSelect();
  u.selected = true;
  g.issueMove(ids.x, ids.z);
  drive(g, 90, () => u.itemCargo?.bone === 2);
  assert.deepEqual(u.itemCargo, {bone: 2, cordage: 2});
  assert.equal(u.order, 'return');
  assert.equal(g.tribe(0).items.bone, 7);
  assert.equal(g.tribe(0).items.cordage, 9);
  assert.equal(buildingStore(g, ids.site)?.outputs.bone ?? 0, 0);
  assert.equal(buildingStore(g, ids.site)?.inputs.cordage ?? 0, 0);
  const saved = encodeGame(g);
  validateGameSave(saved);
  g = decodeGame(saved);
  u = g.state.units.find(person => person.id === ids.worker);
  assert.deepEqual(u.itemCargo, {bone: 2, cordage: 2});
  drive(g, 90, () => g.tribe(0).items.bone === 9);
  assert.equal(g.tribe(0).items.cordage, 11);
  assert.equal(u.itemCargo, undefined);
  const delivered = encodeGame(g);
  validateGameSave(delivered);
  g = decodeGame(delivered);
  u = g.state.units.find(person => person.id === ids.worker);
  g.clearSelect();
  u.selected = true;
  g.issueMove(ids.x, ids.z);
  drive(g, 90, () => Math.hypot(u.x - ids.x, u.z - ids.z) <= 2);
  assert.equal(lootRuins(g, u), false);
  assert.equal(g.tribe(0).items.bone, 9);
  assert.equal(g.tribe(0).items.cordage, 11);
});

test('a matching ruin reports goods but a loaded worker, cleared site or orphan cannot move them', () => {
  let g = decodeGame(opening);
  let u = g.state.units.find(person => person.id === ids.worker);
  u.x = ids.x;
  u.z = ids.z;
  assert.equal(ruinViews(g).find(r => r.id === ids.ruin).salvageUnits, 4);
  u.itemCargo = {bone: 1};
  assert.equal(lootRuins(g, u), false);
  u.itemCargo = undefined;
  const site = g.state.buildings.find(b => b.id === ids.site);
  site.dismantled = true;
  assert.equal(lootRuins(g, u), false);
  g.state.buildings = g.state.buildings.filter(b => b.id !== site.id);
  const saved = encodeGame(g);
  validateGameSave(saved);
  g = decodeGame(saved);
  u = g.state.units.find(person => person.id === ids.worker);
  assert.equal(lootRuins(g, u), false);
  assert.equal(buildingStore(g, ids.site).inputs.cordage, 2);
  assert.equal(g.tribe(0).items.bone, 7);
});
