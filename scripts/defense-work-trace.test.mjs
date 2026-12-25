import test from 'node:test';
import assert from 'node:assert/strict';
import {traceDefenseWork} from './defense-work-trace.mjs';
import {Game} from '../src/game/sim.ts';
import {soundDefenseHorn} from '../src/game/defense.ts';
import {withdrawingRaider} from '../src/game/demobilization.ts';
import {seededRandom} from './year100-witness.mjs';

function replay(observed){
 Math.random=seededRandom(109).next;
 const g=new Game();g.reset(123456,2);g.enterIsland();
 g.world.heights.fill(4);g.world.rivers=[];g.world.features=[];g.world.ecology=undefined;
 const hall=g.makeBld('townhall',0,30,0);
 const tree={id:g.id(),kind:'tree',x:15,z:38,y:4,amount:500,maxAmt:500,regenT:0,rich:1,scale:1};
 Object.assign(g.state,{units:[],buildings:[hall],trees:[tree],forage:[],wildlife:[],fish:[],stones:[],copper:[],iron:[],
  autoWorkEnabled:false,fullAutonomy:false,weather:'clear',weatherT:10000,raidT:10000,birthT:10000,conflict:'quiet',paused:false});
 for(const t of g.state.tribes)t.thinkT=10000;
 Object.assign(g.tribe(0),{food:1000,foodLots:{provisions:1000},wood:0,spears:1,bows:0,blades:0});
 g.vision.fill(2);g.dayPhase=()=>.5;g.rebuildWalk();
 const u=g.spawnUnit('worker',0,36,0);u.homeHall=hall.id;
 g.clearSelect();g.selectEntity(u);g.assignJob('wood');
 const foe=g.spawnUnit('spearman',20,36,3);foe.hp=foe.maxHp/3;foe.order='move';
 foe.seaRaid={x:96,z:36,goalX:0,goalZ:30,phase:'raid',thinkAt:0,departAt:480};
 g.updateVision();
 const trace=observed?traceDefenseWork(g):null;
 soundDefenseHorn(g,hall.id);
 for(let i=0;i<2000&&g.tribe(0).wood===0;i++){
  g.step(.1);trace?.observe();
  assert.equal(g.tribe(0).spears+Number(u.militia),1);
 }
 trace?.finish();
 assert.deepEqual(g.simulationErrors,[]);
 assert.ok(foe.hp<foe.maxHp/3&&(foe.hp<=0||withdrawingRaider(foe)));
 assert.equal(g.observeDefenseKit,undefined);
 assert.equal(g.observeGatheredLoad,undefined);
 assert.equal(g.observeUnloading,undefined);
 assert.ok(g.tribe(0).wood>0);
 if(trace){
  assert.equal(trace.episodes.length,1);
  const [e]=trace.episodes;
  assert.equal(e.actor,u.id);assert.equal(e.name,u.name);
  assert.deepEqual(e.saved,{job:'wood',locked:true});
  assert.equal(e.returned.job,'wood');assert.ok(e.returned.locked);
  assert.deepEqual(e.loan.delta,{spears:-1});assert.deepEqual(e.returned.delta,{spears:1});
  assert.equal(e.loan.store.id,hall.id);assert.equal(e.returned.store.id,hall.id);
  assert.equal(e.stop,'local delivery',JSON.stringify(e));
  assert.equal(e.gather.source,tree.id);assert.ok(tree.amount<500);
  assert.equal(e.receipt.actor,u.id);assert.equal(e.receipt.storeId,hall.id);
  assert.equal(e.receipt.amount,g.tribe(0).wood);
  assert.ok(e.loan.time<e.returned.time&&e.returned.time<e.gather.time&&e.gather.time<e.receipt.at);
  console.log(JSON.stringify(e));
 }
 return {time:g.state.time,wood:g.tribe(0).wood,tree:tree.amount,hp:u.hp,enemy:foe.hp,stock:g.tribe(0).spears,order:u.order,job:u.job,lock:u.jobLock};
}

test('an actual defender returns the spear, fells timber and delivers it with and without observation',t=>{
 const old=Math.random;t.after(()=>{Math.random=old;});
 assert.deepEqual(replay(true),replay(false));
});

function attempt(production=false){
 const u={id:12,type:'worker',team:0,name:'Ada',hp:40,homeHall:7,x:0,z:5,job:'wood',jobLock:true};
 const store={kind:'building',type:'townhall',id:7,team:0,hp:100,x:0,z:0};
 const t={spears:1,bows:0,blades:0};
 const log={nextSequence:13,recent:[]};
 const g={tribe:()=>t,state:{time:1,raidWave:2,units:[u],buildings:[store],simulationEvents:log},finished:()=>true};
 if(production){
  g.state.production={projects:[{id:82,team:0,actorId:u.id,recipe:'twistCordageHand',phase:'returning',progress:23}]};
  u.productionProjectId=82;
 }
 const trace=traceDefenseWork(g);
 const transfer=(action,n)=>{
  const done=g.observeDefenseKit(action,u,store);
  t.spears+=n;done();g.state.time++;
 };
 const gather=()=>{u.carry=5;u.carryType='wood';g.observeGatheredLoad(u,'wood',5,27);trace.observe();g.state.time++;};
 const deliver=(extra={},beforeObserve=()=>{})=>{
  g.observeUnloading(u,store);
  beforeObserve();
  log.recent.push({actorId:12,team:0,sequence:log.nextSequence++,timeSeconds:g.state.time,amount:5,
   kind:'cargo_delivered',resource:'wood',storeId:7,...extra});
  trace.observe();g.state.time++;
 };
 transfer('borrow',-1);
 return {u,g,trace,transfer,gather,deliver,row:trace.episodes[0]};
}

test('an old load, missing return, different actor, different store, changed load or renewed call earns no result',()=>{
 for(const variant of ['old','no return','other','remote','load','recall','lost','swap','job']){
  const {u,trace,transfer,gather,deliver,row}=attempt();
  if(variant==='job')u.jobLock=false;
  if(variant!=='no return')transfer('return',variant==='swap'?0:1);
  if(variant!=='old')gather();
  if(variant==='recall'){u.emergency={};trace.observe();delete u.emergency;}
  if(variant==='lost'){u.hp=0;trace.observe();}
  deliver(variant==='other'?{actorId:99}:variant==='remote'?{storeId:8}:variant==='load'?{amount:4}:{});
  trace.finish();
  assert.equal(row.receipt,undefined,variant);
 }
});

test('work assigned after unloading is distinct from the job that produced the receipt',()=>{
 const {u,transfer,gather,deliver,row}=attempt();
 transfer('return',1);gather();
 deliver({},()=>{u.job='food';u.jobLock=false;u.carry=0;});
 assert.equal(row.stop,'local delivery');
 assert.equal(row.gather.job,'wood');
 assert.equal(row.unloading.job,'wood');
 assert.equal(row.afterDelivery.job,'food');
});

test('resuming at a prior journal cursor still detects missed events',()=>{
 const {g,deliver}=attempt();
 g.state.simulationEvents.nextSequence++;
 assert.throws(()=>deliver(),/missing event/);
});

test('only the interrupted batch and original maker qualify after a weapon return',()=>{
 const {g,transfer,trace,row}=attempt(true);
 const delivery={team:0,carrierId:12,projectId:82,recipe:'twistCordageHand',items:{cordage:4}};
 g.onProductionDelivery(delivery);
 assert.equal(row.batch,undefined);
 transfer('return',1);
 for(const changed of [{team:1},{carrierId:11},{projectId:83},{recipe:'other'}])g.onProductionDelivery({...delivery,...changed});
 assert.equal(row.batch,undefined);
 g.onProductionDelivery(delivery);
 assert.deepEqual(row.batch,delivery);
 trace.finish();assert.equal(g.onProductionDelivery,undefined);
});

test('a completed interrupted batch releases only its own temporary lock before new gathering',()=>{
 for(const variant of ['complete','locked','no batch','wrong maker','early change','food role']){
  const {g,u,transfer,trace,deliver,row}=attempt(true);
  transfer('return',1);
  if(variant==='food role')u.foodRole=true;
  if(variant==='early change'){u.job=null;u.jobLock=false;trace.observe();g.state.time++;}
  if(variant!=='locked'){u.job=null;u.jobLock=false;}
  delete u.productionProjectId;
  if(variant!=='no batch')g.onProductionDelivery({team:0,carrierId:variant==='wrong maker'?31:u.id,
   projectId:82,recipe:'twistCordageHand',items:{cordage:4},deliveredAt:g.state.time});
  trace.observe();g.state.time++;
  u.job='food';u.carry=5;u.carryType='food';
  g.observeGatheredLoad(u,'food',5,27);trace.observe();g.state.time++;
  deliver({resource:'food'});trace.finish();
  assert.equal(row.stop,variant==='complete'?'post-production delivery':'different work delivered',variant);
 }
});
