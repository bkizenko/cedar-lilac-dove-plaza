import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {reviewAutomaticFoodProcessing} from '../src/game/cerealProcessing.ts';
import {foodInventory,readyFoodStock} from '../src/game/pantry.ts';
import {buildingStore} from '../src/game/buildingStores.ts';
import {productionAI,productionInputIssue,productionIssue,PRODUCTION_RECIPES} from '../src/game/production.ts';

function towns(){
 const g=new Game();g.reset(42,10);g.enterIsland();
 Object.assign(g.state,{units:[],buildings:[],time:950,autoWorkEnabled:true,fullAutonomy:false,
  laborPolicy:'balanced',weather:'clear',campSites:[{team:0,x:0,z:30}]});
 g.state.worldOptions={...g.state.worldOptions,flowFieldVersion:1};
 g.world.heights.fill(4);g.world.rivers=[];g.world.features=[];
 Object.assign(g.tribe(0),{wood:10,food:4,foodLots:{fish:4},items:{}});
 const far=g.makeBld('hearth',-108,30,0),near=g.makeBld('hearth',14,30,0);
 g.state.buildings=[g.makeBld('townhall',-120,30,0),g.makeBld('townhall',0,30,0),far,near];
 for(const b of g.state.buildings)b.y=4;
 g.rebuildWalk();g.vision.fill(2);
 const cook=g.spawnUnit('worker',0,36,0);
 Object.assign(cook,{order:'hold',jobLock:false,y:4,hunger:0});
 return {g,far,near,cook};
}

test('ordinary Auto uses a local hearth even when the distant one was built first',()=>{
 const {g,near,cook}=towns();
 assert.ok(reviewAutomaticFoodProcessing(g,0,cook.id));
 const [batch]=g.state.production.projects;
 assert.equal(batch.actorId,cook.id);
 assert.equal(batch.workplace,near.id);
 assert.equal(batch.recipe,'cookFish');
 assert.equal(foodInventory(g.tribe(0)).fish??0,0);
 assert.equal(g.tribe(0).wood,9);
 assert.equal(readyFoodStock(g.tribe(0)).units,0);
 for(let i=0;i<400&&batch.phase!=='complete';i++){
  g.state.time+=.2;g.navBudget=4;productionAI(g,cook,.2);
 }
 assert.equal(batch.phase,'complete');
 assert.equal(g.state.production.metrics.edibleFoodProduced,4);
});

test('a locked delivery worker cannot volunteer another cook, and an unfinished hearth is skipped',()=>{
 const {g,far,near,cook}=towns();
 const locked=g.spawnUnit('worker',0,36,0);
 Object.assign(locked,{order:'hold',jobLock:true,job:'wood',y:4});
 assert.equal(reviewAutomaticFoodProcessing(g,0,locked.id),false);
 assert.equal(foodInventory(g.tribe(0)).fish,4);
 near.build=.5;
 assert.ok(reviewAutomaticFoodProcessing(g,0,cook.id));
 const [batch]=g.state.production.projects;
 assert.equal(batch.actorId,cook.id);
 assert.equal(batch.workplace,far.id);
});

function delivery(){
 const {g,far,near,cook}=towns();
 near.build=.5;
 const incoming=g.spawnUnit('worker',-120,36,0);
 Object.assign(incoming,{order:'return',carry:4,carryType:'food',carryFood:'fish',
  job:'food',jobLock:false,homeHall:g.state.buildings[0].id,hunger:0,y:4});
 return {g,far,near,cook,incoming};
}

test('a nearby fish delivery gets the last hearth slot only after the food arrives',()=>{
 const {g,far,cook,incoming}=delivery();
 assert.equal(reviewAutomaticFoodProcessing(g,0,cook.id),false);
 assert.equal(foodInventory(g.tribe(0)).fish,4);
 assert.equal(g.tribe(0).wood,10);
 assert.equal(incoming.carry,4);
 assert.equal(incoming.order,'return');
 assert.equal(cook.order,'hold');
 for(let i=0;i<60&&incoming.carry;i++){
  g.state.time+=.2;g.navBudget=4;g.workerAI(incoming,.2);
 }
 assert.equal(incoming.carry,0);
 const [batch]=g.state.production.projects;
 assert.equal(batch.actorId,incoming.id);
 assert.equal(batch.workplace,far.id);
 assert.equal(batch.recipe,'cookFish');
 assert.equal(g.tribe(0).wood,9);
 assert.equal(foodInventory(g.tribe(0)).fish,4);
 for(let i=0;i<400&&batch.phase!=='complete';i++){
  g.state.time+=.2;g.navBudget=4;productionAI(g,incoming,.2);
 }
 assert.equal(batch.phase,'complete');
 assert.equal(g.state.production.metrics.edibleFoodProduced,4);
});

test('a return that cannot supply a local cook leaves the remote fallback open',()=>{
 for(const change of [{carry:3},{carryFood:'berries'},{carryFood:'grain'},{jobLock:true},
  {stationOnArrival:true},{militia:true},{emergency:true},{selected:true},{stuckT:100},{x:4}]){
  const {g,far,cook,incoming}=delivery();
  if(g.tribe(0).survival)g.tribe(0).survival.waterLiters=0;
  Object.assign(incoming,change);
  assert.ok(reviewAutomaticFoodProcessing(g,0,cook.id),JSON.stringify(change));
  const [batch]=g.state.production.projects;
  assert.equal(batch.actorId,cook.id);
  assert.equal(batch.workplace,far.id);
 }
});

test('cancelling a return immediately releases the preference and a later return leaves paid work intact',()=>{
 const {g,far,cook,incoming}=delivery();
 assert.equal(reviewAutomaticFoodProcessing(g,0,cook.id),false);
 incoming.order='hold';
 assert.ok(reviewAutomaticFoodProcessing(g,0,cook.id));
 incoming.order='return';
 assert.equal(reviewAutomaticFoodProcessing(g,0,cook.id),false);
 assert.equal(g.state.production.projects.length,1);
 const [batch]=g.state.production.projects;
 assert.equal(batch.actorId,cook.id);
 assert.equal(batch.workplace,far.id);
 assert.equal(g.tribe(0).wood,9);
});

test('a hearth with a spare slot can still take a distant order',()=>{
 const {g,far,cook}=delivery();
 far.tier='medium';
 assert.ok(reviewAutomaticFoodProcessing(g,0,cook.id));
 assert.equal(g.state.production.projects[0].workplace,far.id);
});

test('a paused town cannot hold a place for a returning resident',()=>{
 const {g,far,cook,incoming}=delivery();
 const hall=incoming.homeHall;
 g.state.settlements={capital:g.state.buildings[1].id,halls:[{hall}],journeys:[]};
 g.state.realm={...g.state.realm,policies:[{scope:{kind:'village',hallId:hall},paused:true}]};
 assert.ok(reviewAutomaticFoodProcessing(g,0,cook.id));
 assert.equal(g.state.production.projects[0].workplace,far.id);
});

test('a full grain delivery also needs water for porridge',()=>{
 const {g,cook,incoming}=delivery();
 incoming.carryFood='grain';
 g.tribe(0).survival={...g.tribe(0).survival,waterLiters:2};
 assert.equal(reviewAutomaticFoodProcessing(g,0,cook.id),false);
 assert.equal(g.tribe(0).survival.waterLiters,2);
});

test('the meal workforce counts returning militia on the next delivery, even in the same step',()=>{
 const {g,cook,near,far}=towns();
 const t=g.tribe(0);
 Object.assign(t,{food:8,foodLots:{fish:8}});
 const crew=Array.from({length:3},()=>{
  const u=g.spawnUnit('worker',0,36,0);
  Object.assign(u,{order:'hold',militia:true,jobLock:false,y:4,hunger:0});
  return u;
 });
 const now=g.state.time;
 assert.ok(reviewAutomaticFoodProcessing(g,0,cook.id));
 const projects=g.state.production.projects;
 assert.equal(projects.length,1);
 assert.equal(projects[0].workplace,near.id);
 crew[0].militia=false;
 assert.equal(reviewAutomaticFoodProcessing(g,0,crew[0].id),false);
 assert.equal(foodInventory(t).fish,4);
 for(const u of crew)u.militia=false;
 assert.ok(reviewAutomaticFoodProcessing(g,0,crew[0].id));
 assert.equal(projects.length,2);
 assert.equal(projects[1].workplace,far.id);
 assert.equal(projects[1].actorId,crew[0].id);
 assert.equal(t.wood,8);
 assert.equal(g.state.time,now);
});

function kitchenCrew(){
 const {g,cook,near,far}=towns();
 far.build=.5;
 for(let i=0;i<3;i++){
  const u=g.spawnUnit('worker',.2*i,36,0);
  Object.assign(u,{order:'hold',jobLock:false,y:4,hunger:0});
 }
 return {g,cook,near,far};
}

test('scheduled cooks skip a short bulk batch but still pay for the smaller recipe',()=>{
 const {g,near}=kitchenCrew();
 const t=g.tribe(0);
 Object.assign(t,{food:24,foodLots:{fish:23,provisions:1}});
 assert.ok(reviewAutomaticFoodProcessing(g,0));
 const [batch]=g.state.production.projects;
 assert.equal(batch.workplace,near.id);
 assert.equal(batch.recipe,'cookFish');
 assert.equal(foodInventory(t).fish,19);
 assert.equal(t.wood,9);
});

test('a complete bulk batch remains first when the crew can pay for it',()=>{
 const {g,near}=kitchenCrew();
 const t=g.tribe(0);
 Object.assign(t,{food:25,foodLots:{fish:24,provisions:1}});
 assert.ok(reviewAutomaticFoodProcessing(g,0));
 const [batch]=g.state.production.projects;
 assert.equal(batch.workplace,near.id);
 assert.equal(batch.recipe,'cookFishBulk');
 assert.equal(foodInventory(t).fish,0);
 assert.equal(t.wood,7);
});

test('ingredient checks use actual food, read each workplace separately and never spend supplies',()=>{
 const {g,near,far,cook}=towns(),t=g.tribe(0);
 Object.assign(t,{food:12,foodLots:{fish:24},items:{rawMeat:23}});
 const buffer=buildingStore(g,near.id,true);
 buffer.inputs.rawMeat=1;
 const issue=(site,recipe)=>productionInputIssue(g,site,PRODUCTION_RECIPES[recipe]);
 assert.match(issue(near,'cookFishBulk'),/24 actual fish/);
 assert.equal(issue(near,'cookFishBulk'),productionIssue(g,'cookFishBulk',near.id,cook.id));
 assert.equal(issue(near,'cookMeatBulk'),null);
 assert.match(issue(far,'cookMeatBulk'),/24 raw meat/);
 assert.equal(t.items.rawMeat,23);
 assert.equal(buffer.inputs.rawMeat,1);
 assert.equal(t.food,12);
 assert.equal(t.wood,10);
 buffer.inputs.rawMeat=0;
 assert.match(issue(near,'cookMeatBulk'),/24 raw meat/);
});
