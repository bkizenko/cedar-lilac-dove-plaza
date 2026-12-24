// BF3: Auto-work villagers attacked an Agaenna trader on the tour seed (Full Hearthwild) and lost a war by ~t600.
// Root cause: foragers on ground nearer our own hall counted as trespass on Agaenna's claim, its grievance hit the war
// threshold in year 0 (tickInfluence), and once at war every automatic defender treated its traders as targets.
import test from "node:test";
import assert from "node:assert/strict";
import {Game} from "../src/game/sim.ts";
import {answerEncounter} from "../src/game/encounters.ts";
import {peacefulTraderFor} from "../src/game/traderInteraction.ts";
import {frontierGraceCap, FRONTIER_RULES, grievanceTemper} from "../src/game/antagonism.ts";
import {emergencyResponse} from "../src/game/defense.ts";
import {FULL_HEARTHWILD_FLAGS} from "../src/game/startOptions.ts";
import {SAVE_VERSION} from "../src/game/constants.ts";
import {flushGeographicInfluence} from "../src/game/influenceField.ts";

const TOUR = -1640543864;
const seeded = (fn) => { const real = Math.random; let s = 12345; Math.random = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; try { return fn(); } finally { Math.random = real; } };
function start(seed, request = {difficulty: "normal"}) {
  const g = new Game(); g.reset(seed, 21, request); g.enterIsland();
  const ppl = g.state.units.filter((u) => u.team === 0 && u.hp > 0);
  const cx = ppl.reduce((a, u) => a + u.x, 0) / ppl.length, cz = ppl.reduce((a, u) => a + u.z, 0) / ppl.length;
  let placed = false;
  for (let r = 6; r < 60 && !placed; r += 3) for (let k = 0; k < 16 && !placed; k++) { const x = cx + Math.cos(k / 16 * 6.283) * r, z = cz + Math.sin(k / 16 * 6.283) * r; if (g.placementIssue("townhall", x, z, 0) === null) placed = !!g.placeBuilding("townhall", x, z, 0); }
  assert.ok(placed);
  for (const b of g.state.buildings) if (b.team === 0) { b.build = 1; b.hp = b.maxHp; delete b.plannedCost; }
  return g;
}
const hall = (g, team) => g.state.buildings.find((b) => b.team === team && b.type === "townhall" && b.hp > 0);
function rivalHall(g, team = 2) {
  let h = hall(g, team); if (h) return h;
  const c = g.campOf(team), sp = g.findOpenSpot(c.x, c.z, "townhall", team);
  assert.ok(g.placeBuilding("townhall", sp.x, sp.z, team)); h = hall(g, team); h.build = 1; h.hp = h.maxHp; delete h.plannedCost;
  flushGeographicInfluence(g); return h;
}

test("save version unchanged", () => assert.equal(SAVE_VERSION, 17));

test("a trader of a society at war is not an automatic target; one attacking the village is", () => seeded(() => {
  const g = start(TOUR); g.state.paused = false;
  const h = hall(g, 0); g.tribe(2).hostile = true;
  const guard = g.spawnUnit("spearman", h.x + 6, h.z, 0); guard.order = "hold";
  const trader = g.spawnUnit("worker", h.x + 10, h.z, 2); trader.visit = {phase: "outbound", wait: 0, team: 0}; trader.order = "move"; trader.tx = h.x; trader.tz = h.z;
  g.vision?.fill?.(2);
  assert.equal(peacefulTraderFor(g, trader, 0), true);
  assert.equal(peacefulTraderFor(g, trader, 1), false, "only the player's automatic behaviour is restrained");
  assert.equal(g.acquireTarget(guard, 20), null, "idle soldier does not pick the trader");
  emergencyResponse(g, guard, 0.1);
  assert.notEqual(guard.target, trader, "the alarm defender leaves the trader alone");
  // A trader that turns on the village is a real threat again
  trader.order = "attack"; trader.target = guard;
  assert.equal(peacefulTraderFor(g, trader, 0), false);
  assert.equal(g.acquireTarget(guard, 20), trader);
  // a deliberate order still works: the player can attack a peaceful trader on purpose
  trader.order = "move"; trader.target = null;
  guard.order = "attack"; guard.target = trader;
  const hp = trader.hp; for (let i = 0; i < 40 && trader.hp === hp; i++) g.step(0.1);
  assert.ok(trader.hp < hp, "explicit attack order hits the trader");
}));

test("frontier grace: trespass grievance tops out under the war threshold in years 0-1, can start a war afterwards", () => {
  const thr = grievanceTemper(.34, .5, 0).warThreshold;
  assert.equal(frontierGraceCap(0, thr), thr - FRONTIER_RULES.graceMargin);
  assert.equal(frontierGraceCap(3599, thr), thr - FRONTIER_RULES.graceMargin);
  assert.equal(frontierGraceCap(3600, thr), Infinity);
  assert.equal(frontierGraceCap(4000, thr, 2400), thr - FRONTIER_RULES.graceMargin, "follows the world's year length");
  seeded(() => {
    const g = start(TOUR); const tr = g.tribe(2), rh = rivalHall(g);
    assert.ok(rh, "the tour seed's Agaenna has a hall");
    // a villager gathering at a node right by Agaenna's hall, where its claim is the stronger one
    const node = g.state.forage.filter((n) => n.amount > 0).sort((a, b) => Math.hypot(a.x - rh.x, a.z - rh.z) - Math.hypot(b.x - rh.x, b.z - rh.z))[0];
    assert.ok(g.influenceAt(node.x, node.z, 2) > Math.max(0, g.influenceAt(node.x, node.z, 0)));
    const u = g.state.units.find((x) => x.team === 0 && x.type === "worker");
    const pin = () => { u.x = node.x; u.z = node.z; u.order = "gather"; u.node = node; };
    for (const t of [10, 3000]) {
      g.state.time = t; tr.hostile = false; tr.tension = .5;
      for (let i = 0; i < 400; i++) { pin(); g.tickInfluence(0.5); }
      if (t < 3600) { assert.equal(tr.hostile, false, "no war from frontier pressure in years 0-1"); assert.ok(tr.tension < grievanceTemper(tr.aggro, tr.expand, tr.trust || 0).warThreshold); assert.ok(tr.tension > .7, `still a real grievance (${tr.tension})`); }
    }
    g.state.time = 3700; tr.tension = .5;
    for (let i = 0; i < 400 && !tr.hostile; i++) { pin(); g.tickInfluence(0.5); }
    assert.equal(tr.hostile, true, "trespass after the grace can still start a war");
  });
});

test("gathering on ground where our own claim is stronger is not trespass", () => seeded(() => {
  const g = start(TOUR); const tr = g.tribe(2), h = hall(g, 0); rivalHall(g);
  const node = g.state.forage.filter((n) => n.amount > 0 && g.influenceAt(n.x, n.z, 2) > 0 && g.influenceAt(n.x, n.z, 0) >= g.influenceAt(n.x, n.z, 2))
    .sort((a, b) => Math.hypot(a.x - h.x, a.z - h.z) - Math.hypot(b.x - h.x, b.z - h.z))[0];
  assert.ok(node, "a contested node near our hall");
  const u = g.state.units.find((x) => x.team === 0 && x.type === "worker");
  tr.tension = 0; tr.hostile = false;
  for (let i = 0; i < 100; i++) { u.x = node.x; u.z = node.z; u.order = "gather"; u.node = node; g.tickInfluence(0.5); }
  assert.ok(tr.tension < .05, `tension ${tr.tension}`);
}));

test("tour seed, Full Hearthwild, Auto work, hall only: no war with Agaenna and nobody lost to it by t700", {timeout: 900000}, () => seeded(() => {
  const g = start(TOUR, {difficulty: "normal", ...FULL_HEARTHWILD_FLAGS}); g.setAutoWork(true);
  let hits = 0; const orig = g.applyCombatDamage.bind(g);
  g.applyCombatDamage = (team, target, ...rest) => { if (team === 0 && target.kind === "unit" && target.team === 2) hits++; return orig(team, target, ...rest); };
  while (g.state.time < 700 && !g.state.ended) { if (g.state.encounter) answerEncounter(g, "greet"); g.step(0.34); }
  assert.equal(g.tribe(2).hostile, false, "Agaenna stays at peace");
  assert.equal(hits, 0, "nobody of ours struck an Agaenna person");
  assert.equal(g.state.traderIncidents?.list?.length ?? 0, 0, "no trader incident");
  assert.ok(g.state.units.filter((u) => u.team === 0 && u.hp > 0).length >= 5);
}));

test("Hard-and-up opportunism follows the chosen difficulty, not a seeded military-strong neighbour", async () => {
  const {opportunistWorld, rivalIntel} = await import("../src/game/rivalActivity.ts");
  const {rivalDifficulty} = await import("../src/game/difficulty.ts");
  const g = new Game(); g.reset(TOUR, 21, {difficulty: "normal"});
  assert.ok(rivalDifficulty(g, 2).aggression >= 1.3, "the tour seed's Agaenna is a military-strong rival (scaled aggression 1.5)");
  assert.equal(opportunistWorld(g, 2), false, "but on Normal it neither strikes without a grievance nor targets halls");
  assert.deepEqual(rivalIntel(g, 2), [], "and gets no Hard structure intel");
  const h = new Game(); h.reset(TOUR, 21, {difficulty: "hard"});
  assert.equal(opportunistWorld(h, 2), true);
  assert.equal(opportunistWorld(h, 0), false);
});

test("frontier grace: a neighbour's frontier tension alone cannot send a raid or an invasion at the player in years 0-1", async () => {
  const {inFrontierGrace} = await import("../src/game/antagonism.ts");
  const {recordedGrievance, societyRelation} = await import("../src/game/societyRelations.ts");
  const g = new Game(); g.reset(TOUR, 21, {difficulty: "normal"}); g.enterIsland();
  const t = g.tribe(2); t.tension = .8;
  assert.ok(societyRelation(g, 2, 0).grievance >= .8, "the facade still reports the tension (warnings, UI)");
  assert.equal(recordedGrievance(g, 2, 0), 0, "nothing recorded from real acts");
  g.state.time = 1500; assert.equal(inFrontierGrace(g), true);
  g.state.time = 3600; assert.equal(inFrontierGrace(g), false);
});

test("recording a real act does not freeze the frontier tension into a permanent player grievance", async () => {
  const {recordedGrievance, societyRelation, nudgeSocietyRelation} = await import("../src/game/societyRelations.ts");
  const g = new Game(); g.reset(TOUR, 21, {difficulty: "normal"}); g.enterIsland();
  const t = g.tribe(2); t.tension = .8;
  nudgeSocietyRelation(g, 2, 0, {grievance: .1});
  assert.ok(Math.abs(recordedGrievance(g, 2, 0) - .1) < 1e-9, "only the act is recorded");
  assert.ok(societyRelation(g, 2, 0).grievance >= .8, "the facade still shows the tension while it lasts");
  t.tension = 0;
  assert.ok(Math.abs(societyRelation(g, 2, 0).grievance - .1) < 1e-9, "and cools with it");
});
