/** Record mirrored counter matchups through the Battle Field's production step and verdict. */
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {writeFileSync} from 'node:fs';
import {parseArgs} from 'node:util';
import {fileURLToPath} from 'node:url';
import {
  beginFight, buildField, kindOfUnit, outOfIt, plainField, resultOf, rosterOf, telling,
} from '../src/game/battleField.ts';
import {formationOf} from '../src/game/combatDoctrine.ts';
import {fledFrom, leavingField} from '../src/game/fieldStep.ts';
import {mulberry32} from '../src/game/rng.ts';

const pairs = [
  ['spearman', 'cavalry'],
  ['cavalry', 'archer'],
  ['archer', 'spearman'],
];
const unitCount = 12;
const age = 4;
const skill = 1;
const dt = .05;
const limit = 180;

function finish(g, units, everRouted, rallied) {
  const escaped = fledFrom(g);
  const counts = {dead: 0, captured: 0, fled: 0, disarmed: 0, routed: 0, leaving: 0, inField: 0};
  for (const unit of units) {
    if (unit.hp <= 0) counts.dead++;
    else if (unit.prisoner) counts.captured++;
    else if (escaped.has(unit) || unit.frontierArrival?.phase === 'gone') counts.fled++;
    else if (unit.type === 'worker') counts.disarmed++;
    else if (unit.rout) counts.routed++;
    else if (leavingField(unit)) counts.leaving++;
    else counts.inField++;
  }
  assert.equal(Object.values(counts).reduce((sum, count) => sum + count, 0), unitCount);
  return {
    ...counts,
    everRouted: units.filter(unit => everRouted.has(unit)).length,
    rallied: units.filter(unit => rallied.has(unit)).length,
  };
}

function fight(favored, other, seed, favoredSide) {
  const priorRandom = Math.random;
  Math.random = mulberry32(seed);
  try {
    const settings = plainField();
    settings.age = age;
    const sides = favoredSide === 'player' ? [favored, other] : [other, favored];
    settings.armies = sides.map(type => ({groups: [{type, count: unitCount}], skill}));
    const g = buildField(settings);
    const {mine, theirs} = rosterOf(g);
    const rosters = [mine, theirs];
    for (const [side, units] of rosters.entries()) {
      assert.equal(units.length, unitCount);
      assert.ok(units.every(unit => kindOfUnit(g, unit) === sides[side]));
    }
    assert.equal(resultOf(g), null);
    beginFight(g, settings);
    assert.equal(g.issueAssault(), unitCount);
    const formationCounts = () => rosters.map(units => units.filter(unit => formationOf(g, unit)).length);
    const formedAtOrder = formationCounts();

    const start = g.state.time;
    const hits = [0, 0];
    let firstHit;
    const applyDamage = g.applyCombatDamage.bind(g);
    g.applyCombatDamage = (team, target, ...args) => {
      const hp = target.hp;
      const ret = applyDamage(team, target, ...args);
      if (target.hp < hp) {
        hits[team === 0 ? 0 : 1]++;
        firstHit ??= {seconds: Math.round((g.state.time - start) * 100) / 100, formationMembers: formationCounts()};
      }
      return ret;
    };

    const everRouted = new Set();
    const rallied = new Set();
    const units = [...mine, ...theirs];
    let result = null;
    let steps = 0;
    while (!result && steps < limit / dt) {
      g.step(dt);
      steps++;
      for (const unit of units) {
        if (unit.rout) everRouted.add(unit);
        else if (everRouted.has(unit) && !outOfIt(g, unit) && !leavingField(unit)) rallied.add(unit);
      }
      result = resultOf(g);
    }
    assert.ok(Math.abs(g.state.time - start - steps * dt) < 1e-7, 'field clock advances on every step');
    assert.deepEqual(g.simulationErrors, [], 'field runs without simulation errors');
    assert.ok(firstHit || !result, 'a terminal result requires combat');
    const out = rosters.map(side => side.every(unit => outOfIt(g, unit)));
    assert.deepEqual(out, [!!result && result.won !== true, !!result && result.won !== false]);
    const verdict = !result ? 'unresolved' : result.won === null ? 'mutual defeat' : result.won ? 'player' : 'rival';
    return {
      favored, other, seed, favoredSide, verdict, seconds: Math.round(steps * dt * 100) / 100,
      formedAtOrder, firstHit: firstHit ?? null, hits, leadingFactors: [telling(g, 0), telling(g, 1)],
      player: finish(g, mine, everRouted, rallied), rival: finish(g, theirs, everRouted, rallied),
    };
  } finally {
    Math.random = priorRandom;
  }
}

const {values} = parseArgs({
  options: {out: {type: 'string'}, seeds: {type: 'string', default: '10'}, trial: {type: 'string'}},
});
if (values.trial) {
  const [favored, other, seed, side] = JSON.parse(values.trial);
  console.log(JSON.stringify(fight(favored, other, seed, side)));
} else {
  const seedCount = Number(values.seeds);
  assert.ok(Number.isInteger(seedCount) && seedCount >= 1 && seedCount <= 10, '--seeds must be 1 through 10');
  const source = execFileSync('git', ['rev-parse', 'HEAD'], {encoding: 'utf8'}).trim();
  const path = fileURLToPath(import.meta.url);
  const rows = [];
  for (const [favored, other] of pairs) {
    const matching = [];
    for (let seed = 1; seed <= seedCount; seed++) {
      for (const side of ['player', 'rival']) {
        // Archery's shot sequence is module-wide. A fresh process keeps past
        // battles from changing the next trial's projectile rolls.
        const trial = JSON.stringify([favored, other, seed, side]);
        const row = execFileSync(process.execPath, [...process.execArgv, path, '--trial', trial], {encoding: 'utf8'});
        matching.push(JSON.parse(row));
      }
    }
    rows.push(...matching);
    console.log(favored, 'vs', other, {
      playerOrientationWins: matching.filter(row => row.favoredSide === 'player' && row.verdict === 'player').length,
      rivalOrientationWins: matching.filter(row => row.favoredSide === 'rival' && row.verdict === 'rival').length,
      unresolved: matching.filter(row => row.verdict === 'unresolved').length,
      mutualDefeats: matching.filter(row => row.verdict === 'mutual defeat').length,
      trials: matching.length,
    });
  }
  if (values.out) {
    const config = {source, node: process.version, place: 'field', unitCount, age, skill, dt, limit, seedCount, isolatedTrials: true};
    const header = JSON.stringify(config, null, 2).slice(0, -2);
    const trials = rows.map(row => '    ' + JSON.stringify(row)).join(',\n');
    writeFileSync(values.out, header + ',\n  "rows": [\n' + trials + '\n  ]\n}\n', {flag: 'wx'});
  }
}
