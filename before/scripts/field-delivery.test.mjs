import test from 'node:test';
import assert from 'node:assert/strict';
import {Worker} from 'node:worker_threads';
import {Game} from '../src/game/sim.ts';
import {applyEngineCommand,isEngineDispatchCommand} from '../src/game/engineDispatch.ts';
import {farmWork} from '../src/game/settlement.ts';
import {fieldWorkStep} from '../src/game/fieldWork.ts';
import {fieldProductionReport} from '../src/game/productionReport.ts';
import {fieldTransit,priorityHarvest,describeField} from '../src/game/fieldTransit.ts';
import {foodDiagnosis} from '../src/game/foodDiagnostics.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {SimulationRenderProjection} from '../src/game/simulationRenderProjection.ts';
import {SimulationWorkerClient} from '../src/game/simulationWorkerClient.ts';
import {parseStoredSave} from '../src/game/storageCodec.ts';
import {CEREAL_RULES} from '../src/game/cerealRules.ts';

// Saves rebuild the generated terrain. Reapply the same flat test ground
// after each decode so both legs of the route use the same field and hall.
function reload(save){
 const g=decodeGame(save);g.world.heights.fill(4);g.vision.fill(2);g.rebuildWalk();return g;
}
const travel=u=>JSON.stringify({order:u.order,reason:u.workReason,x:u.x,z:u.z,tx:u.tx,tz:u.tz,stuck:u.stuckT});
let base;
function fixture(){
 if(!base){
  const g=new Game();g.reset(345,2);g.enterIsland();g.world.heights.fill(4);g.vision.fill(2);
  g.state.units=[];g.state.buildings=[g.makeBld('townhall',0,40,0)];
  for(const k of ['trees','stones','forage','copper','iron','fish','wildlife'])g.state[k]=[];
  g.state.time=900;g.state.weather='clear';g.state.autoWorkEnabled=false;g.state.paused=true;
  Object.assign(g.tribe(0),{food:1500,foodLots:{provisions:1500},cultivated:['grain','pulses']});
  const field=g.makeBld('farm',30,40,0);field.cerealProcessingVersion=1;
  field.crop={year:0,planted:1,tended:1,ripened:true,kind:'grain',remaining:40,water:1};
  g.state.buildings.push(field);g.rebuildWalk();
  const u=g.spawnUnit('worker',30,40,0);Object.assign(u,{order:'idle',jobLock:false});
  base=encodeGame(g);
 }
 const g=reload(structuredClone(base)),b=g.state.buildings.find(b=>b.type==='farm'),u=g.state.units[0];
 return {g,b,u};
}
const order=(b,action)=>({kind:'field-order',buildingId:b.id,action});
const row=(g,b)=>fieldTransit(g,[b]).get(b.id);
function load(g,b,u){
 assert.equal(applyEngineCommand(g,order(b,'staff')).accepted,true);
 farmWork(g,u,b,.3);
 assert.equal(u.order,'gather');assert.equal(u.itemCargo.grainSheaves,4);
}
test('partial sheaves travel once, persist in transit and clear only on real delivery',()=>{
 let {g,b,u}=fixture();load(g,b,u);
 assert.equal(row(g,b).loading,4);
 assert.equal(row(g,b).ripe,76);
 const before=g.tribe(0).items?.grainSheaves??0,seedBefore=g.tribe(0).seeds,grainBefore=g.tribe(0).foodLots.grain??0;
 const result=applyEngineCommand(g,order(b,'deliver'));assert.equal(result.accepted,true,result.reason);
 assert.equal(applyEngineCommand(g,order(b,'deliver')).accepted,false);
 assert.equal(row(g,b).moving,4);assert.equal(g.tribe(0).items?.grainSheaves??0,before);
 g=reload(encodeGame(g));b=g.state.buildings.find(x=>x.id===b.id);u=g.state.units.find(x=>x.id===u.id);
 assert.equal(row(g,b).moving,4);assert.equal(u.node,b);
 for(let i=0;i<600&&u.itemCargo?.grainSheaves;i++){g.state.time+=.1;g.navBudget=10;g.workerAI(u,.1);}
 assert.equal(u.itemCargo?.grainSheaves??0,0,travel(u));assert.equal(row(g,b).moving,0);
 assert.equal(g.state.cerealProcessing.deliveredSheaves,4);
 // The live chain automatically threshes and winnows at the supply drop.
 const clean=4*CEREAL_RULES.cleanGrainPerBatch/CEREAL_RULES.rawBatch;
 assert.equal(g.tribe(0).items.grainSheaves,0);assert.equal(g.state.cerealProcessing.cleanedGrain,clean);
 assert.equal(g.tribe(0).seeds,seedBefore+clean*CEREAL_RULES.seedFraction);
 assert.equal(g.tribe(0).foodLots.grain,grainBefore+clean*(1-CEREAL_RULES.seedFraction));
 assert.equal(row(g,b).ripe+g.state.cerealProcessing.deliveredSheaves,40*CEREAL_RULES.sheavesPerPotentialGrain);
});
test('last row and a blocked route retain sheaves, report a real remedy and recover',()=>{
 const {g,b,u}=fixture();b.crop.remaining=4;load(g,b,u);
 const peer=g.spawnUnit('worker',30,41,0);Object.assign(peer,{order:'gather',node:b,job:'food'});farmWork(g,peer,b,.3);
 assert.equal(b.crop.remaining,0);fieldWorkStep(g,u,b,.1);
 assert.equal(u.order,'return');assert.equal(u.carry,0);assert.equal(u.node,b);
 const spot=g.interactionSpot;g.interactionSpot=()=>null;u.stuckT=5;g.workerAI(u,.1);
 assert.equal(u.order,'return');assert.equal(row(g,b).blocked,4);assert.equal(row(g,b).blockedCarrier.id,u.id);
 const stuck=travel(u);assert.equal(applyEngineCommand(g,order(b,'release')).accepted,true);
 assert.equal(travel(u),stuck);assert.equal(row(g,b).blocked,4);assert.equal(row(g,b).releasable,0);
 Object.assign(g.tribe(0),{food:0,foodLots:{}});
 assert.match(describeField(row(g,b)),/stranded/);assert.match(foodDiagnosis(g),/route|storehouse/);
 g.interactionSpot=spot;g.navBudget=10;g.workerAI(u,.1);assert.equal(row(g,b).blocked,0);assert.equal(row(g,b).moving,8);
 assert.equal(fieldProductionReport(g,b).stage,'Harvested');
});
test('delivery distinguishes picked food from finished meals and does not send an empty worker',()=>{
 const {g,b,u}=fixture();b.crop.kind='pulses';
 assert.equal(applyEngineCommand(g,order(b,'staff')).accepted,true);
 assert.equal(applyEngineCommand(g,order(b,'deliver')).accepted,false);
 farmWork(g,u,b,.3);assert.equal(row(g,b).commodity,'pulses');assert.equal(row(g,b).loading,2);
 assert.equal(applyEngineCommand(g,order(b,'deliver')).accepted,true);
 assert.equal(row(g,b).moving,2);assert.equal(g.tribe(0).foodLots.pulses??0,0);
 for(let i=0;i<600&&u.carry;i++){g.state.time+=.1;g.navBudget=10;g.workerAI(u,.1);}
 assert.equal(g.tribe(0).foodLots.pulses,2,travel(u));
});
test('busy workers, neighbouring fields, other halls, guards and cargo stay protected',()=>{
 const {g,b,u}=fixture(),other=g.makeBld('farm',60,40,0),hall=g.makeBld('townhall',85,40,0);
 g.state.buildings.push(other,hall);Object.assign(u,{order:'gather',job:'food',node:other});
 const protectedRoles=[{itemCargo:{grainSheaves:2}},{standingGuard:true},{jobLock:true},{stationOnArrival:true},{productionProjectId:21},{homeHall:hall.id}];
 for(const role of protectedRoles)Object.assign(g.spawnUnit('worker',30,40,0),{order:'idle'},role);
 const blocked=applyEngineCommand(g,order(b,'staff'));assert.equal(blocked.accepted,false);assert.match(blocked.reason,/busy/);
 assert.equal(u.node,other);assert.equal(priorityHarvest(fieldTransit(g,[b,other])).field.id,b.id);
 assert.equal(isEngineDispatchCommand(order(b,'whatever')),false);assert.equal(isEngineDispatchCommand({...order(b,'staff'),buildingId:-1}),false);
 for(const action of ['staff','deliver','rest','release','pulses'])assert.equal(applyEngineCommand(g,order({...b,id:9999999},action)).accepted,false);
 const local=g.spawnUnit('worker',30,40,0);local.order='idle';g.workBoard.connected=()=>false;
 assert.match(applyEngineCommand(g,order(b,'staff')).reason,/No route/);
 g.workBoard.connected=()=>true;assert.equal(applyEngineCommand(g,order(b,'staff')).accepted,true);assert.equal(local.node,b);
 assert.equal(applyEngineCommand(g,order(b,'release')).accepted,true);assert.equal(local.node,null);assert.equal(u.node,other);
 assert.equal(local.blockedTask,b.id);assert.ok(local.retryWorkAt>g.state.time);
 assert.equal(applyEngineCommand(g,order(b,'staff')).accepted,true);assert.equal(local.node,b);assert.equal(local.blockedTask,undefined);
});
test('real Worker validates orders and saves a loading crew without granting stock',async()=>{
 const {g,b,u}=fixture();load(g,b,u);
 const worker=new Worker(new URL('./fixtures/simulation-worker-adapter.mjs',import.meta.url),{execArgv:['--experimental-strip-types','--import',new URL('./game-loader.mjs',import.meta.url).pathname]});
 const port={onmessage:null,onerror:null,onmessageerror:null,postMessage:(m,x=[])=>worker.postMessage(m,x),terminate:()=>void worker.terminate()};
 worker.on('message',data=>port.onmessage?.({data}));worker.on('error',error=>port.onerror?.({preventDefault(){},message:error.message}));
 const client=new SimulationWorkerClient({createWorker:()=>port,timeoutMilliseconds:60000});
 try{
  await client.initialize(encodeGame(g));
  const {createElement}=await import('react'),{renderToStaticMarkup}=await import('react-dom/server');
  const {SelectedFieldOrders,orderField}=await import('../src/ui/FieldOrders.tsx');
  const projection=new SimulationRenderProjection(),notices=[],cmd=order(b,'deliver');
  const engine={game:projection.game,sessionEpoch:1,dispatch:async command=>(await client.command(command)).outcome,presentationNotice:message=>notices.push(message),pushHud(){}};
  const view=async world=>{
   const snapshot=await client.presentation(world);
   projection.apply(snapshot.presentation,snapshot.clock);
   const field=projection.game.state.buildings.find(x=>x.id===b.id);
   return renderToStaticMarkup(createElement(SelectedFieldOrders,{engine,field}));
  };
  const loaded=await view(true);assert.match(loaded,/Deliver now/);assert.match(loaded,/Release crew/);
  await orderField(engine,b.id,'deliver');assert.match(notices[0],/carrying the harvest home/);
  const moving=await view(false);assert.match(moving,/Find carrier/);assert.doesNotMatch(moving,/Deliver now/);
  assert.match(moving,/Release crew/);
  assert.equal((await client.retryCommand(1,cmd)).outcome.duplicate,true);
  assert.equal((await client.command(cmd)).outcome.accepted,false);
  await orderField(engine,b.id,'release');assert.match(notices[1],/released from field work/);
  const released=await view(false);assert.match(released,/Find carrier/);assert.doesNotMatch(released,/Release crew|Deliver now/);
  assert.equal((await client.command(order(b,'release'))).outcome.accepted,false);
  assert.equal((await client.command(order(b,'pulses'))).outcome.accepted,true);
  assert.equal((await client.command(order(b,'rest'))).outcome.accepted,false);
  const fromWorker=decodeGame(parseStoredSave((await client.checkpoint()).serialized));
  const field=fromWorker.state.buildings.find(x=>x.id===b.id);
  assert.equal(field.crop.kind,'grain');assert.equal(field.cropType,'pulses');assert.equal(row(fromWorker,field).moving,4);
  assert.equal(row(fromWorker,field).releasable,0);assert.equal(fromWorker.state.units.find(p=>p.id===u.id).job,null);
  assert.equal(fromWorker.state.cerealProcessing.deliveredSheaves,0);
 }finally{client.dispose();}
});
