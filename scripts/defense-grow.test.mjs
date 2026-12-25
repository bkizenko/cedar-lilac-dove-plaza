import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {realmFixture} from './settlements-runtime-fixture.mjs';
import {foodGuardFresh} from '../src/game/foodGuard.ts';
import {expansionSnapshot,localDeliveryReceipt,localDeliveryHall,productiveTowns,runDefenseGrowth} from './defense-grow.mjs';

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
 const {g,cap,capPeople}=realmFixture({capResidents:11,farResidents:4});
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
 assert.equal(origin.threshold,Math.ceil(.8*origin.capacity));
 assert.equal(JSON.stringify(g.state),before);
});
