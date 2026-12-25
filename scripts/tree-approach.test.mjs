import test from 'node:test';
import assert from 'node:assert/strict';
import {mulberry32} from '../src/game/rng.ts';
import {flatWorld} from './settlements-runtime-fixture.mjs';
import {treeApproach} from '../src/game/treeApproach.ts';

test('a cutter can walk a gradual climb to a fixed trunk without taking a cliff step or harvesting remotely',t=>{
  t.mock.method(Math,'random',mulberry32(1729));
  const g=flatWorld(123457,{flowFieldVersion:1});
  g.vision.fill(2);
  g.rebuildWalk();
  g.height=x=>4+x*.22;
  g.waterAt=()=>-20;
  const tree={id:g.id(),kind:'tree',x:20,z:0,y:8.4,scale:1,amount:20,maxAmt:20,regenT:0,rich:1};
  g.state.trees=[tree];
  for(const team of [0,1]){
    g.tribe(team).wood=0;
    const u=g.spawnUnit('worker',7.35,0,team);
    Object.assign(u,{order:'gather',job:'wood',node:tree,y:g.height(u.x),jobLock:team===0});
    const before=tree.amount;
    assert.equal(g.canStep(u,tree.x,tree.z),false);
    assert.equal(g.nearestWalk(u,tree.x,tree.z).x,tree.x,'seen from afar the ground beside the trunk is judged where it lies');
    for(let i=0;i<200&&tree.amount===before;i++){
      const dist=Math.hypot(u.x-tree.x,u.z-tree.z),x=u.x,z=u.z;
      g.state.time+=.1;g.navBudget=30;
      g.workerAI(u,.1);
      if(dist>3.2){
        assert.deepEqual([u.tx,u.tz],[tree.x,tree.z]);
        assert.equal(tree.amount,before);
        assert.ok(Math.hypot(u.x-x,u.z-z)<1);
      }
    }
    assert.ok(tree.amount<before&&u.carry>0);
    assert.ok(Math.hypot(u.x-tree.x,u.z-tree.z)<=3.2);
  }
});

test('legacy, transport, unsafe and disconnected trees retain the ordinary approach',()=>{
  const tree={kind:'tree',x:14,z:10};
  const worker={x:1,z:2,y:4};
  const fallback={x:13,z:9};
  const g={state:{worldOptions:{flowFieldVersion:1}},nearestWalk:()=>fallback,travelHeight:()=>8,
    walkable:()=>true,canStep:actor=>actor.y===8,workBoard:{connected:()=>true}};
  assert.deepEqual(treeApproach(g,worker,tree,2.55),{x:14,z:10});
  assert.equal(worker.y,4);
  for(const extra of [{haulage:'canoe'},{haulage:'cart'},{boat:{}},{hullRecovery:{}},{y:7}]){
    assert.equal(treeApproach(g,{...worker,...extra},tree,2.55),fallback);
  }
  for(const extra of [{state:{}},{walkable:()=>false},{canStep:()=>false},{workBoard:{connected:()=>false}}]){
    assert.equal(treeApproach({...g,...extra},worker,tree,2.55),fallback);
  }
});
