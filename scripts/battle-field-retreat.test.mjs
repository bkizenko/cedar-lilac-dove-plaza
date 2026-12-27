import assert from 'node:assert/strict';
import test from 'node:test';
import {breakAndRun, nearestEnemy, rallyNow, withdrawFighters} from '../src/game/battle.ts';
import {beginFight, buildField, outOfIt, plainField, resultOf, rosterOf} from '../src/game/battleField.ts';
import {formationOf} from '../src/game/combatDoctrine.ts';
import {placeOf} from '../src/game/heldRanks.ts';
import {applyEngineCommand} from '../src/game/engineDispatch.ts';
import {mulberry32} from '../src/game/rng.ts';

const step = .05;
const elapsed = (g, from) => Number((g.state.time - from).toFixed(2));

test('a settled wounded repeat rout leaves the open field alive while other retreats keep their status', () => {
  const random = Math.random;
  Math.random = mulberry32(17);
  try {
    for (const state of ['wounded', 'healthy', 'explicit', 'no field lines']) {
      const settings = plainField();
      settings.enemy = 'still';
      settings.armies = [0, 1].map(() => ({groups: [{type: 'spearman', count: 1}], skill: 1}));
      const game = buildField(settings);
      if (state === 'no field lines') game.fieldLines = undefined;
      beginFight(game, settings);
      const {mine: [player], theirs: [rival]} = rosterOf(game);
      assert.ok(Math.hypot(player.x - rival.x, player.z - rival.z) > 40);
      breakAndRun(game, rival, 'First rout');
      rallyNow(game, rival);
      assert.equal(rival.rout, undefined);
      rival.hp = rival.maxHp * (state === 'healthy' ? .6 : .1);
      if (state === 'explicit') assert.equal(withdrawFighters(game, [rival], 'order', rival), 1);
      breakAndRun(game, rival, 'Second rout');
      // Start the final tick at the refuge, inside the field and away from enemies.
      Object.assign(rival.rout, {x: rival.x, z: rival.z});
      const hp = rival.hp;
      assert.equal(resultOf(game), null);
      game.step(step);
      assert.equal(rival.hp, hp);
      assert.equal(rival.prisoner, undefined);
      assert.equal(outOfIt(game, rival), state === 'wounded');
      assert.equal(outOfIt(game, player), false);
      if (state === 'wounded') assert.equal(resultOf(game)?.won, true);
      else assert.equal(resultOf(game), null);
      if (state === 'explicit') assert.equal(rival.withdraw?.by, 'order');
      assert.deepEqual(game.simulationErrors, []);
    }
  } finally {
    Math.random = random;
  }
});

function advance(g, seconds, done = () => false) {
  for (let i = 0; i < seconds / step && !done(); i++) g.step(step);
}

function withRiderField(run) {
  const random = Math.random;
  Math.random = mulberry32(5);
  try {
    const settings = plainField();
    settings.age = 4;
    settings.armies = [
      {groups: [{type: 'cavalry', count: 12}], skill: 1},
      {groups: [{type: 'spearman', count: 12}], skill: 1},
    ];
    const g = buildField(settings);
    const {mine} = rosterOf(g);
    beginFight(g, settings);
    assert.equal(g.issueAssault(), 12);
    const start = g.state.time;
    run(g, mine, start);
    assert.deepEqual(g.simulationErrors, []);
  } finally {
    Math.random = random;
  }
}

function withRalliedRider(run) {
  const random = Math.random;
  Math.random = mulberry32(5);
  try {
    const settings = plainField();
    settings.age = 4;
    settings.enemy = 'still';
    settings.armies = [
      {groups: [{type: 'cavalry', count: 1}], skill: 1},
      {groups: [{type: 'spearman', count: 1}], skill: 1},
    ];
    const g = buildField(settings);
    const {mine: [rider], theirs: [spear]} = rosterOf(g);
    beginFight(g, settings);
    const attack = {kind: 'assault', unitIds: [rider.id], targetId: spear.id};
    assert.equal(applyEngineCommand(g, attack).accepted, true);
    assert.ok(rider.assault, 'the rider is on Attack before the rout');
    breakAndRun(g, rider, 'The front breaks');
    assert.ok(rider.rout);
    assert.ok(!rider.assault);
    rallyNow(g, rider);

    assert.ok(rider.hp > rider.maxHp / 2);
    assert.equal(rider.order, 'hold');
    assert.equal(rider.workReason, 'Rallied — ready again');
    assert.ok(!rider.rout && !rider.withdraw && !rider.assault && !rider.target);
    assert.equal(nearestEnemy(g, [rider]), spear, 'the spear is visible');
    assert.equal(resultOf(g), null);
    run(g, rider, spear, attack);
    assert.deepEqual(g.simulationErrors, []);
  } finally {
    Math.random = random;
  }
}

test('a rider sent to attack goes in again once he has rallied: the order stands until there is a new one', () => {
  withRalliedRider((g, rider) => {
    advance(g, 3);
    assert.notEqual(rider.order, 'hold');
    assert.equal(resultOf(g), null);
  });
});

for (const kind of ['hold-selected']) {
  test(kind ? 'explicit Hold keeps the rallied rider at his post' : 'a lone rallied rider waiting for orders keeps the field unresolved', () => {
    withRalliedRider((g, rider, spear) => {
      if (kind) assert.equal(applyEngineCommand(g, {kind, unitIds: [rider.id]}).accepted, true);
      const {x, z, hp} = rider;
      const spearHp = spear.hp;
      advance(g, 20);
      assert.ok(!rider.assault && !rider.withdraw);
      assert.equal(rider.order, 'hold');
      assert.deepEqual([rider.x, rider.z, rider.hp], [x, z, hp]);
      assert.equal(spear.hp, spearHp);
      assert.equal(resultOf(g), null);
    });
  });
}

test('an explicit Attack from the rallied rider produces fresh combat damage', t => {
  withRalliedRider((g, rider, spear, attack) => {
    assert.equal(applyEngineCommand(g, {kind: 'hold-selected', unitIds: [rider.id]}).accepted, true);
    advance(g, 1);
    assert.equal(rider.order, 'hold');
    const start = g.state.time;
    const {x, z} = rider;
    const hp = spear.hp;
    const damage = g.applyCombatDamage.bind(g);
    let hitAt;
    g.applyCombatDamage = (team, target, amount, sourceId, ...rest) => {
      const before = target.hp;
      damage(team, target, amount, sourceId, ...rest);
      if (sourceId === rider.id && target === spear && target.hp < before) hitAt ??= elapsed(g, start);
    };
    assert.equal(applyEngineCommand(g, attack).accepted, true);
    assert.ok(rider.assault, 'the normal command assigned an assault');
    advance(g, 30, () => hitAt !== undefined);
    assert.ok(hitAt !== undefined, 'the selected rider dealt damage to the ordered target');
    assert.ok(spear.hp < hp);
    assert.ok(Math.hypot(rider.x - x, rider.z - z) > 20, 'the rider travelled from the held post');
    t.diagnostic(`first rider hit after ${hitAt}s for ${(hp - spear.hp).toFixed(2)} HP`);
  });
});

for (const by of ['order', 'judged']) {
  test(by === 'order' ? 'explicit Retreat waits for orders after reaching home' : 'a healthy rider can resume combat after judged fallback', t => {
    withRiderField((g, [rider], start) => {
      assert.ok(rider.assault, 'the rider had an active attack before falling back');
      if (by === 'order') {
        assert.equal(applyEngineCommand(g, {kind: 'fall-back', unitIds: [rider.id]}).accepted, true);
      } else {
        assert.equal(withdrawFighters(g, [rider], 'judged'), 1);
      }
      const retreat = rider.withdraw;
      assert.equal(retreat.by, by);
      assert.ok(Math.hypot(rider.x - retreat.x, rider.z - retreat.z) > 5, 'must actually travel home');
      advance(g, 60, () => !rider.withdraw);
      assert.ok(!rider.withdraw, 'finished the homeward trip');
      assert.ok(Math.hypot(rider.x - retreat.x, rider.z - retreat.z) < 6);
      assert.ok(!outOfIt(g, rider), 'the living rider still counts for the field');
      t.diagnostic(`arrived at ${elapsed(g, start)}s with ${rider.hp} HP in ${rider.order}: ${rider.workReason}`);
      if (by === 'judged') {
        assert.ok(rider.assault, 'judged fallback may rejoin a live fight');
        return;
      }
      assert.equal(rider.order, 'hold');
      assert.equal(rider.workReason, 'Back home — waiting for orders');
      assert.ok(!rider.assault);
      assert.equal(resultOf(g), null);
      const {x, z} = rider;
      advance(g, 5);
      assert.ok(!rider.assault && !rider.withdraw);
      assert.ok(Math.hypot(rider.x - x, rider.z - z) < 2);
      assert.equal(resultOf(g), null);
      assert.equal(applyEngineCommand(g, {kind: 'assault', unitIds: [rider.id]}).accepted, true);
      assert.ok(rider.assault, 'a fresh Attack can order a returned rider back in');
    });
  });
}


test('rally resumes explicit Retreat even while other riders remain on Attack', () => {
  withRiderField((g, [rider, ally]) => {
    assert.equal(applyEngineCommand(g, {kind: 'fall-back', unitIds: [rider.id]}).accepted, true);
    const retreat = rider.withdraw;
    assert.equal(retreat.by, 'order');
    assert.ok(ally.assault);
    breakAndRun(g, rider, 'The front breaks');
    assert.ok(rider.rout);
    assert.equal(rider.withdraw, retreat);
    rallyNow(g, rider);
    assert.ok(!rider.rout);
    assert.equal(rider.withdraw, retreat);
    assert.equal(rider.order, 'move');
    assert.ok(!rider.assault);
    assert.deepEqual([rider.tx, rider.tz], [retreat.x, retreat.z]);
    assert.ok(ally.assault, 'the ally keeps attacking');
  });
});

test('a healthy spear arriving home on explicit Retreat stays out of the front-line ranks', () => {
  const random = Math.random;
  Math.random = mulberry32(1);
  try {
    const settings = plainField();
    settings.age = 4;
    settings.armies = [
      {groups: [{type: 'spearman', count: 4}], skill: 1},
      {groups: [{type: 'cavalry', count: 4}], skill: 1},
    ];
    const g = buildField(settings);
    const {mine, theirs} = rosterOf(g);
    const [spear, ...line] = mine;
    beginFight(g, settings);
    assert.equal(applyEngineCommand(g, {kind: 'hold-selected', unitIds: mine.map(u => u.id)}).accepted, true);
    advance(g, 1);
    assert.ok(mine.every(u => placeOf(g, u)), 'four spears held real slots before the order');
    const company = formationOf(g, line[0]);
    assert.equal(company?.memberIds.length, 4);

    assert.equal(applyEngineCommand(g, {kind: 'fall-back', unitIds: [spear.id]}).accepted, true);
    const home = spear.withdraw;
    assert.equal(home?.by, 'order');
    assert.ok(Math.hypot(home.x - spear.x, home.z - spear.z) > 40);
    advance(g, 3);
    assert.equal(spear.withdraw, home);
    assert.ok(mine.every(u => !placeOf(g, u)), 'three front-line spears cannot fill the held ranks');

    advance(g, 5, () => !spear.withdraw);
    assert.ok(!spear.withdraw);
    assert.equal(spear.order, 'hold');
    assert.equal(spear.hp, spear.maxHp);
    assert.ok(theirs.every(u => Math.hypot(u.x - spear.x, u.z - spear.z) > 40));
    const {x, z} = spear;
    advance(g, 1);
    assert.deepEqual([spear.x, spear.z], [x, z], 'the returned spear stays at the home post');
    assert.equal(spear.workReason, 'Back home — waiting for orders');
    assert.ok(!placeOf(g, spear), 'a spear at home cannot refill the line');
    assert.equal(formationOf(g, spear), undefined);
    assert.equal(formationOf(g, line[0]), company, 'the other spears keep their company');
    assert.deepEqual([...company.memberIds].sort(), line.map(u => u.id).sort());
    assert.ok(line.every(u => !placeOf(g, u)));
    assert.deepEqual(g.simulationErrors, []);
  } finally {
    Math.random = random;
  }
});
