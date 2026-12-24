import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {reserveSeconds} from '../src/game/settlement.ts';
// BT1-7: with food in the 60-240 s band, one worker stays on the wood a blocked site is waiting for; with food in danger (<60 s) nobody leaves food.
function setup(reserveTarget){
 const g=new Game();g.reset(42,14,{size:1040,layout:'pangaea'});g.enterIsland();g.setAutoWork(true);
 const t=g.tribe(0);t.wood=0;
 const c=g.campOf(0);let placed=false;
 for(let r=6;r<60&&!placed;r+=4)for(let i=0;i<16&&!placed;i++){const a=i*Math.PI/8;try{placed=!!g.placeBuilding('hut',c.x+Math.cos(a)*r,c.z+Math.sin(a)*r,0);}catch{ /* Try the next foundation. */ }}
 assert.ok(placed,'hut planned');
 // tune food so reserveSeconds hits the target
 t.food=1;for(let k=0;k<12;k++){const r=reserveSeconds(g,0);if(!r)break;t.food=Math.max(0,t.food*reserveTarget/Math.max(r,1e-6));}
 return g;
}
function woodWorkers(g) {
  const board = g.workBoard;
  board.invalidateTasks();
  board.refresh(g);
  // Trees are snapshotted separately and materialized only as a worker scans.
  const snap = board.activeSnaps.get(0), wood = [];
  for (let i = 0; i < snap.nodes.length; i++) {
    if (snap.incl[i]) wood.push({ slots:snap.slots[i], priority:snap.prio[i] });
  }
  assert.ok(wood.length > 1, 'need an anchor candidate and ordinary trees');
  return wood.sort((a, b) => b.priority - a.priority);
}
test('food band 60-240 s: one wood slot outranks forage',()=>{const g=setup(150);const r=reserveSeconds(g,0);assert.ok(r>=60&&r<240,'reserve '+r);const w=woodWorkers(g);assert.ok(w.length>0);assert.equal(w[0].slots,1);assert.ok(w[0].priority>180+90-1,'priority '+w[0].priority);assert.ok(w.filter(x=>x.priority>w[1].priority).length===1);});
test('food under 60 s: no wood task above food',()=>{const g=setup(30);const r=reserveSeconds(g,0);assert.ok(r<60,'reserve '+r);const w=woodWorkers(g);assert.ok(w.every(x=>x.priority<320));});
