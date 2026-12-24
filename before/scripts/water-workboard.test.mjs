import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/game/sim.ts';
import { supplyApproach } from '../src/game/campAnchor.ts';
import {
  SURVIVAL_RULES, initializeSurvival, beginWaterCollection, pauseWaterCollection, waterCollectionAI,
} from '../src/game/survivalNeeds.ts';

function fixture() {
  const g = new Game();
  g.reset(42, 10, { size:1040, layout:'pangaea' });
  g.enterIsland();
  initializeSurvival(g);
  g.exploredAt = () => true;
  for (const p of g.state.units) Object.assign(p, { order:'hold', jobLock:true });
  const u = g.state.units.find(p => p.team === 0 && p.type === 'worker');
  Object.assign(u, { selected:true, jobLock:false, order:'idle' });
  return { g, u };
}

function checkChange(g, u, change) {
  const board = g.workBoard;
  board.refresh(g);
  board.connected(g, u.x, u.z, u.x, u.z);
  const { treeFlags, treeSnapshot, labels, revision, nodeComponents, obstructedResources } = board;
  assert.ok(treeFlags && treeSnapshot && board.tasks.size);
  board.occupiedAt = g.state.time;
  board.trespassMemo = { state:g.state, key:'old claims', map:new Map() };
  change();
  assert.equal(board.tasks.size, 0);
  assert.equal(board.occupiedAt, -1);
  assert.equal(board.trespassMemo, null);
  assert.notEqual(board.nodeComponents, nodeComponents);
  board.refresh(g);
  assert.ok(board.tasks.size);
  assert.equal(board.treeFlags, treeFlags);
  assert.equal(board.treeSnapshot, treeSnapshot);
  assert.equal(board.obstructedResources, obstructedResources);
  assert.equal(board.labels, labels);
  assert.equal(board.revision, revision);
}

for (const interrupted of [false, true]) {
  test(`water dispatch and ${interrupted ? 'interrupted' : 'normal'} delivery preserve terrain work and refresh jobs`, () => {
    const { g, u } = fixture();
    const stock = g.tribe(0).survival, before = stock.waterLiters;
    checkChange(g, u, () => assert.equal(beginWaterCollection(g).actorId, u.id));
    u.x = u.waterWork.bankX;
    u.z = u.waterWork.bankZ;
    waterCollectionAI(g, u, SURVIVAL_RULES.collectSeconds);
    const load = u.waterWork.liters;
    assert.ok(load > 0);
    assert.equal(stock.waterLiters, before);
    if (interrupted) {
      pauseWaterCollection(u);
      u.order = 'idle';
    }
    const spot = supplyApproach(g, u, g.nearestDrop(u.x, u.z, u.team));
    u.x = spot.x;
    u.z = spot.z;
    checkChange(g, u, () => g.workerAI(u, 1));
    assert.equal(u.order, 'idle');
    assert.equal(u.waterWork, undefined);
    assert.equal(stock.waterLiters, before + load);
    assert.equal(stock.waterDeliveredLiters, load);
  });
}

test('a new building between water trips still blocks the tree under it', () => {
  const { g } = fixture(), board = g.workBoard;
  board.refresh(g);
  const index = board.treeFlags.blocked.findIndex(v => !v);
  const tree = g.state.trees[index];
  g.state.buildings.push(g.makeBld('hut', tree.x, tree.z, 0));
  board.waterWorkChanged();
  board.refresh(g);
  assert.equal(board.treeFlags.blocked[index], 1);
  const jobs = board.tasks.get(0).map(t => [t.kind, t.node.id, t.slots, t.priority]);
  board.reset();
  board.refresh(g);
  assert.deepEqual(board.tasks.get(0).map(t => [t.kind, t.node.id, t.slots, t.priority]), jobs);
  assert.equal(board.treeFlags.blocked[index], 1);
});
