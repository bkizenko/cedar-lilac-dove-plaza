// BF2: regressions for the BT3 browser findings (claude/bugs/BROWSER-REPORT.md, BT3 section).
import test from "node:test";
import assert from "node:assert/strict";
import {Game} from "../src/game/sim.ts";
import {answerEncounter, contactApproachStatus, cancelContactApproach, performContactAction, APPROACH_RULES} from "../src/game/encounters.ts";
import {firstNeeds, firstNeedsVisible} from "../src/ui/hearth/firstNeeds.ts";
import {foodOutlook, outlookFoodUrgency, planPlayerFoodField, FOOD_PLAN_RULES} from "../src/game/foodPlan.ts";
import {stoneSupplyHint, planPlayerQuarry, workedOutcropExists, STONE_SUPPLY_RULES} from "../src/game/settlement.ts";
import {planStatus} from "../src/game/construction.ts";
import {FULL_HEARTHWILD_FLAGS} from "../src/game/startOptions.ts";
import {villageGuide} from "../src/ui/tutorial/guide.ts";
import {nextOffer, questsView, reviewQuests, QUEST_RULES} from "../src/game/quests/index.ts";
import {fileReport} from "../src/game/realm/reports.ts";
import {realmView} from "../src/game/realm/index.ts";
import {methodPathHint, methodNextStep} from "../src/game/methods/path.ts";
import {sectionMethodIssue} from "../src/game/ships/yard.ts";
import {sectionDef} from "../src/game/ships/sections.ts";
import {peaceOfferIssue} from "../src/game/peace.ts";
import {knownSettlement} from "../src/game/barter.ts";
import {SAVE_VERSION} from "../src/game/constants.ts";

const seeded = (fn) => { const real = Math.random; let s = 12345; Math.random = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; try { return fn(); } finally { Math.random = real; } };
function start(seed, request = {difficulty: "normal"}) {
  const g = new Game(); g.reset(seed, 21, request); g.enterIsland();
  assert.equal(g.state.autoWorkEnabled, false, "new games still start with Auto work off");
  const ppl = g.state.units.filter((u) => u.team === 0 && u.hp > 0);
  const cx = ppl.reduce((a, u) => a + u.x, 0) / ppl.length, cz = ppl.reduce((a, u) => a + u.z, 0) / ppl.length;
  let placed = false;
  for (let r = 6; r < 60 && !placed; r += 3) for (let k = 0; k < 16 && !placed; k++) { const x = cx + Math.cos(k / 16 * 6.283) * r, z = cz + Math.sin(k / 16 * 6.283) * r; if (g.placementIssue("townhall", x, z, 0) === null) placed = !!g.placeBuilding("townhall", x, z, 0); }
  assert.ok(placed, "hall placed by the band");
  return g;
}
const finish = (g) => { for (const b of g.state.buildings) if (b.team === 0) { b.build = 1; b.hp = b.maxHp; delete b.plannedCost; } };

test("save version unchanged", () => assert.equal(SAVE_VERSION, 17));

/* ---------- (1) HIGH: year-1 starvation ---------- */
test("BT3 survival: the Food first need is unmet without a field or winter stores, says seconds, and comes back after being met", () => {
  const g = start(-1640543864); finish(g);
  const food = () => firstNeeds(g).find((n) => n.kind === "food");
  assert.equal(food().met, false, "3 days of berries do not secure the year");
  assert.match(food().hint, /\d+ s/, "hint is keyed to reserve seconds");
  assert.match(food().hint, /forage|hunt|fish|seed|field/i, "hint names what to do");
  // stores that last until spring meet it; it is not latched as retired
  const t = g.tribe(0); t.foodLots = {...(t.foodLots || {}), provisions: 5000}; t.food = Object.values(t.foodLots).reduce((a, v) => a + (v || 0), 0);
  let r = firstNeedsVisible(firstNeeds(g), new Set());
  assert.ok(!r.show.some((n) => n.kind === "food"), "secured food hides the chip");
  t.foodLots = {provisions: 20}; t.food = 20;
  r = firstNeedsVisible(firstNeeds(g), r.retired);
  assert.ok(r.show.some((n) => n.kind === "food"), "food comes back when the outlook is short again");
});

test("BT3 survival: the lessons teach food (who fetches it, a store, enough for the winter with a bar)", () => {
  assert.match(villageGuide("food", {picked: 1}).say, /Press Food/);
  assert.match(villageGuide("store", {picked: 0}).say, /Food rots/);
  const winter = villageGuide("winter", {picked: 0, stored: .4});
  assert.match(winter.say, /winter nothing grows/); assert.equal(winter.bar, .4);
});

test("BT3 survival: Auto work raises food urgency from summer while the winter outlook is short; Auto work off changes nothing", () => {
  const g = start(-1640543864); finish(g);
  g.state.time = 1800 * 0.3; // summer
  assert.equal(outlookFoodUrgency(g, 0), null, "Auto work off: the board's own tiers");
  g.setAutoWork(true);
  assert.equal(foodOutlook(g).secured, false);
  assert.equal(outlookFoodUrgency(g, 0), FOOD_PLAN_RULES.outlookUrgency);
  assert.equal(outlookFoodUrgency(g, 1), null, "rival teams are untouched");
  g.state.time = 10; // spring: the plan is a field, not hoarding berries that spoil
  assert.equal(outlookFoodUrgency(g, 0), null);
});

test("BT3 survival: Auto work lays out a paid field once a crop is cultivated; never with Auto work off", () => {
  const g = start(-1640543864); finish(g);
  const t = g.tribe(0); t.cultivated = ["grain"]; t.seeds = 12;
  assert.equal(planPlayerFoodField(g), false, "Auto work off: the player's choice");
  g.setAutoWork(true); g.state.time = 1800 * 0.55; // autumn: a field could not ripen this year
  assert.equal(planPlayerFoodField(g), false, "no field in autumn");
  g.state.time = 1800 + 30; // next spring
  assert.equal(planPlayerFoodField(g), true, "a field is planned");
  assert.equal(g.state.buildings.filter((b) => b.team === 0 && b.type === "farm").length, 1);
  assert.equal(t.seeds, 8, "four seeds paid");
});

/** Year-one run with Auto work on and only the hall placed (the BT3 passive start). */
function passiveYear(seed, request, years = 1) {
  return seeded(() => {
    const g = start(seed, request); g.setAutoWork(true);
    const Y = 1800 * years, live = () => g.state.units.filter((u) => u.team === 0 && u.hp > 0 && !u.prisoner);
    let minFoodWinter = Infinity, maxHunger = 0, starved = 0, fields = null;
    const last = new Map();
    while (g.state.time < Y && !g.state.ended) {
      if (g.state.encounter) answerEncounter(g, "greet");
      g.step(0.34);
      const now = live();
      for (const u of now) { last.set(u.id, u.hunger ?? 0); maxHunger = Math.max(maxHunger, u.hunger ?? 0); }
      for (const [id, hunger] of last) if (!now.some((u) => u.id === id)) { if (hunger > 50) starved++; last.delete(id); }
      if ((g.state.time % 1800) > 1350) minFoodWinter = Math.min(minFoodWinter, g.tribe(0).food);
      if (fields === null && g.state.buildings.some((b) => b.team === 0 && b.type === "farm")) fields = g.state.time;
    }
    const hungerWounds = (g.state.injuries?.log ?? []).filter((e) => /hunger/.test(e.text)).length;
    return {g, minFoodWinter, maxHunger, hungerWounds, starved, fields, people: live().length};
  });
}

test("BT3 survival: the BF1 tour seed (gen 21, Auto work, hall only) gets through its first winter without hunger", {timeout: 900000}, () => {
  const r = passiveYear(-1640543864, {difficulty: "normal"});
  assert.equal(r.starved, 0, "nobody starves");
  assert.ok(r.maxHunger < 10, `nobody goes hungry long enough to be wounded (max hunger ${r.maxHunger})`);
  assert.ok(r.minFoodWinter > 0, `stores never run dry in winter (min ${r.minFoodWinter})`);
  assert.ok(!r.g.state.ended && r.people >= 3);
});

test("BT3 survival: a Full Hearthwild world (gen 21, Auto work, hall only) gets through its first winter without hunger", {timeout: 900000}, () => {
  const r = passiveYear(7, {difficulty: "normal", ...FULL_HEARTHWILD_FLAGS}); // seed 7: the tour seed loses its people to a war in summer under the preset
  assert.equal(r.starved, 0, "nobody starves");
  assert.equal(r.hungerWounds, 0, "no hunger wounds in year 1");
  assert.ok(r.maxHunger < 10, `max hunger ${r.maxHunger}`);
  assert.ok(r.minFoodWinter > 0, `stores never run dry in winter (min ${r.minFoodWinter})`);
});

/* ---------- (2) MED: stone stall ---------- */
function stoneFixture() {
  const g = start(-1640543864); finish(g);
  const camp = g.campOf(0);
  // every outcrop near camp is gone; one stands 50 m out, explored
  for (const n of g.state.stones) if (Math.hypot(n.x - camp.x, n.z - camp.z) < 45) n.amount = 0;
  let far = g.state.stones.filter((n) => n.amount > 0).sort((a, b) => Math.hypot(a.x - camp.x, a.z - camp.z) - Math.hypot(b.x - camp.x, b.z - camp.z))[0];
  const ang = Math.atan2(far.z - camp.z, far.x - camp.x);
  Object.assign(far, {x: camp.x + Math.cos(ang) * 50, z: camp.z + Math.sin(ang) * 50, amount: 200});
  for (const n of g.state.stones) if (n !== far && Math.hypot(n.x - camp.x, n.z - camp.z) < 120) n.amount = 0;
  g.vision.fill(2);
  // a planned site waiting on stone
  g.tribe(0).stone = 0; g.tribe(0).wood = 200;
  const h = g.makeBld("hut", camp.x + 9, camp.z - 9, 0); h.build = 0; h.plannedCost = {wood: 0, stone: 4}; g.state.buildings.push(h);
  g.workBoard.reset();
  return {g, far, site: h};
}

test("BT3-10: a site blocked on stone with no worked outcrop says to build a quarry; Auto work sends miners and plans one", () => {
  const {g, far, site} = stoneFixture();
  assert.ok(g.workBoard.connected(g, g.campOf(0).x, g.campOf(0).z, far.x, far.z), "fixture outcrop is reachable");
  assert.equal(workedOutcropExists(g, 0), false);
  assert.match(stoneSupplyHint(g, 0), /build a quarry/);
  assert.match(planStatus(g, site), /Waiting for 4 stone · No outcrop is worked: build a quarry/);
  // Auto work off: the board offers no stone task and nothing is planned
  g.workBoard.refresh(g);
  assert.ok(!g.workBoard.tasks.get(0).some((t) => t.kind === "stone"), "Auto work off: unchanged board");
  assert.equal(planPlayerQuarry(g), false);
  g.setAutoWork(true); g.workBoard.reset(); g.workBoard.refresh(g);
  assert.ok(g.workBoard.tasks.get(0).some((t) => t.kind === "stone" && t.node === far), "the outcrop in reach gets miners");
  g.state.time += STONE_SUPPLY_RULES.reviewSeconds + 1;
  assert.equal(planPlayerQuarry(g), true, "a quarry is planned by the outcrop");
  const q = g.state.buildings.find((b) => b.team === 0 && b.type === "quarry");
  assert.ok(q && Math.hypot(q.x - far.x, q.z - far.z) < 40);
  assert.match(stoneSupplyHint(g, 0), /finish the quarry/);
  assert.equal(planPlayerQuarry(g), false, "one quarry plan at a time");
});

/* ---------- (3) quest 'Found a second settlement' ---------- */
test("BT3-7: the found-a-hall quest points at a suggested site or has no place, never at the existing hall", () => {
  const g = new Game(); g.reset(4242, 10, {questsVersion: 1, settlementsVersion: 1}); g.enterIsland(); g.vision.fill(2);
  const c = g.campOf(0), h = g.makeBld("townhall", c.x, c.z, 0); h.build = 1; h.hp = h.maxHp; g.state.buildings.push(h);
  while (g.state.units.filter((u) => u.team === 0 && u.hp > 0).length < 12) g.spawnUnit("worker", c.x + 3, c.z + 3, 0);
  g.state.time = QUEST_RULES.firstOfferSeconds + 1;
  const o = nextOffer(g, g.state.quests);
  assert.equal(o.kind, "foundHall");
  const d = Math.hypot(o.x - h.x, o.z - h.z);
  reviewQuests(g, true);
  const row = questsView(g).open.find((q) => q.kind === "foundHall");
  if (d > QUEST_RULES.noPlaceMeters) { assert.ok(row.where && row.where.meters > 0, "a real bearing"); assert.match(o.text, /Suggested ground: \d+ m/); }
  else { assert.equal(row.where, null, "no place: no '0 m south' and no Look there"); assert.match(o.text, /No open ground is known yet/); }
  // an old save's offer sitting on the hall reads as no place
  g.state.quests.open[0].x = h.x; g.state.quests.open[0].z = h.z;
  assert.equal(questsView(g).open[0].where, null);
});

/* ---------- (4) stale meeting panel ---------- */
test("BT3-8: an approach that the stranger walks away from ends, and the carrier is freed", () => {
  const g = start(-1640543864); finish(g); g.vision.fill(2);
  const me = g.state.units.find((u) => u.team === 0 && u.hp > 0 && u.type === "worker");
  const rival = g.state.tribes.find((t) => t.id !== 0 && t.id !== 3 && t.alive);
  const s = g.spawnUnit("worker", me.x + 8, me.z, rival.id); s.carry = 6; s.carryType = "food"; s.carryFood = "berries";
  me.carry = 6; me.carryType = "wood";
  g.state.encounter = {team: rival.id, stranger: s.id, person: me.id, resume: true};
  const r = performContactAction(g, "approach-trade", s.id, me.id);
  if (!r.accepted) { // the contact rules refused this fixture: exercise the status and cancel directly
    Object.assign(me, {order: "move", jobLock: true, stationOnArrival: true, workReason: "Approaching this meeting with existing carried goods"});
  }
  const at = g.state.time;
  assert.equal(contactApproachStatus(g, s.id, me.id, at).phase, "walking");
  s.x = me.x + APPROACH_RULES.leftMeters + 30;
  const st = contactApproachStatus(g, s.id, me.id, at);
  assert.equal(st.phase, "left"); assert.match(st.text, /walked on/);
  assert.ok(cancelContactApproach(g, me.id), "carrier freed");
  assert.equal(me.jobLock, false); assert.ok(["hold", "idle"].includes(me.order)); assert.ok(!/Approaching/.test(me.workReason));
  s.x = me.x + 8;
  assert.equal(contactApproachStatus(g, s.id, me.id, at - APPROACH_RULES.timeoutSeconds - 1).phase, "timeout");
  // closing the meeting also frees a carrier who arrived and holds at the old spot
  if (r.accepted) {
    g.state.encounter = {team: rival.id, stranger: s.id, person: me.id, resume: true};
    assert.ok(performContactAction(g, "approach-trade", s.id, me.id).accepted, "a second approach");
    Object.assign(me, {order: "hold", workReason: "At your destination — waiting for orders"}); // arrived at the old spot
    answerEncounter(g, "greet"); assert.equal(me.jobLock, false, "closing the meeting frees the holding carrier");
  }
});

/* ---------- (5) volunteer parties surfaced with their answers ---------- */
test("BT3-9: a decision report carries its answers and countdown into the Realm view", () => {
  const g = new Game(); g.reset(4242, 10, {realmVersion: 1}); g.enterIsland();
  const c = g.campOf(0);
  fileReport(g, {scope: {kind: "realm"}, severity: "decision", cause: "test", text: "Five people ask your leave", jump: {x: c.x, z: c.z}, options: [{id: "settlements-party:1:refuse", label: "Refuse"}], expiresAt: g.state.time + 120});
  const row = realmView(g).reports.find((r) => r.text.startsWith("Five people"));
  assert.deepEqual(row.options, [{id: "settlements-party:1:refuse", label: "Refuse"}]);
  assert.equal(row.expiresIn, 120);
});

/* ---------- (6) sectional ship keel ---------- */
test("BT3: Lay the keel names the next method to learn and what blocks it, instead of a dead end", () => {
  const g = new Game(); g.reset(4242, 21, {methodsVersion: 1, shipsVersion: 1}); g.enterIsland(); g.step(0.1); // the player is tracked from the first tick
  const step = methodNextStep(g, 0, "hull.keelOnSlipway");
  assert.ok(step && step.id !== "hull.keelOnSlipway", "the keel's parents are not worked yet: an earlier step comes first");
  const issue = sectionMethodIssue(g, 0, sectionDef("keel.timber"));
  assert.match(issue, /nobody here can do laying a keel on a slipway yet\. First learn /);
  assert.match(issue, /\(Knowledge\)/);
  assert.equal(methodPathHint(g, 0, "hull.dugout"), null, "a working method needs no path");
});

/* ---------- (7) Offer peace ---------- */
test("BT3: Offer peace says why it cannot go (settlement unknown) instead of a generic refusal", () => {
  const g = new Game(); g.reset(4242, 21); g.enterIsland();
  const rival = g.state.tribes.find((t) => t.id !== 0 && t.id !== 3 && t.alive);
  rival.hostile = true;
  if (!knownSettlement(g, rival.id)) assert.match(peaceOfferIssue(g, rival.id), /Find .*settlement first/);
  else assert.equal(peaceOfferIssue(g, rival.id), null);
  assert.match(peaceOfferIssue(g, 3), /nobody/);
});
