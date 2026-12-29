import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {writeFileSync} from 'node:fs';
import {prepareOwnedHandover} from '../src/game/communityHandover.ts';
import {serializeStoredSave} from '../src/game/storageCodec.ts';
import {encodeGame,decodeGame,validateGameSnapshotForWrite} from '../src/game/persistence.ts';
import {beginWaterCollection,waterCollectionAI,pauseWaterCollection,tickSurvival,SURVIVAL_RULES} from '../src/game/survivalNeeds.ts';
function fixture(){const g=new Game();g.reset(42,12,{size:1040,layout:'continents'});g.enterIsland();g.state.autoWorkEnabled=false;
 for(const u of g.state.units)if(u.team===0){u.selected=false;u.jobLock=true;u.order='hold';}
 const u=g.state.units.find(u=>u.team===0&&u.type==='worker');u.selected=true;u.jobLock=false;
 return{g,u};}
function step(g,u){const before={x:u.x,z:u.z};g.state.time+=.1;g.navBudget=10;waterCollectionAI(g,u,.1);assert.ok(Math.hypot(u.x-before.x,u.z-before.z)<1,'carrier moves physically without teleporting');}
function finish(g,u){let steps=0;while(u.waterWork&&steps++<6000)step(g,u);assert.equal(u.waterWork,undefined,`${u.workReason}: ${JSON.stringify({x:u.x,z:u.z,work:u.waterWork})}`);}
function indoors(g,u,point){return g.state.buildings.some(b=>g.solidBuilding(b)&&Math.abs(point.bankX-b.x)<=b.w*.4+u.r&&Math.abs(point.bankZ-b.z)<=b.d*.4+u.r);}
test('saved first-winter bank inside the town hall replans and physically delivers once',()=>{
 const {g,u}=fixture();for(const [kind,x,z]of [['townhall',10,-42],['warehouse',10,-24],['workshop',16,-50],['hut',4,-24]])g.state.buildings.push(g.makeBld(kind,x,z,0));
 // Captured campaign position and task, rather than an idealized flat map.
 Object.assign(u,{x:4.65,z:-36.65,y:g.height(4.65,-36.65),order:'hold',waterWork:{sourceX:20.27663052873622,sourceZ:-41.837231787958494,bankX:13.34842729846071,bankZ:-37.837231787958494,phase:'outbound',progressSeconds:0,liters:0}});
 g.rebuildWalk();g.workBoard.reset();g.updateVision(0);assert.equal(indoors(g,u,u.waterWork),true);
 const loaded=decodeGame(encodeGame(g)),carrier=loaded.state.units.find(p=>p.id===u.id),stock=loaded.tribe(0).survival,before=stock.waterLiters;
 step(loaded,carrier);assert.equal(indoors(loaded,carrier,carrier.waterWork),false);assert.equal(stock.waterLiters,before);
 finish(loaded,carrier);assert.equal(stock.waterLiters,before+24);assert.equal(stock.waterDeliveredLiters,24);waterCollectionAI(loaded,carrier,.1);assert.equal(stock.waterDeliveredLiters,24);
});
test('construction obstructing a collecting bank preserves earned progress and chooses a clear bank',()=>{
 const {g,u}=fixture();g.updateVision(0);const dispatch=beginWaterCollection(g);assert.equal(dispatch.accepted,true,dispatch.reason);
 let iterations=0;while((u.waterWork?.progressSeconds??0)<4&&iterations++<5000)step(g,u);
 assert.ok(u.waterWork?.progressSeconds>=4);const progress=u.waterWork.progressSeconds,bank={...u.waterWork};
 g.state.buildings.push(g.makeBld('hut',bank.bankX,bank.bankZ,0));g.rebuildWalk();g.workBoard.reset();
 const loaded=decodeGame(encodeGame(g)),carrier=loaded.state.units.find(p=>p.id===u.id),before=loaded.tribe(0).survival.waterLiters;
 step(loaded,carrier);assert.equal(carrier.waterWork.progressSeconds,progress);assert.equal(indoors(loaded,carrier,carrier.waterWork),false);assert.equal(loaded.tribe(0).survival.waterLiters,before);
 finish(loaded,carrier);assert.equal(loaded.tribe(0).survival.waterDeliveredLiters,24);
});
test('loaded paused water returns despite an obstructed former collection bank',()=>{
 const {g,u}=fixture();g.updateVision(0);assert.equal(beginWaterCollection(g).accepted,true);
 let iterations=0;while(u.waterWork?.phase!=='returning'&&iterations++<5000)step(g,u);assert.equal(u.waterWork.liters,SURVIVAL_RULES.waterTripLiters);
 const bank={...u.waterWork};g.state.buildings.push(g.makeBld('hut',bank.bankX,bank.bankZ,0));g.rebuildWalk();pauseWaterCollection(u);u.order='idle';
 const loaded=decodeGame(encodeGame(g)),carrier=loaded.state.units.find(p=>p.id===u.id);assert.equal(beginWaterCollection(loaded).accepted,true);assert.equal(carrier.waterWork.liters,24);assert.equal(carrier.waterWork.phase,'returning');
 finish(loaded,carrier);assert.equal(loaded.tribe(0).survival.waterDeliveredLiters,24);
});

test('manual work mode still permits independent physical drinking-water collection',()=>{
 const {g,u}=fixture();assert.equal(g.state.autoWorkEnabled,false);g.updateVision(0);const before=g.tribe(0).survival.waterLiters;
 g.state.time+=400;tickSurvival(g,400);assert.ok(g.tribe(0).survival.waterLiters<before,'residents actually consume the finite reserve');
 assert.ok(u.waterWork,'an available adult addresses drinking needs while general work remains manual');assert.equal(g.state.autoWorkEnabled,false);
 const afterConsumption=g.tribe(0).survival.waterLiters;finish(g,u);assert.equal(g.tribe(0).survival.waterLiters,afterConsumption+24);assert.equal(g.state.autoWorkEnabled,false);
});


function onlyWellSources(g){
 // Keep the generated terrain and walkable frontage, but remove natural draw candidates.
 // Continue regenerates those descriptors, so each reload in this fixture reapplies the limit.
 g.world.rivers=[];
 g.world.features=(g.world.features??[]).filter(feature=>feature.kind!=='lake');
 g.world.waterBodies=(g.world.waterBodies??[]).filter(body=>body.kind!=='lake');
}

function wellTrip({onlyWell=false}={}){
 const {g,u}=fixture();
 if(onlyWell)onlyWellSources(g);
 const at={x:4.65,z:-36.65};
 assert.ok(g.walkable(at.x,at.z));
 Object.assign(u,{...at,y:g.travelHeight(at.x,at.z),order:'hold'});
 const wells=(onlyWell?[5]:[5,13]).map(radius=>{
  const point=Array.from({length:16},(_,i)=>{
   const a=i*Math.PI/8;
   return {x:at.x+radius*Math.cos(a),z:at.z+radius*Math.sin(a)};
  }).find(p=>g.walkable(p.x,p.z)&&g.height(p.x,p.z)>g.waterAt(p.x,p.z)+.25&&g.workBoard.connected(g,u.x,u.z,p.x,p.z));
  assert.ok(point,'dry connected well frontage on generated terrain');
  const b=g.makeBld('well',point.x,point.z,0);
  b.build=1;b.hp=b.maxHp;
  g.state.buildings.push(b);
  return b;
 });
 g.rebuildWalk();
 g.updateVision(0);
 const result=beginWaterCollection(g,0,false,v=>v.id===u.id);
 assert.equal(result.accepted,true,result.reason);
 assert.equal(result.actorId,u.id);
 const [well,alternate]=wells;
 assert.deepEqual([u.waterWork.sourceX,u.waterWork.sourceZ],[well.x,well.z]);
 return {g,u,well,alternate};
}

function captureAndSave(g,well){
 g.tribe(1).alive=true;
 g.makeHostile(1);
 assert.ok(g.isFoe(0,1));
 const transfer=prepareOwnedHandover(g,0,1,{siteIds:[well.id],residentIds:[],boatIds:[],occupationId:0});
 assert.equal(transfer.accepted,true,transfer.reason);
 assert.deepEqual(transfer.record.siteIds,[well.id]);
 g.commitCommunityState(transfer.state);
 return strictSnapshot(g);
}

function strictSnapshot(g){
 const raw=JSON.parse(JSON.stringify(encodeGame(g)));
 validateGameSnapshotForWrite(raw);
 return raw;
}

for(const filled of [false,true])test(`captured source well ${filled?'does not discard a filled vessel':'reroutes an unfinished draw through strict Continue'}`,()=>{
 const {g,u,well,alternate}=wellTrip();
 const ready=()=>filled?u.waterWork?.phase==='returning':u.waterWork?.progressSeconds>=4;
 for(let i=0;i<1500&&!ready();i++)step(g,u);
 assert.ok(ready(),u.workReason);
 const progress=u.waterWork.progressSeconds,amount=filled?24:0;
 assert.equal(u.waterWork.liters,amount);
 const snapshot=captureAndSave(g,well),resumed=decodeGame(snapshot);
 const carrier=resumed.state.units.find(v=>v.id===u.id),stock=resumed.tribe(0).survival;
 const before=stock.waterLiters,deliveredBefore=stock.waterDeliveredLiters,foreignBefore=resumed.tribe(1).survival.waterDeliveredLiters;
 assert.equal(resumed.state.buildings.find(b=>b.id===well.id).team,1);
 assert.equal(resumed.state.buildings.find(b=>b.id===alternate.id).team,0);
 assert.equal(carrier.waterWork.liters,amount);
 if(!filled&&process.env.HW_CAPTURED_WELL_FIXTURE)writeFileSync(process.env.HW_CAPTURED_WELL_FIXTURE,JSON.stringify({
  payload:serializeStoredSave(snapshot),actor:carrier.id,well:well.id,alternate:alternate.id,time:resumed.state.time,deliveredBefore,
 }));
 step(resumed,carrier);
 const work=carrier.waterWork;
 console.log('captured well after Continue',JSON.stringify({actor:carrier.id,filled,well:well.id,old:[well.x,well.z],
  alternate:alternate.id,new:[alternate.x,alternate.z],phase:work?.phase,source:[work?.sourceX,work?.sourceZ],progress,actual:work?.progressSeconds,liters:work?.liters}));
 if(!filled){
  assert.equal(work.phase,'outbound');
  assert.deepEqual([work.sourceX,work.sourceZ],[alternate.x,alternate.z]);
  assert.equal(work.progressSeconds,progress);
  assert.equal(work.liters,0);
 }else{
  assert.equal(work.phase,'returning');
  assert.equal(work.liters,24);
 }
 assert.equal(stock.waterLiters,before);
 finish(resumed,carrier);
 assert.equal(stock.waterLiters,before+24);
 assert.equal(stock.waterDeliveredLiters,deliveredBefore+24);
 assert.equal(resumed.tribe(1).survival.waterDeliveredLiters,foreignBefore);
 assert.ok(resumed.state.buildings.some(b=>b.team===0&&resumed.finished(b)&&resumed.buildingWorkReached(carrier,b))||
  Math.hypot(carrier.x-resumed.campOf(0).x,carrier.z-resumed.campOf(0).z)<4);
 const final=JSON.parse(JSON.stringify(encodeGame(resumed)));
 validateGameSnapshotForWrite(final);
 const checked=decodeGame(final);
 const home=checked.state.units.find(v=>v.id===carrier.id);
 assert.equal(home.waterWork,undefined);
 assert.equal(waterCollectionAI(checked,home,.1),false);
 assert.equal(checked.tribe(0).survival.waterDeliveredLiters,deliveredBefore+24);
});

test('a paused empty vessel resumes at its recaptured only well through strict Continue',()=>{
 const {g,u,well}=wellTrip({onlyWell:true});
 for(let i=0;i<1500&&(u.waterWork?.progressSeconds??0)<4;i++)step(g,u);
 const savedWork={...u.waterWork};
 assert.ok(savedWork.progressSeconds>=4,u.workReason);
 assert.equal(savedWork.liters,0);

 const captured=decodeGame(captureAndSave(g,well));
 onlyWellSources(captured);
 const waterCarrier=captured.state.units.find(v=>v.id===u.id);
 const deliveredBefore=captured.tribe(0).survival.waterDeliveredLiters;
 const foreignBefore=captured.tribe(1).survival.waterDeliveredLiters;
 const litersBefore=captured.tribe(0).survival.waterLiters;
 assert.equal(captured.state.buildings.find(b=>b.id===well.id).team,1);
 step(captured,waterCarrier);
 assert.deepEqual(waterCarrier.waterWork,{...savedWork,paused:true});
 assert.equal(waterCarrier.order,'idle');
 assert.equal(captured.tribe(0).survival.waterLiters,litersBefore);
 assert.equal(captured.tribe(0).survival.waterDeliveredLiters,deliveredBefore);

 const restored=decodeGame(strictSnapshot(captured));
 onlyWellSources(restored);
 const pausedCarrier=restored.state.units.find(v=>v.id===u.id);
 restored.tribe(0).survival.waterLiters=5;
 const review=()=>{restored.state.time+=5.1;tickSurvival(restored,.1);};
 review();
 assert.deepEqual(pausedCarrier.waterWork,{...savedWork,paused:true});
 assert.equal(pausedCarrier.order,'idle');
 assert.equal(restored.tribe(0).survival.waterDeliveredLiters,deliveredBefore);

 const handover=prepareOwnedHandover(restored,1,0,{siteIds:[well.id],residentIds:[],boatIds:[],occupationId:0});
 assert.equal(handover.accepted,true,handover.reason);
 assert.deepEqual(handover.record.siteIds,[well.id]);
 restored.commitCommunityState(handover.state);
 const carrier=restored.state.units.find(v=>v.id===u.id);
 const stock=restored.tribe(0).survival;
 assert.equal(restored.state.buildings.find(b=>b.id===well.id).team,0);
 assert.deepEqual(carrier.waterWork,{...savedWork,paused:true});
 assert.equal(stock.waterDeliveredLiters,deliveredBefore);
 if(process.env.HW_PAUSED_WELL_FIXTURE)writeFileSync(process.env.HW_PAUSED_WELL_FIXTURE,JSON.stringify({
  payload:serializeStoredSave(strictSnapshot(restored)),actor:carrier.id,well:well.id,time:restored.state.time,
  deliveredBefore,progress:savedWork.progressSeconds,
 }));

 review();
 assert.equal(carrier.waterWork.paused,false);
 assert.equal(carrier.order,'hold');
 assert.equal(carrier.waterWork.liters,0);
 assert.equal(carrier.waterWork.progressSeconds,savedWork.progressSeconds);
 assert.deepEqual([carrier.waterWork.sourceX,carrier.waterWork.sourceZ],[well.x,well.z]);
 assert.deepEqual([carrier.waterWork.bankX,carrier.waterWork.bankZ],[savedWork.bankX,savedWork.bankZ]);
 assert.equal(stock.waterDeliveredLiters,deliveredBefore);
 const beforeDelivery=stock.waterLiters;
 finish(restored,carrier);
 assert.equal(stock.waterLiters,beforeDelivery+SURVIVAL_RULES.waterTripLiters);
 assert.equal(stock.waterDeliveredLiters,deliveredBefore+SURVIVAL_RULES.waterTripLiters);
 assert.equal(restored.tribe(1).survival.waterDeliveredLiters,foreignBefore);

 const continued=decodeGame(strictSnapshot(restored));
 const home=continued.state.units.find(v=>v.id===u.id);
 assert.equal(home.waterWork,undefined);
 assert.equal(waterCollectionAI(continued,home,.1),false);
 assert.equal(continued.tribe(0).survival.waterDeliveredLiters,deliveredBefore+SURVIVAL_RULES.waterTripLiters);
 console.log('only well after Continue',JSON.stringify({actor:carrier.id,well:well.id,progress:savedWork.progressSeconds,
  time:restored.state.time,delivered:stock.waterDeliveredLiters-deliveredBefore}));
});
