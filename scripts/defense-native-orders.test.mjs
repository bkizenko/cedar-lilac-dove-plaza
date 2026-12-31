import { raidReadiness } from '../src/game/raiders.ts';
import { isDependent } from '../src/game/settlement.ts';
import { withdrawingRaider } from '../src/game/demobilization.ts';
import { orderOf, STANDING } from '../src/game/standingOrder.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/game/sim.ts';
import { encodeGame, decodeGame, validateGameSnapshotForWrite } from '../src/game/persistence.ts';
import { createHash } from 'node:crypto';
function scenario(name, fn) {
  test(name, () => {
    const prior = Math.random;
    let seed = 70711;
    Math.random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    try {
      fn();
    } finally {
      Math.random = prior;
    }
  });
}
const hash = (a) => createHash('sha256').update(a).digest('hex');
function setup() {
  const g = new Game();
  g.reset(1, 14, { size: 1040, layout: 'pangaea' });
  g.enterIsland();
  g.state.autoWorkEnabled = false;
  g.state.conflict = 'quiet';
  g.state.weather = 'clear';
  g.state.weatherT = 10000;
  g.state.visitorTimer = 900;
  g.state.raidT = 10000;
  g.state.birthT = 10000;
  g.state.calamityT = 10000;
  for (const t of g.state.tribes) t.thinkT = 10000;
  Object.assign(g.tribe(0), { food: 1000, foodLots: { provisions: 1000 }, spears: 1, bows: 0, blades: 0 });
  g.tribe(0).survival.waterLiters = 100;
  g.state.contacts = [1, 2, 3];
  g.state.encounter = undefined;
  for (const u of g.state.units.filter((u) => u.team === 0)) u.order = 'hold';
  const u = g.state.units.find((u) => u.team === 0 && u.type === 'worker'),
    home = { ...g.campOf(0) },
    terrain = hash(Buffer.from(g.world.heights.buffer));
  g.soundRecall();
  assert.ok(
    drive(g, 40, () => g.state.units.filter((a) => a.team === 0).every((a) => !a.recalled)),
    'actual initial residents reach their supply entrance',
  );
  g.clearSelect();
  g.selectEntity(u);
  assert.equal(g.callToArms(), 1, g.state.banner);
  assert.equal(u.militia, true);
  assert.equal(g.tribe(0).spears, 0);
  return { g, u, home, terrain };
}
function detail(g, u, e) {
  return JSON.stringify({
    time: g.state.time,
    paused: g.state.paused,
    ended: g.state.ended,
    u: {
      id: u.id,
      x: u.x,
      z: u.z,
      hp: u.hp,
      type: u.type,
      order: u.order,
      emergency: u.emergency,
      target: u.target?.id,
      tx: u.tx,
      tz: u.tz,
      demob: u.demobilizing,
      reason: u.workReason,
    },
    enemy: e && { id: e.id, x: e.x, z: e.z, hp: e.hp, order: e.order },
    errors: g.simulationErrors,
  });
}
function drive(g, seconds, done = () => false) {
  const end = g.state.time + seconds;
  while (g.state.time < end && !done()) {
    const before = g.state.time;
    g.step(0.1);
    assert.ok(g.state.time > before || done(), 'paused clock');
    assert.deepEqual(g.simulationErrors, []);
    assert.equal(
      g.tribe(0).spears +
        g.tribe(0).bows +
        g.tribe(0).blades +
        g.state.units.filter((a) => a.team === 0 && a.hp > 0 && a.militia).length,
      1,
      'one finite owned weapon remains in stores or on an actual resident',
    );
  }
  return done();
}
function reachable(g, u, home, min, max, visible = true) {
  for (let r = min; r <= max; r += 2)
    for (let a = 0; a < 48; a++) {
      const x = home.x + Math.cos((a * Math.PI) / 24) * r,
        z = home.z + Math.sin((a * Math.PI) / 24) * r;
      if (
        (!visible || g.visibleAt(x, z)) &&
        g.walkable(x, z) &&
        g.workBoard.connected(g, u.x, u.z, x, z) &&
        !g.state.buildings.some(
          (b) => g.solidBuilding(b) && Math.abs(b.x - x) < b.w / 2 + 2 && Math.abs(b.z - z) < b.d / 2 + 2,
        )
      )
        return { x, z };
    }
  throw Error('no actual native reachable site');
}
// A seriously wounded sea raider may escape alive. Require the actual
// withdrawal order as well as damage below the serious injury threshold.
const repelled = (e) => e.hp <= 0 || (e.hp < e.maxHp * 0.32 && withdrawingRaider(e) && e.order === 'move');
// An idle worker goes to work and is not a horn target. Use a real
// approaching attacker on the same generated ground.
function landing(g, p, home) {
  const e = g.spawnUnit('spearman', p.x, p.z, 3);
  e.order = 'move';
  e.seaRaid = {
    x: p.x + 96,
    z: p.z,
    goalX: home.x,
    goalZ: home.z,
    phase: 'raid',
    thinkAt: 0,
    departAt: g.state.time + 480,
  };
  const ready = raidReadiness(g);
  g.state.raidCampaign = {
    active: true,
    adults: ready.adults,
    buildings: ready.buildings,
    loss: 0,
    people: g.state.units.filter((a) => a.team === 0 && a.hp > 0 && !isDependent(g, a)).map((a) => a.id),
    sites: g.state.buildings.filter((b) => b.team === 0 && g.finished(b)).map((b) => b.id),
  };
  assert.equal(e.hp, e.maxHp);
  return e;
}
scenario(
  'native terrain horn advances an existing armed resident to visible intruder and physically attacks, then finite automatic standdown',
  () => {
    const { g, u, home, terrain } = setup(),
      p = reachable(g, u, home, 12, 16),
      e = landing(g, p, home);
    const hp = e.hp;
    g.updateVision();
    g.soundDefenseHorn();
    const start = { x: u.x, z: u.z },
      xp = u.combatXP || 0;
    assert.ok(
      drive(g, 40, () => (u.combatXP || 0) > xp && e.hp < hp),
      detail(g, u, e),
    );
    assert.ok(Math.hypot(u.x - start.x, u.z - start.z) > 2, detail(g, u, e));
    assert.ok(
      drive(g, 70, () => repelled(e) && !g.state.raidCampaign.active),
      detail(g, u, e),
    );
    assert.ok(
      drive(g, 100, () => !u.militia && !u.emergency),
      detail(g, u, e),
    );
    assert.equal(g.tribe(0).spears, 1);
    assert.equal(hash(Buffer.from(g.world.heights.buffer)), terrain);
    assert.doesNotThrow(() => decodeGame(encodeGame(g)));
  },
);
scenario(
  'new direct Move and Attack remain authoritative after a native horn and through ordinary periodic reviews',
  () => {
    const { g, u, home, terrain } = setup(),
      p = reachable(g, u, home, 12, 16),
      e = g.spawnUnit('spearman', p.x, p.z, 3);
    e.order = 'hold';
    g.updateVision();
    g.soundDefenseHorn();
    drive(g, 0.2);
    const away = reachable(g, u, { x: home.x - 14, z: home.z - 14 }, 5, 12);
    g.clearSelect();
    g.selectEntity(u);
    g.issueMove(away.x, away.z);
    assert.equal(u.emergency, undefined);
    const start = { x: u.x, z: u.z };
    drive(g, 1);
    assert.equal(u.emergency, undefined, detail(g, u, e));
    assert.equal(u.order, 'move', detail(g, u, e));
    assert.ok(Math.hypot(u.x - start.x, u.z - start.z) > 0.5);
    g.issueAttack(e);
    const hp = e.hp,
      xp = u.combatXP || 0;
    assert.ok(
      drive(g, 50, () => (u.combatXP || 0) > xp),
      detail(g, u, e),
    );
    assert.ok(e.hp < hp, 'the clicked body actually receives combat damage');
    assert.equal(u.emergency, undefined, detail(g, u, e));
    assert.equal(u.militia, true);
    assert.equal(hash(Buffer.from(g.world.heights.buffer)), terrain);
  },
);

scenario('actual sea-raid completion must not cancel a newer healthy armed Move order', () => {
  let { g, u, home, terrain } = setup(),
    p = reachable(g, u, home, 10, 14),
    e = landing(g, p, home);
  g.updateVision();
  g.soundDefenseHorn();
  const destination = reachable(g, u, home, 62, 72, false);
  g.clearSelect();
  g.selectEntity(u);
  g.issueMove(destination.x, destination.z);
  assert.equal(u.order, 'attackmove', 'Move through the raider becomes the native ordered advance');
  const ordered = { ...orderOf(u) };
  assert.equal(ordered.team, -1);
  const start = { x: u.x, z: u.z },
    actorId = u.id,
    enemyId = e.id;
  drive(g, 0.5);
  const raw = encodeGame(g);
  validateGameSnapshotForWrite(raw);
  g = decodeGame(raw);
  assert.equal(g.state.paused, true);
  g.state.paused = false;
  /* Ordinary Resume after an import, which intentionally pauses. */ u = g.state.units.find(
    (a) => a.id === actorId,
  );
  e = g.state.units.find((a) => a.id === enemyId);
  assert.equal(u.stationOnArrival, true);
  assert.equal(u.emergency, undefined);
  assert.deepEqual(orderOf(u), ordered);
  assert.ok(
    drive(g, 60, () => !g.state.raidCampaign.active),
    detail(g, u, e),
  );
  assert.ok(repelled(e), 'actual defenders repel the remaining intruder');
  assert.ok(Math.hypot(u.x - start.x, u.z - start.z) > 3);
  assert.equal(u.demobilizing, undefined, detail(g, u, e));
  assert.equal(u.recalled, undefined, detail(g, u, e));
  assert.equal(u.militia, true);
  assert.equal(u.stationOnArrival, true);
  assert.equal(g.tribe(0).spears, 0);
  assert.deepEqual(orderOf(u), ordered, 'the raid ending between combat turns preserves the march');
  const clearedAt = g.state.time;
  const afterRaid = encodeGame(g);
  validateGameSnapshotForWrite(afterRaid);
  g = decodeGame(afterRaid);
  g.state.paused = false;
  u = g.state.units.find((a) => a.id === actorId);
  const distance = () => Math.hypot(u.x - ordered.x, u.z - ordered.z);
  assert.ok(drive(g, 90, () => u.order === 'hold' && distance() < STANDING.hold), detail(g, u));
  assert.equal(u.stationOnArrival, true);
  assert.equal(u.militia, true);
  assert.equal(g.tribe(0).spears, 0);
  console.log('sea raid ordered arrival', JSON.stringify({
    actor: u.id, clearedAt, arrivedAt: g.state.time, distance: distance(), stockSpears: g.tribe(0).spears,
  }));
  assert.equal(hash(Buffer.from(g.world.heights.buffer)), terrain);
});
scenario(
  'armed Move arrival holds its real commanded station instead of becoming an idle auto-assigned fighter',
  () => {
    const { g, u, home } = setup(),
      p = reachable(g, u, home, 10, 14);
    g.clearSelect();
    g.selectEntity(u);
    g.issueMove(p.x, p.z);
    assert.ok(
      drive(g, 30, () => u.order !== 'move'),
      detail(g, u),
    );
    assert.equal(u.order, 'hold', detail(g, u));
    assert.equal(u.stationOnArrival, true);
    assert.match(u.workReason, /waiting for orders/);
    const loaded = decodeGame(encodeGame(g)),
      saved = loaded.state.units.find((a) => a.id === u.id);
    assert.equal(saved.order, 'hold');
    assert.equal(saved.stationOnArrival, true);
  },
);

scenario(
  'actual native raid responders with no new direct order still physically stand down and return the finite weapon once',
  () => {
    const { g, u, home } = setup(),
      p = reachable(g, u, home, 10, 14),
      e = landing(g, p, home);
    g.updateVision();
    g.soundDefenseHorn();
    assert.ok(
      drive(
        g,
        90,
        () =>
          !g.state.raidCampaign.active &&
          g.state.units.filter((a) => a.team === 0).every((a) => !a.militia && !a.emergency),
      ),
      detail(g, u, e),
    );
    assert.ok(repelled(e), detail(g, u, e));
    assert.equal(g.state.raidCampaign.loss, 0);
    assert.equal(g.tribe(0).spears, 1);
    assert.equal(u.demobilizing, undefined);
    const now = g.state.time;
    drive(g, 3);
    assert.ok(g.state.time >= now + 3);
    assert.equal(g.tribe(0).spears, 1);
  },
);


scenario('an armed resident answers two native raids and returns to the ordered post through Continue', () => {
  let { g, u, home } = setup();
  const destination = reachable(g, u, home, 8, 12);
  g.issueMove(destination.x, destination.z);
  assert.ok(drive(g, 30, () => u.order === 'hold'), detail(g, u));
  const post = { x: u.x, z: u.z };
  const distanceFromPost = () => Math.hypot(u.x - post.x, u.z - post.z);
  g.clearSelect();
  for (let wave = 1; wave <= 2; wave++) {
    const p = reachable(g, u, home, 12, 16);
    let e = landing(g, p, home);
    g.updateVision();
    assert.ok(
      drive(g, 40, () => u.emergency?.defending && e.hp < e.maxHp),
      detail(g, u, e),
    );
    let away = distanceFromPost();
    const resume = { ...u.emergency.resume };
    if (wave === 1) {
      const actorId = u.id, enemyId = e.id;
      const saved = encodeGame(g);
      validateGameSnapshotForWrite(saved);
      g = decodeGame(saved);
      g.state.paused = false;
      u = g.state.units.find((a) => a.id === actorId);
      e = g.state.units.find((a) => a.id === enemyId);
      assert.deepEqual(u.emergency?.resume, resume);
    }
    assert.ok(drive(g, 70, () => {
      away = Math.max(away, distanceFromPost());
      return repelled(e) && !g.state.raidCampaign.active;
    }), detail(g, u, e));
    const heldPost = drive(g, 45, () => !u.emergency && u.order === 'hold' && distanceFromPost() < 1.2);
    const result = { wave, away, resume, returned: distanceFromPost(), type: u.type, stockSpears: g.tribe(0).spears };
    console.log(JSON.stringify(result));
    assert.ok(heldPost, detail(g, u, e));
    assert.ok(away - result.returned > 0.5, 'the posted resident physically moved back');
    assert.equal(u.type, 'spearman');
    assert.equal(u.militia, true);
    assert.equal(u.stationOnArrival, true);
    assert.equal(u.demobilizing, undefined);
    assert.equal(g.tribe(0).spears, 0);
  }
});
