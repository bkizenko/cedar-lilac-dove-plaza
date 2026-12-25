import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {existsSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {realmFixture} from './settlements-runtime-fixture.mjs';
import {foodGuardFresh} from '../src/game/foodGuard.ts';
import {village} from './one-auto-world.mjs';
import {armFromStock} from '../src/game/armingCall.ts';
import {finishStandDown,queueStandDown} from '../src/game/demobilization.ts';
import {workingPair,traceDefenseWait,landCrewSnapshot,traceLandWindow,expansionSnapshot,localDeliveryReceipt,localDeliveryHall,productiveTowns,runDefenseGrowth} from './defense-grow.mjs';

const halls=[{id:1,x:0,z:0},{id:2,x:145,z:0}];
const resident=(id,homeHall,x,extra={})=>({id,homeHall,x,z:0,hp:10,team:0,...extra});

test('local presence requires a living resident near their own hall',()=>{
 assert.equal(localDeliveryHall(halls,resident(7,1,15)),1);
 assert.equal(localDeliveryHall(halls,resident(7,1,140)),undefined,'an assigned daughter resident can still be delivering elsewhere');
 assert.equal(localDeliveryHall(halls,resident(7,2,130)),2);
 assert.equal(localDeliveryHall(halls,resident(7,2,300)),undefined,'an isolated route is outside town work range');
 assert.equal(localDeliveryHall(halls,resident(7,2,130,{hp:0})),undefined);
 assert.equal(localDeliveryHall(halls,resident(7,2,130,{prisoner:true})),undefined);
 assert.equal(localDeliveryHall(halls,resident(7,2,130,{team:1})),undefined);
});

test('an empty hall, old receipts and repeated loads do not inflate active town work',()=>{
 const adults=[resident(7,1,5),resident(8,1,12),resident(9,2,8),resident(10,2,144)];
 const receipts=[
  {hall:1,at:10,actor:8,resource:'wood',amount:4},
  {hall:1,at:81,actor:7,resource:'food',amount:3},
  {hall:1,at:200,actor:7,resource:'food',amount:3},
  {hall:2,at:50,actor:10,resource:'wood',amount:4},
 ];
 const towns=productiveTowns(halls,adults,receipts,260);
 assert.deepEqual(towns.map(h=>[h.id,h.assigned,h.present,h.deliveringResidents]),[[1,2,2,1],[2,2,1,0]]);
 assert.equal(towns[0].lastDelivery,receipts[2]);
 assert.equal(towns[1].lastDelivery,null);
});

test('partial checkpoint keeps the campaign and journal cursor but needs fresh receipts',t=>{
 const dir=mkdtempSync(join(tmpdir(),'defense-grow-test-'));
 t.after(()=>rmSync(dir,{recursive:true,force:true}));
 const out=join(dir,'qualified.json'),partial=join(dir,'segment1.json'),next=join(dir,'segment2.json');
 const options={seed:-1173128550,out,wallSeconds:30};
 const logs=t.mock.method(console,'log',()=>{});
 const rows=()=>logs.mock.calls.map(call=>JSON.parse(call.arguments[0]));

 assert.equal(runDefenseGrowth({...options,simSeconds:10}),false);
 assert.equal(existsSync(out),false);
 assert.equal(runDefenseGrowth({...options,simSeconds:10,partial}),false);
 const first=readFileSync(partial);
 const checkpoint=JSON.parse(first);
 const from=checkpoint.save.state;
 assert.ok(from.time>=10);
 assert.ok(from.simulationEvents?.nextSequence>1,'the source retains a native journal');
 logs.mock.resetCalls();

 assert.equal(runDefenseGrowth({...options,simSeconds:20,resume:partial,partial:next}),false);
 const resumed=rows().find(row=>row.event==='resumed');
 assert.equal(resumed.at,from.time);
 const firstFood=rows().find(row=>row.foodWork).foodWork;
 assert.equal(firstFood.since,from.time);
 assert.ok(firstFood.receipts.every(e=>e.at>from.time));
 assert.equal(resumed.journalSequence,from.simulationEvents.nextSequence-1);
 assert.ok(rows().find(row=>row.halls).halls.every(hall=>hall.deliveringResidents===0));
 const advanced=JSON.parse(readFileSync(next,'utf8')).save.state;
 assert.ok(advanced.time>from.time);
 assert.deepEqual(advanced.units.filter(u=>u.team===0).map(u=>u.id),from.units.filter(u=>u.team===0).map(u=>u.id));
 assert.deepEqual(readFileSync(partial),first);
 assert.equal(existsSync(out),false);

 const normal=join(dir,'normal.json'),badRng=join(dir,'bad-rng.json');
 writeFileSync(normal,JSON.stringify(checkpoint.save));
 writeFileSync(badRng,JSON.stringify({...checkpoint,rng:-1}));
 assert.throws(()=>runDefenseGrowth({...options,simSeconds:20,resume:normal}),/disposable defense-growth/);
 assert.throws(()=>runDefenseGrowth({...options,simSeconds:20,resume:badRng}),/invalid checkpoint RNG/);
 assert.throws(()=>runDefenseGrowth({...options,seed:123456,simSeconds:20,resume:partial}),/seed does not match/);
 assert.throws(()=>runDefenseGrowth({...options,simSeconds:10,resume:partial}),/later absolute simulation limit/);
 assert.throws(()=>runDefenseGrowth({...options,simSeconds:20,resume:partial,partial}),/paths must be distinct/);
 assert.throws(()=>runDefenseGrowth({...options,simSeconds:20,resume:partial,partial:next}),{code:'EEXIST'});
 assert.deepEqual(readFileSync(partial),first);
});

test('the same seed and game clock reproduce checkpoint bytes independent of ambient randomness',t=>{
 const dir=mkdtempSync(join(tmpdir(),'defense-grow-replay-'));
 t.after(()=>rmSync(dir,{recursive:true,force:true}));
 const log=t.mock.method(console,'log',()=>{});
 const options={seed:-1173128550,out:join(dir,'qualified.json'),wallSeconds:30,simSeconds:1};
 const run=(name,ambient)=>{
  const partial=join(dir,name);
  const original=Math.random;
  const ambientRandom=()=>ambient;
  Math.random=ambientRandom;
  try{
   assert.equal(runDefenseGrowth({...options,partial}),false);
   assert.equal(Math.random,ambientRandom);
   const bytes=readFileSync(partial);
   const checkpoint=JSON.parse(bytes);
   const rows=log.mock.calls.map(call=>JSON.parse(call.arguments[0]));
   const receipt=rows.findLast(row=>row.event==='partial-checkpoint');
   assert.throws(()=>runDefenseGrowth({...options,partial}),{code:'EEXIST'});
   assert.equal(Math.random,ambientRandom);
   assert.deepEqual(readFileSync(partial),bytes);
   log.mock.resetCalls();
   return {bytes,checkpoint,receipt};
  }finally{Math.random=original;}
 };
 const a=run('first.json',0.1),b=run('second.json',0.9);
 assert.equal(a.checkpoint.save.calamityT,b.checkpoint.save.calamityT,'the initial calamity timer must come from the seed');
 assert.equal(a.checkpoint.rng,b.checkpoint.rng);
 assert.ok(a.bytes.equals(b.bytes),'the same replay must write identical checkpoint bytes');
 assert.equal(a.receipt.at,a.checkpoint.save.state.time);
 assert.equal(a.receipt.sha256,createHash('sha256').update(a.bytes).digest('hex'));
 assert.equal(a.receipt.sha256,b.receipt.sha256);
});

test('a carrier on the home side of a border cannot count the neighboring warehouse as local work',()=>{
 const building={team:0,hp:100,build:1};
 const sites=halls.map(h=>({...h,...building,type:'townhall'}));
 const store={...building,id:5,x:74,z:0,type:'warehouse'};
 const g={state:{time:100,buildings:[...sites,store]},finished:b=>b.hp>0&&b.build>=1};
 const u=resident(7,1,71,{type:'worker'});
 const event={kind:'cargo_delivered',actorId:7,storeId:5,team:0,timeSeconds:100,resource:'wood',amount:9};
 const receipt=()=>localDeliveryReceipt(g,sites,u,event);
 assert.equal(localDeliveryHall(sites,u),1);
 assert.equal(receipt(),undefined,'nearest hall to the warehouse is 2');
 store.x=69;
 assert.deepEqual(receipt(),{hall:1,storeId:5,storeType:'warehouse',actor:7,at:100,resource:'wood',amount:9});
 for(const changes of [{team:1},{build:.5},{hp:0},{type:'hut'},{x:-100}]){
  const original={...store};Object.assign(store,changes);
  assert.equal(receipt(),undefined);Object.assign(store,original);
 }
 for(const changes of [{storeId:undefined},{storeId:999},{storeId:2},{actorId:9},{team:1},{amount:0}]){
  assert.equal(localDeliveryReceipt(g,sites,u,{...event,...changes}),undefined);
 }
 for(const changes of [{militia:true},{emergency:{}},{demobilizing:true},{maturesAt:200}]){
  assert.equal(localDeliveryReceipt(g,sites,{...u,...changes},event),undefined);
 }
});

test('study distinguishes exile from expansion and records actual eligibility without starting a food review',()=>{
 const {g,cap,capPeople,far,farPeople}=realmFixture({capResidents:11,farResidents:4});
 const st=g.state.settlements;
 st.parties=[{id:1,hall:cap.id,motive:'exile',members:[capPeople[0].id,capPeople[1].id]}];
 st.offers=[{hall:-1,at:g.state.time}];
 capPeople[2].productionProjectId=17;capPeople[3].selected=true;
 const before=JSON.stringify(g.state);
 assert.equal(foodGuardFresh(g),false);
 const snapshot=expansionSnapshot(g);
 assert.equal(snapshot.foodEmergency,null);
 assert.equal(foodGuardFresh(g),false);
 assert.equal(snapshot.parties[0].motive,'exile');
 const origin=snapshot.origins.find(h=>h.hall===cap.id);
 assert.equal(origin.wait,0);
 assert.equal(origin.free,7);
 const smaller=snapshot.origins.find(h=>h.hall===far.id);
 assert.ok(smaller.residents<smaller.threshold);
 assert.deepEqual(smaller.groups.free,farPeople.map(u=>u.id));
 assert.deepEqual(origin.groups.namedParty,capPeople.slice(0,2).map(u=>u.id));
 assert.deepEqual(origin.groups.productionProjectId,[capPeople[2].id]);
 assert.deepEqual(origin.groups.selected,[capPeople[3].id]);
 assert.equal(origin.groups.free.length,origin.free);
 assert.equal(origin.threshold,Math.ceil(.8*origin.capacity));
 assert.equal(JSON.stringify(g.state),before);
});

test('crew observations explain each resident once, including paused work and paid assignments',()=>{
 const {g,cap,capPeople:people,farPeople}=realmFixture({capResidents:12,farResidents:4});
 const [gatherer,child,carrier,maker,paused,guard,party,blocked,dead,captive,locked,dual]=people;
 gatherer.order='gather';
 child.maturesAt=g.state.time+60;
 carrier.itemCargo={grainSheaves:2};
 maker.productionProjectId=40;
 paused.wildWorkId=14;paused.wildWorkPaused=true;
 guard.escortId=900;
 g.state.settlements.parties=[{id:1,hall:cap.id,motive:'exile',members:[party.id]}];
 blocked.tradeCargoPending=true;
 dead.hp=0;
 captive.prisoner={};
 locked.jobLock=true;
 dual.productionProjectId=41;dual.waterWork={};
 const before=JSON.stringify(g.state);
 const result=landCrewSnapshot(g,cap.id);
 assert.deepEqual(result,{free:2,groups:{
  free:[gatherer.id,paused.id],dependent:[child.id],itemCargo:[carrier.id],productionProjectId:[maker.id],
  guard:[guard.id],namedParty:[party.id],tradeCargoPending:[blocked.id],jobLock:[locked.id],multipleTasks:[dual.id]
 }});
 const ids=Object.values(result.groups).flat();
 assert.equal(new Set(ids).size,ids.length);
 assert.ok(!ids.includes(farPeople[0].id));
 assert.equal(JSON.stringify(g.state),before);
});

test('sampling observes brief eligibility and closes and reopens each hall independently',()=>{
 const {g,cap,capPeople,far}=realmFixture({capResidents:26,farResidents:26});
 for(const u of capPeople.slice(1))u.jobLock=true;
 const events=[],sample=traceLandWindow(g,e=>events.push(e));
 const before=JSON.stringify(g.state);
 sample();sample();
 assert.equal(JSON.stringify(g.state),before);
 assert.equal(events.length,2);
 const first=events.find(e=>e.hall===cap.id);
 assert.equal(first.enough,false);assert.equal(first.free,1);
 assert.equal(events.find(e=>e.hall===far.id).enough,true);
 capPeople[1].jobLock=false;
 g.state.time+=1;
 sample();
 assert.equal(events.at(-1).enough,true);
 assert.equal(events.at(-1).free,2);
 assert.equal(events.at(-1).hall,cap.id);
 g.state.settlements.offers=[{hall:-1,at:g.state.time}];
 sample();assert.equal(events.length,3,'exile does not restart a land wait');
 g.state.settlements.offers.push({hall:cap.id,at:g.state.time});
 sample();assert.equal(events.length,5,'the land request also starts a realm wait');
 assert.ok(events.slice(-2).every(e=>e.waiting));
 for(const u of capPeople.slice(1))u.hp=0;
 sample();sample();
 assert.equal(events.length,6);
 assert.equal(events.at(-1).event,'land-window-closed');
 assert.equal(events.at(-1).hall,cap.id);
 for(const u of capPeople.slice(1))u.hp=1;
 sample();
 assert.equal(events.length,7);
 assert.equal(events.at(-1).event,'land-window');
 assert.equal(events.at(-1).hall,cap.id);
});

test('return diagnostics distinguish real store, cargo, alarm and attacker decisions without transferring a second kit',()=>{
 const {g,crew,tribe,hall}=village(0);
 const u=crew[0],events=[];
 Object.assign(tribe,{spears:1,blades:0,bows:0});
 Object.assign(u,{x:0,z:36});
 assert.ok(armFromStock(g,u));
 queueStandDown(g,u,true);
 const stop=traceDefenseWait(g,row=>events.push(row));
 const blocked=()=>{assert.equal(finishStandDown(g,u),false);assert.equal(tribe.spears,0);};
 u.x=60;
 blocked();blocked();
 assert.equal(events.length,1);
 assert.equal(events[0].reason,'approach');
 assert.equal(events[0].store,undefined);
 g.state.time+=31;blocked();
 assert.equal(events.length,2);
 u.x=0;u.carry=3;u.carryType='food';
 blocked();
 assert.equal(events.at(-1).reason,'cargo');
 assert.equal(events.at(-1).carry,3);
 u.carry=0;u.carryType=null;
 u.emergency={until:g.state.time+1,defending:true};blocked();
 assert.equal(events.at(-1).reason,'alarm');
 delete u.emergency;
 const foe=g.spawnUnit('spearman',7,36,3);
 Object.assign(foe,{order:'attack',target:u});
 const before=JSON.stringify([u.x,u.z,u.order,u.tx,u.tz,tribe.spears]);
 blocked();blocked();
 assert.equal(JSON.stringify([u.x,u.z,u.order,u.tx,u.tz,tribe.spears]),before);
 assert.equal(events.length,5);
 const row=events.at(-1);
 assert.equal(row.reason,'danger');
 assert.equal(row.store.id,hall.id);
 assert.equal(row.foe.id,foe.id);
 assert.equal(row.foe.distance,7);
 assert.equal(row.foe.target,u.id);
 foe.hp=0;
 assert.ok(finishStandDown(g,u));
 assert.equal(tribe.spears,1);
 assert.equal(events.length,5);
 stop();assert.equal(g.observeDefenseWait,undefined);
});

test('a working pair qualifies between reports only with current residents and fresh receipts in both towns',()=>{
 let people=27;
 const g={state:{time:4774},popNow:()=>people};
 const residents=[resident(1,1,2),resident(2,1,4),resident(3,2,145),resident(4,2,146)];
 const deliveries=[{at:4764,hall:1,actor:1},{at:4768,hall:2,actor:3}];
 const meets=()=>workingPair(g,deliveries,()=>halls,()=>residents);
 assert.equal(meets(),true);
 people=23;assert.equal(meets(),false);
 people=24;assert.equal(meets(),true);
 residents[3].x=0;assert.equal(meets(),false);
 residents[3].x=146;
 g.state.time=4944;assert.equal(meets(),true);
 g.state.time=4944.1;assert.equal(meets(),false);
 g.state.time=4774;g.state.ended='defeat';assert.equal(meets(),false);
});
