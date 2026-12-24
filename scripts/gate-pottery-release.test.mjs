import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {setGateMode,tickGates} from '../src/game/fortifications.ts';
import {decodeGame,encodeGame,validateGameSnapshotForWrite} from '../src/game/persistence.ts';

function world(){
 const g=new Game();g.reset(42,10);g.enterIsland();return g;
}

test('automatic gates ignore civilians and envoys and hold through a pacing attacker',()=>{
 const g=world();
 g.state.units=[];g.state.buildings=[];g.tribe(1).hostile=true;
 const gate=g.makeBld('gate',0,20,0);
 g.state.buildings.push(gate);
 const visitor=g.spawnUnit('worker',12,20,1);
 assert.ok(g.isFoe(0,1));
 setGateMode(g,gate,'auto');assert.equal(gate.gateOpen,true);
 visitor.type='archer';visitor.envoy={};
 tickGates(g);assert.equal(gate.gateOpen,true);
 delete visitor.envoy;
 let changes=0;
 for(let i=0;i<40;i++){
  g.state.time+=.2;visitor.x=i%2?16.1:15.9;
  const was=gate.gateOpen;tickGates(g);if(was!==gate.gateOpen)changes++;
 }
 assert.equal(changes,1);assert.equal(gate.gateOpen,false);
 visitor.x=40;g.state.time+=14;tickGates(g);assert.equal(gate.gateOpen,false);
 g.state.time+=1;tickGates(g);assert.equal(gate.gateOpen,true);
 console.log('40 steps, changes',changes,'reopened after threat expired');
});

test('closing a gate invalidates crossing routes and retains unrelated paths',()=>{
 const g=world();
 g.world.heights.fill(4);g.world.rivers=[];g.world.features=[];g.world.waterBodies=[];
 g.state.units=[];g.state.buildings=[];g.state.trees=[];
 const gate=g.makeBld('gate',0,20,0);g.state.buildings.push(gate);
 setGateMode(g,gate,'open');g.rebuildWalk();
 const a=g.spawnUnit('worker',0,8,0),b=g.spawnUnit('worker',55,8,0);
 const revision=g.navigationRevision();
 for(const u of [a,b])g.paths.set(u.id,{revision,points:[{x:u.x,z:32}],failed:false});
 setGateMode(g,gate,'closed');g.rebuildWalk();
 assert.equal(gate.gateOpen,false);
 assert.notEqual(g.navigationRevision(),revision);
 assert.equal(g.paths.get(a.id).revision,revision);
 assert.equal(g.paths.get(b.id).revision,g.navigationRevision());
 const blocked=g.paths.get(a.id);
 blocked.failed=true;blocked.revision=g.navigationRevision();
 setGateMode(g,gate,'open');g.rebuildWalk();
 assert.notEqual(blocked.revision,g.navigationRevision());
 assert.equal(g.paths.get(b.id).revision,g.navigationRevision());
});

test('surplus maker notes repair on save and on old village load without minting goods',()=>{
 const g=world();
 const rows=[['pottery','potteryOrigins'],['basket','basketOrigins']];
 for(const team of [0,1]){
  const t=g.tribe(team);
  t.items??={};
  for(const [item,key] of rows){
   t.items[item]=team;
   t[key]=[1,2].map((count,i)=>({origin:{version:1,team,site:g.id(),style:'River '+i},count}));
  }
 }
 const raw=JSON.parse(JSON.stringify(encodeGame(g)));
 const check=t=>{
  for(const [item,key] of rows){
   assert.equal(t.items[item]??0,t.id);
   assert.equal(t[key].reduce((n,r)=>n+r.count,0),t.id);
   if(t.id===1)assert.equal(t[key][0].origin.style,'River 0');
  }
 };
 for(const team of [0,1])check(raw.state.tribes.find(t=>t.id===team));
 validateGameSnapshotForWrite(structuredClone(raw));
 for(const t of raw.state.tribes.filter(t=>t.id===0||t.id===1))
  for(const [,key] of rows)t[key][1].count=3;
 const loaded=decodeGame(raw);
 for(const team of [0,1])check(loaded.tribe(team));
 validateGameSnapshotForWrite(JSON.parse(JSON.stringify(encodeGame(loaded))));
});
