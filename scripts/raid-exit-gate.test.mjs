import test from 'node:test';
import assert from 'node:assert/strict';
import { SEGS } from '../src/game/constants.ts';
import { Game } from '../src/game/sim.ts';
import { setGateMode } from '../src/game/fortifications.ts';
import { seaRaidAI } from '../src/game/raiders.ts';
import { withdrawingRaider } from '../src/game/demobilization.ts';

function setup(enclosed = false, water = false) {
  const g = new Game();
  g.reset(123456);
  g.enterIsland();
  g.world.heights.fill(4);
  if (water)
    for (let z = 0; z <= SEGS; z++)
      if ((z / SEGS - 0.5) * g.world.size > 32)
        g.world.heights.fill(g.world.waterY - 2, z * (SEGS + 1), (z + 1) * (SEGS + 1));
  Object.assign(g.state, { buildings: [], units: [], trees: [], stones: [], forage: [], weather: 'clear' });
  const add = (type, x, z) => {
    const b = g.makeBld(type, x, z, 0);
    g.state.buildings.push(b);
    return b;
  };
  if (enclosed)
    for (let i = -16; i <= 16; i += 4) {
      add('palisade', i, -16);
      if (i !== 0) add('palisade', i, 16);
      if (Math.abs(i) < 16) for (const x of [-16, 16]) add('palisade', x, i);
    }
  const gate = add('gate', 0, 16);
  setGateMode(g, gate, 'closed');
  g.state.walkDirty = true;
  g.rebuildWalk();
  const u = g.spawnUnit('spearman', 0, 0, 3);
  u.seaRaid = { x: 0, z: 48, goalX: 0, goalZ: 0, phase: 'retreat', thinkAt: 0, departAt: 1000 };
  u.order = 'move';
  u.stuckT = 4;
  u.carryType = 'wood';
  u.carry = 3;
  function step() {
    g.state.time += 0.1;
    g.navBudget = 8;
    assert.ok(seaRaidAI(g, u, 0.1));
    assert.equal(u.carry, 3);
  }
  assert.ok(!gate.gateOpen);
  assert.equal(g.workBoard.connected(g, u.x, u.z, 0, 48), !enclosed && !water);
  return { g, u, gate, add, step };
}

test('a jammed withdrawal with a walkable way around a gate does not start a siege', () => {
  const { u, gate, step } = setup();
  const hp = gate.hp;
  for (let i = 0; i < 200 && u.z < 38; i++) {
    step();
    assert.ok(withdrawingRaider(u));
    assert.equal(u.target, null);
  }
  assert.ok(u.z > 36);
  assert.equal(gate.hp, hp);
});

test('a flooded landing does not make a nearby unrelated gate an escape route', () => {
  const { g, u, gate, step } = setup(false, true);
  assert.equal(g.walkable(u.seaRaid.x, u.seaRaid.z), false);
  step();
  assert.notEqual(u.target, gate);
  assert.ok(withdrawingRaider(u));
});

test('a genuine enclosure still provokes a breach and opening the gate ends it immediately', () => {
  const { g, u, gate, step } = setup(true);
  const hp = gate.hp;
  step();
  assert.equal(u.target, gate);
  assert.equal(u.order, 'attack');
  assert.equal(withdrawingRaider(u), false);
  for (let i = 0; i < 120 && gate.hp === hp; i++) step();
  assert.ok(gate.hp < hp);
  setGateMode(g, gate, 'open');
  step();
  assert.ok(withdrawingRaider(u));
  assert.equal(u.target, null);
});

test('a former attack target is abandoned when a different opening leads out', () => {
  const { g, u, gate, step } = setup(true);
  step();
  assert.equal(u.target, gate);
  const wall = g.state.buildings.find((b) => b.x === 0 && b.z === -16);
  wall.hp = 0;
  g.state.walkDirty = true;
  g.rebuildWalk();
  assert.ok(g.workBoard.connected(g, u.x, u.z, 0, 48));
  step();
  assert.ok(withdrawingRaider(u));
  assert.equal(u.target, null);
});

test('a lost landing permits a real overland return to a reachable camp, keeping carried goods until arrival', () => {
  const { g, u, gate, step } = setup(false, true);
  const camp = g.makeBld('hut', -24, -16, 3);
  camp.raiderCamp = true;
  g.state.buildings.push(camp);
  g.state.walkDirty = true;
  const wood = g.tribe(3).wood;
  step();
  assert.equal(u.seaRaidReturn?.homeCampId, camp.id);
  assert.equal(u.order, 'return');
  assert.equal(u.target, null);
  assert.equal(g.tribe(3).wood, wood);
  assert.equal(u.carry, 3);
  assert.ok(!gate.gateOpen);
});
