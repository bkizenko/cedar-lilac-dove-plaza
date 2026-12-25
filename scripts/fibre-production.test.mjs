import{writeFileSync}from'node:fs';
import test from'node:test';import assert from'node:assert/strict';import{Game}from'../src/game/sim.ts';import{surveyFibre,fibreReport,beginFibreGather,fibreGatherIssue,returnFibreLoad,equipBasket,tickFibre,FIBRE_RULES}from'../src/game/fibre.ts';import{beginProduction,productionIssue,pauseProductionProject,resumeProduction,PRODUCTION_RECIPES}from'../src/game/production.ts';import{carryingCapacity}from'../src/game/haulage.ts';import{workRuntime}from'../src/game/workRuntime.ts';import{reserveTreeWorker}from'../src/game/workAllocation.ts';import{encodeGame,decodeGame,validateGameSnapshotForWrite}from'../src/game/persistence.ts';import{campAnchor}from'../src/game/campAnchor.ts';import{measureVillageWorkload}from'../src/game/villageWorkload.ts';
function fixture(){const g=new Game();g.reset(1,14,{size:1040,layout:'pangaea'});g.enterIsland();g.state.autoWorkEnabled=false;g.state.weather='clear';g.state.weatherT=10000;g.state.raidT=10000;g.state.visitorTimer=900;for(const t of g.state.tribes)t.thinkT=10000;Object.assign(g.tribe(0),{wood:120,stone:70,food:1000,foodLots:{provisions:1000},items:{}});g.tribe(0).survival.waterLiters=1000;for(const u of g.state.units.filter(u=>u.team===0)){u.order='hold';u.jobLock=true;}return{g,u:g.state.units.find(u=>u.team===0)};}
function drive(g,seconds,until=()=>false){const end=g.state.time+seconds;while(g.state.time<end&&!until()){g.state.paused=false;g.step(.2);}assert.deepEqual(g.simulationErrors,[]);}
function site(g,type){const home=campAnchor(g,0);for(let radius=10;radius<=40;radius+=5)for(let i=0;i<24;i++){const x=home.x+Math.cos(i*Math.PI/12)*radius,z=home.z+Math.sin(i*Math.PI/12)*radius;if(g.placementIssue(type,x,z))continue;assert.equal(g.placeBuilding(type,x,z),true,g.state.banner);const b=g.state.buildings.at(-1),u=g.state.units.find(u=>u.team===0&&!u.fibreWork&&!u.productionProjectId);g.clearSelect();g.selectEntity(u);g.orderConstruction(b);drive(g,150,()=>g.finished(b));assert.ok(g.finished(b));g.clearSelect();return b;}throw Error('No natural legal site for '+type);}
function harvest(g,u,p){assert.equal(beginFibreGather(g,u.id,p.id),true,fibreGatherIssue(g,u.id,p.id));drive(g,180,()=>!u.fibreWork);assert.equal(u.fibreWork,undefined,u.workReason);}
function batch(g,key,b){assert.equal(beginProduction(g,key,b.id),true,productionIssue(g,key,b.id));const p=g.state.production.projects.at(-1);drive(g,220,()=>p.phase==='complete'||p.phase==='lost');assert.equal(p.phase,'complete',JSON.stringify(p));drive(g,30,()=>(g.state.buildingStores?.stores??[]).every(st=>!Object.keys(st.outputs).length));return p;} // package 2.1: a carrier review hauls finished goods to the store
test('natural observed living-tree fibre becomes actual paid cordage and an owned useful basket, with finite timber tradeoff and save provenance',()=>{let{g,u}=fixture();const untouched=JSON.stringify(g.state);assert.equal(fibreReport(g).patches.length,0);assert.equal(JSON.stringify(g.state),untouched);assert.equal(surveyFibre(g,u.id),true,g.state.banner);let p=g.state.fibre.patches.find(p=>p.remaining>=8);assert.ok(p);const tree=g.state.trees.find(t=>t.id===p.treeId),woodPotential=tree.amount;harvest(g,u,p);harvest(g,u,p);assert.equal(g.tribe(0).items.plantFibre,8);assert.equal(tree.amount,woodPotential-2);assert.equal(g.state.fibre.metrics.standingWoodConsumed,2);assert.ok(Math.abs(p.remaining-(p.initial+p.grown-p.harvested))<1e-7);const w=site(g,'fibreWorkshop');const cord=batch(g,'twistCordage',w);assert.equal(g.tribe(0).items.cordage,4);assert.equal(g.tribe(0).items.plantFibre,4);const woven=batch(g,'weaveBasket',w);assert.equal(g.tribe(0).items.plantFibre,0);assert.equal(g.tribe(0).items.cordage,2);assert.equal(g.tribe(0).items.basket,1);u=g.state.units.find(a=>a.id===woven.practiceWorkers[0].id);assert.equal(equipBasket(g,u.id),true,g.state.banner);assert.equal(g.tribe(0).items.basket,0);assert.equal(u.basket.origin.site,w.id);assert.equal(carryingCapacity(u,'food'),60);assert.equal(carryingCapacity(u,'wood'),28);const id=u.id;g=decodeGame(encodeGame(g));u=g.state.units.find(a=>a.id===id);assert.equal(u.basket.condition,1);assert.match(u.basket.origin.style,/Village 1/);p=g.state.fibre.patches.find(p=>p.remaining>=8);assert.ok(p);const before=g.state.fibre.metrics.delivered;harvest(g,u,p);assert.equal(g.state.fibre.metrics.delivered-before,8);assert.equal(g.tribe(0).items.plantFibre,8);assert.ok(Math.abs(u.basket.condition-23/24)<1e-8);assert.equal(g.state.fibre.metrics.harvested,g.state.fibre.metrics.delivered);assert.equal(g.state.production.metrics.consumed.plantFibre,8);assert.equal(cord.recipe,'twistCordage');assert.doesNotThrow(()=>decodeGame(encodeGame(g)));if(process.env.FIBRE_QA_FIXTURE){const save=encodeGame(g);writeFileSync(process.env.FIBRE_QA_FIXTURE,JSON.stringify(save));writeFileSync(process.env.FIBRE_QA_FIXTURE.replace('.json','-view.json'),JSON.stringify({purpose:'Natural physical fibre-chain desktop review; no campaign survival credit',initialTestEndowment:{logs:120,stone:70,provisions:1000,waterLiters:1000},noFibreCordageBasketGrants:true,noTerrainOrActorOverrides:true,seed:1,worldgenVersion:14,layout:'pangaea',worldOptions:g.state.worldOptions,camera:{x:w.x,y:g.height(w.x,w.z),z:w.z,distance:60},home:campAnchor(g,0),workshop:{id:w.id,x:w.x,z:w.z},basketOwner:{id:u.id,x:u.x,z:u.z,basket:u.basket},fibre:fibreReport(g),production:g.state.production.metrics},null,2));}});
test('loaded harvesting ownership and a mid-trip save preserve one real load; returning releases the source and delivery does not duplicate it',()=>{let{g,u}=fixture();surveyFibre(g,u.id);let p=g.state.fibre.patches.find(p=>p.remaining>=4);assert.equal(beginFibreGather(g,u.id,p.id),true);const other=g.state.units.find(a=>a.team===0&&a.id!==u.id);assert.match(fibreGatherIssue(g,other.id,p.id),/reserved|available cutters/);assert.equal(workRuntime(g).activeJob(u.id).kind,'gather:fibre');drive(g,90,()=>u.fibreWork?.phase==='returning');assert.equal(u.itemCargo.plantFibre,4);assert.equal(workRuntime(g).reservations.used(`tree:${p.treeId}:slots`),0);g.clearSelect();g.selectEntity(u);g.issueMove(u.x+3,u.z+2);assert.equal(u.fibreWork.paused,true);const id=u.id,source=p.id,harvested=g.state.fibre.metrics.harvested;g=decodeGame(encodeGame(g));u=g.state.units.find(a=>a.id===id);p=g.state.fibre.patches.find(p=>p.id===source);assert.equal(workRuntime(g).activeJob(id).kind,'gather:fibre');assert.equal(returnFibreLoad(g,id),true);drive(g,150,()=>!u.fibreWork);assert.equal(g.tribe(0).items.plantFibre,4);assert.equal(g.state.fibre.metrics.harvested,harvested);assert.equal(g.state.fibre.metrics.delivered,4);assert.equal(workRuntime(g).activeJob(id),undefined);assert.doesNotThrow(()=>decodeGame(encodeGame(g)));});
test('sources have finite seasonal budgets, winter has zero regrowth, and felled vegetation cannot produce free fibre',()=>{const{g,u}=fixture();surveyFibre(g,u.id);const p=g.state.fibre.patches[0],tree=g.state.trees.find(t=>t.id===p.treeId);harvest(g,u,p);const remaining=p.remaining,reportBefore=JSON.stringify(g.state);fibreReport(g);assert.equal(JSON.stringify(g.state),reportBefore);g.state.time=1261;p.lastTime=1261;p.year=0;const grown=p.grown;g.state.time=1600;tickFibre(g);assert.equal(p.grown,grown);assert.equal(p.remaining,remaining);g.state.time=1801;tickFibre(g);const spring=p.grown;g.state.time=1900;tickFibre(g);assert.ok(p.grown>spring);assert.ok(p.grownThisYear<=16);assert.ok(p.remaining<=p.capacity);tree.amount=0;const cut=p.grown;g.state.time=2100;tickFibre(g);assert.equal(p.grown,cut);assert.match(fibreGatherIssue(g,u.id,p.id),/felled|exhausted/);assert.equal(beginFibreGather(g,u.id,p.id),false);assert.doesNotThrow(()=>decodeGame(encodeGame(g)));});
test('actual owned basket terminal wear and death lose equipment without inventory refund or stacked transport bonuses',()=>{const{g,u}=fixture();g.tribe(0).items={basket:1};const home=campAnchor(g,0);g.clearSelect();g.selectEntity(u);g.issueMove(home.x,home.z);drive(g,30,()=>u.order!=='move');assert.equal(equipBasket(g,u.id),true,g.state.banner);u.basket.condition=1/24;assert.equal(carryingCapacity(u,'food'),60);u.haulage='sled';assert.equal(carryingCapacity(u,'food'),80);u.haulage=undefined;assert.equal(surveyFibre(g,u.id),true);const p=g.state.fibre.patches.find(p=>p.remaining>=8);assert.ok(p);harvest(g,u,p);assert.equal(u.basket,undefined);assert.equal(g.state.fibre.metrics.basketsWornOut,1);assert.equal(g.tribe(0).items.basket,0);assert.equal(carryingCapacity(u,'food'),40);g.tribe(0).items.basket=1;assert.equal(equipBasket(g,u.id),true);u.hp=0;drive(g,.2);assert.equal(u.basket,undefined);assert.equal(g.state.fibre.metrics.basketsLost,1);assert.equal(g.tribe(0).items.basket,0);});
test('manual hearth fallback is paid, slower and resumable; real fibre work is represented once in read-only workload',()=>{let{g,u}=fixture();const h=site(g,'hearth');g.tribe(0).items={plantFibre:8};assert.equal(beginProduction(g,'twistCordageHand',h.id),true,productionIssue(g,'twistCordageHand',h.id));let p=g.state.production.projects.at(-1);drive(g,70,()=>p.phase==='working'&&p.progress>3);assert.equal(pauseProductionProject(g,p.id),true);const id=p.id,paid=g.state.production.metrics.consumed.plantFibre;g=decodeGame(encodeGame(g));p=g.state.production.projects.find(p=>p.id===id);assert.equal(resumeProduction(g,id),true);drive(g,200,()=>p.phase==='complete');assert.equal(p.phase,'complete');assert.equal(g.state.production.metrics.consumed.plantFibre,paid);drive(g,30,()=>(g.state.buildingStores?.stores??[]).every(st=>!Object.keys(st.outputs).length));batch(g,'weaveBasketHand',g.state.buildings.find(b=>b.id===h.id));assert.equal(g.tribe(0).items.basket,1);assert.equal(PRODUCTION_RECIPES.twistCordageHand.workSeconds,90);assert.equal(PRODUCTION_RECIPES.twistCordage.workSeconds,30);u=g.state.units.find(u=>u.team===0&&!u.productionProjectId);surveyFibre(g,u.id);const source=g.state.fibre.patches.find(p=>p.remaining>=4);assert.equal(beginFibreGather(g,u.id,source.id),true);const before=JSON.stringify(g.state),work=measureVillageWorkload(g);assert.equal(work.tasks.filter(t=>t.id===`fibre:${u.id}`).length,1);assert.equal(work.people.find(p=>p.id===u.id).freeNow,false);assert.equal(JSON.stringify(g.state),before);assert.doesNotThrow(()=>decodeGame(encodeGame(g)));});
test('strict fibre saves reject fabricated source position, negative yield, oversized loads, impossible basket condition and duplicate stock provenance',()=>{const{g,u}=fixture();surveyFibre(g,u.id);const original=encodeGame(g);for(const mutate of [s=>{s.fibre.patches[0].x+=10;},s=>{s.fibre.patches[0].remaining=-1;},s=>{s.fibre.metrics.harvested=100;},s=>{s.units.find(a=>a.id===u.id).basket={version:1,condition:2};},s=>{s.tribes[0].basketOrigins=[{origin:{version:1,team:0,site:1,style:'test'},count:2}];}]){const raw=JSON.parse(JSON.stringify(original));mutate(raw.state);assert.throws(()=>decodeGame(raw));}assert.equal(g.tribe(0).items.plantFibre,undefined);});

test('a fibre carrier dying inside the actual survival tick accounts for load/equipment before body cleanup and saves strictly',()=>{const{g,u}=fixture();surveyFibre(g,u.id);const source=g.state.fibre.patches.find(p=>p.remaining>=4);assert.equal(beginFibreGather(g,u.id,source.id),true);drive(g,100,()=>u.fibreWork?.phase==='returning');assert.equal(u.itemCargo.plantFibre,4);g.clearSelect();g.selectEntity(u);g.issueMove(u.x+8,u.z+8);g.tribe(0).survival.waterLiters=0;u.hp=.000001;u.thirstSeconds=181;u.basket={version:1,condition:.5};const id=u.id;drive(g,.2);assert.ok(u.hp<=0);assert.equal(g.state.units.some(a=>a.id===id),false);assert.equal(g.state.fibre.metrics.lost,4);assert.equal(g.state.fibre.metrics.basketsLost,1);assert.equal(g.state.fibre.metrics.delivered,0);assert.equal(workRuntime(g).activeJob(id),undefined);assert.doesNotThrow(()=>decodeGame(encodeGame(g)));});


test('an older save without the fibre ledger returns the exact load without recreating or refunding a source',()=>{
 let {g,u}=fixture();
 assert.equal(surveyFibre(g,u.id),true);
 const patch=g.state.fibre.patches.find(p=>p.remaining>=4);
 const tree=g.state.trees.find(t=>t.id===patch.treeId);
 const originalWood=tree.amount;
 assert.equal(beginFibreGather(g,u.id,patch.id),true);
 drive(g,100,()=>u.fibreWork?.phase==='returning');
 assert.equal(tree.amount,originalWood-1);
 assert.equal(u.itemCargo.plantFibre,4);
 u.basket={version:1,condition:.5};
 const id=u.id,snapshot=encodeGame(g),raw=structuredClone(snapshot);
 delete raw.state.fibre;
 assert.throws(()=>validateGameSnapshotForWrite(raw),/validFibreState/);
 g=decodeGame(raw);
 u=g.state.units.find(a=>a.id===id);
 assert.equal(u.fibreWork,undefined);
 assert.equal(u.itemCargo.plantFibre,4);
 assert.equal(u.basket.condition,.5);
 assert.equal(u.order,'return');
 assert.equal(g.state.trees.find(t=>t.id===tree.id).amount,originalWood-1);
 assert.equal(raw.state.units.find(a=>a.id===id).fibreWork.patchId,patch.id);
 validateGameSnapshotForWrite(encodeGame(g));
 drive(g,100,()=>!u.itemCargo?.plantFibre);
 assert.equal(g.tribe(0).items.plantFibre,4);
 assert.equal(g.state.fibre?.patches.length??0,0);
 validateGameSnapshotForWrite(encodeGame(g));
});

test('missing fibre history preserves an explicit Move and malformed present history remains rejected',()=>{
 const {g,u}=fixture();
 assert.equal(surveyFibre(g,u.id),true);
 const patch=g.state.fibre.patches.find(p=>p.remaining>=4);
 assert.equal(beginFibreGather(g,u.id,patch.id),true);
 drive(g,100,()=>u.fibreWork?.phase==='returning');
 g.clearSelect();g.selectEntity(u);g.issueMove(u.x+3,u.z+2);
 assert.equal(u.order,'move');assert.equal(u.fibreWork?.paused,true);
 const raw=encodeGame(g);
 const corrupt=structuredClone(raw);corrupt.state.fibre.patches[0].remaining=-1;
 assert.throws(()=>decodeGame(corrupt),/validFibreState/);
 delete raw.state.fibre;
 const restored=decodeGame(raw),worker=restored.state.units.find(a=>a.id===u.id);
 assert.equal(worker.order,'move');
 assert.equal(worker.tx,u.tx);assert.equal(worker.tz,u.tz);
 assert.equal(worker.itemCargo.plantFibre,4);
 validateGameSnapshotForWrite(encodeGame(restored));
});

test('an empty orphan fibre job releases its internal Hold without opening a source',()=>{
 const {g,u}=fixture();
 assert.equal(surveyFibre(g,u.id),true);
 const patch=g.state.fibre.patches.find(p=>p.remaining>=4);
 assert.equal(beginFibreGather(g,u.id,patch.id),true);
 assert.equal(u.order,'hold');assert.equal(u.fibreWork.loaded,0);
 const raw=encodeGame(g);
 delete raw.state.fibre;
 const bad=structuredClone(raw);
 bad.state.units.find(a=>a.id===u.id).fibreWork.loaded=4;
 assert.throws(()=>decodeGame(bad),/validFibreState/);
 const restored=decodeGame(raw),worker=restored.state.units.find(a=>a.id===u.id);
 assert.equal(worker.order,'idle');assert.equal(worker.fibreWork,undefined);
 assert.equal(worker.itemCargo,undefined);assert.equal(restored.state.fibre,undefined);
 validateGameSnapshotForWrite(encodeGame(restored));
});
