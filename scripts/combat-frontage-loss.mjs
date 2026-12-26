/** Watch a native four-spear line lose its physical ranks during combat. */
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {writeFileSync} from 'node:fs';
import {parseArgs} from 'node:util';
import {beginFight, buildField, plainField, resultOf, rosterOf} from '../src/game/battleField.ts';
import {formationOf} from '../src/game/combatDoctrine.ts';
import {bracedFront} from '../src/game/combatSpacing.ts';
import {applyEngineCommand} from '../src/game/engineDispatch.ts';
import {braced as heldBrace, placeOf} from '../src/game/heldRanks.ts';
import {mulberry32} from '../src/game/rng.ts';

const dt = .05;
const limit = 120;
const rounded = value => Math.round(value * 100) / 100;

function trace(seed, orderWithdrawal = false) {
  const priorRandom = Math.random;
  Math.random = mulberry32(seed);
  try {
    const settings = plainField();
    settings.age = 4;
    settings.armies = [
      {groups: [{type: 'spearman', count: 4}], skill: 1},
      {groups: [{type: 'cavalry', count: 4}], skill: 1},
    ];
    const g = buildField(settings);
    const {mine, theirs} = rosterOf(g);
    assert.equal(mine.length, 4);
    assert.equal(theirs.length, 4);
    beginFight(g, settings);
    assert.ok(applyEngineCommand(g, {kind: 'hold-selected', unitIds: mine.map(unit => unit.id)}).accepted);
    const start = g.state.time;
    const elapsed = () => rounded(g.state.time - start);
    const candidates = () => mine.filter(u => u.team === 0 && u.hp > u.maxHp * .2 &&
      !u.prisoner && !u.rout && !u.withdraw && ['hold', 'attack', 'move', 'attackmove'].includes(u.order));
    const physicalSlots = () => mine.filter(unit => !!placeOf(g, unit)).length;
    const snapshot = () => ({
      seconds: elapsed(), candidates: candidates().length, slots: physicalSlots(),
      spears: mine.map(u => {
        const group = formationOf(g, u);
        return {
          id: u.id, hp: rounded(u.hp), maxHp: u.maxHp, order: u.order, routed: !!u.rout,
          withdrawing: !!u.withdraw, captive: !!u.prisoner, slotted: !!placeOf(g, u),
          heldBrace: heldBrace(g, u), formation: group?.memberIds.length ?? 0,
          cohesion: group ? rounded(group.cohesion) : null,
        };
      }),
    });

    let fourSlotted, threeCandidates, threeWithoutSlots;
    let strikeDepth = 0, openingRegular, postLossRegular, postLossBraced, postLossTrample;
    const regular = {before: 0, after: 0, bracedBefore: 0, bracedAfter: 0};
    const direct = {before: 0, after: 0, recoilBefore: 0, recoilAfter: 0};
    const hit = g.dealDamage.bind(g);
    g.dealDamage = (attacker, target, ...args) => {
      const riderHit = theirs.includes(attacker) && mine.includes(target);
      const regularBrace = riderHit && bracedFront(g, target, attacker);
      const lost = !!threeWithoutSlots;
      const hp = target.hp;
      const group = riderHit ? formationOf(g, target) : undefined;
      const impact = riderHit ? {
        seconds: elapsed(), spear: target.id, slots: physicalSlots(), candidates: candidates().length,
        held: heldBrace(g, target), regularBrace, formation: group?.memberIds.length ?? 0,
        cohesion: group ? rounded(group.cohesion) : null, morale: group ? rounded(group.morale) : null,
        riderCooldown: rounded(attacker.cd), normalRecovery: rounded(attacker.rof),
      } : undefined;
      strikeDepth++;
      let result;
      try {
        result = hit(attacker, target, ...args);
      } finally {
        strikeDepth--;
      }
      if (riderHit && target.hp < hp) {
        openingRegular ??= impact;
        if (lost) {
          regular.after++;
          postLossRegular ??= impact;
          if (regularBrace) {
            regular.bracedAfter++;
            if (impact.slots === 0) postLossBraced ??= impact;
          }
        } else {
          regular.before++;
          if (regularBrace) regular.bracedBefore++;
        }
      }
      return result;
    };
    const apply = g.applyCombatDamage.bind(g);
    g.applyCombatDamage = (team, target, amount, sourceId, ...args) => {
      const hp = target.hp;
      const source = strikeDepth === 0 ? g.state.units.find(unit => unit.id === sourceId) : undefined;
      const result = apply(team, target, amount, sourceId, ...args);
      if (!source || target.hp >= hp || source.team === target.team) return result;
      // This pure field fixture has no projectiles or other direct damage
      // between the two original rosters besides trample and spear recoil.
      if (theirs.includes(source) && mine.includes(target)) {
        if (threeWithoutSlots) {
          direct.after++;
          postLossTrample ??= {seconds: elapsed(), spear: target.id, loss: rounded(hp - target.hp)};
        } else direct.before++;
      } else if (mine.includes(source) && theirs.includes(target)) {
        if (threeWithoutSlots) direct.recoilAfter++;
        else direct.recoilBefore++;
      }
      return result;
    };

    const [withdrawing, ...line] = mine;
    const spot = unit => ({x: rounded(unit.x), z: rounded(unit.z)});
    const distance = (left, right) => rounded(Math.hypot(left.x - right.x, left.z - right.z));
    const retreat = orderWithdrawal ? {spear: withdrawing.id, start: null, home: null,
      arrival: null, oneSecondAfter: null, firstReturnedSlot: null, firstMovedFromHome: null, furthestFromArrival: 0} : null;
    const retreatState = () => ({
      seconds: elapsed(), point: spot(withdrawing), homeDistance: distance(withdrawing, retreat.home),
      hp: rounded(withdrawing.hp), order: withdrawing.order, reason: withdrawing.workReason,
      formation: formationOf(g, withdrawing)?.memberIds.length ?? 0, slots: physicalSlots(),
      nearestRider: Math.min(...theirs.filter(u => u.hp > 0).map(u => distance(u, withdrawing))),
      line: line.map(unit => {
        const place = placeOf(g, unit);
        return {id: unit.id, point: spot(unit), place: place ? spot(place) : null};
      }),
    });
    let result;
    for (let i = 0; i < limit / dt && !result; i++) {
      g.step(dt);
      if (!fourSlotted && physicalSlots() === 4) fourSlotted = snapshot();
      if (retreat && !retreat.start && elapsed() >= 1) {
        assert.ok(fourSlotted, 'Retreat follows real rank formation');
        assert.ok(applyEngineCommand(g, {kind: 'fall-back', unitIds: [withdrawing.id]}).accepted);
        assert.equal(withdrawing.withdraw?.by, 'order');
        retreat.home = spot(withdrawing.withdraw);
        retreat.start = retreatState();
      }
      if (retreat?.start && !withdrawing.withdraw && withdrawing.hp > 0 && !withdrawing.rout && !withdrawing.prisoner) {
        retreat.arrival ??= retreatState();
        if (elapsed() >= retreat.arrival.seconds + 1) retreat.oneSecondAfter ??= retreatState();
        if (placeOf(g, withdrawing)) retreat.firstReturnedSlot ??= retreatState();
        const drift = distance(withdrawing, retreat.arrival.point);
        retreat.furthestFromArrival = Math.max(retreat.furthestFromArrival, drift);
        if (drift > 2) retreat.firstMovedFromHome ??= retreatState();
      }
      if (fourSlotted && !threeCandidates && candidates().length === 3) threeCandidates = snapshot();
      if (threeCandidates && !threeWithoutSlots && candidates().length === 3 && physicalSlots() === 0) {
        threeWithoutSlots = snapshot();
      }
      result = resultOf(g);
    }
    assert.ok(fourSlotted, 'the four spears first formed real held ranks');
    assert.deepEqual(g.simulationErrors, []);
    return {
      seed, seconds: elapsed(), verdict: result ? result.won === null ? 'draw' : result.won ? 'spears' : 'riders' : 'unresolved',
      fourSlotted, threeCandidates: threeCandidates ?? null, threeWithoutSlots: threeWithoutSlots ?? null,
      ...(retreat ? {retreat} : {}),
      regular, direct, openingRegular: openingRegular ?? null, postLossRegular: postLossRegular ?? null,
      postLossBraced: postLossBraced ?? null, postLossTrample: postLossTrample ?? null,
    };
  } finally {
    Math.random = priorRandom;
  }
}

const {values} = parseArgs({options: {out: {type: 'string'}, 'withdraw-control': {type: 'boolean'}, seeds: {type: 'string', default: '6'}}});
const seedCount = Number(values.seeds);
assert.ok(Number.isInteger(seedCount) && seedCount >= 1 && seedCount <= 10, '--seeds must be 1 through 10');
const rows = Array.from({length: seedCount}, (_, index) => trace(index + 1, values['withdraw-control']));
console.log(JSON.stringify(rows.map(row => ({
  seed: row.seed, verdict: row.verdict, seconds: row.seconds, loss: row.threeWithoutSlots?.seconds,
  ...(row.retreat ? {retreat: row.retreat} : {}),
  regular: row.regular, direct: row.direct, postLossBraced: row.postLossBraced,
})), null, 2));

if (values.out) {
  const source = execFileSync('git', ['rev-parse', 'HEAD'], {encoding: 'utf8'}).trim();
  writeFileSync(values.out, JSON.stringify({source, node: process.version, dt, limit, rows}, null, 2) + '\n', {flag: 'wx'});
}
