import assert from 'node:assert/strict';
import test from 'node:test';
import {ARMOR_RULES, armorMovementMultiplier, wornArmor} from '../src/game/armor.ts';
import {blowWatch, enableCombatDoctrine, formationOf} from '../src/game/combatDoctrine.ts';
import {applyEngineCommand} from '../src/game/engineDispatch.ts';
import {decodeGame, encodeGame} from '../src/game/persistence.ts';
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

function prepareFight() {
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

  // Authored opponents only. The maker and the delivered armor stay where work ended.
  const spear = game.spawnUnit('spearman', maker.x, maker.z, 0);
  const from = Array.from({length: 16}, (_, i) => {
    const angle = i * Math.PI / 8;
    return {x: spear.x + 5 * Math.sin(angle), z: spear.z + 5 * Math.cos(angle), angle};
  }).find(point => game.walkable(point.x, point.z) &&
    game.workBoard.connected(game, spear.x, spear.z, point.x, point.z));
  assert.ok(from, 'a rider can approach on the same dry ground');
  const rider = game.spawnUnit('cavalry', from.x, from.z, 1);
  spear.facing = from.angle;
  rider.facing = from.angle + Math.PI;
  spear.jobLock = true;
  spear.order = 'hold';
  rider.order = 'hold';
  enableCombatDoctrine(game);
  game.makeHostile(1);
  game.state.paused = true;
  return {start: encodeGame(game), spearId: spear.id, riderId: rider.id, armor: identity(asset), paid,
    productionSeconds: asset.createdAt - started, progress: project.progress};
}

function firstHit(fixture, equip) {
  Math.random = mulberry32(17);
  let game = decodeGame(structuredClone(fixture.start));
  if (equip) command(game, {kind: 'equip-armor', unitId: fixture.spearId, armorId: fixture.armor.id});
  game = reload(game);
  const spear = game.state.units.find(unit => unit.id === fixture.spearId);
  const rider = game.state.units.find(unit => unit.id === fixture.riderId);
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

test('one paid armor asset changes a matched native mounted strike and retains wear after strict reload', t => {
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
