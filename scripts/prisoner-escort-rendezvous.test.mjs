import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import test from 'node:test';
import {Game} from '../src/game/sim.ts';
import {supplyApproach} from '../src/game/campAnchor.ts';
import {acceptPrisonerSurrender,presentPrisonerGuard,releasePrisoner} from '../src/game/captivity.ts';
import {coreStartOptions,defaultStartOptions,newWorldArgs} from '../src/game/startOptions.ts';
import {decodeGame,encodeGame,validateGameSnapshotForWrite} from '../src/game/persistence.ts';
import {serializeStoredSave} from '../src/game/storageCodec.ts';
import {run} from './helpers/age-buildings.mjs';

const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
function place(g,u,{x,z}){
 Object.assign(u,{x,z,y:g.height(x,z),tx:x,tz:z,vx:0,vz:0,stuckT:0});
 g.invalidateRoute(u);
}
function save(g){
 const raw=JSON.parse(JSON.stringify(encodeGame(g)));
 validateGameSnapshotForWrite(raw);
 return raw;
}
function step(g,seconds){
 const end=g.state.time+seconds;
 while(g.state.time<end){
  const before=g.state.time;
  g.state.paused=false;g.step(.1);
  assert.ok(g.state.time>before);
  assert.deepEqual(g.simulationErrors,[]);
 }
}
function setup(){
 const {request}=newWorldArgs(coreStartOptions({...defaultStartOptions(),startAge:6,seed:42}));
 const g=new Game();
 g.reset(42,21,request);g.enterIsland();
 const hall=g.state.buildings.find(b=>b.team===0&&b.type==='townhall');
 const origin=g.state.buildings.find(b=>b.team===1&&b.type==='townhall');
 const guard=g.state.units.find(u=>u.team===0&&u.type==='worker'&&!u.maturesAt);
 assert.ok(hall&&origin&&guard);
 Object.assign(g.state,{units:[guard],buildings:[hall,origin],wildlife:[],livestock:[],autoWorkEnabled:false,
  weather:'clear',weatherT:10000,raidT:10000,birthT:10000,visitorTimer:900,nightWork:true,conflict:'balanced'});
 delete g.state.fullAutonomy;
 g.calamityT=10000;
 for(const t of g.state.tribes)t.thinkT=10000;
 const stock=g.tribe(0);
 Object.assign(stock,{items:{},spears:1,bows:0,blades:0,wood:0,food:1200,foodLots:{provisions:1200}});
 if(stock.survival)stock.survival.waterLiters=100;
 g.rebuildWalk();
 const entry=supplyApproach(g,guard,hall);
 assert.ok(entry);place(g,guard,entry);
 guard.homeHall=hall.id;
 g.selectEntity(guard);g.assignJob('wood');
 assert.equal(g.callToArms(),1);g.clearSelect();
 assert.equal(guard.called?.job,'wood');assert.equal(guard.called?.jobLock,true);
 assert.equal(stock.spears,0);

 const tree=g.state.trees.filter(t=>t.amount>=35&&distance(t,hall)<100&&g.walkable(t.x,t.z)&&g.workBoard.connected(g,entry.x,entry.z,t.x,t.z))
  .sort((a,b)=>distance(a,hall)-distance(b,hall))[0];
 assert.ok(tree);
 g.state.trees=[tree];

 const at=(angle,r)=>({x:hall.x+Math.cos(angle)*r,z:hall.z+Math.sin(angle)*r});
 const dry=p=>g.walkable(p.x,p.z)&&g.workBoard.connected(g,entry.x,entry.z,p.x,p.z)&&g.height(p.x,p.z)>=g.waterAt(p.x,p.z);
 const angle=Array.from({length:32},(_,i)=>i*Math.PI/16).find(a=>[24,31.4,29,35,39].every(r=>dry(at(a,r))));
 assert.notEqual(angle,undefined);
 const captiveSpot=at(angle,39);
 place(g,guard,at(angle,35));
 guard.order='hold';
 const captive=g.spawnUnit('worker',captiveSpot.x,captiveSpot.z,1);
 captive.homeHall=origin.id;
 const decision=acceptPrisonerSurrender(g,captive);
 assert.ok(decision.accepted,decision.reason);
 assert.equal(captive.prisoner.guardId,guard.id);
 assert.equal(guard.demobilizing,true);
 assert.equal(guard.job,'wood');
 return {g,guard,captive,hall,at,angle,captiveSpot};
}

test('an escort closes a ten metre gap after Continue and the same temporary guard resumes paid work',()=>{
 const start=setup(),id=start.guard.id,captiveId=start.captive.id;
 for(const gap of [10,7.6,15]){
  // Use the same surrender. Position the pair on the natural route to model
  // gaps created by different walking speeds, without changing either order.
  place(start.g,start.guard,start.at(start.angle,39-gap));
  const raw=save(start.g);
  if(gap===10&&process.env.HW_ESCORT_FIXTURE)writeFileSync(process.env.HW_ESCORT_FIXTURE,JSON.stringify({
   payload:serializeStoredSave(raw),actor:id,captive:captiveId,hall:start.hall.id,time:start.g.state.time,
  }));
  const g=decodeGame(raw);
  const guard=g.state.units.find(u=>u.id===id),captive=g.state.units.find(u=>u.id===captiveId);
  const firstGuard={x:guard.x,z:guard.z},firstCaptive={x:captive.x,z:captive.z};
  assert.ok(Math.abs(distance(guard,captive)-gap)<1e-6);
  step(g,.11);
  const first={guard:distance(guard,firstGuard),captive:distance(captive,firstCaptive),gap:distance(guard,captive),
   guardReason:guard.workReason,captiveReason:captive.workReason};
  console.log('escort first steps',JSON.stringify({initialGap:gap,...first}));
  if(gap>8)assert.ok(first.guard>.02&&first.gap<gap,'the guard closes a gap beyond the captive’s follow distance');
  else assert.ok(first.guard<.01&&first.captive>.02,'a nearby trailing captive catches up while the guard waits');

  run(g,55,()=>captive.prisoner?.phase==='custody');
  assert.equal(presentPrisonerGuard(g,captive)?.id,id);
  assert.equal(guard.type,'spearman');
  assert.equal(g.tribe(0).spears,0);
  step(g,1);
  assert.equal(guard.type,'spearman','live custody retains the borrowed weapon');
  save(g);

  if(gap===10){
   const returns=[];
   g.observeDefenseKit=(action,u,cache)=>action==='return'&&u.id===id?()=>returns.push(cache.id):undefined;
   assert.ok(releasePrisoner(g,captiveId));
   const receipt=()=>g.state.simulationEvents?.recent.find(e=>e.kind==='cargo_delivered'&&e.actorId===id&&e.resource==='wood');
   run(g,200,()=>!!receipt());
   assert.deepEqual(returns,[start.hall.id]);
   assert.equal(receipt().storeId,start.hall.id);
   assert.ok(receipt().amount>0);
   assert.equal(guard.type,'worker');assert.equal(guard.job,'wood');assert.equal(guard.jobLock,true);
   assert.equal(g.tribe(0).spears,1);
   console.log('escort return',JSON.stringify({actor:id,returns,timber:receipt().amount,spears:g.tribe(0).spears}));
   save(g);
  }
 }
});
