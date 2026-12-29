globalThis.__legacyCereal=true;
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';import {planExpansion,grainExpansionPracticeIssue} from '../src/game/plotExpansion.ts';
import {beginProduction,occupiedProductionSlots,productionIssue,productionSlots} from '../src/game/production.ts';
import {initializeSurvival} from '../src/game/survivalNeeds.ts';
import {supplyDrops,supplyApproach} from '../src/game/campAnchor.ts';
import {BUILDINGS} from '../src/game/constants.ts';import {fieldProductionReport} from '../src/game/productionReport.ts';
import {encodeGame,decodeGame,validateGameSnapshotForWrite} from '../src/game/persistence.ts';
function fixture(type='warehouse'){
 const g=new Game();g.reset(345,2);g.enterIsland();g.world.heights.fill(4);g.state.units=[];g.state.buildings=[g.makeBld('townhall',0,40,0)];
 for(const k of ['trees','stones','forage','copper','iron','fish','wildlife'])g.state[k]=[];
 g.state.weather='clear';g.vision.fill(2);Object.assign(g.tribe(0),{wood:500,seeds:100,food:1200,cultivated:['grain']});
 const b=g.makeBld(type,30,40,0);g.state.buildings.push(b);g.rebuildWalk();const u=g.spawnUnit('worker',18,40,0);u.selected=true;return {g,b,u};
}
function drive(g,u,b,seconds=240){for(let i=0;i<seconds*10&&b.expansion;i++){g.state.time+=.1;g.navBudget=10;g.workerAI(u,.1);}}
test('a finished store keeps its capacity until a real builder funds and finishes the extension',()=>{
 const {g,b,u}=fixture(),cap=g.stockCap();assert.equal(planExpansion(g,b,'w'),true);assert.equal(g.stockCap(),cap);assert.equal(g.tribe(0).wood,500);
 drive(g,u,b);assert.equal(b.expansion,undefined);assert.equal(b.w,BUILDINGS.warehouse.w*2);assert.equal(g.stockCap(),cap+600);assert.equal(g.tribe(0).wood,440);
 assert.ok(Math.abs(u.x-b.x)>=b.w/2+u.r||Math.abs(u.z-b.z)>=b.d/2+u.r,'builder finishes outside the newly solid store');
});
test('a paid side expansion resumes after Continue and moves the warehouse contents once',()=>{
 const {g,b,u}=fixture();
 const originalX=b.x;
 const wing={x:b.x+b.w/2,z:b.z,w:2*b.w,d:b.d};
 const armorId=g.id(),projectId=g.id(),toolId=g.id();
 const cache={kind:'cache',x:b.x,z:b.z,buildingId:b.id};
 g.state.armor={version:1,assets:[{id:armorId,team:0,kind:'hideCuirass',condition:1,projectId,createdAt:g.state.time,holder:{...cache}}],metrics:{crafted:1,damagePrevented:0}};
 g.state.farmToolCargo={version:1,tools:[{id:toolId,kind:'stoneHoe',condition:1,team:0,originalOwnerTeam:0,holder:{...cache,team:0}}]};

 assert.equal(planExpansion(g,b,'w',0,wing),true,g.state.banner);
 g.orderConstruction(b);
 for(let i=0;i<1000&&!b.expansion.paid;i++){g.navBudget=10;g.workerAI(u,.1);}
 assert.equal(b.expansion.paid,true);
 assert.equal(b.x,originalX);
 const paidWood=g.tribe(0).wood;
 assert.equal(paidWood,440);
 const first=JSON.parse(JSON.stringify(encodeGame(g)));
 validateGameSnapshotForWrite(first);

 const r=decodeGame(first);
 r.world.heights.fill(4);r.rebuildWalk();
 const rb=r.state.buildings.find(building=>building.id===b.id);
 const ru=r.state.units.find(unit=>unit.id===u.id);
 assert.equal(ru.node,rb);
 drive(r,ru,rb);
 assert.equal(rb.expansion,undefined);
 assert.deepEqual([rb.x,rb.z,rb.w,rb.d],[wing.x,wing.z,wing.w,wing.d]);
 assert.equal(r.tribe(0).wood,paidWood);

 const assertCustody=world=>{
  const [armor]=world.state.armor.assets;
  const [tool]=world.state.farmToolCargo.tools;
  assert.deepEqual(world.state.armor.assets.map(asset=>asset.id),[armorId]);
  assert.deepEqual(world.state.farmToolCargo.tools.map(asset=>asset.id),[toolId]);
  for(const item of [armor,tool]){
   assert.equal(item.team,0);
   assert.equal(item.condition,1);
   assert.deepEqual([item.holder.kind,item.holder.buildingId,item.holder.x,item.holder.z],['cache',b.id,wing.x,wing.z]);
  }
 };
 assertCustody(r);
 const second=JSON.parse(JSON.stringify(encodeGame(r)));
 validateGameSnapshotForWrite(second);
 const continued=decodeGame(second);
 assertCustody(continued);
 assert.equal(continued.tribe(0).wood,paidWood);
});
test('missing supplies never disable the old store or grant free area',()=>{
 const {g,b,u}=fixture();g.tribe(0).wood=0;const cap=g.stockCap();planExpansion(g,b,'d');g.orderConstruction(b);drive(g,u,b,30);
 assert.equal(b.expansion.paid,false);assert.equal(b.expansion.progress,0);assert.equal(g.stockCap(),cap);assert.equal(g.finished(b),true);
 g.tribe(0).wood=60;drive(g,u,b);assert.equal(b.expansion,undefined);assert.equal(g.tribe(0).wood,0);
});
test('field enlargement preserves planted area and an existing harvest, with correct workload forecasts',()=>{
 const {g,b,u}=fixture('farm');b.crop={year:1,planted:1,tended:1,remaining:130,ripened:true};planExpansion(g,b,'w');g.orderConstruction(b);drive(g,u,b);
 assert.equal(b.expansion,undefined);assert.equal(b.crop.remaining,130);assert.equal(b.crop.planted,.5);assert.equal(g.tribe(0).seeds,96);
 b.crop=undefined;const small={...b,w:BUILDINGS.farm.w};assert.equal(fieldProductionReport(g,b).workSeconds,fieldProductionReport(g,small).workSeconds*2);
});
test('extensions reserve their footprint against another plan and reject obstructed or malformed sizes',()=>{
 const {g,b}=fixture();assert.equal(planExpansion(g,b,'w'),true);assert.equal(planExpansion(g,b,'d'),false);
 assert.notEqual(g.placementIssue('hut',39,40),null);
 const raw=encodeGame(g);raw.state.buildings.find(n=>n.id===b.id).expansion.progress=.5;assert.throws(()=>decodeGame(raw));
 b.expansion=undefined;g.state.trees=[{id:999,x:35,z:40,amount:8}];assert.equal(planExpansion(g,b,'w'),false);
});

test('legacy direct-builder pause flags load without changing the finished store',()=>{const {g,b}=fixture();b.planPaused=false;const r=decodeGame(encodeGame(g));const restored=r.state.buildings.find(n=>n.id===b.id);assert.equal(restored.planPaused,undefined);assert.equal(restored.build,1);});

test('grain workshops require demonstrated practice and retain base slots until a paid extension finishes',()=>{
 for(const [type,recipe,baseSlots] of [
  ['threshingFloor','threshCerealFloor',2],
  ['grindingStone','grindGrainStation',1],
  ['oven','bakeBreadOven',2],
 ]){
  let {g,b,u}=fixture(type);
  const cost=BUILDINGS[type];
  g.tribe(0).stone=100;
  assert.equal(planExpansion(g,b,'w'),false);
  assert.match(grainExpansionPracticeIssue(g,b),/0\/3/);
  g.tribe(0).productionPractice={[recipe]:{batches:3,failedBatches:0,usefulOutputs:12,firstAt:g.state.time,lastAt:g.state.time,makers:[u.id]}};
  assert.equal(grainExpansionPracticeIssue(g,b),null);
  assert.equal(planExpansion(g,b,'w'),true,g.state.banner);
  assert.equal(productionSlots(b),baseSlots);
  assert.equal(g.tribe(0).wood,500);
  assert.equal(g.tribe(0).stone,100);
  g.orderConstruction(b);
  for(let i=0;i<1000&&!b.expansion.paid;i++){g.navBudget=10;g.workerAI(u,.1);}
  assert.equal(b.expansion.paid,true);
  assert.equal(productionSlots(b),baseSlots);
  const snapshot=encodeGame(g),buildingId=b.id,unitId=u.id;
  g=decodeGame(snapshot);
  g.world.heights.fill(4);g.rebuildWalk();
  b=g.state.buildings.find(n=>n.id===buildingId);u=g.state.units.find(n=>n.id===unitId);
  drive(g,u,b);
  assert.equal(b.expansion,undefined);
  assert.equal(b.w,cost.w*2);
  assert.equal(productionSlots(b),baseSlots+1);
  assert.equal(g.tribe(0).wood,500-cost.wood);
  assert.equal(g.tribe(0).stone,100-cost.stone);
  assert.doesNotThrow(()=>decodeGame(encodeGame(g)));
 }
});

test('an extended oven accepts three concurrent funded batches and validates them after save',()=>{
 const {g,b,u}=fixture('oven'),t=g.tribe(0);
 t.stone=100;
 t.productionPractice={bakeBreadOven:{batches:3,failedBatches:0,usefulOutputs:12,firstAt:g.state.time,lastAt:g.state.time,makers:[u.id]}};
 assert.equal(planExpansion(g,b,'w'),true);
 drive(g,u,b);
 assert.equal(productionSlots(b),3);
 t.items={flour:24};
 initializeSurvival(g);
 t.survival.waterLiters=24;
 const crew=Array.from({length:4},()=>g.spawnUnit('worker',20,40,0));
 const logs=t.wood;
 for(const worker of crew.slice(0,3)){
  const cache=supplyDrops(g,0).map(drop=>supplyApproach(g,worker,drop)).find(Boolean);
  assert.ok(cache);
  Object.assign(worker,cache);
  assert.equal(beginProduction(g,'bakeBreadOven',b.id,worker.id,true),true,productionIssue(g,'bakeBreadOven',b.id,worker.id,true));
 }
 assert.equal(occupiedProductionSlots(g,b),3);
 assert.equal(t.items.flour,12);
 assert.equal(t.wood,logs-3);
 assert.match(productionIssue(g,'bakeBreadOven',b.id,crew[3].id,true),/slots/);
 const r=decodeGame(encodeGame(g));
 assert.equal(occupiedProductionSlots(r,r.state.buildings.find(n=>n.id===b.id)),3);
});

import {fundConstructionPlans,constructionDemand,planStatus} from '../src/game/construction.ts';
import {expansionBalance} from '../src/game/plots.ts';
import {expansionStatus,cancelExpansion} from '../src/game/plotExpansion.ts';
import {measureVillageWorkload} from '../src/game/villageWorkload.ts';
test('a legacy store drawing banks deliveries ahead of builders, survives a reload and spends exactly once',()=>{
 const {g,b,u}=fixture(),t=g.tribe(0);
 t.wood=13.5;
 assert.ok(planExpansion(g,b,'w'));
 assert.equal(b.expansion.reserved,undefined);
 const initial=encodeGame(g),r=decodeGame(initial);
 r.world.heights.fill(4);r.rebuildWalk();
 const rb=r.state.buildings.find(n=>n.id===b.id),rt=r.tribe(0);
 assert.equal(rb.expansion.reserved,undefined);
 assert.equal(rt.wood,13.5);
 fundConstructionPlans(r);
 assert.deepEqual(rb.expansion.reserved,{wood:13,stone:0});
 assert.equal(rt.wood,.5);
 assert.equal(expansionStatus(r,rb),'Reserved 13/60 logs');
 assert.equal(planStatus(r,rb),expansionStatus(r,rb));
 assert.deepEqual(expansionBalance(rb),{wood:47,stone:0});
 assert.ok(constructionDemand(r,0,'wood'));
 rt.wood+=10;fundConstructionPlans(r);fundConstructionPlans(r);
 assert.equal(rt.wood,.5);
 rt.wood=0; // unrelated fuel consumption cannot consume a reservation
 assert.equal(expansionStatus(r,rb),'Reserved 23/60 logs');
 assert.equal(measureVillageWorkload(r).tasks.find(t=>t.id==='gather:wood').units,37);
 const after=decodeGame(encodeGame(r));after.world.heights.fill(4);after.rebuildWalk();
 const site=after.state.buildings.find(n=>n.id===b.id),worker=after.state.units.find(n=>n.id===u.id);
 after.tribe(0).wood+=41;
 fundConstructionPlans(after);fundConstructionPlans(after);
 assert.equal(after.tribe(0).wood,4);
 assert.equal(constructionDemand(after,0,'wood'),false);
 assert.match(expansionStatus(after,site),/60\/60 logs.*Ready/);
 assert.equal(site.expansion.progress,0);
 after.orderConstruction(site,[worker]);drive(after,worker,site);
 assert.equal(site.expansion,undefined);assert.equal(site.w,BUILDINGS.warehouse.w*2);
 assert.equal(after.tribe(0).wood,4);
});

test('cancelling a partially reserved grain workshop returns both materials exactly once and rejects forged balances',()=>{
 const {g,b,u}=fixture('oven'),t=g.tribe(0);
 t.productionPractice={bakeBreadOven:{batches:3,failedBatches:0,usefulOutputs:12,firstAt:g.state.time,lastAt:g.state.time,makers:[u.id]}};
 Object.assign(t,{wood:7,stone:3});
 assert.ok(planExpansion(g,b,'d'));fundConstructionPlans(g);
 assert.equal(t.wood,0);assert.equal(t.stone,0);
 assert.deepEqual(expansionBalance(b),{wood:1,stone:5});
 assert.equal(expansionStatus(g,b),'Reserved 7/8 logs · 3/8 stone');
 const raw=structuredClone(encodeGame(g)),site=raw.state.buildings.find(n=>n.id===b.id);
 for(const reserved of [{wood:-1,stone:0},{wood:0,stone:9},{wood:3.2,stone:1},{wood:2,stone:2,iron:1},null]){
  site.expansion.reserved=reserved;
  assert.throws(()=>decodeGame(raw));
 }
 site.expansion.reserved={wood:2,stone:1};site.expansion.paid=true;
 assert.throws(()=>decodeGame(raw));
 assert.ok(cancelExpansion(g,b));assert.equal(cancelExpansion(g,b),false);
 assert.equal(t.wood,7);assert.equal(t.stone,3);
});

// A store originally placed at double width (legal, no fabricated receipt)
// can be expanded to its third module. Author the initial adult on the old
// physical approach ring: outside the original walls but inside the future
// footprint. No position edit, resource grant or route override during work.
test('third-width warehouse clears its own builder at full paid labor and grants the additional physical storage once',()=>{
 const {g,b,u}=fixture();
 b.w=2*BUILDINGS.warehouse.w;
 g.rebuildWalk();
 const oldWidth=b.w,targetWidth=3*BUILDINGS.warehouse.w,cap=g.stockCap(),wood=g.tribe(0).wood;
 Object.assign(u,{x:b.x-(targetWidth*.4+Math.max(u.r,.45)+.8),z:b.z,order:'idle',vx:0,vz:0});
 assert.ok(Math.abs(u.x-b.x)>oldWidth/2+u.r,'initial laborer outside standing walls');
 assert.ok(Math.abs(u.x-b.x)<targetWidth/2+u.r,'initial laborer inside unbuilt wing');
 assert.ok(g.walkable(u.x,u.z),'initial laborer on reachable ground');
 assert.equal(planExpansion(g,b,'w'),true,g.state.banner);
 assert.equal(g.stockCap(),cap);
 g.orderConstruction(b);
 drive(g,u,b);
 assert.equal(b.expansion,undefined,JSON.stringify({expansion:b.expansion,worker:{x:u.x,z:u.z,reason:u.workReason}}));
 assert.equal(b.w,targetWidth);
 assert.equal(g.stockCap(),cap+600);
 assert.equal(g.tribe(0).wood,wood-60);
 assert.ok(Math.abs(u.x-b.x)>=b.w/2+u.r||Math.abs(u.z-b.z)>=b.d/2+u.r,'builder outside complete physical store');
 const loaded=decodeGame(encodeGame(g));
 const saved=loaded.state.buildings.find(n=>n.id===b.id);
 assert.equal(saved.w,targetWidth);
 assert.equal(loaded.stockCap(),cap+600);
 assert.equal(loaded.tribe(0).wood,wood-60);
});

test('a paid depth extension waits for another resident and resumes after strict reload without charging twice',()=>{
 const {g,b,u}=fixture(),baseDepth=b.d,wood=g.tribe(0).wood,cap=g.stockCap();
 assert.ok(planExpansion(g,b,'d'));
 g.orderConstruction(b);drive(g,u,b);
 assert.equal(b.expansion,undefined);assert.equal(b.d,2*baseDepth);
 assert.equal(g.stockCap(),cap+600);
 // A different adult actually occupies the proposed wing, outside the old store.
 const other=g.spawnUnit('worker',b.x,b.z+1.25*baseDepth,0);
 other.order='hold';other.selected=false;u.selected=true;
 assert.ok(g.walkable(other.x,other.z));
 assert.ok(planExpansion(g,b,'d'));
 g.orderConstruction(b);
 drive(g,u,b);
 assert.equal(b.expansion?.paid,true);
 assert.equal(b.expansion.progress,1);
 assert.equal(g.stockCap(),cap+600);
 assert.equal(g.tribe(0).wood,wood-120);
 const r=decodeGame(encodeGame(g));r.world.heights.fill(4);r.rebuildWalk();
 const rb=r.state.buildings.find(n=>n.id===b.id),ru=r.state.units.find(n=>n.id===u.id),ro=r.state.units.find(n=>n.id===other.id);
 drive(r,ru,rb,2);
 assert.equal(rb.expansion.progress,1,'do not entomb the other resident');
 ro.order='move';ro.tx=rb.x;ro.tz=rb.z+2.5*baseDepth;
 for(let i=0;i<600&&Math.abs(ro.z-rb.z)<rb.expansion.d/2+ro.r+1;i++){r.state.time+=.1;r.navBudget=10;r.steer(ro,.1);}
 assert.ok(Math.abs(ro.z-rb.z)>=rb.expansion.d/2+ro.r);
 drive(r,ru,rb);
 assert.equal(rb.expansion,undefined);
 assert.equal(rb.d,3*baseDepth);
 assert.equal(r.stockCap(),cap+1200);
 assert.equal(r.tribe(0).wood,wood-120);
 console.log('depth expansion',JSON.stringify({paid:wood-r.tribe(0).wood,capacity:r.stockCap(),depth:rb.d,builder:ru.id,other:ro.id}));
});
