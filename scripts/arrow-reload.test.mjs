import assert from 'node:assert/strict';
import test from 'node:test';
import {arrowsOf, drawKnife} from '../src/game/arms/quiver.ts';
import {SHIELD_RULES, takeShield} from '../src/game/arms/shields.ts';
import {BATTLE_RULES} from '../src/game/battleRules.ts';
import {COUNTER_RULES} from '../src/game/combatCounters.ts';
import {enableCombatDoctrine} from '../src/game/combatDoctrine.ts';
import {manWall, onTop, wallAI, WALL_TOP} from '../src/game/wallTop.ts';
import {decodeGame, encodeGame, validateGameSnapshotForWrite} from '../src/game/persistence.ts';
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
  if (kind === 'trained') {
    archer.combatXP = 55;
    archer.discipline = .75;
  }
  let friend;
  if (kind === 'wall') {
    const wall = game.makeBld('stonewall', middle.x, middle.z, 1);
    wall.build = 1;
    game.state.buildings.push(wall);
    game.rebuildWalk();
  }
  if (kind === 'friend') friend = game.spawnUnit('spearman', middle.x, middle.z, 0);
  const shield = kind.startsWith('shield');
  const raised = kind.startsWith('raised');
  if (shield || raised) enableCombatDoctrine(game);
  if (shield) {
    const stock = {bronzeShield: 1};
    assert.ok(takeShield(stock, target));
    assert.equal(stock.bronzeShield, 0);
    target.facing = Math.atan2(archer.x - target.x, archer.z - target.z);
    if (kind === 'shield-rear') target.facing += Math.PI;
  }
  let screen;
  if (kind === 'shield-screen') {
    const p = at(3);
    screen = game.spawnUnit('spearman', p.x + (end.z - start.z) / length * 2,
      p.z - (end.x - start.x) / length * 2, 0);
  }
  if (raised) {
    const raise = unit => {
      const wall = game.makeBld('stonewall', unit.x, unit.z, unit.team);
      wall.build = 1;
      game.state.buildings.push(wall);
      game.rebuildWalk();
      assert.equal(manWall(game, [unit], wall, true), 1);
      assert.ok(onTop(unit));
    };
    raise(target);
    if (kind === 'raised-shooter') raise(archer);
  }
  const ammo = arrowsOf(archer);
  const y = archer.y + 1.2;
  const time = kind === 'raised-descent' ? 1.1 : .4;
  const ty = target.y + 1.2;
  // Use the native aimed release and projectile collision, with fixed aim to
  // make the wall and friendly contacts deterministic.
  game.fireArrow(archer, target, {tx: target.x, ty, tz: target.z, y,
    vx: (target.x - archer.x) / time, vy: (ty - y) / time + .5 * 9.8 * time,
    vz: (target.z - archer.z) / time, life: time + .6, share: shield || raised || kind === 'trained' ? .35 : 1});
  const [arrow] = game.state.projectiles;
  assert.ok(arrow);
  const release = {damage: arrow.dmg, matchup: arrow.meant, onWall: arrow.bowLaunch?.onWall};
  assert.equal(arrowsOf(archer), ammo - 1);
  game.updateProjectiles(dt);
  assert.equal(game.state.projectiles.length, 1, 'save while the shot is in flight');
  return {game, archer, target, friend, screen, hp: target.hp, friendlyHp: friend?.hp, release, expectedArrows: ammo - 1};
}

function resolve(game, shot, beforeTick) {
  const projectile = game.state.projectiles[0];
  let ticks = 0;
  for (; game.state.projectiles.length && ticks < 45; ticks++) {
    game.state.time += dt;
    beforeTick?.();
    game.updateProjectiles(dt);
  }
  assert.equal(game.state.projectiles.length, 0);
  assert.deepEqual(game.simulationErrors, []);
  const unit = id => game.state.units.find(row => row.id === id);
  const archer = unit(shot.archer.id);
  return {
    ticks, point: {x: projectile.x, y: projectile.y, z: projectile.z},
    targetLoss: shot.hp - unit(shot.target.id).hp,
    friendLoss: shot.friend ? shot.friendlyHp - unit(shot.friend.id).hp : 0,
    arrows: archer ? arrowsOf(archer) : undefined,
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

test('a reloaded bow shot checks shield direction from the release point', t => {
  const front = flight('shield-front');
  const rear = flight('shield-rear');
  const later = decodeGame(encodeGame(front.game));
  const archer = later.state.units.find(unit => unit.id === front.archer.id);
  const target = later.state.units.find(unit => unit.id === front.target.id);
  drawKnife(archer);
  assert.ok(archer.bowAside);
  const dx = target.x - archer.x, dz = target.z - archer.z;
  const length = Math.hypot(dx, dz);
  archer.x = target.x + dx / length * 1.5;
  archer.z = target.z + dz / length * 1.5;
  archer.y = later.travelHeight(archer.x, archer.z);
  const resumed = decodeGame(encodeGame(later));

  const frontHit = resolve(front.game, front);
  const reloadedHit = resolve(resumed, front);
  const rearHit = resolve(rear.game, rear);
  const condition = (game, id) => game.state.units.find(unit => unit.id === id).shield.condition;
  const frontCondition = condition(front.game, front.target.id);
  const resumedCondition = condition(resumed, front.target.id);
  const rearCondition = condition(rear.game, rear.target.id);
  assert.equal(front.release.matchup, COUNTER_RULES.rangedVsShield);
  assert.ok(rear.release.matchup > front.release.matchup);
  assert.equal(frontCondition, 1 - SHIELD_RULES.bronzeShield.wear * .4);
  assert.equal(resumedCondition, frontCondition);
  assert.equal(rearCondition, 1);
  assert.deepEqual(reloadedHit.point, frontHit.point);
  assert.equal(reloadedHit.arrows, front.expectedArrows);
  assert.ok(rearHit.targetLoss > frontHit.targetLoss && rearHit.targetLoss > reloadedHit.targetLoss);
  t.diagnostic(JSON.stringify({front: {release: front.release, hit: frontHit, condition: frontCondition},
    resumed: {hit: reloadedHit, condition: resumedCondition},
    rear: {release: rear.release, hit: rearHit, condition: rearCondition}}));
});

test('a raised defender keeps wall cover based on where the arrow was loosed', t => {
  const below = flight('raised-target');
  const level = flight('raised-shooter');
  const changed = decodeGame(encodeGame(level.game));
  const archer = changed.state.units.find(unit => unit.id === level.archer.id);
  assert.ok(onTop(archer));
  delete archer.wallStand;
  drawKnife(archer);
  archer.y = changed.travelHeight(archer.x, archer.z);
  assert.ok(!onTop(archer) && archer.bowAside);
  const resumed = decodeGame(encodeGame(changed));

  const covered = resolve(below.game, below);
  const uncovered = resolve(level.game, level);
  const restored = resolve(resumed, level);
  assert.equal(below.release.onWall, false);
  assert.equal(level.release.onWall, true);
  assert.ok(covered.targetLoss > 0 && uncovered.targetLoss > covered.targetLoss);
  assert.deepEqual(restored, uncovered);
  const normalized = covered.targetLoss / below.release.damage / (uncovered.targetLoss / level.release.damage);
  assert.ok(Math.abs(normalized - WALL_TOP.cover) < 1e-8);
  t.diagnostic(JSON.stringify({below: {release: below.release, hit: covered},
    level: {release: level.release, hit: uncovered}, restored, normalized}));
});

test('an aimed arrow prices the intended defender’s shield at impact after they turn', t => {
  const front = flight('shield-front');
  const rear = flight('shield-rear');
  front.target.facing += Math.PI;
  const snapshot = encodeGame(front.game);
  validateGameSnapshotForWrite(snapshot);
  const restored = decodeGame(snapshot);
  const turnedHit = resolve(front.game, front);
  const restoredHit = resolve(restored, front);
  const rearHit = resolve(rear.game, rear);
  assert.equal(front.release.matchup, COUNTER_RULES.rangedVsShield);
  assert.ok(rear.release.matchup > front.release.matchup);
  assert.equal(front.target.shield.condition, 1);
  assert.equal(restored.state.units.find(unit => unit.id === front.target.id).shield.condition, 1);
  assert.deepEqual(restoredHit, turnedHit);
  assert.deepEqual(turnedHit.point, rearHit.point);
  assert.equal(turnedHit.ticks, rearHit.ticks);
  t.diagnostic(JSON.stringify({front: front.release, rear: rear.release, turnedHit, rearHit}));
  assert.ok(rearHit.targetLoss > 0);
  assert.ok(Math.abs(turnedHit.targetLoss - rearHit.targetLoss) < 1e-8,
    'the same live rear defense must take the same hit regardless of its launch posture');
});

test('an arrow aimed at the wall top misses its defender after a native descent', t => {
  const control = flight('raised-descent');
  const descended = flight('raised-descent');
  const height = descended.target.y;
  descended.target.order = 'move';
  const snapshot = encodeGame(descended.game);
  validateGameSnapshotForWrite(snapshot);
  const restored = decodeGame(snapshot);
  const restoredTarget = restored.state.units.find(unit => unit.id === descended.target.id);
  const held = resolve(control.game, control);
  const down = resolve(descended.game, descended, () => wallAI(descended.game, descended.target, dt));
  const resumed = resolve(restored, descended, () => wallAI(restored, restoredTarget, dt));
  assert.equal(descended.target.wallStand, undefined);
  assert.ok(descended.target.y < height - 2);
  assert.ok(held.targetLoss > 0);
  assert.equal(down.targetLoss, 0);
  assert.deepEqual(resumed, down);
  t.diagnostic(JSON.stringify({height, ground: descended.target.y, held, down}));
});

test('the line screening a bow remains part of the release after it moves away', t => {
  const shot = flight('shield-screen');
  const launch = shot.game.state.projectiles[0].bowLaunch;
  assert.equal(launch.covered, true);
  shot.target.facing += Math.PI;
  const snapshot = encodeGame(shot.game);
  validateGameSnapshotForWrite(snapshot);
  const moved = decodeGame(snapshot);
  const screen = moved.state.units.find(unit => unit.id === shot.screen.id);
  screen.x -= 20;
  screen.y = moved.travelHeight(screen.x, screen.z);
  const unchanged = resolve(shot.game, shot);
  const resumed = resolve(decodeGame(encodeGame(moved)), shot);
  assert.ok(unchanged.targetLoss > 0);
  assert.deepEqual(resumed, unchanged);
  const legacy = structuredClone(snapshot);
  delete legacy.state.projectiles[0].bowLaunch.covered;
  assert.doesNotThrow(() => decodeGame(legacy));
  const malformed = structuredClone(snapshot);
  malformed.state.projectiles[0].bowLaunch.covered = 'yes';
  assert.throws(() => decodeGame(malformed), /bow launch/);
  t.diagnostic(JSON.stringify({covered: launch.covered, unchanged, resumed}));
});

test('a trained archer’s released arrow keeps its force after the shooter is lost', t => {
  const shot = flight('trained');
  const lost = decodeGame(encodeGame(shot.game));
  lost.state.units = lost.state.units.filter(unit => unit.id !== shot.archer.id);
  const snapshot = encodeGame(lost);
  validateGameSnapshotForWrite(snapshot);
  const force = snapshot.state.projectiles[0].bowLaunch.trainingForce;
  assert.equal(force, 1 + 3 * BATTLE_RULES.levelForce + .75 * BATTLE_RULES.drillForce);
  const restored = decodeGame(snapshot);
  const aliveHit = resolve(shot.game, shot);
  const lostHit = resolve(restored, shot);
  assert.equal(aliveHit.arrows, shot.expectedArrows);
  assert.equal(lostHit.arrows, undefined);
  assert.deepEqual(aliveHit.point, lostHit.point);
  assert.equal(aliveHit.ticks, lostHit.ticks);
  assert.ok(aliveHit.targetLoss > 0 && lostHit.targetLoss > 0);
  t.diagnostic(JSON.stringify({aliveHit, lostHit}));
  assert.equal(lostHit.targetLoss, aliveHit.targetLoss);
  const legacy = structuredClone(snapshot);
  delete legacy.state.projectiles[0].bowLaunch.trainingForce;
  const legacyHit = resolve(decodeGame(legacy), shot);
  assert.ok(Math.abs(legacyHit.targetLoss * force - lostHit.targetLoss) < 1e-8);
  const malformed = structuredClone(snapshot);
  malformed.state.projectiles[0].bowLaunch.trainingForce = .5;
  assert.throws(() => decodeGame(malformed), /bow launch/);
});
