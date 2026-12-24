import assert from 'node:assert/strict';
import test from 'node:test';
import { Game } from '../src/game/sim.ts';
import { beginBuildingQueries, endBuildingQueries } from '../src/game/buildingQueries.ts';

const dt = .05;
const stallSeconds = 5;
const timeLimit = 35;

function passage({slope = false, gap = 1.2, directions = [1, -1], bothLoaded = false,
  population = directions.length, team = 0} = {}) {
  const game = new Game();
  game.reset(345, 2, {size: 520});
  game.enterIsland();
  game.state.units = [];
  game.state.buildings = [];
  game.world.rivers = [];
  game.world.waterBodies = [];
  game.world.waterHeights = undefined;
  game.waterAt = () => 0;

  // The population sweep runs compact copies of the same bottleneck, with
  // real separation buckets and building queries across one 520m world.
  const groups = Math.ceil(population / directions.length);
  const columns = 28;
  const spacingX = 18;
  const spacingZ = 26;
  const originX = groups === 1 ? 0 : -243;
  const originZ = groups === 1 ? 0 : -221;
  const center = group => ({
    x: originX + (group % columns) * spacingX,
    z: originZ + Math.floor(group / columns) * spacingZ
  });
  const height = (x, z) => {
    const column = Math.round((x - originX) / spacingX);
    const row = Math.round((z - originZ) / spacingZ);
    const relativeX = x - (originX + column * spacingX);
    const relativeZ = z - (originZ + row * spacingZ);
    return 14 + Math.max(-9, Math.min(9, relativeZ)) * .62 +
      (Math.abs(relativeX) > gap / 2 && Math.abs(relativeZ) < 5 ? 8 : 0);
  };
  game.height = slope ? height : () => 4;
  game.state.forces = {version: 1, wet: slope ? 0 : 1};
  if (!slope) {
    for (let group = 0; group < groups; group++) {
      const {x, z} = center(group);
      for (const side of [-1, 1]) {
        const wall = game.makeBld('warehouse', x + side * 5, z, team);
        wall.x = x + side * (wall.w * .4 + gap / 2);
        wall.d = 15;
        game.state.buildings.push(wall);
      }
    }
  }
  game.rebuildWalk();

  const people = Array.from({length: population}, (_, index) => {
    const slot = index % directions.length;
    const {x, z} = center(Math.floor(index / directions.length));
    const direction = directions[slot];
    const start = -direction * (7 + 1.3 * Math.floor(slot / 2));
    const u = game.spawnUnit('worker', x, z + start, team);
    const loaded = bothLoaded || direction === 1;
    Object.assign(u, {x, z: z + start, y: game.travelHeight(x, z + start), tx: x, tz: z - start,
      order: loaded ? 'return' : 'move', haulage: loaded ? 'cart' : undefined,
      fatigue: loaded && !slope ? .75 : 0, carry: loaded ? 18 : 0, carryType: loaded ? 'wood' : null});
    return {u, direction, originalLoad: u.carry, best: direction * u.z, lastGain: 0, stalled: false};
  });
  return {game, people};
}

function run({game, people}) {
  let seconds = 0;
  const before = new Map();
  const arrivals = [];
  const paused = new Set();
  while (seconds < timeLimit && arrivals.length < people.length) {
    seconds += dt;
    game.state.time += dt;
    game.navBudget = Math.min(48, Math.max(4, Math.round(people.length * dt * .125)));
    game.directBudget = Math.max(48, Math.round(people.length * dt * .5));
    beginBuildingQueries(game);
    for (const traveller of people) {
      if (paused.has(traveller)) continue;
      const {u} = traveller;
      const old = {...u};
      const pace = game.travelSpeed(u);
      before.set(traveller, {old, pace});
      u.vx = u.vz = 0;
      const reached = game.steer(u, dt);
      assert.ok(Math.hypot(u.x - old.x, u.z - old.z) <= pace * dt + 1e-6);
      if (reached) {
        assert.ok(Math.hypot(u.x - u.tx, u.z - u.tz) < .55);
        arrivals.push(seconds);
        paused.add(traveller);
        u.order = 'hold';
        u.vx = u.vz = 0;
      }
    }
    game.separate(dt);
    for (const traveller of people) {
      if (paused.has(traveller)) continue;
      const {u, direction} = traveller;
      const {old, pace} = before.get(traveller);
      if (people.length <= 6) assert.ok(Math.hypot(u.x - old.x, u.z - old.z) <= pace * dt + u.r + 1e-6,
        'a normal step plus bounded separation');
      assert.ok(game.canStep(old, u.x, u.z), 'body stayed on viable land outside building footprints');
      assert.equal(u.carry, traveller.originalLoad);
      const progress = direction * u.z;
      if (traveller.firstProgress === undefined && progress > traveller.best + .25) {
        traveller.firstProgress = seconds;
      }
      if (progress > traveller.best + .25) {
        traveller.best = progress;
        traveller.lastGain = seconds;
      }
      traveller.stalled ||= seconds - traveller.lastGain >= stallSeconds;
      traveller.stalledAfterStarting ||= traveller.firstProgress !== undefined && seconds - traveller.lastGain >= stallSeconds;
    }
    endBuildingQueries(game);
  }
  const result = {arrived: arrivals.length, total: people.length,
    stalled: people.filter(p => p.stalled).length, seconds: Number(seconds.toFixed(2))};
  const carts = people.filter(({u}) => u.haulage === 'cart');
  result.lateCartStarts = carts.filter(p => (p.firstProgress ?? Infinity) > stallSeconds).length;
  result.lastCartStart = Number(Math.max(0, ...carts.map(p => p.firstProgress ?? seconds)).toFixed(2));
  result.stalledAfterStarting = people.filter(p => p.stalledAfterStarting).length;
  if (people.length <= 6) result.end = people.map(({u}) => [u.x, u.z, u.stuckT].map(n => Number(n.toFixed(2))));
  return result;
}

for (const slope of [false, true]) {
  const name = slope ? 'a one-cart-width hillside pass' : 'a narrow gap between warehouses';
  test('opposing carriers clear ' + name, () => {
    const solo = run(passage({slope, directions: [1]}));
    assert.equal(solo.arrived, 1, JSON.stringify(solo));
    assert.equal(solo.stalled, 0, JSON.stringify(solo));
    const result = run(passage({slope, bothLoaded: !slope, team: slope ? 1 : 0,
      directions: slope ? [1, -1] : [1, -1, 1, -1, 1, -1]}));
    console.log(JSON.stringify({scenario: name, solo, result}));
    assert.equal(result.stalled, 0, JSON.stringify(result));
    assert.equal(result.arrived, result.total, JSON.stringify(result));
  });
}

test('the unloaded walker gives way while a cart keeps its line', () => {
  const {game, people: [{u: cart}, {u: walker}]} = passage({gap: 3});
  Object.assign(cart, {z: -.3, vz: 2});
  Object.assign(walker, {z: .3, vz: -2});
  game.separate(dt);
  assert.equal(cart.x, 0);
  assert.ok(walker.x < 0, 'the walker should take its right-hand side');
  assert.ok(Math.abs(cart.z + .3) < cart.vz * dt, 'separation must preserve forward progress');
  assert.equal(cart.carry, 18);
  assert.equal(walker.carry, 0);
});

test('temporary defenders do not use civilian right of way', () => {
  const {game, people: [{u: cart}, {u: defender}]} = passage({gap: 3});
  Object.assign(cart, {z: -.4, vz: 2});
  Object.assign(defender, {z: .4, vz: -2, emergency: {until: 30, job: 'wood', jobLock: true, autoArmed: true}});
  game.separate(dt);
  assert.equal(cart.x, 0);
  assert.equal(defender.x, 0);
  assert.ok(Math.abs(cart.z + defender.z) < 1e-8, 'the ordinary separation remains symmetric');
  assert.equal(defender.emergency.job, 'wood');
});

test('a loaded ground cart can take the same checked short route with full search reserved', () => {
  const make = () => passage({slope: true, directions: [1]});
  const ordinary = make();
  const queued = make();
  const cart = queued.people[0].u;
  for (const room of [ordinary, queued]) {
    room.game.navBudget = room === queued ? 0 : 4;
    room.game.directBudget = 8;
    room.game.steer(room.people[0].u, dt);
  }
  assert.ok(ordinary.people[0].u.z > -7, 'the normal search admits this route');
  assert.equal(cart.z, ordinary.people[0].u.z);
  assert.deepEqual(queued.game.paths.get(cart.id).points, ordinary.game.paths.get(ordinary.people[0].u.id).points);
  assert.equal(queued.game.paths.get(cart.id).precise, true);
  assert.equal(cart.carry, 18);
  assert.equal(queued.game.navBudget, 0);
  assert.ok(queued.game.directBudget < 8, 'the shortcut has a finite cost');
});

test('the budgeted cart route still refuses an obstructed segment or exhausted direct budget', () => {
  for (const block of ['wall', 'budget']) {
    const {game, people: [{u: cart}]} = passage({directions: [1]});
    if (block === 'wall') {
      game.state.buildings.push(game.makeBld('warehouse', 0, 0, 0));
      game.rebuildWalk();
    }
    game.navBudget = 0;
    game.directBudget = block === 'budget' ? 0 : 8;
    game.steer(cart, dt);
    assert.equal(cart.z, -7);
    assert.equal(game.paths.has(cart.id), false);
    assert.equal(cart.carry, 18);
  }
});

if (process.env.HEARTHWILD_TRAFFIC_SWEEP === '1') {
  for (const population of [60, 300, 1000]) {
    for (const slope of [false, true]) {
      test('measure ' + population + (slope ? ' on hills' : ' between buildings'), () => {
        const room = passage({slope, population, bothLoaded: !slope,
          directions: slope ? [1, -1] : [1, -1, 1, -1, 1, -1]});
        const start = performance.now();
        const result = run(room);
        console.log(JSON.stringify({population, slope, ...result, hostSeconds: (performance.now() - start) / 1000}));
      });
    }
  }
}
