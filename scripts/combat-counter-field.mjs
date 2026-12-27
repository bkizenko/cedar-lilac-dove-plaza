/** Record mirrored counter matchups through the Battle Field's production step and verdict. */
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {writeFileSync} from 'node:fs';
import {parseArgs} from 'node:util';
import {fileURLToPath} from 'node:url';
import {
  beginFight, buildField, kindOfUnit, outOfIt, plainField, resultOf, rosterOf, telling,
} from '../src/game/battleField.ts';
import {orderAssault} from '../src/game/battle.ts';
import {applyEngineCommand} from '../src/game/engineDispatch.ts';
import {blowWatch, formationOf, setPreferredFormation} from '../src/game/combatDoctrine.ts';
import {bracedFront} from '../src/game/combatSpacing.ts';
import {doneFighting, fledFrom, leavingField} from '../src/game/fieldStep.ts';
import {pressOf} from '../src/game/fieldPress.ts';
import {mulberry32} from '../src/game/rng.ts';
import {braced as heldBrace} from '../src/game/heldRanks.ts';
import {moments, strikeSide} from '../src/game/strike.ts';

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
// The reference pair and every spear/rider timeout from the preceding matrix.
const orderSeeds = [1, 5, 6, 9, 10];
const orderModes = ['native', 'center', 'both-assault'];
const braceShapes = ['line', 'shieldWall'];
const chargeAngles = [0, -35, 35];
const terrainGrades = [0, .25, -.25];

function gradeApproach(g, mine, theirs, grade) {
  const mid = (centerOf(mine).z + centerOf(theirs).z) / 2;
  const {heights, segs, size, waterY} = g.world;
  const graded = new Float32Array(heights.length);
  for (let row = 0; row <= segs; row++) {
    const z = (row / segs - .5) * size;
    const rise = grade * Math.max(-60, Math.min(60, z - mid));
    graded.fill(waterY + 18 + rise, row * (segs + 1), (row + 1) * (segs + 1));
  }
  g.world.heights = graded;
  g.rebuildWalk();
  const goal = centerOf(mine);
  for (const unit of [...mine, ...theirs]) {
    unit.y = g.travelHeight(unit.x, unit.z);
    g.invalidateRoute(unit);
    assert.ok(g.walkable(unit.x, unit.z) && g.workBoard.connected(g, unit.x, unit.z, goal.x, goal.z));
  }
}

function approachMeter(theirs, rosters) {
  const [front, rear] = rosters.map(centerOf);
  const mid = (front.z + rear.z) / 2;
  let samples = 0, sum = 0, peak = 0;
  return {
    sample() {
      for (const rider of theirs) {
        if (Math.abs(rider.z - mid) > 6 || rider.vz <= 0) continue;
        const speed = Math.hypot(rider.vx, rider.vz);
        sum += speed;
        peak = Math.max(peak, speed);
        samples++;
      }
    },
    result() {
      assert.ok(samples, 'riders move through the same middle band before contact');
      return {samples, meanMetersPerSecond: rounded(sum / samples), peakMetersPerSecond: rounded(peak)};
    },
  };
}

function centerOf(units) {
  const x = units.reduce((sum, unit) => sum + unit.x, 0) / units.length;
  const z = units.reduce((sum, unit) => sum + unit.z, 0) / units.length;
  return {x, z};
}

// Rotate only the rival start. The held front, map and retreat lines keep
// their native coordinates, and the native host chooses the route to contact.
function rotateRivalStart(g, mine, theirs, degrees) {
  if (degrees === 0) return;
  const pivot = centerOf(mine);
  const angle = degrees * Math.PI / 180;
  const cos = Math.cos(angle), sin = Math.sin(angle);
  for (const unit of theirs) {
    const dx = unit.x - pivot.x, dz = unit.z - pivot.z;
    const x = pivot.x + dx * cos + dz * sin;
    const z = pivot.z - dx * sin + dz * cos;
    assert.ok(g.walkable(x, z) && g.workBoard.connected(g, x, z, pivot.x, pivot.z), 'riders start on connected ground');
    unit.x = unit.tx = x;
    unit.z = unit.tz = z;
    unit.y = g.travelHeight(x, z);
    unit.facing += angle;
    g.invalidateRoute(unit);
  }
}

const rounded = value => Math.round(value * 100) / 100;

function orderSnapshot(g, rosters) {
  return rosters.map(units => {
    const groups = new Set(units.map(unit => formationOf(g, unit)).filter(Boolean));
    return {
      companies: [...groups].map(group => ({
        shape: group.kind, cohesion: rounded(group.cohesion), members: group.memberIds.length,
      })),
      assaultOrders: units.filter(unit => unit.assault).length,
    };
  });
}

function observeBrace(g, start, trackTrample, trackAngle, trackTerrain) {
  const summary = {riderHits: 0, bracedRiderHits: 0, damageToSpears: 0};
  const heightReasons = trackTerrain ? {higher: 0, uphill: 0} : undefined;
  let appliedMatchup;
  if (trackTerrain) blowWatch.set(g, (_team, matchup) => { appliedMatchup = matchup; });
  const hit = g.dealDamage.bind(g);
  let strikeDepth = 0;
  const strike = (...args) => {
    strikeDepth++;
    try {
      return hit(...args);
    } finally {
      strikeDepth--;
    }
  };
  const trample = trackTrample ? {hits: 0, damageToSpears: 0, spearRebuffs: 0, damageToRiders: 0} : undefined;
  if (trackAngle || trackTerrain) trample.bySide = {front: 0, side: 0, rear: 0};
  if (trample) {
    // The pure open-field spear/rider fixture has no other direct damage path
    // between these two roles. Charge applies damage outside dealDamage.
    const apply = g.applyCombatDamage.bind(g);
    g.applyCombatDamage = (team, target, amount, sourceId, ...rest) => {
      const source = strikeDepth > 0 ? undefined : g.state.units.find(unit => unit.id === sourceId);
      const angleContact = (trackAngle || trackTerrain) && source?.type === 'cavalry' && target.type === 'spearman';
      const approach = angleContact ? strikeSide(target, source) : undefined;
      let geometry;
      if (approach && !trample.firstContact) {
        const prior = moments.get(source);
        geometry = {
          side: approach, spearFacing: rounded(target.facing), heldBrace: heldBrace(g, target),
          floored: !!target.floored, ...(trackTerrain ? {heightDifference: rounded(source.y - target.y)} : {}),
          speed: prior ? rounded(Math.hypot(source.x - prior.px, source.z - prior.pz) / dt) : null,
        };
      }
      const hp = target.hp;
      const result = apply(team, target, amount, sourceId, ...rest);
      if (source?.team === target.team || target.kind !== 'unit' || target.hp >= hp) return result;
      if (source?.type === 'cavalry' && target.type === 'spearman') {
        trample.firstAt ??= rounded(g.state.time - start);
        if (approach) trample.bySide[approach]++;
        if (geometry) trample.firstContact = geometry;
        trample.hits++;
        trample.damageToSpears += hp - target.hp;
      } else if (source?.type === 'spearman' && target.type === 'cavalry') {
        trample.spearRebuffs++;
        trample.damageToRiders += hp - target.hp;
      }
      return result;
    };
  }
  g.dealDamage = (attacker, target, ...args) => {
    if (attacker.kind !== 'unit' || target.kind !== 'unit' || attacker.team === target.team) {
      return strike(attacker, target, ...args);
    }
    const riderAttacks = attacker.type === 'cavalry' && target.type === 'spearman';
    const spearAttacks = attacker.type === 'spearman' && target.type === 'cavalry';
    if (!riderAttacks && !spearAttacks) return strike(attacker, target, ...args);
    const spear = riderAttacks ? target : attacker;
    const rider = riderAttacks ? attacker : target;
    const formation = formationOf(g, spear);
    const braced = bracedFront(g, spear, rider);
    const hp = target.hp;
    const heightDifference = attacker.y - target.y;
    const pace = Math.hypot(rider.vx, rider.vz);
    const run = moments.get(rider)?.run ?? 0;
    appliedMatchup = undefined;
    const out = strike(attacker, target, ...args);
    if (target.hp >= hp) return out;
    if (trackTerrain) {
      assert.ok(appliedMatchup, 'damage observed with the native combat matchup');
      for (const reason of appliedMatchup.reasons) {
        if (reason.startsWith('Higher ground')) heightReasons.higher++;
        if (reason.startsWith('Fighting uphill')) heightReasons.uphill++;
      }
    }
    const contact = () => ({
      seconds: rounded(g.state.time - start), attacker: attacker.type, braced,
      cohesion: rounded(formation?.cohesion ?? 0),
      riderCooldown: rounded(rider.cd), riderBaseRecovery: rounded(rider.rof),
      ...(trackTerrain ? {heightDifference: rounded(heightDifference), riderSpeed: rounded(pace),
        riderRun: rounded(run), side: strikeSide(target, attacker), matchup: appliedMatchup} : {}),
    });
    summary.firstContact ??= contact();
    if (riderAttacks) {
      summary.firstRiderHit ??= contact();
      summary.riderHits++;
      if (braced) summary.bracedRiderHits++;
      summary.damageToSpears += hp - target.hp;
    }
    return out;
  };
  return {summary, trample, heightReasons};
}

function lastRider(g, mine, theirs, step) {
  const riders = mine.filter(unit => !outOfIt(g, unit));
  if (riders.length !== 1) return null;
  const [rider] = riders;
  const distance = enemy => Math.hypot(enemy.x - rider.x, enemy.z - rider.z);
  const closest = theirs.filter(enemy => !outOfIt(g, enemy))
    .sort((a, b) => distance(a) - distance(b))[0];
  return {
    seconds: rounded(step * dt), id: rider.id, x: rounded(rider.x), z: rounded(rider.z),
    hpFraction: rounded(rider.hp / rider.maxHp), order: rider.order, reason: rider.workReason,
    assault: !!rider.assault, routed: !!rider.rout, leaving: leavingField(rider),
    doneFighting: doneFighting(rider), targetId: rider.target?.id ?? null,
    nearestSpear: closest ? {distance: rounded(distance(closest)), order: closest.order, targetId: closest.target?.id ?? null} : null,
  };
}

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

function traceSurvivors(g, rosters, seconds, hits) {
  return {seconds, hits: [...hits], sides: rosters.map((units, team) => {
    const present = units.filter(unit => !outOfIt(g, unit));
    const enemies = rosters[1 - team].filter(unit => !outOfIt(g, unit));
    return present.map(unit => {
      const distance = other => Math.hypot(unit.x - other.x, unit.z - other.z);
      return {
        id: unit.id, hpFraction: rounded(unit.hp / unit.maxHp),
        point: [rounded(unit.x), rounded(unit.z)], speed: rounded(Math.hypot(unit.vx, unit.vz)),
        destination: [rounded(unit.tx), rounded(unit.tz)],
        order: unit.order, reason: unit.workReason, target: unit.target?.id ?? null,
        nearestEnemy: enemies.length ? rounded(Math.min(...enemies.map(distance))) : null,
        assault: !!unit.assault, withdrawal: unit.withdraw?.by ?? null,
        routDestination: unit.rout ? [rounded(unit.rout.x), rounded(unit.rout.z)] : null,
        leaving: leavingField(unit), doneFighting: doneFighting(unit),
      };
    });
  })};
}

function fight(favored, other, seed, favoredSide, orderMode, playerShape, trackTrample, chargeAngle, terrainGrade, trackPressure, stallProbe) {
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
    if (orderMode) assert.ok(orderMode === 'hold' || orderModes.includes(orderMode));
    const trackAngle = chargeAngle != null;
    const spearDeployment = trackAngle ? mine.map(unit => [unit.x, unit.z, unit.facing]) : undefined;
    if (trackAngle) {
      assert.ok(trackTrample && orderMode === 'hold' && playerShape === 'line' && chargeAngles.includes(chargeAngle));
      rotateRivalStart(g, mine, theirs, chargeAngle);
    }
    const trackTerrain = terrainGrade != null;
    const entry = trackTerrain ? rosters.map(units => units.map(({x, z, facing, hp}) => [x, z, facing, hp])) : undefined;
    const approach = trackTerrain ? approachMeter(theirs, rosters) : undefined;
    if (trackTerrain) {
      assert.ok(trackTrample && !trackAngle && orderMode === 'hold' && playerShape === 'line' && terrainGrades.includes(terrainGrade));
      gradeApproach(g, mine, theirs, terrainGrade);
    }
    if (orderMode === 'both-assault') settings.enemy = 'still';
    beginFight(g, settings);
    if (playerShape) {
      assert.ok(braceShapes.includes(playerShape) && (orderMode === 'hold' || orderMode === 'center') &&
        sides[0] === 'spearman' && sides[1] === 'cavalry');
      assert.ok(setPreferredFormation(g, playerShape));
    }
    const target = orderMode && orderMode !== 'native' && orderMode !== 'hold' ? centerOf(theirs) : undefined;
    const deployment = trackTrample ? rosters.map(centerOf) : undefined;
    if (orderMode === 'hold') {
      assert.ok(applyEngineCommand(g, {kind: 'hold-selected', unitIds: mine.map(unit => unit.id)}).accepted);
      assert.ok(mine.every(unit => unit.order === 'hold' && !unit.assault));
    } else {
      assert.equal(g.issueAssault(target), unitCount);
    }
    if (orderMode === 'both-assault') {
      assert.equal(orderAssault(g, theirs, centerOf(mine)), unitCount);
    }
    const issued = orderMode ? orderSnapshot(g, rosters) : undefined;
    const riderTrace = [];
    const formationCounts = () => rosters.map(units => units.filter(unit => formationOf(g, unit)).length);
    const formedAtOrder = formationCounts();

    const start = g.state.time;
    const {summary: brace, trample, heightReasons} = playerShape ? observeBrace(g, start, trackTrample, trackAngle, trackTerrain) : {};
    if (playerShape) {
      assert.ok(mine.every(unit => formationOf(g, unit)?.kind === playerShape), 'the opening order keeps the selected shape');
    }
    const hits = [0, 0];
    let firstHit, lastHit;
    const applyDamage = g.applyCombatDamage.bind(g);
    g.applyCombatDamage = (team, target, ...args) => {
      const hp = target.hp;
      const ret = applyDamage(team, target, ...args);
      if (target.hp < hp) {
        hits[team === 0 ? 0 : 1]++;
        lastHit = g.state.time - start;
        firstHit ??= {
          seconds: rounded(g.state.time - start), formationMembers: formationCounts(),
          ...(orderMode ? {attacker: team === 0 ? 'player' : 'rival', orders: orderSnapshot(g, rosters)} : {}),
        };
      }
      return ret;
    };

    const everRouted = new Set();
    const rallied = new Set();
    const units = [...mine, ...theirs];
    let result = null;
    let steps = 0;
    const pressure = {storm: null, spread: null};
    const stallTrace = stallProbe ? [traceSurvivors(g, rosters, 0, hits)] : undefined;
    let renewedOrder;
    while (!result && steps < limit / dt) {
      g.step(dt);
      steps++;
      if (trackPressure) {
        const state = pressOf(g);
        if (state?.stormed) pressure.storm ??= rounded(g.state.time - start);
        if (state?.ended) pressure.spread ??= rounded(g.state.time - start);
      }
      if (!firstHit) approach?.sample();
      for (const unit of units) {
        if (unit.rout) everRouted.add(unit);
        else if (everRouted.has(unit) && !outOfIt(g, unit) && !leavingField(unit)) rallied.add(unit);
      }
      if (orderMode && sides[0] === 'cavalry' && steps % (30 / dt) === 0) {
        const loneRider = lastRider(g, mine, theirs, steps);
        if (loneRider) riderTrace.push(loneRider);
      }
      result = resultOf(g);
      if (stallTrace && (steps % (15 / dt) === 0 || result || steps === limit / dt)) {
        stallTrace.push(traceSurvivors(g, rosters, rounded(steps * dt), hits));
      }
      if (!result && stallProbe === 'advance' && steps === 90 / dt) {
        const survivors = mine.filter(unit => !outOfIt(g, unit) && !leavingField(unit) && unit.hp > unit.maxHp * .35);
        const opposing = theirs.filter(unit => !outOfIt(g, unit));
        assert.ok(survivors.length > 0 && opposing.length > 0);
        const {x, z} = centerOf(opposing);
        const command = applyEngineCommand(g, {kind: 'move', attackMove: true,
          unitIds: survivors.map(unit => unit.id), x, z});
        assert.ok(command.accepted, command.reason);
        renewedOrder = {seconds: 90, units: survivors.map(unit => unit.id), destination: [rounded(x), rounded(z)], hits: [...hits]};
      }
    }
    assert.ok(Math.abs(g.state.time - start - steps * dt) < 1e-7, 'field clock advances on every step');
    assert.deepEqual(g.simulationErrors, [], 'field runs without simulation errors');
    assert.ok(firstHit || !result, 'a terminal result requires combat');
    if (trackPressure && orderMode === 'both-assault') assert.deepEqual(pressure, {storm: null, spread: null});
    const stillPresent = rosters.map(side => side.filter(unit => !outOfIt(g, unit)).length);
    // The native verdict also considers wounds. Track physical field exits
    // independently instead of requiring every defeated fighter to leave.
    if (stillPresent[0] === 0) assert.ok(result && result.won !== true);
    if (stillPresent[1] === 0) assert.ok(result && result.won !== false);
    const verdict = !result ? 'unresolved' : result.won === null ? 'mutual defeat' : result.won ? 'player' : 'rival';
    return {
      favored, other, seed, favoredSide, verdict, seconds: Math.round(steps * dt * 100) / 100,
      formedAtOrder, firstHit: firstHit ?? null, hits, leadingFactors: [telling(g, 0), telling(g, 1)],
      player: finish(g, mine, everRouted, rallied), rival: finish(g, theirs, everRouted, rallied),
      ...(orderMode ? {orderMode, issued, stillPresent, riderTrace} : {}),
      ...(trackPressure ? {pressure} : {}),
      ...(stallTrace ? {stallTrace, lastHit: lastHit === undefined ? null : rounded(lastHit), renewedOrder} : {}),
      ...(brace ? {playerShape, aim: target, brace: {...brace, damageToSpears: rounded(brace.damageToSpears)}} : {}),
      ...(trackAngle ? {chargeAngle, spearDeployment} : {}),
      ...(trackTerrain ? {terrain: {grade: terrainGrade, entry, approach: approach.result(), heightReasons}} : {}),
      ...(trample ? {deployment, trample: {
        ...trample, damageToSpears: rounded(trample.damageToSpears), damageToRiders: rounded(trample.damageToRiders),
      }} : {}),
    };
  } finally {
    Math.random = priorRandom;
  }
}

const {values} = parseArgs({
  options: {out: {type: 'string'}, seeds: {type: 'string', default: '10'}, trial: {type: 'string'}, 'order-control': {type: 'boolean'}, 'brace-control': {type: 'boolean'}, 'hold-control': {type: 'boolean'}, 'angle-control': {type: 'boolean'}, 'terrain-control': {type: 'boolean'}, 'policy-matrix': {type: 'boolean'}},
});
if (values.trial) {
  console.log(JSON.stringify(fight(...JSON.parse(values.trial))));
} else {
  const seedCount = Number(values.seeds);
  assert.ok(Number.isInteger(seedCount) && seedCount >= 1 && seedCount <= 10, '--seeds must be 1 through 10');
  const source = execFileSync('git', ['rev-parse', 'HEAD'], {encoding: 'utf8'}).trim();
  const path = fileURLToPath(import.meta.url);
  const orderControl = values['order-control'];
  const braceControl = values['brace-control'];
  const holdControl = values['hold-control'];
  const angleControl = values['angle-control'];
  const terrainControl = values['terrain-control'];
  const policyMatrix = values['policy-matrix'];
  assert.ok([orderControl, braceControl, holdControl, angleControl, terrainControl, policyMatrix].filter(Boolean).length <= 1, 'choose one control mode');
  const pairedPlayer = braceControl || holdControl || angleControl || terrainControl;
  const orientations = pairedPlayer ? ['player'] : ['player', 'rival'];
  const seeds = orderControl ? orderSeeds : Array.from({length: seedCount}, (_, index) => index + 1);
  const trialPairs = orderControl || pairedPlayer ? [pairs[0]] : pairs;
  const variants = terrainControl ? terrainGrades.map(grade => ({mode: 'hold', shape: 'line', grade})) :
    angleControl ? chargeAngles.map(angle => ({mode: 'hold', shape: 'line', angle})) :
    holdControl ? ['center', 'hold'].map(mode => ({mode, shape: 'line'})) :
      braceControl ? braceShapes.map(shape => ({mode: 'center', shape})) :
        (orderControl ? orderModes : policyMatrix ? ['native', 'both-assault'] : [undefined]).map(mode => ({mode}));
  const rows = [];
  for (const [favored, other] of trialPairs) {
    for (const {mode, shape, angle, grade} of variants) {
      const matching = [];
      for (const seed of seeds) {
        for (const side of orientations) {
          // Archery's shot sequence is module-wide. A fresh process keeps past
          // battles from changing the next trial's projectile rolls.
          const trial = JSON.stringify([favored, other, seed, side, mode, shape, holdControl || angleControl || terrainControl, angle, grade, policyMatrix]);
          const row = execFileSync(process.execPath, [...process.execArgv, path, '--trial', trial], {encoding: 'utf8'});
          matching.push(JSON.parse(row));
        }
      }
      if (terrainControl && rows.length) {
        for (const [i, row] of matching.entries()) assert.deepEqual(row.terrain.entry, rows[i].terrain.entry,
          'paired starts retain positions, facing and health');
      }
      rows.push(...matching);
      console.log(favored, 'vs', other, terrainControl ? grade : angleControl ? angle : (holdControl ? mode : shape ?? mode) ?? 'native', {
        playerOrientationWins: matching.filter(row => row.favoredSide === 'player' && row.verdict === 'player').length,
        rivalOrientationWins: matching.filter(row => row.favoredSide === 'rival' && row.verdict === 'rival').length,
        unresolved: matching.filter(row => row.verdict === 'unresolved').length,
        mutualDefeats: matching.filter(row => row.verdict === 'mutual defeat').length,
        trials: matching.length,
      });
    }
  }
  if (values.out) {
    const config = {
      source, node: process.version, place: 'field', unitCount, age, skill, dt, limit,
      seedCount: seeds.length, isolatedTrials: true, ...(orderControl ? {seeds, orderModes} : {}),
      ...(braceControl ? {playerShapes: braceShapes, orderModes: ['center']} : {}),
      ...(holdControl ? {playerShapes: ['line'], orderModes: ['center', 'hold']} : {}),
      ...(angleControl ? {playerShapes: ['line'], orderModes: ['hold'], chargeAngles} : {}),
      ...(terrainControl ? {playerShapes: ['line'], orderModes: ['hold'], terrainGrades} : {}),
      ...(policyMatrix ? {orderModes: ['native', 'both-assault']} : {}),
    };
    const header = JSON.stringify(config, null, 2).slice(0, -2);
    const trials = rows.map(row => '    ' + JSON.stringify(row)).join(',\n');
    writeFileSync(values.out, header + ',\n  "rows": [\n' + trials + '\n  ]\n}\n', {flag: 'wx'});
  }
}
