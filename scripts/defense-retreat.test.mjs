import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {applyEngineCommand} from '../src/game/engineDispatch.ts';
import {breakAndRun,withdrawFighters} from '../src/game/battle.ts';
import {queueStandDown} from '../src/game/demobilization.ts';
import {seededRandom} from './year100-witness.mjs';
import {armFromStock} from '../src/game/armingCall.ts';
import {ensureMegafaunaState,provokeFauna} from '../src/game/megafauna.ts';
import {FAUNA} from '../src/game/fauna.ts';
import {decodeGame,encodeGame,validateGameSnapshotForWrite} from '../src/game/persistence.ts';
import {soundDefenseHorn} from '../src/game/defense.ts';

function fixture(t,arm=true){
 const random=Math.random;t.after(()=>{Math.random=random;});Math.random=seededRandom(74451).next;
 const g=new Game();g.reset(123456,2);g.enterIsland();
 g.world.heights.fill(4);g.world.rivers=[];g.world.features=[];g.world.ecology=undefined;
 const hall=g.makeBld('townhall',0,30,0);
 Object.assign(g.state,{units:[],buildings:[hall],campSites:[{team:0,x:0,z:30}],autoWorkEnabled:false,
  weather:'clear',weatherT:10000,visitorTimer:900,raidT:10000,birthT:10000,calamityT:10000,
  conflict:'quiet',paused:false,contacts:[],encounter:undefined});
 for(const k of ['trees','forage','stones','copper','iron','fish','wildlife'])g.state[k]=[];
 for(const t of g.state.tribes)t.thinkT=10000;
 const stock=g.tribe(0);
 Object.assign(stock,{food:1000,foodLots:{provisions:1000},wood:0,stone:0,spears:1,bows:0,blades:0});
 if(stock.survival)stock.survival.waterLiters=100;
 g.state.trees=[{id:g.id(),kind:'tree',x:15,z:38,y:4,amount:500,maxAmt:500,regenT:0,rich:1,scale:1}];
 g.vision.fill(2);g.dayPhase=()=>.5;g.rebuildWalk();
 const u=g.spawnUnit('worker',0,36,0);u.y=4;u.homeHall=hall.id;u.order='hold';
 g.clearSelect();g.selectEntity(u);g.assignJob('wood');
 function until(seconds,done){
  const end=g.state.time+seconds;
  while(g.state.time<end&&!done()){
   const before=g.state.time;g.step(.1);assert.ok(g.state.time>before);
   assert.deepEqual(g.simulationErrors,[]);
   assert.equal(stock.spears+Number(!!u.militia),1,'one spear in stock or carried');
  }
  assert.ok(done(),JSON.stringify([u.type,u.order,u.workReason,u.demobilizing,u.withdraw]));
 }
 if(arm){
  assert.ok(applyEngineCommand(g,{kind:'arm-town',hall:hall.id,empire:false}).accepted);
  until(25,()=>!!u.militia);
 }
 return {g,u,stock,until,hall};
}

test('a wounded defender who breaks during the return still deposits the spear and delivers timber',t=>{
 const {g,u,stock,until}=fixture(t);
 queueStandDown(g,u,true);u.hp=u.maxHp*.15;
 breakAndRun(g,u,'Badly wounded');
 assert.ok(u.rout);assert.ok(u.demobilizing,'flight preserves a pending return');
 until(100,()=>!!u.withdraw);
 assert.equal(u.withdraw.by,'judged');assert.ok(u.demobilizing,'rally preserves a pending return');
 assert.equal(stock.spears,0);
 until(90,()=>!u.militia&&!u.withdraw&&!u.demobilizing);
 assert.equal(stock.spears,1);assert.equal(u.job,'wood');assert.equal(u.jobLock,true);
 until(240,()=>stock.wood>0);
});

test('an automatic fallback keeps the original emergency loan and locked work',t=>{
 const {g,u,stock,until}=fixture(t);
 assert.ok(u.emergency?.autoArmed);
 assert.equal(withdrawFighters(g,[u],'judged'),1);
 assert.ok(u.emergency?.autoArmed);assert.equal(u.emergency.job,'wood');
 until(100,()=>!u.militia&&!u.emergency&&!u.demobilizing&&!u.withdraw);
 assert.equal(stock.spears,1);assert.equal(u.job,'wood');assert.equal(u.jobLock,true);
});

test('an explicit retreat can still replace a stand-down without duplicating the weapon',t=>{
 const {g,u,stock}=fixture(t);
 queueStandDown(g,u,true);
 assert.equal(withdrawFighters(g,[u],'order',{x:18,z:32}),1);
 assert.equal(u.withdraw.by,'order');assert.ok(!u.demobilizing);
 assert.equal(stock.spears,0);assert.ok(u.militia);
});

for(const [mode,description] of [['continue','after Continue'],['alarm','with a renewed alarm'],['live','without loading'],['order','with a newer Move order'],['lost-store','with Auto after losing the home hall']])test(`a loaded hunter handles wildlife retreat ${description}`,t=>{
 const {g:opening,u:original,hall,stock}=fixture(t,false);
 assert.ok(armFromStock(opening,original));
 opening.clearSelect();
 if(mode==='lost-store'){
  opening.state.autoWorkEnabled=true;
  opening.state.laborPolicy='wood';
 }
 Object.assign(original,{x:0,z:57,y:4,hp:16,order:'gather',job:'food',jobLock:true,huntOnly:true,autoDefenseHunt:true,
  carry:5,carryType:'food',carryFood:'meat',rawHuntMeat:true});
 (stock.items??={}).rawMeat=0;
 ensureMegafaunaState(opening.state).placed=true;
 const animal={id:opening.id(),species:'mammoth',x:9,z:57,y:4,vx:0,vz:0,facing:0,wanderT:10,fly:0,
  hp:FAUNA.mammoth.hp,maxHp:FAUNA.mammoth.hp,scale:FAUNA.mammoth.scale};
 opening.state.wildlife=[animal];
 provokeFauna(opening,animal,original.id);

 let g=opening,u=original;
 const state=()=>JSON.stringify({time:g.state.time,x:u.x,z:u.z,hp:u.hp,job:u.job,order:u.order,reason:u.workReason,
  carry:u.carry,spears:g.tribe(0).spears,militia:u.militia,emergency:!!u.emergency,reserve:!!u.reserve,
  receipts:g.state.simulationEvents?.recent.filter(e=>e.kind==='cargo_delivered'&&e.actorId===u.id)});
 function advance(seconds,done){
  const end=g.state.time+seconds;
  while(g.state.time<end&&!done()){
   g.step(.1);assert.deepEqual(g.simulationErrors,[]);
   assert.ok(u.hp>0&&!g.state.ended&&!g.state.paused,state());
   assert.equal(g.tribe(0).spears+Number(!!u.militia)+Number(!!u.reserve),1,state());
  }
  assert.ok(done(),state());
 }
 advance(8,()=>u.order==='move'&&Math.hypot(u.x,u.z-57)>2);
 const escapedAt=g.state.time;
 let dropId=hall.id;
 if(mode==='lost-store'){
  hall.hp=0;
  const alternate=opening.makeBld('warehouse',16,58,0);
  opening.state.buildings.push(alternate);
  dropId=alternate.id;
  opening.rebuildWalk();
  assert.ok(opening.workBoard.connected(opening,u.x,u.z,alternate.x,alternate.z));
 }
 if(mode!=='live'){
  const saved=encodeGame(g);validateGameSnapshotForWrite(saved);
  g=decodeGame(saved);g.state.paused=false;u=g.state.units.find(v=>v.id===original.id);
 }
 assert.equal(u.carry,5);assert.equal(g.tribe(0).spears,0);
 if(mode==='order'){
  g.clearSelect();g.selectEntity(u);g.issueMove(-20,60);
  advance(30,()=>u.order==='hold'&&Math.hypot(u.x+20,u.z-60)<3);
  assert.ok(u.militia&&u.stationOnArrival,state());
  assert.equal(u.carry,5);assert.equal(g.tribe(0).spears,0);
  return;
 }
 if(mode==='alarm'){
  // The real horn reaches this hunter during the unfinished escape.
  soundDefenseHorn(g,hall.id);
  assert.ok(u.emergency,state());
  advance(2,()=>g.state.time>=escapedAt+1);
  assert.ok(u.emergency,state());assert.equal(g.tribe(0).spears,0);
 }
 const store=g.state.buildings.find(b=>b.id===dropId);
 advance(110,()=>g.tribe(0).items?.rawMeat===5);
 const foodAt=g.state.time;
 assert.equal(u.carry,0);assert.ok(g.buildingWorkReached(u,store),state());
 advance(90,()=>u.type==='worker'&&g.tribe(0).spears===1&&!u.militia&&!u.emergency);
 const stoodDownAt=g.state.time;
 if(mode!=='lost-store'){g.clearSelect();g.selectEntity(u);g.assignJob('wood');}
 const receipt=()=>g.state.simulationEvents?.recent.find(e=>e.kind==='cargo_delivered'&&e.actorId===u.id&&e.resource==='wood'&&
  (e.storeId===dropId||mode==='lost-store'&&e.storeId===undefined));
 advance(180,()=>!!receipt());
 if(mode!=='lost-store')assert.equal(u.job,'wood');
 assert.equal(u.jobLock,mode!=='lost-store');
 console.log(JSON.stringify({mode,escapedAt,foodAt,stoodDownAt,woodAt:receipt().timeSeconds,wood:receipt().amount,foodStore:dropId,woodStore:receipt().storeId??'camp'}));
});
