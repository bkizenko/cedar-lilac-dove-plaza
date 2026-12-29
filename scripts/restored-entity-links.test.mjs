import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {encodeGame, decodeGame, validateGameSnapshotForWrite} from '../src/game/persistence.ts';

test('Continue reconnects field assignments and combat targets to the live world', () => {
  const game = new Game();
  game.reset(345, 21, {flowFieldVersion: 1});
  game.enterIsland();

  const home = game.campOf(0);
  const field = game.makeBld('farm', home.x + 18, home.z, 0);
  game.state.buildings.push(field);
  const farmer = game.spawnUnit('worker', home.x, home.z, 0);
  const archer = game.spawnUnit('archer', home.x + 2, home.z, 0);
  const raider = game.spawnUnit('spearman', home.x + 10, home.z, 3);
  const woodcutter = game.spawnUnit('worker', home.x - 2, home.z, 0);
  const tree = game.state.trees.find(node => node.amount > 0);
  assert.ok(tree);

  Object.assign(farmer, {node: field, order: 'gather', job: 'food'});
  Object.assign(archer, {target: raider, order: 'attack'});
  Object.assign(raider, {target: field, order: 'attack'});
  Object.assign(woodcutter, {node: tree, order: 'gather', job: 'wood'});
  game.state.projectiles.push({
    x: archer.x, y: archer.y, z: archer.z,
    tx: raider.x, ty: raider.y, tz: raider.z,
    speed: 12, life: 2, dmg: 3, team: archer.team, target: raider,
  });

  const save = JSON.parse(JSON.stringify(encodeGame(game)));
  validateGameSnapshotForWrite(save);
  const resumed = decodeGame(save);
  const unitById = id => resumed.state.units.find(unit => unit.id === id);
  const liveField = resumed.state.buildings.find(building => building.id === field.id);
  const liveRaider = unitById(raider.id);
  const liveTree = resumed.state.trees.find(node => node.id === tree.id);
  assert.ok(liveField && liveRaider && liveTree);
  assert.equal(unitById(farmer.id).node, liveField);
  assert.equal(unitById(archer.id).target, liveRaider);
  assert.equal(liveRaider.target, liveField);
  assert.equal(resumed.state.projectiles[0].target, liveRaider);
  assert.equal(unitById(woodcutter.id).node, liveTree);
  validateGameSnapshotForWrite(JSON.parse(JSON.stringify(encodeGame(resumed))));
});
