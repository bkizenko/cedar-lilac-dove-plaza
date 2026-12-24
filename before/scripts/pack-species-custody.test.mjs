import assert from 'node:assert/strict';
import test from 'node:test';
import { Game } from '../src/game/sim.ts';
import { herdRules, herdGestation } from '../src/game/animalSpecies.ts';
import { assignHusbandry, husbandryAI } from '../src/game/husbandry.ts';
import { carryingCapacity } from '../src/game/haulage.ts';
import { tickPackAnimals } from '../src/game/packAnimals.ts';
import { PACK_ANIMAL_RULES } from '../src/game/packAnimalState.ts';
import { encodeGame, decodeGame, validateGameSnapshotForWrite } from '../src/game/persistence.ts';
import { stepPace } from '../src/game/walkSlope.ts';

function flatGround(g) {
  g.world.heights.fill(4);
  g.world.rivers = [];
  g.world.waterBodies = [];
  g.world.waterHeights = undefined;
  g.rebuildWalk();
}

function stableYard(species) {
  const game = new Game();
  game.reset(345, 18, {size: 1040, layout: 'pangaea', forcesVersion: 1});
  game.enterIsland();
  game.vision.fill(2);
  game.state.time = 1200;
  game.state.units = [];
  game.state.buildings = [];
  game.state.wildlife = [];
  game.state.campSites = [{team: 0, x: -25, z: 35}];
  game.state.autoWorkEnabled = false;
  const tribe = game.tribe(0);
  Object.assign(tribe, {wood: 200, food: 300, foodLots: {provisions: 300}});
  tribe.survival.waterLiters = 100;
  for (const [kind, x] of [['pen', 0], ['stables', 27], ['warehouse', -24]]) {
    const building = game.makeBld(kind, x, 35, 0);
    Object.assign(building, {build: 1, hp: building.maxHp, y: 4});
    game.state.buildings.push(building);
  }
  flatGround(game);
  const [pen, stable] = game.state.buildings;
  const worker = game.spawnUnit('worker', -8, 39, 0);
  Object.assign(worker, {order: 'hold', selected: true, jobLock: false});
  const id = game.id();
  const animal = {id, species, team: 0, pen: pen.id, x: pen.x, y: 4, z: pen.z,
    facing: 0, vx: 0, vz: 0, wanderT: 0, hp: 20, maxHp: 20, fly: 0, scale: 1.2,
    adultScale: 1.2, sex: 'female', born: 0, tamedAt: 1000,
    hunger: 0, thirstSeconds: 0, pregnancy: herdGestation(species, game.state) - 1, milk: 0};
  game.state.livestock = [animal];
  return {game, animal, worker, pen, stable};
}

function drive(g, tick, done, maxSteps = 1000) {
  const dt = .25;
  for (let i = 0; i < maxSteps && !done(); i++) {
    g.state.time += dt;
    g.navBudget = 8;
    g.directBudget = 48;
    tick(dt);
  }
  assert.ok(done(), 'work did not finish by the bounded deadline');
}

for (const species of ['donkey', 'ox']) {
  test('paid stable training preserves ' + species + ' identity, carrying, care and strict saves', () => {
    const {game, animal, worker, pen, stable} = stableYard(species);
    const rule = herdRules(species);
    const baseCapacity = carryingCapacity(worker, 'wood');
    const startWood = game.tribe(0).wood;
    assert.equal(assignHusbandry(game, pen.id, 'pack', species, u => u.id === worker.id,
      {animalId: animal.id, stableId: stable.id}), true, game.state.banner);
    assert.equal(worker.husbandryWork.stable, stable.id);
    const started = game.state.time;
    drive(game, dt => husbandryAI(game, worker, dt), () => !!worker.packAnimal);
    assert.ok(game.state.time - started >= rule.harnessSeconds);
    assert.equal(game.tribe(0).wood, startWood - rule.harnessWood);
    assert.equal(worker.packAnimal.id, animal.id);
    assert.equal(worker.packAnimal.species, species);
    assert.equal(worker.packAnimal.pregnancy, animal.pregnancy);
    assert.equal(worker.packAnimal.packHarness.wood, rule.harnessWood);
    assert.ok(game.buildingWorkReached(worker, stable));
    assert.equal(game.state.livestock.length, 0);
    assert.equal(game.state.wildlife.some(a => a.id === animal.id), false);
    assert.equal(carryingCapacity(worker, 'wood'), baseCapacity * rule.packMultiplier);

    // Stage a real finite trip by transferring existing wood to the handler.
    const load = 60;
    const beforeLoad = game.tribe(0).wood;
    assert.ok(load > baseCapacity && load <= carryingCapacity(worker, 'wood'));
    game.tribe(0).wood -= load;
    Object.assign(worker, {order: 'return', carry: load, carryType: 'wood'});
    const raw = JSON.parse(JSON.stringify(encodeGame(game)));
    validateGameSnapshotForWrite(structuredClone(raw));
    const next = decodeGame(raw);
    flatGround(next);
    const u = next.state.units.find(a => a.id === worker.id);
    assert.deepEqual(u.packAnimal, worker.packAnimal);
    assert.equal(u.carry, load);
    const from = {x: u.x, z: u.z};
    const travelHeight = next.travelHeight.bind(next);
    next.travelHeight = (_x, z) => 4 + z * .25;
    assert.ok(stepPace(next, 0, 0, 0, 5, u) < stepPace(next, 0, 0, 5, 0, u));
    next.travelHeight = travelHeight;
    drive(next, dt => next.workerAI(u, dt), () => u.carry === 0);
    assert.ok(Math.hypot(u.x - from.x, u.z - from.z) > 10, 'cargo travels all the way to stores');
    assert.equal(next.tribe(0).wood, beforeLoad);
    assert.equal(next.state.simulationEvents.totals['cargo_delivered:0:wood'], load);

    const food = next.tribe(0).food;
    const water = next.tribe(0).survival.waterLiters;
    tickPackAnimals(next, 10);
    const feedPaid = PACK_ANIMAL_RULES.feedPerSecond * 10 * rule.careMultiplier;
    const waterPaid = PACK_ANIMAL_RULES.waterPerSecond * 10 * rule.careMultiplier;
    assert.ok(Math.abs(food - next.tribe(0).food - feedPaid) < 1e-8);
    assert.ok(Math.abs(water - next.tribe(0).survival.waterLiters - waterPaid) < 1e-8);
    console.log(JSON.stringify({species, capacity: baseCapacity * rule.packMultiplier, baseCapacity,
      delivered: load, harnessWood: rule.harnessWood, feedPaid, waterPaid}));
  });
}
