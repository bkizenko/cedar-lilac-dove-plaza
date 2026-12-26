import assert from 'node:assert/strict';
import test from 'node:test';
import {arrowsOf} from '../src/game/arms/quiver.ts';
import {decodeGame, encodeGame} from '../src/game/persistence.ts';
import {mulberry32} from '../src/game/rng.ts';
import {Game} from '../src/game/sim.ts';

const dt = .05;
let village;

function field() {
  if (!village) {
    const random = Math.random;
    Math.random = mulberry32(42);
    try {
      const game = new Game();
      game.reset(42, 18, {size: 1040, layout: 'pangaea'});
      game.enterIsland();
      game.state.units = [];
      game.state.buildings = [];
      game.rebuildWalk();
      village = encodeGame(game);
    } finally {
      Math.random = random;
    }
  }
  return decodeGame(structuredClone(village));
}

function flight(kind) {
  const game = field();
  const home = game.campOf(0);
  const length = 9;
  const points = Array.from({length: 32}, (_, i) => {
    const angle = i * Math.PI / 16;
    const dx = Math.sin(angle), dz = Math.cos(angle);
    return t => ({x: home.x + (8 + t) * dx, z: home.z + (8 + t) * dz});
  });
  const at = points.find(line => Array.from({length: length + 1}, (_, i) => {
    const point = line(i);
    return game.walkable(point.x, point.z) &&
      Math.abs(game.travelHeight(point.x, point.z) - game.travelHeight(line(0).x, line(0).z)) < .35;
  }).every(Boolean));
  assert.ok(at, 'a dry and nearly level native shot lane');
  const start = at(0), end = at(length), middle = at(4);
  const archer = game.spawnUnit('archer', start.x, start.z, 0);
  const target = game.spawnUnit('spearman', end.x, end.z, 1);
  game.makeHostile(1);
  let friend;
  if (kind === 'wall') {
    const wall = game.makeBld('stonewall', middle.x, middle.z, 1);
    wall.build = 1;
    game.state.buildings.push(wall);
    game.rebuildWalk();
  }
  if (kind === 'friend') friend = game.spawnUnit('spearman', middle.x, middle.z, 0);
  const ammo = arrowsOf(archer);
  const y = archer.y + 1.2;
  const time = .4;
  const ty = target.y + 1.2;
  // Use the native aimed release and projectile collision, with fixed aim to
  // make the wall and friendly contacts deterministic.
  game.fireArrow(archer, target, {tx: target.x, ty, tz: target.z, y,
    vx: (target.x - archer.x) / time, vy: (ty - y) / time + .5 * 9.8 * time,
    vz: (target.z - archer.z) / time, life: 1, share: 1});
  assert.equal(arrowsOf(archer), ammo - 1);
  game.updateProjectiles(dt);
  assert.equal(game.state.projectiles.length, 1, 'save while the shot is in flight');
  return {game, archer, target, friend, hp: target.hp, friendlyHp: friend?.hp};
}

function resolve(game, shot) {
  const projectile = game.state.projectiles[0];
  let ticks = 0;
  for (; game.state.projectiles.length && ticks < 20; ticks++) {
    game.state.time += dt;
    game.updateProjectiles(dt);
  }
  assert.equal(game.state.projectiles.length, 0);
  assert.deepEqual(game.simulationErrors, []);
  const unit = id => game.state.units.find(row => row.id === id);
  return {
    ticks, point: {x: projectile.x, y: projectile.y, z: projectile.z},
    targetLoss: shot.hp - unit(shot.target.id).hp,
    friendLoss: shot.friend ? shot.friendlyHp - unit(shot.friend.id).hp : 0,
    arrows: arrowsOf(unit(shot.archer.id)),
  };
}

for (const kind of ['clear', 'wall', 'friend']) {
  test('strict mid-flight reload preserves a native arrow with lane ' + kind, t => {
    const shot = flight(kind);
    const snapshot = encodeGame(shot.game);
    const restored = decodeGame(structuredClone(snapshot));
    assert.equal(restored.state.projectiles[0].target?.id, shot.target.id);
    const uninterrupted = resolve(shot.game, shot);
    const resumed = resolve(restored, shot);
    if (kind === 'clear') assert.ok(uninterrupted.targetLoss > 0);
    else assert.equal(uninterrupted.targetLoss, 0, 'the intended target was covered');
    if (kind === 'friend') assert.ok(uninterrupted.friendLoss > 0);
    t.diagnostic(JSON.stringify({kind, uninterrupted, resumed}));
    assert.deepEqual(resumed, uninterrupted);
    if (kind === 'wall') {
      const legacy = structuredClone(snapshot);
      delete legacy.state.projectiles[0].arrowWay;
      assert.doesNotThrow(() => decodeGame(legacy), 'older in-flight saves still load');
      const malformed = structuredClone(snapshot);
      malformed.state.projectiles[0].arrowWay.blockerIds.push(malformed.state.nextId);
      assert.throws(() => decodeGame(malformed), /arrow blockers/);
    }
  });
}
