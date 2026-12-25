// Replay in memory only. The input is a disposable defense-grow checkpoint.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { decodeGame, validateGameSnapshotForWrite } from '../src/game/persistence.ts';
import { findPath } from '../src/game/navigation.ts';
import { isDependent } from '../src/game/settlement.ts';
import { raidReadiness } from '../src/game/raiders.ts';
import { soundDefenseHorn } from '../src/game/defense.ts';
import { withdrawingRaider } from '../src/game/demobilization.ts';
import { traceInterruption } from './defense-interruption.mjs';
import { traceDefenseWork } from './defense-work-trace.mjs';
import { traceDefenseWait } from './defense-grow.mjs';
import { seededRandom } from './year100-witness.mjs';

const raw = JSON.parse(readFileSync(process.argv[2], 'utf8'));
validateGameSnapshotForWrite(raw);
assert.equal(raw.state.seed, -1173128550);
Math.random = seededRandom(70711).next;
const g = decodeGame(raw),
  s = g.state;
s.paused = false;
s.speed = 1;
// Keep the two injected waves separate from unscheduled bands setting out.
s.raidT = 10000;
const emit = (row) => console.log(JSON.stringify(row));
const halls = s.buildings
  .filter((b) => b.team === 0 && b.hp > 0 && b.type === 'townhall' && g.finished(b))
  .sort((a, b) => residents(a).length - residents(b).length);
function residents(h) {
  return s.units.filter(
    (u) => u.team === 0 && u.homeHall === h.id && u.hp > 0 && !isDependent(g, u) && !u.prisoner,
  );
}
assert.equal(halls.length, 2);
const trace = traceDefenseWork(g, (row) => {
    if (row.defenseWork?.stop === 'new call') {
      const u = s.units.find((a) => a.id === row.defenseWork.actor);
      if (u)
        emit({
          recalled: u.id,
          time: s.time,
          reason: u.workReason,
          job: u.job,
          order: u.order,
          militia: u.militia,
          alarm: !!u.emergency,
          target: u.target?.id,
          foes: s.units
            .filter((e) => e.hp > 0 && g.isFoe(0, e.team) && Math.hypot(u.x - e.x, u.z - e.z) < 70)
            .map((e) => ({
              id: e.id,
              team: e.team,
              order: e.order,
              phase: e.seaRaid?.phase,
              reason: e.workReason,
            })),
        });
    }
    emit(row);
  }),
  stopWait = traceDefenseWait(g, (row) => {
    const b = row.foe?.target && s.buildings.find((b) => b.id === row.foe.target);
    const u = s.units.find((person) => person.id === row.actor);
    const home = halls.find((h) => h.id === u?.homeHall);
    const assignment = u && {
      home: u.homeHall,
      recalled: u.recalled,
      cargoRecord: u.methodRecordCargoId,
      project: u.productionProjectId,
      emergency: !!u.emergency,
      escort: u.escortId,
      homeDistance: home && Math.hypot(u.x - home.x, u.z - home.z),
      nearestHall: halls
        .map((h) => ({ id: h.id, distance: Math.hypot(u.x - h.x, u.z - h.z) }))
        .sort((a, b) => a.distance - b.distance)[0],
    };
    emit({ ...row, assignment, targetBuilding: b?.type });
  });
function site(h) {
  const local = residents(h).filter((u) => Math.hypot(u.x - h.x, u.z - h.z) < 60);
  assert.ok(local.length, 'no local adult at hall ' + h.id);
  for (let r = 14; r <= 24; r += 2)
    for (let i = 0; i < 48; i++) {
      const x = h.x + r * Math.cos((i * Math.PI) / 24),
        z = h.z + r * Math.sin((i * Math.PI) / 24);
      if (
        g.visibleAt(x, z) &&
        g.walkable(x, z) &&
        !s.buildings.some(
          (b) => g.solidBuilding(b) && Math.abs(x - b.x) < b.w / 2 + 2 && Math.abs(z - b.z) < b.d / 2 + 2,
        ) &&
        local.some((u) => g.workBoard.connected(g, u.x, u.z, x, z))
      )
        return { x, z };
    }
  throw Error('no visible connected landing at ' + h.id);
}
// A pre-existing kit or a reserve can also come back. Account separately for
// these transactions and never claim them as matched loans.
const kit = g.observeDefenseKit;
g.observeDefenseKit = (action, u, store) => {
  const finish = kit(action, u, store);
  if (action !== 'return' || u.team !== 0) return finish;
  const actor = u.id,
    at = s.time,
    home = u.homeHall;
  return () => {
    finish();
    assert.ok(u.type === 'worker' && !u.militia, 'kit returned without civilian transition');
    emit({
      handoff: actor,
      at,
      home,
      store: store.id,
      type: store.type,
      worker: u.type === 'worker' && !u.militia,
    });
  };
};
// Observe only the synthetic raiders. Include changes to targets and
// damage so a move order cannot be confused with an actual breach.
const attackers = new Map();
const interruption = process.argv.includes('--interruption') ? traceInterruption(g, emit, 3873, 5608) : null;
function observeRetreats() {
  for (const [u, previous] of attackers) {
    const raid = u.seaRaid;
    if (!raid || u.hp <= 0 || !s.units.includes(u)) {
      emit({ exit: u.id, time: s.time, hp: u.hp, x: u.x, z: u.z });
      attackers.delete(u);
      continue;
    }
    if (raid.phase !== 'retreat') continue;
    const b = u.target?.kind === 'building' ? u.target : null;
    const key = [u.order, b?.id, Math.floor((b?.hp ?? 0) / 5)].join('/');
    if (previous?.key === key && s.time - previous.time < 10) continue;
    attackers.set(u, { key, time: s.time });
    emit({
      retreat: u.id,
      time: s.time,
      order: u.order,
      hp: u.hp,
      x: u.x,
      z: u.z,
      stuck: u.stuckT,
      destination: {
        x: raid.x,
        z: raid.z,
        walkable: g.walkable(raid.x, raid.z),
        connected: g.workBoard.connected(g, u.x, u.z, raid.x, raid.z),
      },
      target: b && { id: b.id, type: b.type, hp: b.hp, x: b.x, z: b.z, open: b.gateOpen },
      militia: s.units.filter((a) => a.team === 0 && a.hp > 0 && a.militia).length,
    });
  }
}
function drive(seconds, done) {
  const until = s.time + seconds;
  while (!done() && s.time < until) {
    const at = s.time;
    g.step(0.25);
    trace.observe();
    observeRetreats();
    interruption?.observe();
    assert.deepEqual(g.simulationErrors, []);
    assert.ok(s.time > at && !s.ended, 'simulation stopped at ' + at);
  }
  return done();
}
// Use a return point with an actual path at the moment of injection.
// The old offset is retained only to reproduce an obstructed landing.
function exitSite(x, z) {
  if (process.argv.includes('--blocked-offset')) return { x: x + 96, z };
  const width = g.walkW,
    cell = g.world.size / width;
  const at = (a, b) =>
    Math.floor((b + g.world.size / 2) / cell) * width + Math.floor((a + g.world.size / 2) / cell);
  for (let i = 0; i < 48; i++) {
    const a = (i * Math.PI) / 24,
      tx = x + 96 * Math.cos(a),
      tz = z + 96 * Math.sin(a);
    if (
      g.walkable(tx, tz) &&
      g.workBoard.connected(g, x, z, tx, tz) &&
      findPath(g.walk, width, at(x, z), at(tx, tz))
    )
      return { x: tx, z: tz };
  }
  throw Error('no reachable return point');
}
function attack() {
  assert.ok(!s.raidCampaign?.active);
  g.updateVision();
  const sites = halls.map(site),
    ready = raidReadiness(g);
  s.raidWave++;
  s.raidCampaign = {
    active: true,
    adults: ready.adults,
    buildings: ready.buildings,
    loss: 0,
    people: s.units.filter((u) => u.team === 0 && u.hp > 0 && !isDependent(g, u)).map((u) => u.id),
    sites: s.buildings.filter((b) => b.team === 0 && g.finished(b)).map((b) => b.id),
  };
  const foes = halls.map((h, i) => {
    const { x, z } = sites[i],
      e = g.spawnUnit('spearman', x, z, 3);
    const exit = exitSite(x, z);
    e.seaRaid = { ...exit, goalX: h.x, goalZ: h.z, phase: 'raid', thinkAt: 0, departAt: s.time + 480 };
    e.order = 'move';
    attackers.set(e, null);
    emit({ wave: s.raidWave, time: s.time, target: h.id, attacker: e.id, hp: e.hp, x, z, exit });
    return e;
  });
  g.updateVision();
  for (const h of halls) emit({ hall: h.id, time: s.time, horn: soundDefenseHorn(g, h.id) });
  const closed = drive(90, () => !s.raidCampaign.active);
  assert.ok(s.raidCampaign.loss === 0, 'residents or buildings lost');
  const results = foes.map((e) => ({ id: e.id, hp: e.hp, retreat: withdrawingRaider(e) }));
  emit({ wave: s.raidWave, time: s.time, closed, results, loss: s.raidCampaign.loss });
  assert.ok(
    closed && foes.every((e) => e.hp < e.maxHp * 0.32 && (e.hp <= 0 || withdrawingRaider(e))),
    'incomplete defense',
  );
}
emit({
  time: s.time,
  auto: s.autoWorkEnabled,
  halls: halls.map((h) => ({ id: h.id, adults: residents(h).length })),
  spears: g.tribe(0).spears,
});
try {
  interruption?.observe();
  for (let i = 0; i < 2; i++) {
    const start = trace.episodes.length;
    attack();
    const wave = s.raidWave;
    drive(120, () => false);
    assert.equal(s.raidWave, wave, 'another band set out');
    assert.ok(!s.raidCampaign.active, 'unexpected raid during recovery');
    const rows = trace.episodes.slice(start);
    const pending = s.units
      .filter((u) => u.team === 0 && u.hp > 0 && u.demobilizing)
      .map((u) => ({ id: u.id, home: u.homeHall, x: u.x, z: u.z, reason: u.workReason }));
    emit({
      time: s.time,
      wave: s.raidWave,
      borrowed: rows.map((r) => r.actor),
      returned: rows.filter((r) => r.returned).map((r) => r.actor),
      batches: rows.filter((r) => r.batch).map((r) => r.actor),
      pending,
      delivered: rows.filter((r) => r.stop === 'local delivery').map((r) => r.actor),
    });
    assert.deepEqual(pending, [], 'still standing down after 120 seconds');
    assert.ok(rows.length && rows.every((r) => r.returned), 'outstanding loans at end of wave');
    assert.ok(
      rows.some((r) => r.batch?.deliveredAt >= r.returned.time || r.receipt?.at >= r.returned.time),
      'no production or gathering receipt for wave',
    );
  }
  // Optional follow-up for autonomous job changes. The two 120-second
  // recovery windows and their checks above stay fixed.
  if (process.argv.includes('--follow-work')) {
    const wave = s.raidWave;
    const start = s.time;
    const delivered = drive(180, () => trace.episodes.some((r) => r.stop === 'local delivery'));
    emit({ followWork: true, start, end: s.time, delivered, wave: s.raidWave });
    assert.equal(s.raidWave, wave, 'unexpected raid in follow-up');
  }
} finally {
  interruption?.finish();
  stopWait();
  trace.finish();
}
assert.ok(trace.episodes.length, 'no loans observed');
assert.ok(
  trace.episodes.every(
    (r) =>
      r.returned &&
      [
        'observation ended',
        'local delivery',
        'post-production delivery',
        'new call',
        'another loan',
      ].includes(r.stop),
  ),
  'inspect handoffs',
);

for (const h of halls) {
  const local = trace.episodes.filter((r) => r.home === h.id);
  assert.ok(
    local.some((r) => r.batch?.deliveredAt >= r.returned.time || r.receipt?.at >= r.returned.time),
    'no work receipt from hall ' + h.id,
  );
}
assert.ok(
  trace.episodes.some((r) => r.stop === 'local delivery'),
  'no fresh local load',
);
assert.ok(
  trace.episodes.some(
    (r) =>
      r.batch?.deliveredAt >= r.returned.time && Object.values(r.batch.readyFood ?? {}).some((n) => n > 0),
  ),
  'no ready food delivered',
);
