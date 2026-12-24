import assert from 'node:assert/strict';
import test from 'node:test';
import {Game} from '../src/game/sim.ts';

function harvestFixture({allRowsBlocked = false, carried = 0} = {}) {
  const game = new Game();
  game.reset(42, 10, {yearLength: 600});
  game.enterIsland();
  game.world.heights.fill(4);
  game.world.waterHeights = undefined;
  game.world.rivers = [];
  game.world.waterBodies = [];
  game.world.features = [];
  game.world.ecology = undefined;
  for (const kind of ['trees', 'stones', 'forage', 'fish', 'copper', 'iron', 'wildlife']) game.state[kind] = [];
  game.state.units = [];
  game.state.autoWorkEnabled = false;
  game.state.time = 320;
  game.state.campSites = [{team: 0, x: 0, z: 30}];
  const store = game.makeBld('warehouse', 0, 30, 0);
  const field = game.makeBld('farm', 24, 30, 0);
  for (const building of [store, field]) Object.assign(building, {y: 4, build: 1});
  field.cropType = 'tubers';
  field.crop = {year: 0, kind: 'tubers', planted: 1, tended: 1, ripened: true, remaining: 4};
  game.state.buildings = [store, field];
  game.rebuildWalk();
  game.vision.fill(2);
  const worker = game.spawnUnit('worker', 24, 21, 0);
  Object.assign(worker, {order: 'gather', job: 'food', jobLock: true, node: field, carry: carried,
    carryType: carried ? 'food' : null, carryFood: carried ? 'tubers' : undefined});

  // Control the failure at the route boundary. The alternate row's movement,
  // harvest and physical return to the warehouse all use the native executor.
  const steer = game.steer.bind(game);
  const connected = game.workBoard.connected.bind(game.workBoard);
  let firstRow;
  const blockedTargets = [];
  game.steer = (unit, dt) => {
    if (unit === worker && unit.order === 'gather') {
      firstRow ??= {x: unit.tx, z: unit.tz};
      if (allRowsBlocked || Math.hypot(unit.tx - firstRow.x, unit.tz - firstRow.z) < 0.01) {
        assert.ok(game.walkable(unit.tx, unit.tz), 'a dry row can still lack a route');
        blockedTargets.push(unit.stuckT);
        unit.stuckT += dt;
        return false;
      }
    }
    return steer(unit, dt);
  };
  game.workBoard.connected = (g, x, z, tx, tz) =>
    !(allRowsBlocked && Math.abs(tx - field.x) < field.w / 2 && Math.abs(tz - field.z) < field.d / 2) &&
    connected(g, x, z, tx, tz);
  return {game, worker, field, blockedTargets};
}

function drive(g, worker, until) {
  for (let i = 0; i < 500 && !until(); i++) {
    g.navBudget = 8;
    g.workerAI(worker, 0.2);
    g.state.time += 0.2;
  }
}

const receipts = (g, worker) => (g.state.simulationEvents?.recent ?? [])
  .filter(e => e.kind === 'cargo_delivered' && e.actorId === worker.id && e.resource === 'food');

test('a worker blocked from one dry harvest row reaches another row and delivers the finite crop', () => {
  const {game, worker, field, blockedTargets} = harvestFixture();
  const foodBefore = game.tribe(0).food;
  drive(game, worker, () => receipts(game, worker).length > 0 || worker.blockedTask === field.id);
  assert.ok(blockedTargets.at(-1) > 5.8, `field abandoned before row recovery: ${worker.workReason}`);
  assert.equal(field.crop.remaining, 0);
  assert.equal(worker.carry, 0);
  assert.equal(worker.job, 'food');
  assert.equal(worker.jobLock, true);
  assert.deepEqual(receipts(game, worker).map(e => e.amount), [4]);
  assert.equal(game.tribe(0).food, foodBefore + 4);
});

test('a wholly blocked field releases its worker and returns a carried partial harvest once', () => {
  const {game, worker, field, blockedTargets} = harvestFixture({allRowsBlocked: true, carried: 2});
  const foodBefore = game.tribe(0).food;
  drive(game, worker, () => worker.blockedTask === field.id);
  assert.equal(worker.order, 'return');
  assert.equal(worker.stuckT, 0, 'the abandoned row must not leave a stale stall on the next route');
  drive(game, worker, () => receipts(game, worker).length > 0);
  assert.ok(blockedTargets.at(-1) > 5.8);
  assert.equal(worker.blockedTask, field.id);
  assert.equal(field.crop.remaining, 4);
  assert.deepEqual(receipts(game, worker).map(e => e.amount), [2]);
  assert.equal(game.tribe(0).food, foodBefore + 2);
  assert.equal(worker.carry, 0);
});
