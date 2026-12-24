import assert from 'node:assert/strict';
import test from 'node:test';
import { Game } from '../src/game/sim.ts';
import { encodeGame, decodeGame, validateGameSnapshotForWrite } from '../src/game/persistence.ts';
import { supplyApproach } from '../src/game/campAnchor.ts';

function alley({team = 0, wall = false} = {}) {
  const game = new Game();
  game.reset(345, 2, {size: 520});
  game.enterIsland();
  const terrain = g => {
    g.world.heights.fill(4);
    g.world.rivers = [];
    g.world.waterBodies = [];
    g.world.waterHeights = undefined;
    g.rebuildWalk();
  };
  game.state.units = [];
  game.state.buildings = [];
  game.state.campSites = [{team: 0, x: 40, z: 40}];
  terrain(game);
  const width = 9.6, depth = 12, innerEdge = -.6, back = innerEdge - width;
  const place = (kind, x, z, w, d) => {
    const b = game.makeBld(kind, x, z, team);
    Object.assign(b, {w: w / .8, d: d / .8, y: 4, build: 1, hp: b.maxHp});
    game.state.buildings.push(b);
    return b;
  };
  const cache = place('townhall', innerEdge - width / 2, 0, width, depth);
  const facing = wall ? 2.5 : .6;
  place('hut', facing + 4.8, 0, 9.6, 20);
  place('hut', back - 4.8 - .2, 0, 9.6, 20);
  place('hut', (back + facing) / 2, -10.5, facing - back, 8);
  place('hut', (back + facing) / 2, 10.5, facing - back, 8);
  if (wall) place('hut', .7, 0, .2, 12);
  terrain(game);
  const worker = game.spawnUnit('worker', 30, 30, team);
  Object.assign(worker, {x: wall ? 1.5 : 0, y: 4, z: 0, r: .55,
    order: 'return', job: 'food', jobLock: true, carry: 8, carryType: 'food', carryFood: 'berries'});
  return {game, terrain, cache, worker};
}

for (const team of [0, 1]) {
  test('a loaded carrier at its own dry narrow frontage delivers once for team ' + team, () => {
    const {game, terrain, worker, cache} = alley({team});
    assert.equal(game.walkable(worker.x, worker.z), false, 'coarse grid closes the 1.2 m passage');
    assert.equal(game.canStep(worker, worker.x, worker.z), true, 'the body actually fits on the dry ground');
    assert.equal(game.interactionSpot(worker, cache), null, 'none of the wide navigation approaches fits');
    const raw = JSON.parse(JSON.stringify(encodeGame(game)));
    validateGameSnapshotForWrite(structuredClone(raw));
    const next = decodeGame(raw);
    terrain(next);
    const u = next.state.units.find(unit => unit.id === worker.id);
    const originalFood = next.tribe(team).food;
    assert.equal(u.carry, 8);
    next.workerAI(u, .1);
    assert.equal(u.carry, 0, u.workReason);
    assert.ok(Math.abs(next.tribe(team).food - originalFood - 8) < 1e-9);
    const receipts = next.state.simulationEvents?.totals ?? {};
    assert.equal(receipts['cargo_delivered:' + team + ':food'], 8);
    next.workerAI(u, .1);
    assert.equal(receipts['cargo_delivered:' + team + ':food'], 8, 'the same cargo cannot be delivered twice');
    assert.equal(u.job, 'food');
    assert.equal(u.jobLock, true);
  });
}

test('the local frontage exception cannot cross a wall or use a foreign cache', () => {
  const {game, worker, cache} = alley({wall: true});
  assert.equal(game.canStep(worker, worker.x, worker.z), true);
  assert.equal(supplyApproach(game, worker, cache), null);
  const food = game.tribe(0).food;
  game.workerAI(worker, .1);
  assert.equal(worker.carry, 8);
  assert.equal(game.tribe(0).food, food);
  const dry = alley();
  dry.cache.team = 1;
  dry.game.rebuildWalk();
  assert.equal(supplyApproach(dry.game, dry.worker, dry.cache), null);
  dry.game.workerAI(dry.worker, .1);
  assert.equal(dry.worker.carry, 8);
});

test('the reached frontage retains full-cache cargo and leaves explicit and emergency orders alone', () => {
  const {game, worker, cache} = alley();
  const stock = game.tribe(0).items = {pottery: 100000};
  Object.assign(worker, {carry: 0, carryType: null, carryFood: undefined, itemCargo: {pottery: 1}});
  worker.order = 'move';
  assert.equal(supplyApproach(game, worker, cache), null);
  worker.order = 'return';
  worker.emergency = {until: 30, job: 'food', jobLock: true, autoArmed: true};
  assert.equal(supplyApproach(game, worker, cache), null);
  delete worker.emergency;
  worker.productionProjectId = 100;
  assert.equal(supplyApproach(game, worker, cache), null);
  delete worker.productionProjectId;
  cache.type = 'hut';
  assert.equal(supplyApproach(game, worker, cache), null);
  cache.type = 'townhall';

  game.workerAI(worker, .1);
  assert.equal(worker.workReason, 'Material cache full; keeping the carried materials');
  assert.deepEqual(worker.itemCargo, {pottery: 1});
  assert.equal(stock.pottery, 100000);
  stock.pottery = 0;
  game.workerAI(worker, .1);
  assert.equal(worker.itemCargo, undefined);
  assert.equal(stock.pottery, 1);
});
