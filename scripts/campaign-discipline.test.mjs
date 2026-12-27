import assert from 'node:assert/strict';
import test from 'node:test';
import {combatLevel} from '../src/game/warfare.ts';
import {dauntless, nerveOf} from '../src/game/battle.ts';
import {mulberry32} from '../src/game/rng.ts';
import {Game} from '../src/game/sim.ts';
import {declareSocietyHostility} from '../src/game/societyRelations.ts';

const step = .05;
const timeFrom = (g, start) => Number((g.state.time - start).toFixed(2));

function onCampaign(team, options, run) {
  const random = Math.random;
  Math.random = mulberry32(11);
  try {
    const g = new Game();
    g.reset(777, 3);
    g.enterIsland();
    g.world.heights.fill(4);
    g.world.rivers = [];
    g.world.features = [];
    Object.assign(g.state, {
      time: 4000, speed: 1, paused: false, conflict: 'quiet', weather: 'clear',
      buildings: [], units: [], trees: [], wildlife: [], regions: [], encounter: undefined,
    });
    g.vision.fill(2);

    const other = 1 - team;
    for (const side of [0, 1]) {
      Object.assign(g.tribe(side), {age: 2, alive: true, food: 8000});
      const hall = g.makeBld('townhall', side ? 110 : -110, 0, side);
      hall.build = 1;
      g.state.buildings.push(hall);
    }
    g.rebuildWalk();
    declareSocietyHostility(g, team, other);
    assert.ok(!g.fieldOnly);
    assert.equal(g.isFoe(team, other), true);

    const line = (count, side, x, nerve = 1, discipline = 0) => Array.from({length: count}, (_, i) => {
      const u = g.spawnUnit('spearman', x + Math.floor(i / 5) * Math.sign(x) * 1.5, (i % 5 - 2) * 1.5, side);
      Object.assign(u, {order: 'hold', stationOnArrival: true, nerve, discipline, cd: 120, maturesAt: 0});
      return u;
    });
    // Hold attack cooldown constant so casualties and attack practice cannot change the pressure.
    const dir = team === 0 ? 1 : -1;
    const defenders = line(options.count, team, -3 * dir, options.nerve, options.discipline);
    const foes = line(options.foes, other, 3 * dir);
    const all = [...defenders, ...foes];
    const initial = all.map(u => ({id: u.id, x: u.x, z: u.z, hp: u.hp}));
    assert.ok(defenders.every(u => combatLevel(u) === 0 && !dauntless(u)));
    const start = g.state.time;
    const result = run({g, defenders, foes, start});
    assert.deepEqual(all.map(u => u.hp), initial.map(u => u.hp), 'pressure was compared without different casualties or wounds');
    assert.deepEqual(g.simulationErrors, []);
    return {initial, ...result};
  } finally {
    Math.random = random;
  }
}

function advanceTo(g, start, seconds, stop = () => false) {
  while (timeFrom(g, start) < seconds && !stop()) {
    const before = g.state.time;
    g.step(step);
    assert.ok(g.state.time > before, 'the campaign simulation advances');
  }
}

for (const team of [0, 1]) {
  test(`campaign team ${team}: discipline keeps a recruit steady under matched pressure`, t => {
    const trial = discipline => onCampaign(team, {count: 1, foes: 5, nerve: .35, discipline}, ({g, defenders: [spear], start}) => {
      advanceTo(g, start, 2);
      const atTwo = nerveOf(spear);
      advanceTo(g, start, 12, () => !!spear.rout);
      return {atTwo, routeAt: spear.rout ? timeFrom(g, start) : null, cause: spear.rout?.why};
    });
    const untrained = trial(0);
    const drilled = trial(1);
    const report = ({atTwo, routeAt, cause}) => ({atTwo, routeAt, cause});
    t.diagnostic(JSON.stringify({team, untrained: report(untrained), drilled: report(drilled)}));
    assert.deepEqual(drilled.initial, untrained.initial, 'the paired recruits begin on the same field');
    const loss = .35 - untrained.atTwo;
    assert.ok(loss > .04, 'the untrained recruit felt the pressure');
    assert.ok(.35 - drilled.atTwo < loss * .45, 'campaign drill reduces the same nerve loss beyond the ordinary training factor');
    assert.ok(untrained.routeAt !== null);
    assert.equal(untrained.cause, 'Outnumbered');
    assert.ok(drilled.routeAt === null || drilled.routeAt > untrained.routeAt + 2, 'the drilled recruit held longer');
  });
}

for (const team of [0, 1]) {
  test(`campaign team ${team}: only one of fourteen wavering spears runs in the first review`, t => {
    const result = onCampaign(team, {count: 14, foes: 30, nerve: .001}, ({g, defenders, start}) => {
      advanceTo(g, start, 4, () => defenders.some(u => u.rout));
      const runners = defenders.filter(u => u.rout);
      return {
        at: timeFrom(g, start),
        runners: runners.map(u => ({id: u.id, order: u.order, cause: u.rout.why})),
        stillShaken: defenders.filter(u => !u.rout && nerveOf(u) < .01).length,
      };
    });
    t.diagnostic(JSON.stringify({team, at: result.at, runners: result.runners, stillShaken: result.stillShaken}));
    assert.equal(result.runners.length, 1);
    assert.equal(result.runners[0].order, 'move');
    assert.ok(result.stillShaken >= 10, 'one fighter ran while other shaken fighters stayed');
  });
}
