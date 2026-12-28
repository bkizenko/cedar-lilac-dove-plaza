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
function place(g,u,p){
 Object.assign(u,{x:p.x,z:p.z,y:g.height(p.x,p.z),tx:p.x,tz:p.z,vx:0,vz:0});
 g.invalidateRoute(u);
}
function snapshot(g){
 const raw=JSON.parse(JSON.stringify(encodeGame(g)));
 validateGameSnapshotForWrite(raw);
 return raw;
}
function tick(g,seconds){
 const end=g.state.time+seconds;
 while(g.state.time<end){
  const t=g.state.time;
  g.state.paused=false;g.step(.1);
  assert.ok(g.state.time>t);assert.deepEqual(g.simulationErrors,[]);
 }
}
function setup(){
 const {request}=newWorldArgs(coreStartOptions({...defaultStartOptions(),startAge:6,seed:42}));
 const g=new Game();g.reset(42,21,request);g.enterIsland();
 const hall=g.state.buildings.find(b=>b.team===0&&b.type==='townhall'),origin=g.state.buildings.find(b=>b.team===1&&b.type==='townhall');
 const guard=g.state.units.find(u=>u.team===0&&u.type==='worker'&&!u.maturesAt);
 assert.ok(guard&&hall&&origin);
 Object.assign(g.state,{units:[guard],buildings:[hall,origin],wildlife:[],livestock:[],autoWorkEnabled:false,weather:'clear',weatherT:10000,
  raidT:10000,birthT:10000,visitorTimer:900,nightWork:true,conflict:'balanced'});
 g.calamityT=10000;
 delete g.state.fullAutonomy;
 for(const t of g.state.tribes)t.thinkT=10000;
 const stock=g.tribe(0);
 Object.assign(stock,{food:1000,foodLots:{provisions:1000},wood:0,spears:1,bows:0,blades:0,items:{}});
 if(stock.survival)stock.survival.waterLiters=100;
 g.tribe(3).alive=true;
 g.rebuildWalk();

 const front=supplyApproach(g,guard,hall);
 assert.ok(front);
 place(g,guard,front);
 guard.homeHall=hall.id;
 g.selectEntity(guard);g.assignJob('wood');assert.equal(g.callToArms(),1);g.clearSelect();
 assert.equal(guard.called?.jobLock,true);assert.equal(stock.spears,0);
 guard.order='hold';
 const captive=g.spawnUnit('worker',front.x,front.z,1);
 captive.homeHall=origin.id;
 const result=acceptPrisonerSurrender(g,captive);
 assert.ok(result.accepted,result.reason);
 run(g,30,()=>captive.prisoner?.phase==='custody');
 assert.equal(presentPrisonerGuard(g,captive)?.id,guard.id);
 assert.equal(guard.job,'wood');assert.equal(guard.jobLock,true);
 assert.equal(guard.demobilizing,true);
 const dry=p=>g.walkable(p.x,p.z)&&g.workBoard.connected(g,guard.x,guard.z,p.x,p.z);
 const tree=g.state.trees.filter(t=>t.amount>=35&&distance(t,hall)<100&&dry(t)).sort((a,b)=>distance(a,hall)-distance(b,hall))[0];
 assert.ok(tree);
 g.state.trees=[tree];
 const at=(a,r)=>({x:guard.x+Math.cos(a)*r,z:guard.z+Math.sin(a)*r});
 const angle=Array.from({length:32},(_,i)=>i*Math.PI/16).find(a=>[38,34,-6,-25].every(r=>dry(at(a,r))));
 assert.notEqual(angle,undefined);
 const near=at(angle,-6),far=at(angle,38),observe=at(angle,34),away=at(angle,-25);
 const raider=g.spawnUnit('spearman',near.x,near.z,3);
 raider.cd=100;raider.order='hold';raider.carry=0;
 const gun=g.spawnUnit('fieldGun',far.x,far.z,3);
 gun.cd=100;gun.order='attack';gun.target=guard;
 const sentry=g.spawnUnit('spearman',observe.x,observe.z,0);
 sentry.order='hold';sentry.stationOnArrival=true;
 g.updateVision();
 assert.ok(g.visibleAt(gun.x,gun.z)&&g.visibleAt(raider.x,raider.z));
 return {raw:snapshot(g),guard:guard.id,captive:captive.id,gun:gun.id,raider:raider.id,hall:hall.id,away};
}

test('a direct alarm through Continue follows the active attacker and later releases the temporary guard',()=>{
 const start=setup(),rows=[];
 for(const status of ['absent','withdrawing','attacking']){
  let g=decodeGame(start.raw);
  const find=id=>g.state.units.find(p=>p.id===id);
  let guard=find(start.guard),gun=find(start.gun),raider=find(start.raider),captive=find(start.captive);
  if(status==='absent')g.state.units=g.state.units.filter(u=>u.id!==raider.id);
  else{
   const raid={...start.away,goalX:guard.x,goalZ:guard.z,thinkAt:0,departAt:g.state.time+480};
   raider.seaRaid={...raid,phase:status==='withdrawing'?'retreat':'raid'};
   if(status==='attacking'){raider.order='attack';raider.target=guard;}
  }
  g.updateVision();
  assert.equal(presentPrisonerGuard(g,captive)?.id,guard.id);
  assert.ok(Math.abs(distance(gun,guard)-38)<.001);
  assert.ok(g.visibleAt(gun.x,gun.z)&&g.attackDistance(gun,guard)<gun.range);
  if(status!=='absent')assert.ok(g.visibleAt(raider.x,raider.z));
  const hp=guard.hp;
  g.applyCombatDamage(gun.team,guard,1,gun.id);
  assert.ok(guard.hp<hp&&guard.emergency);
  const initial=guard.target?.id;
  const raw=snapshot(g);
  if(status==='withdrawing'&&process.env.HW_GUARD_ALARM_FIXTURE)writeFileSync(process.env.HW_GUARD_ALARM_FIXTURE,JSON.stringify({
   payload:serializeStoredSave(raw),actor:guard.id,captive:captive.id,gun:gun.id,raider:raider.id,hall:start.hall,time:g.state.time,
  }));
  g=decodeGame(raw);guard=find(start.guard);gun=find(start.gun);raider=find(start.raider);captive=find(start.captive);
  const continued=guard.target?.id,from={x:guard.x,z:guard.z};
  tick(g,2);
  const after=guard.target?.id,forward=(guard.x-from.x)*(gun.x-from.x)+(guard.z-from.z)*(gun.z-from.z);
  rows.push({status,initial,continued,after,forward:forward/38,expected:status==='attacking'?start.raider:start.gun});
  assert.equal(captive.prisoner?.phase,'custody');
  assert.equal(g.tribe(0).spears,0);
  if(status!=='withdrawing')continue;

  // The single measured hit is over. Remove both opponents from the vicinity to check the same custody and return path.
  for(const [opponent,x] of [[gun,210],[raider,220]]){
   place(g,opponent,{x,z:180});
   Object.assign(opponent,{order:'hold',target:null,seaRaid:undefined});
  }
  run(g,30,()=>presentPrisonerGuard(g,captive)?.id===guard.id);
  assert.equal(g.tribe(0).spears,0);
  const returns=[];
  g.observeDefenseKit=(action,u,cache)=>action==='return'&&u.id===guard.id?()=>returns.push(cache.id):undefined;
  assert.ok(releasePrisoner(g,captive.id));
  const delivery=()=>g.state.simulationEvents?.recent.find(e=>e.kind==='cargo_delivered'&&e.actorId===guard.id&&e.resource==='wood');
  run(g,210,()=>!!delivery());
  assert.equal(guard.type,'worker');
  assert.equal(guard.job,'wood');assert.equal(guard.jobLock,true);
  assert.equal(g.tribe(0).spears,1);assert.deepEqual(returns,[start.hall]);
  assert.equal(delivery().storeId,start.hall);assert.ok(delivery().amount>0);
  console.log('guard return',JSON.stringify({actor:guard.id,returns,timber:delivery().amount}));
  snapshot(g);
 }
 console.log('alarm controls',JSON.stringify(rows));
 for(const row of rows){
  assert.deepEqual([row.initial,row.continued,row.after],[row.expected,row.expected,row.expected],row.status);
  assert.ok(row.status==='attacking'?row.forward<-.2:row.forward>.2,JSON.stringify(row));
 }
});
