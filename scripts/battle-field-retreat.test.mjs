import assert from 'node:assert/strict';
import test from 'node:test';
import {breakAndRun, nearestEnemy, rallyNow, withdrawFighters} from '../src/game/battle.ts';
import {beginFight, buildField, outOfIt, plainField, resultOf, rosterOf} from '../src/game/battleField.ts';
import {applyEngineCommand} from '../src/game/engineDispatch.ts';
import {mulberry32} from '../src/game/rng.ts';

const step = .05;
const elapsed = (g, from) => Number((g.state.time - from).toFixed(2));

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
  withRiderField((g, mine, start) => {
    advance(g, 60);
    const present = mine.filter(unit => !outOfIt(g, unit));
    assert.equal(present.length, 1);
    const [rider] = present;
    assert.equal(rider.id, 1000);
    assert.ok(rider.hp > rider.maxHp / 2);
    assert.equal(rider.order, 'hold');
    assert.equal(rider.workReason, 'Rallied — ready again');
    assert.ok(!rider.rout && !rider.withdraw && !rider.assault && !rider.target);
    assert.ok(nearestEnemy(g, [rider]), 'a foe is visible');
    assert.equal(resultOf(g), null);
    run(g, rider, start);
  });
}

for (const kind of [null, 'hold-selected']) {
  test(kind ? 'explicit Hold keeps the rallied rider at his post' : 'a lone rallied rider waiting for orders keeps the field unresolved', () => {
    withRalliedRider((g, rider) => {
      if (kind) assert.equal(applyEngineCommand(g, {kind, unitIds: [rider.id]}).accepted, true);
      const {x, z} = rider;
      advance(g, 20);
      assert.ok(!rider.assault && !rider.withdraw);
      assert.equal(rider.order, 'hold');
      assert.deepEqual([rider.x, rider.z], [x, z]);
      assert.equal(resultOf(g), null);
    });
  });
}

test('an explicit Attack from the rallied rider produces fresh combat damage', t => {
  withRalliedRider((g, rider, start) => {
    const damage = g.applyCombatDamage.bind(g);
    let joinedAt;
    g.applyCombatDamage = (team, target, amount, sourceId, ...rest) => {
      const hp = target.hp;
      damage(team, target, amount, sourceId, ...rest);
      if (target.hp < hp && (target === rider || sourceId === rider.id)) joinedAt ??= elapsed(g, start);
    };
    assert.equal(applyEngineCommand(g, {kind: 'assault', unitIds: [rider.id]}).accepted, true);
    assert.ok(rider.assault, 'the normal command assigned an assault');
    advance(g, 30, () => joinedAt !== undefined);
    assert.ok(joinedAt !== undefined);
    t.diagnostic(`fresh combat at ${joinedAt}s`);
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
