import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {mulberry32} from '../src/game/rng.ts';
import {tickVillageDefense} from '../src/game/defense.ts';
import {beginProduction,productionAI,pauseProductionProject,tickProduction,PRODUCTION_RECIPES} from '../src/game/production.ts';
import {foodInventory,readyFoodStock} from '../src/game/pantry.ts';
import {reviewAutomaticFoodProcessing} from '../src/game/cerealProcessing.ts';
import {calendar,reserveSeconds} from '../src/game/settlement.ts';
import {encodeGame,decodeGame,validateGameSnapshotForWrite} from '../src/game/persistence.ts';

// Flat authored terrain and controlled raid casualties: not an owner save or
// an organic raid balance test. Food/worker outcomes use actual executors.
function restoreTerrain(g){
 g.world.heights.fill(4);Object.assign(g.world,{waterHeights:undefined,rivers:[],waterBodies:[],features:[],ecology:undefined});
 for(const u of g.state.units)u.y=4;for(const b of g.state.buildings)b.y=4;
 g.rebuildWalk();g.vision.fill(2);
}
function fixture(){
 const g=new Game();g.reset(42,10,{size:1040,layout:'pangaea'});g.enterIsland();
 Object.assign(g.state,{units:[],buildings:[],campSites:[{team:0,x:0,z:30}],time:1450,autoWorkEnabled:true,fullAutonomy:true,laborPolicy:'balanced',weather:'clear',weatherT:10000,raidT:10000,birthT:10000,visitorTimer:900,scoutTimer:900,conflict:'quiet',nightWork:true});
 for(const key of ['trees','stones','forage','fish','copper','iron','wildlife'])g.state[key]=[];
 for(const t of g.state.tribes)t.thinkT=10000;
 const t=g.tribe(0);Object.assign(t,{wood:500,stone:0,food:1500,foodLots:{fish:1500},items:{},spears:0,bows:0,blades:0,seeds:0});t.survival.waterLiters=500;
 g.state.buildings.push(g.makeBld('townhall',0,30,0));
 const kitchens=Array.from({length:9},(_,i)=>g.makeBld('hearth',12+(i%3)*9,23+Math.floor(i/3)*10,0));g.state.buildings.push(...kitchens);
 for(let i=0;i<8;i++)g.state.buildings.push(g.makeBld('warehouse',-18-(i%2)*12,15+Math.floor(i/2)*12,0));
 const people=Array.from({length:36},(_,i)=>Object.assign(g.spawnUnit('worker',-5+i%6*1.8,34+Math.floor(i/6)*1.8,0),{order:'hold',jobLock:false,maturesAt:0}));
 restoreTerrain(g);assert.equal(calendar(g).phase,3);assert.equal(reserveSeconds(g,0),0);
 const paid=[];
 for(let i=0;i<kitchens.length;i++){
  assert.ok(beginProduction(g,'cookFishBulk',kitchens[i].id,people[i].id));paid.push(g.state.production.projects.at(-1));
 }
 for(let n=0;n<500&&!paid.every(p=>p.phase==='working'&&p.progress>=2);n++){
  g.state.time+=.2;g.navBudget=12;for(let i=0;i<9;i++)if(paid[i].progress<2)productionAI(g,people[i],.2);
  // Park early arrivals while preparing the other paid batches, so none has
  // finished before the attack. The next real step resumes actual work.
  if(paid.some(p=>p.phase==='returning'))break;
 }
 assert.ok(paid.every(p=>p.phase==='working'&&p.progress>=2),JSON.stringify(paid.map(p=>[p.id,p.phase,p.progress,p.blockedReason])));
 assert.ok(pauseProductionProject(g,paid[8].id));
 const manual=people.at(-1);manual.jobLock=true;manual.job='wood';manual.stationOnArrival=true;
 const enemy=g.spawnUnit('spearman',18,36,3);enemy.order='attack';enemy.target=people[0];g.vision.fill(2);
 tickVillageDefense(g);assert.ok(people.slice(0,8).every(u=>u.emergency),'actual local alarm reached cooks');
 // Control the casualties and end the attack, without replacing food or
 // survivors. The normal production tick must retain paid material/work.
 for(const u of people.slice(0,8))u.hp=0;enemy.hp=0;tickProduction(g,0);
 for(const p of paid.slice(0,8)){assert.equal(p.phase,'paused');assert.equal(p.actorId,null);assert.match(p.blockedReason,/Maker lost/);assert.equal(p.pauseCause,'interrupted');}
 // Two historical snapshots: old maker-loss text, and the exact retry text
 // which used to erase the implicit interruption while the alarm was active.
 delete paid[0].pauseCause;delete paid[1].pauseCause;paid[1].blockedReason='Need an available adult to collect the paid batch';
 return {g,ids:paid.map(p=>p.id),manualId:manual.id,progress:paid.map(p=>p.progress)};
}
function step(g,dt=.1){g.state.paused=false;const t=g.state.time;g.step(dt);assert.ok(g.state.time>t);assert.deepEqual(g.simulationErrors,[]);}

test('winter raid aftermath resumes paid kitchens in parallel, preserves manual pauses and reloads with real food receipts',()=>{
 const random=Math.random;Math.random=mulberry32(221226);
 try{
  let {g,ids,manualId,progress}=fixture();const originals=()=>ids.map(id=>g.state.production.projects.find(p=>p.id===id));
  // Take the first ordinary tick to remove casualties, then save before the
  // local alarm has cleared. Authored terrain is re-applied on seed reload.
  step(g);assert.ok(originals().slice(0,8).every(p=>p.pauseCause==='interrupted'));const saved=encodeGame(g),serialized=JSON.stringify(saved);validateGameSnapshotForWrite(saved);g=decodeGame(saved);restoreTerrain(g);assert.equal(JSON.stringify(saved),serialized);
  assert.equal(readyFoodStock(g.tribe(0)).units,0);
  const initialPaid=g.state.production.metrics.foodInputsUsed.fish;
  assert.equal(initialPaid,9*PRODUCTION_RECIPES.cookFishBulk.foodInputs.fish);
  let n=0;while(g.state.units.some(u=>u.team===0&&u.hp>0&&u.emergency)&&n++<150)step(g);
  assert.ok(!g.state.units.some(u=>u.team===0&&u.hp>0&&u.emergency),'raid alarm cleared');
  const clear=g.state.time;
  while(g.state.time<clear+4)step(g);
  const recovered=originals().slice(0,8).filter(p=>p.phase!=='paused'&&p.phase!=='lost');
  console.log(JSON.stringify({afterClear:g.state.time-clear,recovered:recovered.length,initialPaid,paused:originals().filter(p=>p.phase==='paused').length}));
  if(recovered.length!==8)console.log(JSON.stringify({reserve:reserveSeconds(g),batches:originals().map(p=>[p.phase,p.blockedReason,p.pauseCause,p.actorId]),workers:g.state.units.filter(u=>u.team===0&&u.hp>0).map(u=>[u.id,u.type,u.order,u.job,u.jobLock,u.recalled,u.resting,u.shelterId,u.productionProjectId,u.carry,u.workReason,u.emergency,u.stationOnArrival])}));
  assert.equal(recovered.length,8,'all eight surviving paid batches back in work promptly after the alarm, not a one-batch queue');
  assert.equal(new Set(recovered.map(p=>p.actorId)).size,8);assert.ok(recovered.every(p=>p.actorId!==null));
  assert.equal(g.state.production.metrics.foodInputsUsed.fish,initialPaid,'resuming paid work does not buy fish twice');
  assert.equal(originals()[8].phase,'paused');assert.equal(originals()[8].pauseCause,'manual');
  assert.equal(originals()[8].progress,progress[8]);
  const manual=g.state.units.find(u=>u.id===manualId);assert.equal(manual.jobLock,true);assert.equal(manual.productionProjectId,undefined);
  const resumed=encodeGame(g);validateGameSnapshotForWrite(resumed);g=decodeGame(resumed);restoreTerrain(g);
  let first=null;while(g.state.time<clear+75&&!originals().slice(0,8).every(p=>p.phase==='complete')){step(g);if(first===null&&(g.state.production.metrics.edibleFoodProduced||0)>0)first=g.state.time-clear;}
  const originalComplete=originals().slice(0,8).filter(p=>p.phase==='complete');
  assert.equal(originalComplete.length,8,JSON.stringify(originals().map(p=>[p.phase,p.progress,p.blockedReason])));
  assert.ok(first!==null);assert.ok(g.state.production.metrics.edibleFoodProduced>=8*12);assert.equal(g.state.units.filter(u=>u.team===0&&u.hp>0).length,28);
  assert.equal(originals()[8].phase,'paused');assert.equal(originals()[8].progress,progress[8]);
  const metrics=g.state.production.metrics;const fishJobs=g.state.production.projects.filter(p=>p.recipe.startsWith('cookFish'));
  assert.equal(metrics.foodInputsUsed.fish,fishJobs.reduce((n,p)=>n+PRODUCTION_RECIPES[p.recipe].foodInputs.fish,0));
  assert.equal(metrics.foodOutputsProduced.cookedFish,fishJobs.filter(p=>p.phase==='complete').reduce((n,p)=>n+PRODUCTION_RECIPES[p.recipe].food,0));
  assert.doesNotThrow(()=>validateGameSnapshotForWrite(encodeGame(g)));
  console.log(JSON.stringify({survivors:28,firstMealAfterClear:first,allOriginalMealsAfterClear:g.state.time-clear,produced:metrics.edibleFoodProduced,rawRemaining:foodInventory(g.tribe(0)).fish,ready:readyFoodStock(g.tribe(0)).units}));
 }finally{Math.random=random;}
});


test('shared crisis review restores three rival meat batches with real replacement adults and no ingredient refill',()=>{
 const g=new Game();g.reset(345,14,{size:1040,layout:'pangaea'});g.enterIsland();
 Object.assign(g.state,{units:[],buildings:[],campSites:[{team:0,x:-130,z:30}],time:1450,autoWorkEnabled:false,weather:'clear',weatherT:10000,raidT:10000,visitorTimer:900,scoutTimer:900,birthT:10000,conflict:'quiet',nightWork:true});
 for(const k of ['trees','stones','forage','fish','copper','iron','wildlife'])g.state[k]=[];
 for(const t of g.state.tribes)t.thinkT=10000;
 const player=g.spawnUnit('worker',-130,30,0);player.order='hold';g.tribe(0).food=500;g.tribe(0).foodLots={provisions:500};g.tribe(0).survival.waterLiters=100;
 const t=g.tribe(1);Object.assign(t,{wood:100,stone:0,food:0,foodLots:{},items:{rawMeat:3*PRODUCTION_RECIPES.cookMeatBulk.inputs.rawMeat},spears:0,bows:0,blades:0});t.survival.waterLiters=100;
 const hall=g.makeBld('townhall',0,30,1),sites=[12,21,30].map(x=>g.makeBld('hearth',x,35,1));g.state.buildings.push(hall,...sites);
 const villagers=Array.from({length:18},(_,i)=>Object.assign(g.spawnUnit('worker',-3+i%5,35+Math.floor(i/5)*1.5,1),{order:'hold',jobLock:false,maturesAt:0}));restoreTerrain(g);
 const paid=[];for(let i=0;i<sites.length;i++){
  const u=villagers[i],spot=g.interactionSpot(u,hall);assert.ok(spot);u.x=spot.x;u.z=spot.z;assert.ok(beginProduction(g,'cookMeatBulk',sites[i].id,u.id));paid.push(g.state.production.projects.at(-1));
 }
 for(let n=0;n<400&&!paid.every(p=>p.phase==='working'&&p.progress>=2);n++){
  g.state.time+=.2;g.navBudget=8;for(let i=0;i<3;i++)if(paid[i].progress<2)productionAI(g,villagers[i],.2);
 }
 assert.ok(paid.every(p=>p.phase==='working'&&p.progress>=2));
 for(const u of villagers.slice(0,3))u.hp=0;tickProduction(g,0);
 assert.ok(paid.every(p=>p.phase==='paused'&&p.pauseCause==='interrupted'));assert.equal(t.items.rawMeat,0);
 const consumed=g.state.production.metrics.consumed.rawMeat;assert.equal(consumed,3*PRODUCTION_RECIPES.cookMeatBulk.inputs.rawMeat);
 assert.equal(reviewAutomaticFoodProcessing(g,1),true);assert.ok(paid.every(p=>p.actorId!==null&&p.phase==='working'));
 assert.equal(new Set(paid.map(p=>p.actorId)).size,3);const start=g.state.time;
 while(g.state.time<start+75&&!paid.every(p=>p.phase==='complete'))step(g);
 assert.ok(paid.every(p=>p.phase==='complete'),JSON.stringify(paid.map(p=>[p.phase,p.blockedReason])));
 assert.equal(g.state.production.metrics.consumed.rawMeat,3*PRODUCTION_RECIPES.cookMeatBulk.inputs.rawMeat);assert.equal(g.state.production.metrics.edibleFoodProduced,36);
 assert.ok(g.state.units.filter(u=>u.team===1&&u.hp>0).length>=15);
 console.log(JSON.stringify({rival:1,resumed:3,delivered:36,elapsed:g.state.time-start}));
 assert.doesNotThrow(()=>validateGameSnapshotForWrite(encodeGame(g)));
});
