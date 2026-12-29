import test from 'node:test';
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {Game} from '../src/game/sim.ts';
import {encodeGame,decodeGame,validateGameSnapshotForWrite} from '../src/game/persistence.ts';
import {serializeStoredSave} from '../src/game/storageCodec.ts';
import {beginProduction,pauseProductionProject,productionIssue,resumeProduction} from '../src/game/production.ts';
import {seededRandom} from './year100-witness.mjs';
import {initializeSurvival,waterDropFor} from '../src/game/survivalNeeds.ts';
import {supplyApproach,supplyDrops} from '../src/game/campAnchor.ts';
import {DEFENSE_RULES} from '../src/game/defense.ts';
import {HORN_RULES} from '../src/game/horn.ts';
import {prepareOwnedHandover} from '../src/game/communityHandover.ts';
// A temporary rout can end with another attack. Require a real withdrawal order.
const withdrawing=e=>e.hp<=0||e.seaRaid?.phase==='retreat'&&e.order!=='attack'&&e.order!=='attackmove';
const startingRaiderHealth=12;

function startRaid(g,u,beforeHorn){
 const attack=g.findDryFoundation('hut',u.x+13,u.z,22,(x,z)=>g.walkable(x,z)&&Math.hypot(x-u.x,z-u.z)>9&&g.workBoard.connected(g,u.x,u.z,x,z));
 assert.ok(attack);
 const retreat=g.findDryFoundation('hut',attack.x+46,attack.z,25,(x,z)=>g.walkable(x,z)&&Math.hypot(x-u.x,z-u.z)>30&&g.workBoard.connected(g,attack.x,attack.z,x,z));
 assert.ok(retreat);
 const enemy=g.spawnUnit('spearman',attack.x,attack.z,3);
 Object.assign(enemy,{hp:startingRaiderHealth,maxHp:startingRaiderHealth,order:'attack',target:u,
  seaRaid:{x:retreat.x,z:retreat.z,goalX:u.x,goalZ:u.z,phase:'raid',thinkAt:g.state.time+15,departAt:g.state.time+180}});
 g.updateVision();
 beforeHorn?.(enemy);
 g.soundDefenseHorn();
 return enemy;
}

function drive(g,u,p,seconds,done){
 const end=g.state.time+seconds;
 while(g.state.time<end&&!done()){
   g.step(.1);
   assert.deepEqual(g.simulationErrors,[]);
   assert.ok(!g.state.paused&&!g.state.ended);
 }
 assert.ok(done(),JSON.stringify({time:g.state.time,p,at:[u.x,u.z],reason:u.workReason,emergency:u.emergency,militia:u.militia}));
}

function workshop(t,phase,{manual=false,recipe='twistCordageHand',raidDamage}={}){
 const random=Math.random;
 Math.random=seededRandom(7097).next;
 t.after(()=>{Math.random=random;});
 const g=new Game();
 g.reset(345,21,{flowFieldVersion:1});g.enterIsland();
 Object.assign(g.state,{autoWorkEnabled:false,conflict:'quiet',weather:'clear',weatherT:10000,visitorTimer:900,raidT:10000,birthT:10000,paused:false});
 g.calamityT=10000;
 for(const tr of g.state.tribes)tr.thinkT=10000;
 const home=g.campOf(0),u=g.state.units.find(a=>a.team===0&&a.type==='worker');
 g.state.units=g.state.units.filter(a=>a.team!==0||a===u);
 g.interruptMission(u);u.order='hold';
 Object.assign(g.tribe(0),{spears:1,bows:0,blades:0,food:500,foodLots:{provisions:500},items:{plantFibre:4}});
 const spot=g.findDryFoundation('hearth',home.x+14,home.z,30,(x,z)=>g.placementValid('hearth',x,z));
 assert.ok(spot);
 const hearth=g.makeBld('hearth',spot.x,spot.z,0);
 g.state.buildings.push(hearth);g.rebuildWalk();
 if(recipe==='cookMeat'){
  g.tribe(0).items.rawMeat=4;
  g.tribe(0).wood=20;
 }
 const args=[g,recipe,hearth.id,u.id];
 assert.ok(beginProduction(...args),productionIssue(...args));
 const p=g.state.production.projects.at(-1);
 drive(g,u,p,170,()=>p.phase===phase&&(phase!=='working'||p.progress>0));
 const progress=p.progress;
 if(manual)assert.ok(pauseProductionProject(g,p.id));
 g.soundDefenseHorn();
 drive(g,u,p,35,()=>u.militia);
 assert.equal(g.tribe(0).spears,0);
 const enemy=startRaid(g,u);
 assert.ok(!withdrawing(enemy));
 raidDamage?.(g,u,hearth,enemy);
 drive(g,u,p,75,()=>withdrawing(enemy)&&!u.emergency);
 assert.ok(enemy.hp<startingRaiderHealth,'the raider must take an actual hit before the fixture counts withdrawal');
 assert.equal(p.progress,progress);
 return {g,u,p};
}

for(const phase of ['carrying','working','returning'])test('after combat the same maker finishes a paid batch interrupted while '+phase,t=>{
 let {g,u,p}=workshop(t,phase);
 assert.equal(p.phase,phase);
 assert.equal(p.actorId,u.id);
 if(phase==='working'){
   assert.ok(u.demobilizing);
   const checkpoint=encodeGame(g);
   validateGameSnapshotForWrite(checkpoint);
   g=decodeGame(checkpoint);
   u=g.state.units.find(a=>a.id===u.id);
   p=g.state.production.projects.find(a=>a.id===p.id);
   assert.ok(u.demobilizing);
   g.state.paused=false;
 }
 const progress=p.progress;
 drive(g,u,p,50,()=>{
   if(!u.militia)return true;
   assert.equal(p.phase,phase);
   assert.equal(p.progress,progress);
   assert.equal(g.tribe(0).spears,0);
   return false;
 });
 assert.equal(g.tribe(0).spears,1);
 drive(g,u,p,180,()=>p.phase==='complete');
 assert.equal(g.tribe(0).items.plantFibre??0,0);
 const buffered=(g.state.buildingStores?.stores??[]).reduce((n,s)=>n+(s.outputs.cordage||0),0);
 assert.equal((g.tribe(0).items.cordage||0)+buffered,4);
 assert.equal(g.state.production.projects.length,1);
});

test('a manual stop during the return still pauses the batch',t=>{
 const {g,u,p}=workshop(t,'working');
 assert.ok(u.demobilizing);
 assert.ok(pauseProductionProject(g,p.id));
 drive(g,u,p,50,()=>!u.militia);
 assert.equal(p.phase,'paused');
 assert.equal(p.pauseCause,'manual');
});

test('a batch paused by the player before the alarm stays paused',t=>{
 const {g,u,p}=workshop(t,'carrying',{manual:true});
 drive(g,u,p,50,()=>!u.militia);
 assert.equal(p.phase,'paused');
 assert.equal(p.pauseCause,'manual');
 assert.equal(p.actorId,u.id);
 assert.equal(g.tribe(0).spears,1);
});

test('a second alarm interrupts the same hot meal until the defender returns the spear and delivers after Continue',t=>{
 let {g,u,p}=workshop(t,'returning',{recipe:'cookMeat'});
 const actorId=u.id,batchId=p.id,progress=p.progress;
 assert.ok(u.demobilizing&&u.militia);
 assert.equal(g.tribe(0).spears,0);
 const home=g.campOf(0),distance=Math.hypot(home.x-u.x,home.z-u.z);
 assert.ok(distance>DEFENSE_RULES.localMobilizationMetres&&distance<HORN_RULES.farthestLocal);
 const enemy=startRaid(g,u,attacker=>{
  assert.ok(g.visibleAt(attacker.x,attacker.z));
  assert.ok(g.workBoard.connected(g,u.x,u.z,attacker.x,attacker.z));
  assert.ok(Math.hypot(attacker.x-u.x,attacker.z-u.z)<35);
  const beforeHorn=encodeGame(g);
  validateGameSnapshotForWrite(beforeHorn);
  for(const control of ['fog','untargeted']){
   const world=decodeGame(beforeHorn);
   const cook=world.state.units.find(person=>person.id===actorId);
   const intruder=world.state.units.find(person=>person.id===attacker.id);
   assert.ok(cook.demobilizing);
   if(control==='fog'){
    world.vision.fill(0);
    assert.equal(world.visibleAt(intruder.x,intruder.z),false);
   }else{
    intruder.order='hold';
    intruder.target=null;
    assert.ok(world.visibleAt(intruder.x,intruder.z));
   }
   world.soundDefenseHorn();
   assert.equal(cook.emergency,undefined,control);
   assert.equal(world.tribe(0).spears,0);
  }
 });
 assert.equal(u.target,enemy);
 assert.ok(u.emergency);
 const enemyId=enemy.id;
 const checkpoint=encodeGame(g);
 validateGameSnapshotForWrite(checkpoint);
 if(process.env.HW_RENEWED_COOK_FIXTURE)writeFileSync(process.env.HW_RENEWED_COOK_FIXTURE,JSON.stringify({
  payload:serializeStoredSave(checkpoint),actorId,batchId,enemyId,time:g.state.time,
 }));
 g=decodeGame(checkpoint);
 g.state.paused=false;
 u=g.state.units.find(person=>person.id===actorId);
 p=g.state.production.projects.find(project=>project.id===batchId);
 const raider=g.state.units.find(person=>person.id===enemyId);
 assert.equal(raider.hp,startingRaiderHealth);
 assert.equal(raider.seaRaid.phase,'raid');
 assert.ok(u.emergency&&u.militia);
 const hotMeals=[];
 g.onProductionDelivery=receipt=>hotMeals.push(receipt);
 drive(g,u,p,75,()=>withdrawing(raider)&&!u.emergency);
 assert.ok(raider.hp<startingRaiderHealth);
 assert.ok(u.demobilizing&&u.militia,JSON.stringify({
  time:g.state.time,demobilizing:u.demobilizing,militia:u.militia,reserve:u.reserve,
  spears:g.tribe(0).spears,phase:p.phase,reason:u.workReason,
 }));
 assert.equal(p.progress,progress);
 assert.equal(p.actorId,u.id);
 assert.equal(g.tribe(0).spears,0);
 assert.deepEqual(hotMeals,[]);
 drive(g,u,p,50,()=>!u.militia);
 assert.equal(u.reserve,undefined);
 assert.equal(g.tribe(0).spears,1);
 drive(g,u,p,50,()=>p.phase==='complete');
 assert.deepEqual(hotMeals.map(r=>[r.projectId,r.carrierId,r.readyFood.meat]),[[batchId,actorId,4]]);
 assert.equal(g.state.production.metrics.logsUsed,1);
 assert.equal(g.state.production.metrics.consumed.rawMeat,4);
 assert.equal(g.state.production.metrics.foodOutputsProduced.meat,4);
 assert.equal(g.tribe(0).spears,1);
 validateGameSnapshotForWrite(encodeGame(g));
 console.log(JSON.stringify({actorId,batchId,raider:enemyId,raidPhase:raider.seaRaid?.phase,readyMeat:4,deliveredAt:p.finished,spears:1}));
});

for(const outcome of ['another hearth','spoilage','manual resume'])test(`a defender keeps paid kitchen inputs when the original hearth falls: ${outcome}`,t=>{
 const backup=outcome!=='spoilage',manual=outcome==='manual resume';
 let replacementId;
 let {g,u,p}=workshop(t,'carrying',{recipe:'cookMeat',manual,raidDamage(world,maker,hearth,raider){
  assert.equal(world.state.production.projects.at(-1).progress,0);
  if(backup){
   const site=world.findDryFoundation('hearth',hearth.x-13,hearth.z+9,30,
    (x,z)=>world.placementValid('hearth',x,z)&&world.workBoard.connected(world,maker.x,maker.z,x,z));
   assert.ok(site,'a second kitchen on the same reachable bank');
   const replacement=world.makeBld('hearth',site.x,site.z,0);
   world.state.buildings.push(replacement);
   replacementId=replacement.id;
  }
  hearth.hp=1; // Start from a damaged hearth and exercise the real raid damage and loss path.
  world.dealDamage(raider,hearth);
  assert.equal(hearth.hp,0);
 }});
 const actorId=u.id,batchId=p.id,original=p.workplace;
 assert.ok(u.demobilizing&&u.militia);
 assert.equal(g.tribe(0).spears,0);
 const save=()=>{
  const raw=JSON.parse(JSON.stringify(encodeGame(g)));
  validateGameSnapshotForWrite(raw);
  return raw;
 };
 const load=raw=>{
  g=decodeGame(raw);
  g.state.paused=false;
  u=g.state.units.find(person=>person.id===actorId);
  p=g.state.production.projects.find(project=>project.id===batchId);
 };
 const checkpoint=save();
 if(outcome==='another hearth'&&process.env.HW_LOST_HEARTH_FIXTURE)writeFileSync(process.env.HW_LOST_HEARTH_FIXTURE,JSON.stringify({
  payload:serializeStoredSave(checkpoint),actorId,batchId,original,replacementId,time:g.state.time,
 }));
 load(checkpoint);
 assert.ok(u.demobilizing&&u.militia);
 assert.equal(p.actorId,actorId);
 assert.equal(p.workplace,original);
 assert.equal(p.progress,0);
 const meals=[];
 g.onProductionDelivery=receipt=>meals.push(receipt);
 drive(g,u,p,50,()=>!u.militia);
 assert.equal(g.tribe(0).spears,1);
 assert.equal(p.actorId,actorId);
 assert.equal(u.productionProjectId,batchId);
 assert.deepEqual(meals,[]);
 if(backup){
  const site=g.state.buildings.find(b=>b.id===replacementId);
  assert.ok(g.finished(site)&&g.interactionSpot(u,site));
  if(manual){
   const waitUntil=g.state.time+12;
   drive(g,u,p,15,()=>g.state.time>=waitUntil);
   assert.equal(p.phase,'paused');
   assert.equal(p.pauseCause,'manual');
   assert.equal(p.workplace,original);
   assert.deepEqual(meals,[]);
   assert.equal(resumeProduction(g,batchId,actorId),true,p.blockedReason);
  }
  drive(g,u,p,65,()=>p.phase==='working');
  assert.equal(p.workplace,replacementId);
  assert.ok(g.buildingWorkReached(u,site),'the cook actually reached the alternate hearth');
  load(save());
  g.onProductionDelivery=receipt=>meals.push(receipt);
  assert.equal(p.actorId,actorId);
  assert.equal(p.workplace,replacementId);
  drive(g,u,p,55,()=>p.phase==='complete');
  assert.deepEqual(meals.map(r=>[r.projectId,r.carrierId,r.readyFood.meat]),[[batchId,actorId,4]]);
  assert.equal(g.state.production.metrics.lost.rawMeat??0,0);
  console.log('lost hearth delivery',JSON.stringify({actorId,batchId,original,replacementId,at:p.finished,meat:4,spears:1}));
 }else{
  const beforeSpoilage=p.started+230;
  drive(g,u,p,235,()=>g.state.time>=beforeSpoilage);
  assert.equal(p.phase,'stored');
  assert.equal(p.resumePhase,'carrying');
  assert.equal(p.actorId,null);
  assert.equal(u.productionProjectId,undefined);
  assert.equal(p.workplace,original);
  assert.ok(p.cacheAnchor,'the original paid load is parked at a physical cache');
  assert.equal(g.state.production.metrics.lost.rawMeat??0,0);
  load(save());
  g.onProductionDelivery=receipt=>meals.push(receipt);
  drive(g,u,p,20,()=>p.phase==='lost');
  assert.match(p.blockedReason,/spoiled/);
  assert.deepEqual(meals,[]);
  assert.equal(g.state.production.metrics.lost.rawMeat,4);
 }
 load(save());
 assert.equal(u.productionProjectId,undefined);
 assert.equal(g.tribe(0).spears,1);
 assert.equal(g.state.production.metrics.logsUsed,1);
 assert.equal(g.state.production.metrics.consumed.rawMeat,4);
 assert.equal(g.state.production.metrics.foodOutputsProduced?.meat??0,backup?4:0);
 assert.equal(g.state.production.projects.length,1);
});

function returningWorkshop(t,dropType='barracks'){
 let {g,u,p}=workshop(t,'returning');
 assert.ok(u.militia&&u.demobilizing);
 assert.equal(g.tribe(0).items.plantFibre,0);
 const batchId=p.id,actorId=u.id;
 const foundry=g.state.buildings.find(b=>b.id===p.workplace);
 // Stage the lost settlement on an authored dry bank, with the last hall
 // on the other side of a channel and a reachable weapon and water drop.
 function bank(world){
  world.height=x=>x < -20 && x > -42 ? -6 : 4;
  world.world.rivers=[];world.world.features=[];world.rebuildWalk();
 }
 bank(g);
 const weaponDrop=g.makeBld(dropType,25,36,0),lastHall=g.makeBld('townhall',-70,36,0);
 Object.assign(foundry,{x:-65,z:51,y:4});
 g.state.buildings=[foundry,weaponDrop,lastHall];g.state.units=[u];
 g.state.campSites=[{team:0,x:-70,z:36}];
 Object.assign(u,{x:0,z:36,y:4,shelterId:undefined});
 g.rebuildWalk();
 initializeSurvival(g);g.tribe(0).survival.waterLiters=100;
 u.waterWork={sourceX:-30,sourceZ:30,bankX:-18,bankZ:30,phase:'returning',progressSeconds:0,liters:5,paused:true};
 const load=()=>{
  const checkpoint=encodeGame(g);validateGameSnapshotForWrite(checkpoint);
  g=decodeGame(checkpoint);g.state.paused=false;bank(g);
  u=g.state.units.find(person=>person.id===actorId);
  p=g.state.production.projects.find(project=>project.id===batchId);
  return {g,u,p};
 };
 load(); // The authored channel is reapplied to the disposable map after Continue.
 const reachable=supplyDrops(g,0).filter(drop=>supplyApproach(g,u,drop));
 assert.deepEqual(reachable.map(drop=>drop.id),dropType==='warehouse'?[weaponDrop.id]:[]);
 assert.equal(waterDropFor(g,u)?.drop.id,weaponDrop.id);
 drive(g,u,p,35,()=>!u.militia);
 assert.equal(g.tribe(0).survival.waterDeliveredLiters,5);
 assert.equal(g.tribe(0).spears,1);
 assert.equal(u.waterWork,undefined);
 assert.equal(p.phase,'returning');
 assert.equal(p.actorId,u.id);
 return {g,u,p,load,weaponDropId:weaponDrop.id};
}

test('a barracks receives water and a borrowed spear but the same maker still carries the paid output to a real store',t=>{
 let {g,u,p,load}=returningWorkshop(t);
 const {id:actorId}=u,{id:batchId}=p;
 const standDownAt=g.state.time;
 ({g,u,p}=load()); // The finished goods must retain custody even when saved after stand-down.
 const heldUntil=g.state.time+17;
 drive(g,u,p,20,()=>g.state.time>=heldUntil);
 const credit=()=> (g.tribe(0).items.cordage||0)+(g.state.buildingStores?.stores??[]).reduce((n,store)=>n+(store.outputs.cordage||0),0);
 assert.equal(credit(),0,JSON.stringify({phase:p.phase,time:g.state.time,reason:u.workReason}));
 assert.equal(p.phase,'returning');assert.equal(p.actorId,actorId);assert.equal(u.productionProjectId,batchId);
 assert.match(p.blockedReason,/No reachable cache/);
 const store=g.makeBld('warehouse',9,52,0);g.state.buildings.push(store);g.rebuildWalk();
 drive(g,u,p,45,()=>p.phase==='complete');
 assert.ok(g.buildingWorkReached(u,store));
 assert.equal(g.tribe(0).items.cordage,4);assert.equal(credit(),4);
 assert.equal(g.tribe(0).items.plantFibre,0);assert.equal(g.tribe(0).spears,1);
 assert.equal(g.tribe(0).survival.waterDeliveredLiters,5);
 console.log(JSON.stringify({standDownAt,heldUntil,deliveredAt:g.state.time,water:5,spears:1,cordage:credit(),actorId}));
});

for(const dropType of ['warehouse','barracks'])test(`after ${dropType} stand-down, a captured delivery warehouse cannot credit the paid batch before a friendly delivery`,t=>{
 let {g,u,p,load,weaponDropId}=returningWorkshop(t,dropType);
 const actorId=u.id,batchId=p.id;
 const store=dropType==='warehouse'?g.state.buildings.find(b=>b.id===weaponDropId):g.makeBld('warehouse',10,62,0);
 if(dropType==='barracks'){
  g.state.buildings.push(store);
  g.rebuildWalk();
  const route=supplyApproach(g,u,store);
  assert.ok(route);
  g.step(.1);
  assert.equal(p.phase,'returning');
  assert.deepEqual([u.tx,u.tz],[route.x,route.z]);
 }else{
  assert.ok(g.buildingWorkReached(u,store));
 }
 assert.equal(g.tribe(0).items.cordage??0,0);
 g.tribe(1).alive=true;
 const receivedBefore=g.tribe(1).items?.cordage??0;
 const plan=prepareOwnedHandover(g,0,1,{siteIds:[store.id],residentIds:[],boatIds:[],occupationId:0});
 assert.equal(plan.accepted,true,plan.reason);
 assert.deepEqual(plan.record.siteIds,[store.id]);
 assert.deepEqual(plan.record.productionIds,[]);
 g.commitCommunityState(plan.state);
 ({g,u,p}=load());
 assert.equal(g.state.buildings.find(b=>b.id===store.id).team,1);
 assert.ok(supplyDrops(g,0).every(drop=>!supplyApproach(g,u,drop)));

 const deliveries=[];
 g.onProductionDelivery=receipt=>deliveries.push(receipt);
 const until=g.state.time+17;
 drive(g,u,p,20,()=>g.state.time>=until);
 console.log(JSON.stringify({dropType,at:g.state.time,phase:p.phase,credited:g.tribe(0).items.cordage??0,spears:g.tribe(0).spears}));
 assert.equal(g.tribe(0).items.cordage??0,0);
 assert.equal(g.tribe(1).items?.cordage??0,receivedBefore);
 assert.equal(p.phase,'returning');
 assert.equal(u.productionProjectId,batchId);
 assert.equal(p.actorId,actorId);
 assert.equal(g.tribe(0).spears,1);
 assert.deepEqual(deliveries,[]);

 const home=g.makeBld('warehouse',4,48,0);
 g.state.buildings.push(home);
 g.rebuildWalk();
 drive(g,u,p,75,()=>p.phase==='complete');
 assert.ok(g.buildingWorkReached(u,home));
 assert.equal(u.productionProjectId,undefined);
 assert.equal(g.tribe(0).items.plantFibre,0);
 assert.equal(g.tribe(0).items.cordage,4);
 assert.equal(g.tribe(1).items?.cordage??0,receivedBefore);
 assert.equal(g.tribe(0).spears,1);
 assert.equal(g.tribe(0).survival.waterDeliveredLiters,5);
 assert.deepEqual(deliveries.map(r=>[r.projectId,r.carrierId,r.items.cordage]),[[batchId,actorId,4]]);
 ({g,u,p}=load());
 assert.equal(g.tribe(0).items.cordage,4);
 assert.equal(g.state.production.metrics.completed,1);
 assert.equal(p.phase,'complete');
 console.log(JSON.stringify({dropType,captured:store.id,friendly:home.id,batchId,actorId,deliveredAt:p.finished,cordage:4}));
});
