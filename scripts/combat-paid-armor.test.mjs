import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import test from 'node:test';
import {ARMOR_RULES, armorMovementMultiplier, wornArmor} from '../src/game/armor.ts';
import {arrowsOf, drawKnife} from '../src/game/arms/quiver.ts';
import {COUNTER_RULES} from '../src/game/combatCounters.ts';
import {blowWatch, enableCombatDoctrine, formationOf} from '../src/game/combatDoctrine.ts';
import {applyEngineCommand} from '../src/game/engineDispatch.ts';
import {decodeGame, encodeGame, validateGameSnapshotForWrite} from '../src/game/persistence.ts';
import {mulberry32} from '../src/game/rng.ts';
import {nativeDairyVillage} from './helpers/native-dairy-village.mjs';

const reload = game => decodeGame(structuredClone(encodeGame(game)));
const position = ({x, y, z}) => ({x, y, z});
const identity = ({id, team, kind, projectId, createdAt}) => ({id, team, kind, projectId, createdAt});
const inventory = game => {
  const {cloth, cordage} = game.tribe(0).items;
  return {cloth, cordage};
};

function command(game, order) {
  const result = applyEngineCommand(game, order);
  assert.equal(result.accepted, true, result.reason);
}

function stepUntil(game, seconds, done) {
  game.state.paused = false;
  for (let i = 0; i < seconds * 5 && !done(); i++) game.step(.2);
  assert.deepEqual(game.simulationErrors, []);
  assert.ok(done(), 'the native simulation reached the expected event');
}

let paidSnapshot;

function prepareArmor() {
  if (paidSnapshot) return paidSnapshot;
  const random = Math.random;
  Math.random = mulberry32(42);
  try {
    paidSnapshot = craftArmor();
    return paidSnapshot;
  } finally {
    Math.random = random;
  }
}

function craftArmor() {
  const fixture = nativeDairyVillage();
  const game = decodeGame(fixture.save);
  const maker = game.state.units.find(unit => unit.id === fixture.worker);
  const home = game.campOf(0);
  let tailor;
  for (let radius = 14; radius <= 50 && !tailor; radius += 4) {
    for (let i = 0; i < 24 && !tailor; i++) {
      const x = home.x + Math.cos(i * Math.PI / 12) * radius;
      const z = home.z + Math.sin(i * Math.PI / 12) * radius;
      if (game.placementIssue('tailor', x, z, 0)) continue;
      const candidate = game.makeBld('tailor', x, z, 0);
      if (game.interactionSpot(maker, candidate)) tailor = candidate;
    }
  }
  assert.ok(tailor, 'the tailor has a valid site on generated terrain');
  game.state.buildings.push(tailor);
  game.rebuildWalk();

  const offered = {cloth: 14, cordage: 7};
  Object.assign(game.tribe(0).items, offered);
  command(game, {kind: 'begin-production', recipe: 'sewPaddedArmor', workplaceId: tailor.id, unitId: maker.id});
  const paid = {cloth: offered.cloth - ARMOR_RULES.cloth, cordage: offered.cordage - ARMOR_RULES.cordage};
  assert.deepEqual(inventory(game), paid);
  const project = game.state.production.projects.find(row => row.recipe === 'sewPaddedArmor');
  assert.ok(project);
  const started = game.state.time;
  stepUntil(game, 240, () => project.phase === 'complete');
  assert.equal(game.state.armor.assets.length, 1);
  const [asset] = game.state.armor.assets;
  assert.equal(asset.projectId, project.id);
  assert.equal(game.state.armor.metrics.crafted, 1);
  assert.equal(asset.holder.kind, 'cache');
  assert.equal(asset.condition, 1);
  assert.deepEqual(inventory(game), paid);

  return {start: encodeGame(game), makerId: maker.id, armor: identity(asset), paid,
    productionSeconds: asset.createdAt - started, progress: project.progress};
}

function prepareFight(attackerType = 'cavalry', distance = 5) {
  const crafted = prepareArmor();
  const game = decodeGame(structuredClone(crafted.start));
  const maker = game.state.units.find(unit => unit.id === crafted.makerId);
  // Authored opponents only. The maker and the delivered armor stay where work ended.
  const spear = game.spawnUnit('spearman', maker.x, maker.z, 0);
  const from = Array.from({length: 16}, (_, i) => {
    const angle = i * Math.PI / 8;
    return {x: spear.x + distance * Math.sin(angle), z: spear.z + distance * Math.cos(angle), angle};
  }).find(point => game.walkable(point.x, point.z) &&
    game.workBoard.connected(game, spear.x, spear.z, point.x, point.z));
  assert.ok(from, 'the attacker starts on connected dry ground');
  const attacker = game.spawnUnit(attackerType, from.x, from.z, 1);
  spear.facing = from.angle;
  attacker.facing = from.angle + Math.PI;
  spear.jobLock = true;
  spear.order = 'hold';
  attacker.order = 'hold';
  enableCombatDoctrine(game);
  game.makeHostile(1);
  game.state.paused = true;
  return {...crafted, start: encodeGame(game), spearId: spear.id, attackerId: attacker.id};
}

function firstHit(fixture, equip) {
  Math.random = mulberry32(17);
  let game = decodeGame(structuredClone(fixture.start));
  if (equip) command(game, {kind: 'equip-armor', unitId: fixture.spearId, armorId: fixture.armor.id});
  game = reload(game);
  const spear = game.state.units.find(unit => unit.id === fixture.spearId);
  const rider = game.state.units.find(unit => unit.id === fixture.attackerId);
  const [asset] = game.state.armor.assets;
  assert.deepEqual(identity(asset), fixture.armor);
  assert.equal(asset.condition, 1);
  assert.equal(wornArmor(game, spear)?.id, equip ? asset.id : undefined);
  assert.equal(formationOf(game, spear), undefined);
  assert.equal(formationOf(game, rider), undefined);
  const mobility = armorMovementMultiplier(game, spear);
  const start = {spear: position(spear), rider: position(rider), spearHp: spear.hp, riderHp: rider.hp};
  const clock = game.state.time;
  rider.order = 'attack';
  rider.target = spear;
  let hit, matchup, regular = false;
  blowWatch.set(game, (team, applied) => {
    if (regular && team === rider.team) matchup = applied;
  });
  const deal = game.dealDamage.bind(game);
  const apply = game.applyCombatDamage.bind(game);
  game.dealDamage = (attacker, target, ...args) => {
    regular = attacker === rider && target === spear;
    try {
      return deal(attacker, target, ...args);
    } finally {
      regular = false;
    }
  };
  game.applyCombatDamage = (team, target, amount, sourceId, ...args) => {
    const hp = target.hp;
    const matched = sourceId === rider.id && target === spear;
    const contact = matched && {spear: position(spear), rider: position(rider),
      matchup, regular, amount, seconds: game.state.time - clock, hp};
    const result = apply(team, target, amount, sourceId, ...args);
    if (contact && spear.hp < hp) hit ??= {...contact, loss: hp - spear.hp};
    return result;
  };
  stepUntil(game, 15, () => !!hit);
  assert.ok(hit.regular && hit.matchup, 'a native regular rider strike landed first');
  blowWatch.delete(game);
  assert.ok(spear.hp > 0 && hit.hp === start.spearHp, 'the matched blow is first and nonlethal');
  assert.equal(game.state.armor.assets.length, 1);
  const record = {start, hit, mobility, condition: asset.condition, prevented: game.state.armor.metrics.damagePrevented};
  game = reload(game);
  const saved = game.state.armor.assets[0];
  assert.equal(game.state.armor.assets.length, 1);
  assert.deepEqual(identity(saved), fixture.armor);
  assert.deepEqual(saved.holder, asset.holder);
  assert.equal(saved.condition, record.condition);
  assert.equal(game.state.armor.metrics.crafted, 1);
  assert.equal(game.state.armor.metrics.damagePrevented, record.prevented);
  assert.deepEqual(inventory(game), fixture.paid);
  assert.equal(game.state.units.find(unit => unit.id === spear.id).hp, spear.hp);
  return {game, record};
}

if (process.argv[2] !== '--arrow-witness') test('one paid armor asset changes a matched native mounted strike and retains wear after strict reload', t => {
  const random = Math.random;
  Math.random = mulberry32(42);
  try {
    const fixture = prepareFight();
    const cached = firstHit(fixture, false);
    const worn = firstHit(fixture, true);
    assert.deepEqual(cached.record.start, worn.record.start);
    const {loss: normalLoss, spear: normalSpear, rider: normalRider, ...normalContact} = cached.record.hit;
    const {loss: armoredLoss, spear: armoredSpear, rider: armoredRider, ...armoredContact} = worn.record.hit;
    const contactOffset = (left, right) => Math.hypot(left.x - right.x, left.y - right.y, left.z - right.z);
    assert.ok(contactOffset(normalSpear, armoredSpear) < .05);
    assert.ok(contactOffset(normalRider, armoredRider) < .05);
    assert.deepEqual(armoredContact, normalContact, 'the branches reached the same strike and counter matchup');
    assert.ok(normalLoss > 0 && armoredLoss > 0 && armoredLoss < normalLoss);
    assert.ok(Math.abs(armoredLoss / normalLoss - (1 - ARMOR_RULES.protection)) < 1e-8);
    assert.equal(cached.record.prevented, 0);
    assert.equal(cached.record.condition, 1);
    assert.ok(worn.record.prevented > 0 && worn.record.condition > 0 && worn.record.condition < 1);
    assert.ok(Math.abs(worn.record.condition - (1 - worn.record.prevented / ARMOR_RULES.protection *
      ARMOR_RULES.conditionLossPerIncomingDamage)) < 1e-8);
    assert.equal(cached.record.mobility, 1);
    assert.equal(worn.record.mobility, ARMOR_RULES.movementMultiplier);
    assert.equal(cached.game.state.armor.assets[0].holder.kind, 'cache');
    assert.equal(worn.game.state.armor.assets[0].holder.id, fixture.spearId);

    command(worn.game, {kind: 'unequip-armor', unitId: fixture.spearId});
    let returned = reload(worn.game);
    assert.deepEqual(returned.state.armor.assets[0].holder, cached.game.state.armor.assets[0].holder);
    assert.equal(returned.state.armor.assets[0].condition, worn.record.condition);
    command(returned, {kind: 'equip-armor', unitId: fixture.spearId, armorId: fixture.armor.id});
    returned = reload(returned);
    const reequipped = wornArmor(returned, returned.state.units.find(unit => unit.id === fixture.spearId));
    assert.deepEqual(identity(reequipped), fixture.armor);
    assert.equal(reequipped.condition, worn.record.condition);
    assert.equal(returned.state.armor.assets.length, 1);
    assert.equal(returned.state.armor.metrics.crafted, 1);
    assert.deepEqual(inventory(returned), fixture.paid);
    t.diagnostic(JSON.stringify({asset: fixture.armor, paidStock: fixture.paid,
      productionSeconds: fixture.productionSeconds, work: fixture.progress,
      cached: cached.record, worn: worn.record, conditionAfterReequip: reequipped.condition}));
  } finally {
    Math.random = random;
  }
});

function arrowWitness(fixture, equip) {
  Math.random = mulberry32(17);
  let game = decodeGame(fixture.start);
  if (equip) command(game, {kind: 'equip-armor', unitId: fixture.spearId, armorId: fixture.armor.id});
  game = reload(game);
  const spear = game.state.units.find(unit => unit.id === fixture.spearId);
  const archer = game.state.units.find(unit => unit.id === fixture.attackerId);
  assert.deepEqual(identity(game.state.armor.assets[0]), fixture.armor);
  assert.equal(wornArmor(game, spear)?.id, equip ? fixture.armor.id : undefined);
  const start = {spear: position(spear), archer: position(archer), spearHp: spear.hp, arrows: arrowsOf(archer)};
  const clock = game.state.time;
  const releases = [];
  let matchup, launchRecord, inFlight = false, impact;
  blowWatch.set(game, (team, applied) => {
    if (team === archer.team) matchup = applied;
  });
  const fire = game.fireArrow.bind(game);
  game.fireArrow = (from, target, ...args) => {
    if (from !== archer || target !== spear) return fire(from, target, ...args);
    const arrows = arrowsOf(archer);
    matchup = undefined;
    const result = fire(from, target, ...args);
    const projectile = game.state.projectiles.at(-1);
    if (arrowsOf(archer) === arrows) return result;
    assert.equal(arrowsOf(archer), arrows - 1);
    assert.equal(projectile.attackerId, archer.id);
    assert.equal(projectile.target, spear);
    assert.equal(projectile.meant, matchup.multiplier);
    launchRecord = {projectile, index: releases.length};
    releases.push({seconds: game.state.time - clock, arrows: arrowsOf(archer), matchup,
      position: position(projectile), velocity: [projectile.vx, projectile.vy, projectile.vz],
      damage: projectile.dmg});
    return result;
  };
  const advance = game.updateProjectiles.bind(game);
  game.updateProjectiles = (...args) => {
    inFlight = true;
    try {
      return advance(...args);
    } finally {
      inFlight = false;
    }
  };
  const apply = game.applyCombatDamage.bind(game);
  game.applyCombatDamage = (team, target, damage, sourceId, ...args) => {
    const hp = target.hp;
    const result = apply(team, target, damage, sourceId, ...args);
    if (sourceId === archer.id && target === spear && spear.hp < hp) {
      assert.ok(inFlight, 'this damage came from an actual arrow collision');
      assert.equal(damage, launchRecord.projectile.dmg, 'the arrow reached its intended target');
      impact ??= {index: launchRecord.index, seconds: game.state.time - clock, damage, loss: hp - spear.hp};
    }
    return result;
  };
  // Run the ordinary Battle Field step so the nearby village militia does not
  // intercept the controlled shot before it reaches the posted spear.
  game.fieldOnly = true;
  game.fieldQuiet = true;
  archer.order = 'attack';
  archer.target = spear;
  game.state.paused = false;
  for (let i = 0; i < 240 && !impact; i++) game.step(.05);
  assert.ok(impact, JSON.stringify({releases, start, now: {archer: position(archer), order: archer.order,
    target: archer.target?.id, reason: archer.workReason, hp: archer.hp, ammo: arrowsOf(archer), spear: position(spear),
    spearHp: spear.hp, spearOrder: spear.order, spearReason: spear.workReason}, errors: game.simulationErrors}));
  assert.ok(impact.seconds > releases[impact.index].seconds, 'the arrow was in flight before impact');
  assert.deepEqual(game.simulationErrors, []);
  assert.ok(spear.hp > 0 && spear.hp < start.spearHp);
  const state = game.state.armor;
  const snapshot = {hp: spear.hp, holder: state.assets[0].holder, arrows: arrowsOf(archer),
    condition: state.assets[0].condition, prevented: state.metrics.damagePrevented};
  game = reload(game);
  const saved = game.state.armor;
  assert.equal(saved.assets.length, 1);
  assert.deepEqual(identity(saved.assets[0]), fixture.armor);
  assert.deepEqual(saved.assets[0].holder, snapshot.holder);
  assert.equal(saved.assets[0].condition, snapshot.condition);
  assert.equal(saved.metrics.damagePrevented, snapshot.prevented);
  assert.equal(saved.metrics.crafted, 1);
  assert.deepEqual(inventory(game), fixture.paid);
  assert.equal(game.state.units.find(unit => unit.id === spear.id).hp, snapshot.hp);
  assert.equal(arrowsOf(game.state.units.find(unit => unit.id === archer.id)), snapshot.arrows);
  return {start, releases, impact, ...snapshot};
}

if (process.argv[2] === '--arrow-witness') {
  const fixture = JSON.parse(readFileSync(0, 'utf8'));
  const record = arrowWitness(fixture, process.argv[3] === 'worn');
  console.log(JSON.stringify(record));
} else {
  test('one paid armor asset changes a matched native arrow at release and at collision', t => {
    const priorRandom = Math.random;
    let fixture;
    Math.random = mulberry32(42);
    try {
      fixture = prepareFight('archer', 7);
    } finally {
      Math.random = priorRandom;
    }
    const path = fileURLToPath(import.meta.url);
    // A fresh process resets archery's module-level shot sequence for each branch.
    const trial = holder => JSON.parse(execFileSync(process.execPath,
      [...process.execArgv, path, '--arrow-witness', holder],
      {input: JSON.stringify(fixture), encoding: 'utf8', timeout: 30000}));
    const cached = trial('cached');
    const worn = trial('worn');
    assert.deepEqual(cached.start, worn.start);
    assert.equal(cached.releases.length, worn.releases.length);
    assert.equal(cached.impact.index, worn.impact.index);
    for (const [i, normal] of cached.releases.entries()) {
      const armored = worn.releases[i];
      assert.equal(normal.matchup.multiplier, COUNTER_RULES.rangedVsUnarmoured);
      assert.equal(armored.matchup.multiplier, COUNTER_RULES.rangedVsArmoured);
      assert.equal(armored.seconds, normal.seconds);
      assert.equal(armored.arrows, normal.arrows);
      assert.deepEqual(armored.position, normal.position);
      assert.deepEqual(armored.velocity, normal.velocity);
      assert.equal(armored.damage / normal.damage, COUNTER_RULES.rangedVsArmoured / COUNTER_RULES.rangedVsUnarmoured);
    }
    assert.equal(worn.impact.seconds, cached.impact.seconds);
    const ratio = worn.impact.damage / cached.impact.damage;
    assert.ok(Math.abs(worn.impact.loss / cached.impact.loss - ratio * (1 - ARMOR_RULES.protection)) < 1e-8);
    assert.equal(cached.prevented, 0);
    assert.equal(cached.condition, 1);
    assert.ok(worn.prevented > 0 && worn.condition < 1);
    assert.ok(Math.abs(worn.condition - (1 - worn.prevented / ARMOR_RULES.protection *
      ARMOR_RULES.conditionLossPerIncomingDamage)) < 1e-8);
    assert.equal(cached.holder.kind, 'cache');
    assert.equal(worn.holder.id, fixture.spearId);
    t.diagnostic(JSON.stringify({asset: fixture.armor, paidStock: fixture.paid, cached, worn}));
  });
}

function aimedArmorFlight(fixture, wornAtRelease) {
  const game = decodeGame(structuredClone(fixture.start));
  const target = game.state.units.find(unit => unit.id === fixture.spearId);
  const archer = game.state.units.find(unit => unit.id === fixture.attackerId);
  const maker = game.state.units.find(unit => unit.id === fixture.makerId);
  const dx = archer.x - target.x, dz = archer.z - target.z, distance = Math.hypot(dx, dz);
  const side = [3, -3, 4, -4].map(offset => ({x: target.x + offset * dz / distance, z: target.z - offset * dx / distance}))
    .find(({x, z}) => game.walkable(x, z) && game.workBoard.connected(game, maker.x, maker.z, x, z));
  assert.ok(side, 'the maker can stand outside the test lane');
  Object.assign(maker, side, {y: game.travelHeight(side.x, side.z)});
  if (wornAtRelease) command(game, {kind: 'equip-armor', unitId: target.id, armorId: fixture.armor.id});
  const ammo = arrowsOf(archer);
  const y = archer.y + 1.2, ty = target.y + 1.2, time = .4;
  game.fireArrow(archer, target, {y, tx: target.x, ty, tz: target.z,
    vx: (target.x - archer.x) / time, vy: (ty - y) / time + .5 * 9.8 * time,
    vz: (target.z - archer.z) / time, life: 1, share: .5});
  assert.equal(arrowsOf(archer), ammo - 1);
  game.state.time += .05;
  game.updateProjectiles(.05);
  const [shot] = game.state.projectiles;
  assert.equal(game.state.projectiles.length, 1);
  assert.equal(shot.target, target);
  assert.equal(shot.meant, wornAtRelease ? COUNTER_RULES.rangedVsArmoured : COUNTER_RULES.rangedVsUnarmoured);
  return {snapshot: encodeGame(game), ammo: ammo - 1, launchMultiplier: shot.meant};
}

function resolveArmorFlight(fixture, flight, wornAtImpact) {
  let game = decodeGame(structuredClone(flight.snapshot));
  const unit = id => game.state.units.find(row => row.id === id);
  let target = unit(fixture.spearId);
  if (wornAtImpact && !wornArmor(game, target)) {
    command(game, {kind: 'equip-armor', unitId: target.id, armorId: fixture.armor.id});
  } else if (!wornAtImpact && wornArmor(game, target)) {
    command(game, {kind: 'unequip-armor', unitId: target.id});
  }
  const snapshot = encodeGame(game);
  validateGameSnapshotForWrite(snapshot);
  game = decodeGame(snapshot);
  target = unit(fixture.spearId);
  assert.equal(wornArmor(game, target)?.id, wornAtImpact ? fixture.armor.id : undefined);
  const [shot] = game.state.projectiles;
  assert.equal(shot.target, target, 'the original target survives Continue');
  const hp = target.hp;
  let incoming;
  const apply = game.applyCombatDamage.bind(game);
  game.applyCombatDamage = (team, receiver, amount, sourceId, ...rest) => {
    assert.equal(receiver, target);
    assert.equal(sourceId, fixture.attackerId);
    assert.equal(incoming, undefined);
    incoming = amount;
    return apply(team, receiver, amount, sourceId, ...rest);
  };
  let ticks = 0;
  for (; ticks < 20 && game.state.projectiles.length; ticks++) {
    game.state.time += .05;
    game.updateProjectiles(.05);
  }
  assert.ok(incoming > 0 && target.hp > 0 && target.hp < hp);
  assert.equal(game.state.projectiles.length, 0);
  assert.deepEqual(game.simulationErrors, []);
  const result = {incoming, loss: hp - target.hp, ticks, position: position(shot)};
  const armor = game.state.armor.assets[0];
  game = reload(game);
  const [saved] = game.state.armor.assets;
  assert.equal(game.state.armor.assets.length, 1);
  assert.equal(game.state.armor.metrics.crafted, 1);
  assert.deepEqual(identity(saved), fixture.armor);
  assert.deepEqual(saved.holder, armor.holder);
  assert.equal(saved.condition, armor.condition);
  assert.deepEqual(inventory(game), fixture.paid);
  assert.equal(arrowsOf(unit(fixture.attackerId)), flight.ammo);
  assert.equal(unit(fixture.spearId).hp, hp - result.loss);
  return {...result, condition: saved.condition, holder: saved.holder.kind};
}

if (process.argv[2] !== '--arrow-witness') {
  test('paid armor equipped or stored during flight protects the intended defender through Continue', t => {
    const random = Math.random;
    t.after(() => { Math.random = random; });
    Math.random = mulberry32(42);
    const fixture = prepareFight('archer', 7);
    const bare = aimedArmorFlight(fixture, false);
    const armored = aimedArmorFlight(fixture, true);
    const stayedBare = resolveArmorFlight(fixture, bare, false);
    const equipped = resolveArmorFlight(fixture, bare, true);
    const stored = resolveArmorFlight(fixture, armored, false);
    const stayedArmored = resolveArmorFlight(fixture, armored, true);
    t.diagnostic(JSON.stringify({asset: fixture.armor, paidStock: fixture.paid,
      launch: [bare.launchMultiplier, armored.launchMultiplier], stayedBare, equipped, stored, stayedArmored}));
    const sameImpact = (a, b) => {
      assert.deepEqual(a.position, b.position);
      assert.equal(a.ticks, b.ticks);
      assert.equal(a.holder, b.holder);
      for (const key of ['incoming', 'loss', 'condition']) assert.ok(Math.abs(a[key] - b[key]) < 1e-8, key);
    };
    sameImpact(stayedBare, stored);
    sameImpact(stayedArmored, equipped);
    assert.deepEqual(stayedBare.position, equipped.position);
    assert.equal(stayedBare.ticks, equipped.ticks);
    assert.equal(stayedBare.condition, 1);
    assert.equal(stayedBare.holder, 'cache');
    assert.equal(equipped.holder, 'unit');
    assert.ok(equipped.condition < 1 && equipped.loss < stayedBare.loss);
    const ratio = COUNTER_RULES.rangedVsArmoured / COUNTER_RULES.rangedVsUnarmoured;
    assert.ok(Math.abs(equipped.incoming / stayedBare.incoming - ratio) < 1e-8);
    assert.ok(Math.abs(equipped.loss / stayedBare.loss - ratio * (1 - ARMOR_RULES.protection)) < 1e-8);
  });
}

function prepareInterception() {
  const crafted = prepareArmor();
  const game = decodeGame(structuredClone(crafted.start));
  const cache = game.state.armor.assets[0].holder;
  const lanes = Array.from({length: 16}, (_, i) => {
    const angle = i * Math.PI / 8;
    return distance => ({x: cache.x + Math.sin(angle) * distance, z: cache.z + Math.cos(angle) * distance});
  });
  const lane = lanes.find(at => {
    const mark = at(-3);
    const height = game.travelHeight(mark.x, mark.z);
    return Array.from({length: 12}, (_, i) => at(i - 3)).every(({x, z}) =>
      game.walkable(x, z) && Math.abs(game.travelHeight(x, z) - height) < .4);
  });
  assert.ok(lane, 'two reachable camp positions and a clear line beyond');
  const spawn = (type, offset, team) => {
    const {x, z} = lane(offset);
    const unit = game.spawnUnit(type, x, z, team);
    unit.order = 'hold';
    return unit;
  };
  const intended = spawn('spearman', -3, 0);
  const interceptor = spawn('spearman', 3, 0);
  const archer = spawn('archer', 8, 1);
  game.makeHostile(1);
  enableCombatDoctrine(game);
  return {...crafted, start: encodeGame(game), intendedId: intended.id, interceptorId: interceptor.id, attackerId: archer.id};
}

function interceptedShot(fixture, wearerId, shooter = 'bow') {
  let game = decodeGame(structuredClone(fixture.start));
  command(game, {kind: 'equip-armor', unitId: wearerId, armorId: fixture.armor.id});
  game = reload(game);
  const unit = id => game.state.units.find(row => row.id === id);
  const intended = unit(fixture.intendedId);
  const archer = unit(fixture.attackerId);
  const ammo = arrowsOf(archer);
  const clock = game.state.time;
  const y = archer.y + 1.2, ty = intended.y + 1.2, time = .5;
  // Native aimed release keeps the intended mark the same in both trials.
  game.fireArrow(archer, intended, {y, tx: intended.x, ty, tz: intended.z,
    vx: (intended.x - archer.x) / time, vy: (ty - y) / time + .5 * 9.8 * time,
    vz: (intended.z - archer.z) / time, life: 1, share: 1});
  const [projectile] = game.state.projectiles;
  assert.equal(projectile.target, intended);
  assert.equal(arrowsOf(archer), ammo - 1);
  const release = {multiplier: projectile.meant, damage: projectile.dmg,
    position: position(projectile), velocity: [projectile.vx, projectile.vy, projectile.vz]};
  if (shooter === 'knife') {
    drawKnife(archer);
    assert.ok(archer.bowAside && archer.range < 8);
    // A shooter drawing a knife can walk ahead of the release point.
    // That person must not count as a separate soldier screening the bow.
    const distance = Math.hypot(intended.x - archer.x, intended.z - archer.z);
    archer.x += (intended.x - archer.x) / distance;
    archer.z += (intended.z - archer.z) / distance;
    archer.y = game.travelHeight(archer.x, archer.z);
  }
  if (shooter === 'lost') {
    archer.hp = 0;
    game.state.units = game.state.units.filter(row => row !== archer);
  }
  game.state.time += .05;
  game.updateProjectiles(.05);
  assert.equal(game.state.projectiles.length, 1);
  const checkpoint = encodeGame(game);
  if (shooter === 'lost') {
    const legacy = structuredClone(checkpoint);
    delete legacy.state.projectiles[0].bowLaunch;
    assert.doesNotThrow(() => decodeGame(legacy));
    const malformed = structuredClone(checkpoint);
    malformed.state.projectiles[0].bowLaunch.range = 1;
    assert.throws(() => decodeGame(malformed), /bow launch/);
  }
  game = decodeGame(structuredClone(checkpoint));
  assert.equal(game.state.projectiles[0].target, unit(fixture.intendedId));
  const hp = {intended: unit(fixture.intendedId).hp, interceptor: unit(fixture.interceptorId).hp};
  let impact;
  const damage = game.applyCombatDamage.bind(game);
  game.applyCombatDamage = (team, target, amount, sourceId, ...rest) => {
    assert.equal(sourceId, fixture.attackerId);
    assert.equal(target, unit(fixture.interceptorId), 'the nearer enemy intercepted the arrow');
    assert.equal(impact, undefined, 'the arrow strikes once');
    impact = {applied: amount, seconds: game.state.time - clock};
    return damage(team, target, amount, sourceId, ...rest);
  };
  for (let i = 0; i < 20 && game.state.projectiles.length; i++) {
    game.state.time += .05;
    game.updateProjectiles(.05);
  }
  assert.ok(impact);
  assert.deepEqual(game.simulationErrors, []);
  assert.equal(game.state.projectiles.length, 0);
  assert.equal(unit(fixture.intendedId).hp, hp.intended);
  assert.ok(unit(fixture.interceptorId).hp > 0);
  impact.loss = hp.interceptor - unit(fixture.interceptorId).hp;
  const condition = game.state.armor.assets[0].condition;
  game = reload(game);
  const [asset] = game.state.armor.assets;
  assert.equal(game.state.armor.assets.length, 1);
  assert.deepEqual(identity(asset), fixture.armor);
  assert.equal(wornArmor(game, unit(wearerId)), asset);
  assert.equal(asset.condition, condition);
  assert.equal(game.state.armor.metrics.crafted, 1);
  assert.equal(unit(fixture.intendedId).hp, hp.intended);
  assert.equal(unit(fixture.interceptorId).hp, hp.interceptor - impact.loss);
  const survivingArcher = unit(fixture.attackerId);
  if (shooter === 'lost') assert.equal(survivingArcher, undefined);
  else assert.equal(arrowsOf(survivingArcher), ammo - 1);
  assert.deepEqual(inventory(game), fixture.paid);
  return {release, impact, condition, ammo: arrowsOf(archer)};
}

if (process.argv[2] !== '--arrow-witness') {
  test('an intercepted arrow substitutes the actual enemy armor matchup after strict reload', t => {
    const random = Math.random;
    Math.random = mulberry32(43);
    try {
      const fixture = prepareInterception();
      const intended = interceptedShot(fixture, fixture.intendedId);
      const intercepted = interceptedShot(fixture, fixture.interceptorId);
      assert.equal(intended.release.multiplier, COUNTER_RULES.rangedVsArmoured);
      assert.equal(intercepted.release.multiplier, COUNTER_RULES.rangedVsUnarmoured);
      assert.deepEqual(intended.release.position, intercepted.release.position);
      assert.deepEqual(intended.release.velocity, intercepted.release.velocity);
      assert.equal(intended.impact.seconds, intercepted.impact.seconds);
      const ratio = COUNTER_RULES.rangedVsArmoured / COUNTER_RULES.rangedVsUnarmoured;
      assert.equal(intended.impact.applied / intended.release.damage, 1 / ratio);
      assert.equal(intercepted.impact.applied / intercepted.release.damage, ratio);
      assert.ok(intended.impact.loss > 0 && intercepted.impact.loss > 0);
      assert.ok(Math.abs(intercepted.impact.loss / intended.impact.loss - ratio * (1 - ARMOR_RULES.protection)) < 1e-8);
      assert.equal(intended.condition, 1);
      assert.ok(intercepted.condition > 0 && intercepted.condition < 1);
      t.diagnostic(JSON.stringify({asset: fixture.armor, intended, intercepted}));
    } finally {
      Math.random = random;
    }
  });
}


if (process.argv[2] !== '--arrow-witness') {
  test('an arrow already loosed keeps its damage when the shooter switches or dies', t => {
    const random = Math.random;
    Math.random = mulberry32(43);
    try {
      const fixture = prepareInterception();
      const bow = interceptedShot(fixture, fixture.interceptorId);
      const knife = interceptedShot(fixture, fixture.interceptorId, 'knife');
      const lost = interceptedShot(fixture, fixture.interceptorId, 'lost');
      t.diagnostic(JSON.stringify({bow, knife, lost}));
      assert.deepEqual({knife, lost}, {knife: bow, lost: bow});
    } finally {
      Math.random = random;
    }
  });
}
