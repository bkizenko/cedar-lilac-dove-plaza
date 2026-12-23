import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {BUILDINGS,UNITS} from '../src/game/constants.ts';
import {applyEngineCommand,isEngineDispatchCommand} from '../src/game/engineDispatch.ts';
import {playerRecruitAI,recruitQueueStatus} from '../src/game/playerRecruitment.ts';
import {encodeGame,decodeGame,validateGameSave} from '../src/game/persistence.ts';
import {foodInventory} from '../src/game/pantry.ts';
import {herdMaturity,herdRules} from '../src/game/animalSpecies.ts';
import {insidePen} from '../src/game/penGeometry.ts';
import {husbandryAI} from '../src/game/husbandry.ts';
import {releaseHusbandryKeeper} from '../src/game/penWater.ts';
import {surveyPenPasture} from '../src/game/penPasture.ts';

function fixture(age=3,request){
 const g=new Game();g.reset(4242,3,request);g.enterIsland();const t=g.tribe(0);t.age=age;g.state.age=age;
 const home=g.campOf(0),b=g.makeBld('barracks',home.x+8,home.z+8,0);b.build=1;b.hp=b.maxHp;g.state.buildings.push(b);g.state.walkDirty=true;
 Object.assign(t,{food:400,foodLots:{provisions:150,berries:250},wood:400,stone:100,copper:40,iron:40});
 const adults=g.state.units.filter(u=>u.team===0&&u.type==='worker'&&!u.maturesAt);assert.ok(adults.length);
 for(const u of adults){g.interruptMission(u);u.order='hold';u.jobLock=false;u.stationOnArrival=false;u.carry=0;}
 return {g,t,b,adults};
}
const queue=(g,b,unitType='spearman')=>applyEngineCommand(g,{kind:'train-unit',unitType,buildingId:b.id});
const assigned=(g,b)=>g.state.units.find(u=>u.recruitingAt===b.id);
const finish=(g,b,u)=>{for(let i=0;i<1000&&b.queue.length;i++){playerRecruitAI(g,u,.1);g.updateTraining(.1);g.state.time+=.1;}};
test('an unpaid order keeps its cost, waits for a reachable adult, then converts the same person at barracks',()=>{
 const {g,t,b,adults}=fixture();const pop=g.popNow(0);
 for(const u of adults)u.jobLock=true;
 assert.equal(queue(g,b).accepted,true);g.updateTraining(10);assert.equal(assigned(g,b),undefined);assert.equal(b.queue[0].t,0);assert.equal(t.food,400);
 for(const u of adults)u.jobLock=false;
 g.state.time+=2;g.updateTraining(.1);const u=assigned(g,b);assert.ok(u);const id=u.id;
 assert.equal(b.queue[0].t,0);assert.equal(t.food,400);assert.equal(g.queued(0),0,'does not reserve a new housing slot');
 const initial={x:u.x,z:u.z};assert.equal(g.buildingWorkReached(u,b),false);
 playerRecruitAI(g,u,.1);assert.equal(b.queue[0].t,0,'walking is not training');assert.notDeepEqual({x:u.x,z:u.z},initial);
 finish(g,b,u);assert.equal(b.queue.length,0);assert.equal(u.id,id);assert.equal(u.type,'spearman');assert.ok(g.buildingWorkReached(u,b));assert.equal(g.popNow(0),pop);assert.equal(t.food,400-UNITS.spearman.food);assert.equal(t.wood,400-UNITS.spearman.wood);
 assert.equal(Object.values(foodInventory(t)).reduce((a,b)=>a+b,0),t.food);assert.equal(u.recruitingAt,undefined);
});
test('queued recruitment preserves actor and progress across a strict save reload and does not double-charge',()=>{
 const {g,b}=fixture();assert.ok(queue(g,b,'archer').accepted);g.updateTraining(.1);let u=assigned(g,b);assert.ok(u);
 for(let i=0;i<600&&b.queue[0].t<1;i++){playerRecruitAI(g,u,.1);g.state.time+=.1;}
 assert.ok(b.queue[0].t>=1);const id=u.id,progress=b.queue[0].t;const raw=encodeGame(g);validateGameSave(raw);
 const restored=decodeGame(raw),rb=restored.state.buildings.find(x=>x.id===b.id);u=assigned(restored,rb);assert.equal(u.id,id);assert.equal(rb.queue[0].t,progress);assert.equal(restored.tribe(0).food,400);
 finish(restored,rb,u);assert.equal(u.type,'archer');assert.equal(rb.queue.length,0);assert.equal(restored.tribe(0).food,400-UNITS.archer.food);validateGameSave(encodeGame(restored));
});
test('lost inputs or a replaced manual command leave an unpaid order, and cancellation releases it',()=>{
 const {g,t,b}=fixture();assert.ok(queue(g,b,'swordsman').accepted);g.updateTraining(.1);const u=assigned(g,b);assert.ok(u);
 g.interruptMission(u);u.order='move';g.updateTraining(.1);assert.equal(b.queue[0].t,0);assert.equal(t.copper,40);assert.equal(t.wood,400);
 t.copper=0;g.state.time+=2;g.updateTraining(.1);assert.equal(assigned(g,b),undefined);
 assert.equal(applyEngineCommand(g,{kind:'cancel-recruit',buildingId:b.id}).accepted,true);assert.equal(b.queue.length,0);assert.equal(t.food,400);
});
test('commands reject foreign buildings, unknown types and overfull queues; an era gate stays real',()=>{
 const {g,t,b}=fixture(1);assert.equal(queue(g,b,'pikeman').accepted,false);
 const enemy=g.makeBld('barracks',b.x+19,b.z,1);enemy.build=1;enemy.hp=enemy.maxHp;g.state.buildings.push(enemy);assert.equal(queue(g,enemy).accepted,false);
 assert.equal(isEngineDispatchCommand({kind:'train-unit',unitType:'__proto__'}),false);
 for(let i=0;i<5;i++)assert.ok(queue(g,b).accepted);assert.equal(queue(g,b).accepted,false);assert.equal(t.food,400);
});
test('an actual death or destroyed building cannot charge an unpaid recruit',()=>{
 const {g,t,b}=fixture();queue(g,b);g.updateTraining(.1);const u=assigned(g,b);assert.ok(u);u.hp=0;g.state.time+=2;g.updateTraining(.1);assert.notEqual(assigned(g,b)?.id,u.id);assert.equal(t.food,400);
 b.hp=0;g.updateTraining(.1);assert.equal(b.queue.length,0);assert.equal(t.food,400);
});
test('normal simulation advances an actual recruit without invoking the training internals',()=>{
 const {g,b}=fixture();const ids=new Set(g.state.units.map(u=>u.id));assert.ok(queue(g,b,'archer').accepted);
 g.state.paused=false;let walking=false,practice=false;
 for(let i=0;i<500&&b.queue.length;i++){
  g.step(.1);const q=b.queue[0];
  if(q?.recruit?.adultId!=null){walking||=q.t===0;practice||=q.t>0;}
 }
 assert.ok(walking,'observed a reserved person walking');assert.ok(practice,'observed training on site');assert.equal(b.queue.length,0,g.state.banner);
 const u=g.state.units.find(u=>u.team===0&&u.type==='archer');assert.ok(u);assert.ok(ids.has(u.id));assert.ok(g.buildingWorkReached(u,b));validateGameSave(encodeGame(g));
});

test('riding-enabled stables wait for an existing horse and mount that same animal',()=>{
 const {g,t,b,adults}=fixture(4,{siegeVersion:1});const stable=g.makeBld('stables',b.x,b.z,0);stable.build=1;stable.hp=stable.maxHp;g.state.buildings.splice(g.state.buildings.indexOf(b),1,stable);g.state.walkDirty=true;
 assert.ok(queue(g,stable,'cavalry').accepted);g.updateTraining(.1);assert.equal(assigned(g,stable),undefined);assert.equal(stable.queue[0].t,0);assert.equal(t.iron,40);
 const adult=adults[0],horse={id:g.id(),species:'horse',hp:20,maxHp:20,scale:1,hunger:0};adult.packAnimal=horse;adult.haulage='pack';
 g.state.time+=2;g.updateTraining(.1);assert.equal(assigned(g,stable),adult);
 finish(g,stable,adult);assert.equal(adult.type,'cavalry');assert.equal(adult.packAnimal.id,horse.id);assert.equal(g.state.siege.mounts.filter(m=>m.u===adult.id).length,1);assert.equal(t.iron,40-UNITS.cavalry.iron);assert.equal(stable.queue.length,0);
 validateGameSave(encodeGame(g));
});

function pennedHorseFixture(){
 const {g,t,b,adults}=fixture(4,{siegeVersion:1});
 g.state.buildings.splice(g.state.buildings.indexOf(b),1);g.vision.fill(2);g.rebuildWalk();
 const point=(type,origin,accept)=>{for(let ring=12;ring<=84;ring+=6)for(let i=0;i<24;i++){
  const x=origin.x+Math.sin(i*Math.PI/12)*ring,z=origin.z+Math.cos(i*Math.PI/12)*ring;
  if(g.placementIssue(type,x,z,0)===null&&accept(x,z))return{x,z};
 }};
 const origin=adults[0];
 const p=point('pen',origin,(x,z)=>g.workBoard.connected(g,origin.x,origin.z,x,z)&&surveyPenPasture(g,{id:-1,x,z,w:BUILDINGS.pen.w,d:BUILDINGS.pen.d}).eligibleCapacity>=3);
 assert.ok(p,'dry reachable pen');
 const pen=g.makeBld('pen',p.x,p.z,0);pen.build=1;pen.hp=pen.maxHp;g.state.buildings.push(pen);g.rebuildWalk();
 const loc=point('stables',pen,(x,z)=>g.workBoard.connected(g,pen.x,pen.z,x,z));
 assert.ok(loc,'dry reachable stable');
 const stable=g.makeBld('stables',loc.x,loc.z,0);stable.build=1;stable.hp=stable.maxHp;g.state.buildings.push(stable);g.rebuildWalk();
 const horse={id:g.id(),species:'horse',team:0,pen:pen.id,sex:'male',x:pen.x,y:g.height(pen.x,pen.z),z:pen.z,facing:0,vx:0,vz:0,wanderT:10,hp:40,maxHp:40,fly:0,scale:1,born:g.state.time-herdMaturity('horse',g.state),tamedAt:g.state.time,hunger:0,milk:0,pregnancy:0};
 (g.state.livestock??=[]).push(horse);
 return {g,t,pen,stable,horse,adults};
}
const advance=(g,b,u,done)=>{for(let i=0;i<2200&&!done();i++){g.navBudget=4;playerRecruitAI(g,u,.1);g.updateTraining(.1);g.state.time+=.1;}};
test('stable recruits a free adult and physically leads the same penned horse, saves during preparation, and pays harness and rider once',()=>{
 let {g,t,stable,horse}=pennedHorseFixture();const origin={x:horse.x,z:horse.z},horseID=horse.id,stableID=stable.id;
 assert.ok(queue(g,stable,'cavalry').accepted);g.updateTraining(.1);let u=assigned(g,stable);assert.ok(u,recruitQueueStatus(g,stable));const adultID=u.id;
 assert.equal(u.husbandryWork.animal,horseID);assert.equal(stable.queue[0].recruit.horseId,horseID);assert.equal(u.packAnimal,undefined);
 advance(g,stable,u,()=>!!u.husbandryWork&&u.husbandryWork.progress>=1);
 assert.ok(u.husbandryWork?.progress>=1,JSON.stringify({reason:u.workReason,work:u.husbandryWork,progress:stable.queue[0]?.t,u:[u.x,u.z,u.tx,u.tz,u.stuckT],horse:[horse.x,horse.z,horse.stuckT],stable:[stable.x,stable.z],pen:origin,spot:g.interactionSpot(u,stable)}));
 assert.ok(Math.hypot(horse.x-origin.x,horse.z-origin.z)>2,'original live horse walked away from its pen to the stable');
 assert.equal(stable.queue[0].t,0);assert.equal(t.food,400);assert.equal(t.wood,400);
 const progress=u.husbandryWork.progress,raw=encodeGame(g);validateGameSave(raw);
 g=decodeGame(raw);t=g.tribe(0);stable=g.state.buildings.find(b=>b.id===stableID);u=assigned(g,stable);
 assert.equal(u.id,adultID);assert.equal(u.husbandryWork.progress,progress);assert.equal(stable.queue[0].recruit.horseId,horseID);
 advance(g,stable,u,()=>!!u.packAnimal);
 assert.equal(u.packAnimal?.id,horseID,u.workReason);assert.ok(!g.state.livestock.some(a=>a.id===horseID));assert.equal(t.wood,400-herdRules('horse').harnessWood);assert.equal(t.food,400);
 assert.equal(u.packAnimal.packHarness.wood,herdRules('horse').harnessWood);
 advance(g,stable,u,()=>!stable.queue.length);
 assert.equal(u.id,adultID);assert.equal(u.type,'cavalry');assert.equal(u.packAnimal.id,horseID);assert.equal(g.state.siege.mounts.filter(m=>m.u===adultID).length,1);
 assert.ok(g.buildingWorkReached(u,stable));assert.equal(stable.queue.length,0);
 assert.equal(t.food,400-UNITS.cavalry.food);assert.equal(t.wood,400-herdRules('horse').harnessWood-UNITS.cavalry.wood);assert.equal(t.iron,40-UNITS.cavalry.iron);
 validateGameSave(encodeGame(g));
});
test('penned horse queues report health and extra harness cost; cancellation and manual interruption leave exact horse and stock',()=>{
 const {g,t,stable,horse}=pennedHorseFixture();horse.hp=1;
 const result=queue(g,stable,'cavalry');assert.ok(result.accepted);assert.match(result.reason,/healthy adult horse/);g.updateTraining(.1);
 assert.equal(assigned(g,stable),undefined);
 horse.hp=horse.maxHp;t.wood=UNITS.cavalry.wood;g.state.time+=2;g.updateTraining(.1);
 assert.match(recruitQueueStatus(g,stable),/more wood for the horse harness/);assert.equal(assigned(g,stable),undefined);
 t.wood=400;g.state.time+=2;g.updateTraining(.1);const u=assigned(g,stable);assert.ok(u);assert.equal(u.husbandryWork.animal,horse.id);
 assert.ok(applyEngineCommand(g,{kind:'cancel-recruit',buildingId:stable.id}).accepted);
 assert.equal(u.husbandryWork,undefined);assert.equal(u.recruitingAt,undefined);assert.equal(t.wood,400);assert.equal(t.food,400);assert.equal(g.state.livestock.find(a=>a.id===horse.id),horse);
 queue(g,stable,'cavalry');g.updateTraining(.1);const next=assigned(g,stable);assert.ok(next);assert.equal(next.husbandryWork.animal,horse.id);
 g.interruptMission(next);next.order='move';t.iron=0;g.updateTraining(.1);
 assert.equal(next.husbandryWork,undefined);assert.equal(next.order,'move');assert.equal(stable.queue[0].recruit.adultId,null);assert.equal(stable.queue[0].recruit.horseId,undefined);
 assert.equal(t.wood,400);assert.equal(t.food,400);assert.ok(g.state.livestock.some(a=>a.id===horse.id));
 validateGameSave(encodeGame(g));
 // A returned, already trained horse keeps its actual harness receipt. It is
 // still led to the stable; a mid-refit strict save must not reject that state.
 horse.packHarness={version:1,preparedAt:0,wood:herdRules('horse').harnessWood,workSeconds:herdRules('horse').harnessSeconds};
 t.iron=40;g.state.time+=2;g.updateTraining(.1);const rider=assigned(g,stable);assert.ok(rider,recruitQueueStatus(g,stable));assert.equal(rider.husbandryWork.stable,stable.id);
 validateGameSave(encodeGame(g));
 advance(g,stable,rider,()=>!!rider.packAnimal);
 assert.equal(rider.packAnimal?.id,horse.id,rider.workReason);assert.deepEqual(rider.packAnimal.packHarness,horse.packHarness);assert.equal(t.wood,400,'existing gear is not billed twice');
 assert.ok(applyEngineCommand(g,{kind:'cancel-recruit',buildingId:stable.id}).accepted);
 assert.equal(rider.packAnimal.id,horse.id);assert.equal(t.food,400);assert.equal(t.iron,40);validateGameSave(encodeGame(g));
});

test('cancellation or stable destruction returns the actual horse on foot; an animal death never creates a rider',()=>{
 const {g,t,stable,pen,horse}=pennedHorseFixture();const horseID=horse.id;
 const start=()=>{assert.ok(queue(g,stable,'cavalry').accepted);g.updateTraining(.1);const u=assigned(g,stable);assert.ok(u,recruitQueueStatus(g,stable));return u;};
 const walkOut=u=>{
  advance(g,stable,u,()=>!insidePen(pen,horse.x,horse.z));
  assert.equal(insidePen(pen,horse.x,horse.z),false,u.workReason);assert.equal(stable.queue[0].t,0);
 };
 const returnHome=u=>{
  assert.equal(u.recruitingAt,undefined);assert.equal(u.husbandryWork,undefined);assert.equal(u.tamingWork?.animal,horseID);
  validateGameSave(encodeGame(g));
  for(let i=0;i<1800&&u.tamingWork;i++){g.navBudget=4;husbandryAI(g,u,.1);g.state.time+=.1;}
  assert.equal(u.tamingWork,undefined,u.workReason);assert.ok(insidePen(pen,horse.x,horse.z,.25));assert.equal(g.state.livestock.find(a=>a.id===horseID),horse);
  if(u.husbandryWork)releaseHusbandryKeeper(g,u);
  assert.equal(t.wood,400);assert.equal(t.food,400);assert.equal(t.iron,40);
 };
 let u=start();walkOut(u);assert.ok(applyEngineCommand(g,{kind:'cancel-recruit',buildingId:stable.id}).accepted);returnHome(u);
 u=start();walkOut(u);stable.hp=0;g.updateTraining(.1);assert.equal(stable.queue.length,0);returnHome(u);
 stable.hp=stable.maxHp;u=start();horse.hp=0;playerRecruitAI(g,u,.1);assert.equal(u.recruitingAt,undefined);assert.equal(u.husbandryWork,undefined);assert.equal(u.tamingWork,undefined);assert.equal(u.packAnimal,undefined);assert.equal(stable.queue[0].recruit.adultId,null);assert.equal(t.wood,400);assert.equal(t.food,400);assert.equal(t.iron,40);
});
