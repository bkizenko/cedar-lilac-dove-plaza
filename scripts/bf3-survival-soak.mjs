// BF3: year-1/2 survival soak for an unguided player. Gen 21, normal difficulty, Full Hearthwild preset, hall founded at the camp.
// Modes: `auto` = Auto work on, nothing else (the BT3 browser run); `bot` = the novice player bot (scripts/novice-player-bot.mjs:
// huts, fields, floors, stores, food labour policy, widening vision) with Auto work OFF unless --bot-auto; `botauto` = the bot with Auto work on (as soak-all.mjs).
// Usage: flock /tmp/hw.lock node --import ./scripts/game-loader.mjs scripts/bf3-survival-soak.mjs [--seeds=-1640543864,1,2] [--modes=auto,bot] [--years=2] [--plain]
// Prints one JSON line per run and a table. Deaths are classified by the harness (combat by team, hunger, other).
import {Game} from '../src/game/sim.ts';
import {answerEncounter} from '../src/game/encounters.ts';
import {FULL_HEARTHWILD_FLAGS} from '../src/game/startOptions.ts';
import {makeNovicePlayerBot} from './novice-player-bot.mjs';
import {reserveSeconds} from '../src/game/settlement.ts';

const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const SEEDS = arg('seeds', '-1640543864,1,2,7,42').split(',').map(Number), MODES = arg('modes', 'auto,bot').split(','), YEARS = Number(arg('years', 2));
const TRACE = Number(arg('trace', 0)); // BF4: print a state line every N game seconds (food, labour, field crops, what people are doing)
const PLAIN = process.argv.includes('--plain'), BOT_AUTO = process.argv.includes('--bot-auto'), DT = 0.34, YEAR = 1800;
const seeded = (fn) => { const real = Math.random; let s = 12345; Math.random = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; try { return fn(); } finally { Math.random = real; } };

function run(seed, mode) {
  return seeded(() => {
    const t0 = performance.now();
    const g = new Game(); g.reset(seed, 21, PLAIN ? {difficulty: 'normal'} : {difficulty: 'normal', ...FULL_HEARTHWILD_FLAGS}); g.enterIsland();
    const ppl = g.state.units.filter((u) => u.team === 0 && u.hp > 0);
    const cx = ppl.reduce((a, u) => a + u.x, 0) / ppl.length, cz = ppl.reduce((a, u) => a + u.z, 0) / ppl.length;
    let placed = false;
    for (let r = 6; r < 60 && !placed; r += 3) for (let k = 0; k < 16 && !placed; k++) { const x = cx + Math.cos(k / 16 * 6.283) * r, z = cz + Math.sin(k / 16 * 6.283) * r; if (g.placementIssue('townhall', x, z, 0) === null) placed = !!g.placeBuilding('townhall', x, z, 0); }
    if (mode === 'auto' || mode === 'botauto' || BOT_AUTO) g.setAutoWork(true);
    const bot = mode === 'bot' || mode === 'botauto' ? makeNovicePlayerBot(g, {seed, rules: {readsFoodHint: mode === 'bot' && !process.argv.includes('--no-hint')}}) : null;
    const lastHit = new Map(), deaths = {combat: 0, hunger: 0, other: 0}, byTeam = {}, wars = [], notes = [];
    const orig = g.applyCombatDamage.bind(g);
    g.applyCombatDamage = (team, target, ...rest) => { if (target.kind === 'unit' && target.team === 0 && team !== 0) lastHit.set(target.id, {team, t: g.state.time}); return orig(team, target, ...rest); };
    const ob = g.banner.bind(g);
    g.banner = (m, ...a) => { if (/declares war|takes up arms|drove off|has heard what was done|raid/i.test(m) && notes.length < 12) notes.push(`t${Math.round(g.state.time)} ${m}`); return ob(m, ...a); };
    const hostileAt = {}, lastHitAll = new Map();
    {const o2 = g.applyCombatDamage; g.applyCombatDamage = (team, target, ...rest) => { if (target.kind === 'unit') lastHitAll.set(target.id, g.state.time); return o2(team, target, ...rest); };}
    const live = () => g.state.units.filter((u) => u.team === 0 && u.hp > 0 && !u.prisoner);
    const seen = new Map(); const snaps = [];
    // FOOD2: every society, not just the player: hunger deaths and the lowest food per team (the all-societies rule: nobody starves in a soak).
    const seenAll = new Map(), otherHunger = {}, otherMinFood = {};
    const teamLine = () => g.state.tribes.filter((t) => t.id !== 3).map((t) => `${t.id}:${g.state.units.filter((u) => u.team === t.id && u.hp > 0).length}/${Math.round(t.food || 0)}`).join(' ');
    let minFood = Infinity, hungerPeak = 0, nextSnap = YEAR, nextOrders = 20, nextTrace = TRACE;
    while (g.state.time < YEARS * YEAR && !g.state.ended) {
      if (g.state.encounter) answerEncounter(g, 'greet');
      g.step(DT); bot?.tick();
      // Without Auto work nobody works until told: the no-Auto novice also gives job orders once a minute through the public command
      // (select the people waiting for orders, assign Food while stores are short, otherwise alternate Food and Wood).
      if (mode === 'bot' && !BOT_AUTO && g.state.time >= nextOrders) {
        nextOrders = g.state.time + 60;
        const waiting = g.state.units.filter((u) => u.team === 0 && u.hp > 0 && u.type === 'worker' && !u.prisoner && !u.jobLock && (u.order === 'hold' || u.order === 'idle'));
        if (waiting.length) { g.clearSelect(); waiting.forEach((u, i) => { u.selected = reserveSeconds(g, 0) < 600 || i % 2 === 0; }); if (g.selectedUnits().length) g.assignJob('food'); g.clearSelect(); waiting.forEach((u) => { u.selected = !u.jobLock; }); if (g.selectedUnits().length) g.assignJob('wood'); g.clearSelect(); }
      }
      for (const tr of g.state.tribes) if (tr.id !== 0 && tr.id !== 3 && tr.hostile && hostileAt[tr.id] === undefined) { hostileAt[tr.id] = Math.round(g.state.time); wars.push(`${tr.name}@t${hostileAt[tr.id]}`); }
      const now = live(); const ids = new Set();
      for (const u of now) { ids.add(u.id); seen.set(u.id, {hunger: u.hunger ?? 0}); hungerPeak = Math.max(hungerPeak, u.hunger ?? 0); }
      for (const [id, s] of seen) if (!ids.has(id)) {
        const u = g.state.units.find((x) => x.id === id);
        if (u && u.hp > 0 && (u.team !== 0 || u.prisoner)) { seen.delete(id); notes.length < 12 && notes.push(`t${Math.round(g.state.time)} person ${id} left/taken`); continue; }
        const h = lastHit.get(id);
        if (h && g.state.time - h.t < 30) { deaths.combat++; byTeam[h.team] = (byTeam[h.team] || 0) + 1; }
        else if (s.hunger > 50) deaths.hunger++; else deaths.other++;
        seen.delete(id);
      }
      if (TRACE && g.state.time >= nextTrace) {
        nextTrace = g.state.time + TRACE; const why = {};
        for (const u of now) if (u.type === 'worker') { const k = String(u.workReason || u.order).replace(/[0-9.]+/g, '#').slice(0, 42); why[k] = (why[k] || 0) + 1; }
        const farms = g.state.buildings.filter((b) => b.team === 0 && b.type === 'farm' && b.hp > 0).map((b) => `${g.finished(b) ? 'f' : 'u'}${b.crop ? `:${b.crop.planted | 0}/${b.crop.tended | 0}/${b.crop.remaining | 0}${b.crop.ripened ? 'R' : ''}` : ''}`);
        const lots = g.tribe(0).foodLots || {}, rawN = Math.round((lots.fish || 0) + (lots.grain || 0)), nodes = {};
        for (const u of now) if (u.type === 'worker' && u.node) { const k = u.node.type || u.node.kind || '?'; nodes[k] = (nodes[k] || 0) + 1; }
        const bc = (ty) => g.state.buildings.filter((b) => b.team === 0 && b.type === ty && b.hp > 0 && g.finished(b)).length;
        console.error(`[trace2 ${seed} ${mode}] t${Math.round(g.state.time)} raw ${rawN} fish ${Math.round(lots.fish || 0)} ready ${Math.round(g.tribe(0).food) - rawN} hearth ${bc('hearth')} smoke ${bc('smokehouse')} dry ${bc('dryrack')} store ${bc('warehouse')} dock ${bc('dock')} nodes ${JSON.stringify(nodes)} ${g.state.laborPolicy}`);
        console.error(`[trace ${seed} ${mode}] t${Math.round(g.state.time)} pop ${now.length}/${g.popCap(0)} food ${Math.round(g.tribe(0).food)} res ${Math.round(reserveSeconds(g, 0))} policy ${g.state.laborPolicy} seeds ${g.tribe(0).seeds | 0} cult ${(g.tribe(0).cultivated || []).join(',')} farms [${farms.join(' ')}] ${JSON.stringify(why)}`);
      }
      if (g.state.time > 60) minFood = Math.min(minFood, g.tribe(0).food);
      if (g.state.time > 60) for (const t of g.state.tribes) if (t.id !== 0 && t.id !== 3 && t.alive !== false) { const pop = g.state.units.filter((u) => u.team === t.id && u.hp > 0).length; if (pop >= 3) otherMinFood[t.id] = Math.min(otherMinFood[t.id] ?? Infinity, Math.round(t.food || 0)); }
      {const idsA = new Set(); for (const u of g.state.units) if (u.team !== 0 && u.team !== 3 && u.hp > 0) { idsA.add(u.id); seenAll.set(u.id, {team: u.team, hunger: u.hunger ?? 0}); }
       for (const [id, s] of seenAll) if (!idsA.has(id)) { seenAll.delete(id); const h = lastHitAll.get(id); if (s.hunger > 50 && !(h && g.state.time - h < 30) && !g.state.units.some((x) => x.id === id && x.hp > 0)) otherHunger[s.team] = (otherHunger[s.team] || 0) + 1; } }
      if (g.state.time >= nextSnap) { snaps.push({year: snaps.length + 1, pop: now.length, food: Math.round(g.tribe(0).food), buildings: g.state.buildings.filter((b) => b.team === 0 && b.hp > 0 && g.finished(b)).length, fields: g.state.buildings.filter((b) => b.team === 0 && b.type === 'farm').length, teams: teamLine()}); nextSnap += YEAR; }
    }
    return {seed, mode, ended: g.state.ended ? `${g.state.ended}@t${Math.round(g.state.time)}` : null, snaps, deaths, combatByTeam: Object.fromEntries(Object.entries(byTeam).map(([k, v]) => [g.tribe(+k)?.name || k, v])),
      wars, minFood: Math.round(minFood), otherHunger, otherMinFood, hungerPeak: Math.round(hungerPeak), notes, wallS: Math.round((performance.now() - t0) / 1000)};
  });
}
const rows = [];
for (const seed of SEEDS) for (const mode of MODES) { const r = run(seed, mode); rows.push(r); console.log(JSON.stringify(r)); }
console.log('\nseed | mode | Y1 pop/food | Y2 pop/food | deaths combat/hunger/other | wars | min food | ended | other-team hunger deaths | other-team min food | teams id:pop/food at each year end');
for (const r of rows) console.log(`${r.seed} | ${r.mode} | ${r.snaps[0] ? `${r.snaps[0].pop}/${r.snaps[0].food}` : '-'} | ${r.snaps[1] ? `${r.snaps[1].pop}/${r.snaps[1].food}` : '-'} | ${r.deaths.combat}/${r.deaths.hunger}/${r.deaths.other} | ${r.wars.join(' ') || '-'} | ${r.minFood} | ${r.ended || '-'} | ${JSON.stringify(r.otherHunger)} | ${JSON.stringify(r.otherMinFood)} | ${r.snaps.map((x) => x.teams).join(' || ')}`);
