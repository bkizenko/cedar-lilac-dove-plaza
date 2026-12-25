// BF1: regressions for the first play-test tour (claude/bugs/TOUR-REPORT.md).
import test from "node:test";
import assert from "node:assert/strict";
import React from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {Game} from "../src/game/sim.ts";
import {CARCASS_HIDES, CARCASS_MEAT, carcassBones, carcassStateIssue, workerHuntAI} from "../src/game/hunting.ts";
import {encodeGame, decodeGame, validateGameSave} from "../src/game/persistence.ts";
import {fleeceIssue, newFleece} from "../src/game/sheep.ts";
import {PRODUCTION_RECIPES, productionSlots} from "../src/game/production.ts";
import {BUILDINGS} from "../src/game/constants.ts";
import {startTutorial, nextTutorialStep} from "../src/game/tutorial.ts";
import {VillageLessons} from "../src/ui/tutorial/Lessons.tsx";
import {applyEngineCommand} from "../src/game/engineDispatch.ts";
import {readFileSync} from "node:fs";

const json = (v) => JSON.parse(JSON.stringify(v));
/** encode -> JSON -> validate -> decode -> validate again; throws with the validator's own reason. */
function roundTrip(g, label) {
  let raw;
  try { raw = json(encodeGame(g)); validateGameSave(raw); } catch (e) { throw new Error(`[${label}] live state rejected on save: ${e.message}`); }
  const loaded = decodeGame(json(raw));
  validateGameSave(json(encodeGame(loaded)));
  return loaded;
}

function huntFixture(species) {
  const g = new Game(); g.reset(123456); g.enterIsland();
  g.world.heights.fill(4); g.state.units = []; g.state.buildings = [];
  g.state.trees = []; g.state.forage = []; g.state.fish = []; g.state.stones = [];
  g.state.weather = "clear"; g.clockState = () => ({period: "Day"});
  g.vision.fill(2);
  g.state.buildings = [g.makeBld("townhall", 0, 60, 0)];
  g.tribe(0).animalProcessingVersion = 1; // butchering yields hides and bones, the tour's live state
  const u = g.spawnUnit("worker", 0, 38, 0);
  const hp = 2;
  const prey = {id: g.id(), species, x: 3, z: 38, y: 4, hp, maxHp: hp, facing: 0, vx: 0, vz: 0, wanderT: 20, fly: 0, scale: 1, ...(species === "sheep" ? {fleece: newFleece(2)} : {})};
  g.state.wildlife = g.state.wildlife.filter((c) => c.species !== "sheep" || g.state.sheepVersion === 1);
  g.state.wildlife.push(prey);
  Object.assign(u, {order: "gather", node: prey, job: "food", jobLock: true, huntOnly: true});
  g.rebuildWalk();
  return {g, u, prey};
}

test("bug 1: every carcass state reachable by hunting and butchering saves and reloads (all huntable species)", {timeout: 120000}, () => {
  for (const species of ["deer", "boar", "goat", "sheep", "horse", "cattle", "donkey", "ox", "wolf"]) {
    const {g, u, prey} = huntFixture(species);
    const seen = new Set();
    for (let i = 0; i < 1500 && !(prey.carcass && prey.carcass.meat === 0 && seen.has("harvested")); i++) {
      g.state.time += 0.1; g.navBudget = 5; workerHuntAI(g, u, 0.1); g.updateProjectiles(0.1, true);
      if (u.order === "return") { u.carry = 0; u.itemCargo = {}; u.order = "gather"; u.node = prey; }
      const c = prey.carcass;
      if (!c) continue;
      const issue = carcassStateIssue(c, species, prey.hp, g.state.time);
      assert.equal(issue, null, `${species} carcass ${JSON.stringify(c)} is a live state`);
      const phase = !c.prepared ? (c.preparationWork ? "gutting" : "fresh") : (c.hides || c.bones) ? (c.skinningWork ? "skinning" : "gutted") : "harvested";
      if (!seen.has(phase)) { seen.add(phase); roundTrip(g, `${species} ${phase}`); }
    }
    assert.ok(seen.has("fresh") && seen.has("harvested"), `${species} went through the butchering chain (${[...seen]})`);
  }
});

test("bug 1: the tour's exact rejected carcasses (deer/boar hides 2, boar bones 3) are valid; impossible ones name the field", () => {
  const g = new Game(); g.reset(-1640543864, 21, {difficulty: "normal"}); g.enterIsland();
  g.tribe(0).animalProcessingVersion = 1;
  const pick = (sp) => g.state.wildlife.find((c) => c.species === sp && c.hp > 0);
  for (const sp of ["deer", "boar", "goat", "sheep", "horse", "cattle", "donkey", "wolf"]) {
    const c = pick(sp); if (!c) continue;
    c.hp = 0; c.carcass = {meat: CARCASS_MEAT[sp], diedAt: g.state.time, hides: CARCASS_HIDES[sp], bones: carcassBones(sp)};
  }
  roundTrip(g, "full-hide carcasses");
  const deer = g.state.wildlife.find((c) => c.species === "deer" && c.hp === 0);
  deer.carcass.hides = 3;
  assert.throws(() => validateGameSave(json(encodeGame(g))), (e) => /wildlife \d+ deer: carcass\.hides 3 outside 0\.\.2/.test(e.message));
  deer.carcass.hides = 2;
  const sheep = g.state.wildlife.find((c) => c.species === "sheep");
  sheep.fleece.units = 9; sheep.fleece.grownUnits = 9;
  assert.throws(() => validateGameSave(json(encodeGame(g))), (e) => /wildlife \d+ sheep: fleece\.units 9 above 4/.test(e.message));
});

test("bug 1: fleece and livestock slaughter states save (sheared, regrown, slaughtered large stock)", () => {
  const g = new Game(); g.reset(-1640543864, 21, {difficulty: "normal"}); g.enterIsland();
  const sheep = g.state.wildlife.find((c) => c.species === "sheep");
  sheep.fleece = {version: 1, units: 0.37, grownUnits: 2.37, shearedUnits: 2, lastShearedAt: g.state.time};
  assert.equal(fleeceIssue(sheep, g.state.time), null);
  // Large wild cattle/ox/horse butchered with processing on carry 3-5 hides.
  for (const sp of ["horse", "cattle", "ox", "donkey"]) assert.equal(carcassStateIssue({meat: 1, diedAt: 0, hides: CARCASS_HIDES[sp], bones: 2}, sp, 0, 1), null, sp);
  roundTrip(g, "fleece states");
});

test("bug 4: every production recipe's workplace offers at least one slot (stone axe at a crafting shelter)", () => {
  const places = new Set(Object.values(PRODUCTION_RECIPES).map((r) => r.workplace));
  for (const type of places) {
    const b = {type, w: BUILDINGS[type].w ?? 4, d: BUILDINGS[type].d ?? 4};
    assert.ok(productionSlots(b) >= 1, `${type} has ${productionSlots(b)} production slots`);
  }
});

test("bug 3: the 8x speed command sets speed 8, and the war popup (the backdrop that ate the tour's clicks) closes on Escape", () => {
  const g = new Game(); g.reset(1, 21); g.enterIsland(); g.state.paused = true;
  const r = applyEngineCommand(g, {kind: "speed", speed: 8, resume: true});
  assert.equal(r.accepted, true); assert.equal(g.state.speed, 8); assert.equal(g.state.paused, false);
  const engine = readFileSync(new URL("../src/game/engine.ts", import.meta.url), "utf8");
  assert.match(engine, /setSpeed\(s: number\)[\s\S]{0,300}state\.speed = s >= 8 \? 8/);
  const popup = readFileSync(new URL("../src/ui/hearth/WarPopup.tsx", import.meta.url), "utf8");
  assert.match(popup, /key==='Escape'/, "war popup listens for Escape");
});

test("bug 5: a fresh first boot is worldgen 21 and the home anchor sits on the band", () => {
  const g = new Game(); g.reset(undefined, 21, {difficulty: "normal"}); g.enterIsland();
  assert.equal(g.state.worldgenVersion, 21);
  const ppl = g.state.units.filter((u) => u.team === 0 && u.hp > 0);
  const cx = ppl.reduce((a, u) => a + u.x, 0) / ppl.length, cz = ppl.reduce((a, u) => a + u.z, 0) / ppl.length;
  const home = g.campOf(0);
  assert.ok(Math.hypot(home.x - cx, home.z - cz) < 25, `home anchor ${home.x.toFixed(0)},${home.z.toFixed(0)} is ${Math.hypot(home.x - cx, home.z - cz).toFixed(0)} m from the band`);
});

test("bug 6: lessons started from the game move on when one is skipped", () => {
  const g = new Game(); g.reset(1234, 21); g.enterIsland(); for (const u of g.state.units) u.selected = false;
  const engine = {game: g, view: {look: {x: 0, z: 0}, yaw: 1, dist: 58}, pushHud() {}};
  globalThis.document ??= {querySelector: () => null, querySelectorAll: () => []};
  startTutorial(g.state);
  const draw = () => /aria-label="(\d+) of (\d+)"/.exec(renderToStaticMarkup(React.createElement(VillageLessons, {engine, season: "Spring"})));
  const m1 = draw(); assert.ok(m1, "card shows the place");
  nextTutorialStep(g.state, {season: "Spring", camera: {x: 0, z: 0, yaw: 1, dist: 58}});
  const m2 = draw(); assert.ok(m2 && Number(m2[1]) > Number(m1[1]) && Number(m2[2]) > 1);
});
  const after = renderToStaticMarkup(React.createElement(TutorialCard, {engine, season: "Spring"}));
  const m2 = /step (\d+) of (\d+)/i.exec(after);
  assert.ok(m2 && Number(m2[1]) > Number(m1[1]), `Next moved the card on (${m1[1]} -> ${m2?.[1]})`);
  assert.ok(TUTORIAL_STEPS.length > 1);
});

import {planPlayerCookingHearth, AUTO_HEARTH_RULES} from "../src/game/cerealProcessing.ts";
import {RAW_FISH_PRIORITY} from "../src/game/settlement.ts";
import {answerEncounter} from "../src/game/encounters.ts";

function tourStart() {
  const g = new Game(); g.reset(-1640543864, 21, {difficulty: "normal"}); g.enterIsland();
  assert.equal(g.state.autoWorkEnabled, false, "new games still start with Auto work off");
  const ppl = g.state.units.filter((u) => u.team === 0 && u.hp > 0);
  const cx = ppl.reduce((a, u) => a + u.x, 0) / ppl.length, cz = ppl.reduce((a, u) => a + u.z, 0) / ppl.length;
  let placed = false;
  for (let r = 6; r < 60 && !placed; r += 3) for (let k = 0; k < 16 && !placed; k++) { const x = cx + Math.cos(k / 16 * 6.283) * r, z = cz + Math.sin(k / 16 * 6.283) * r; if (g.placementIssue("townhall", x, z, 0) === null) placed = !!g.placeBuilding("townhall", x, z, 0); }
  assert.ok(placed, "hall placed by the band");
  return g;
}

test("bug 2: without a cooking site, fresh fish is a last-resort Auto-work task; Auto work plans a hearth once uncooked food is in store", () => {
  const g = tourStart(); g.setAutoWork(true);
  for (const b of g.state.buildings) if (b.team === 0) { b.build = 1; b.hp = b.maxHp; }
  g.state.fish.push({id: g.id(), kind: "fish", x: g.campOf(0).x + 5, y: 0, z: g.campOf(0).z, amount: 8, maxAmt: 8, regenT: 0, scale: 1, rich: 1});
  g.workBoard.reset(); g.workBoard.refresh(g);
  const fishTask = () => g.workBoard.tasks.get(0).find((t) => t.node.kind === "fish");
  assert.equal(fishTask().priority, RAW_FISH_PRIORITY);
  const t = g.tribe(0); t.foodLots = {...(t.foodLots || {}), fish: 40}; t.food = Object.values(t.foodLots).reduce((a, v) => a + (v || 0), 0);
  assert.ok(planPlayerCookingHearth(g), "a hearth is planned");
  const hearth = g.state.buildings.find((b) => b.team === 0 && b.type === "hearth");
  assert.ok(hearth, "hearth exists");
  assert.equal(planPlayerCookingHearth(g), false, "only one hearth is planned");
  hearth.build = 1; hearth.hp = hearth.maxHp; delete hearth.plannedCost;
  g.workBoard.reset(); g.workBoard.refresh(g);
  assert.ok(fishTask().priority > RAW_FISH_PRIORITY, "fishing pays again once fish can be cooked");
  g.setAutoWork(false); g.state.buildings = g.state.buildings.filter((b) => b !== hearth);
  g.state.time += AUTO_HEARTH_RULES.reviewSeconds + 1;
  assert.equal(planPlayerCookingHearth(g), false, "Auto work off: the player's own choice");
});

test("bug 2: the tour's seeded Auto-work start survives its first winter (no starvation, hearth raised)", {timeout: 600000}, () => {
  const real = Math.random; let s = 12345; Math.random = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  try {
    const g = tourStart(); g.setAutoWork(true);
    const Y = 1800, live = () => g.state.units.filter((u) => u.team === 0 && u.hp > 0 && !u.prisoner);
    const last = new Map(), starved = [];
    let hearthAt = null;
    while (g.state.time < Y && !g.state.ended) {
      if (g.state.encounter) answerEncounter(g, "greet");
      g.step(0.34);
      const now = live();
      for (const u of now) last.set(u.id, u.hunger ?? 0);
      for (const [id, hunger] of last) if (!now.some((u) => u.id === id)) { if (hunger > 50) starved.push({id, hunger, t: g.state.time}); last.delete(id); }
      if (hearthAt === null && g.state.buildings.some((b) => b.team === 0 && b.type === "hearth" && g.finished(b))) hearthAt = g.state.time;
    }
    assert.ok(hearthAt !== null && hearthAt < Y * 0.75, `a cooking hearth stands before winter (at ${hearthAt})`);
    assert.deepEqual(starved, [], "nobody starves in the first year");
    assert.ok(!g.state.ended && live().length >= 3, `village alive after its first winter (${live().length} people)`);
  } finally { Math.random = real; }
});
