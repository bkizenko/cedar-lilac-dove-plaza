import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {UNITS} from '../src/game/constants.ts';
import {applyEngineCommand,isEngineDispatchCommand} from '../src/game/engineDispatch.ts';
import {playerRecruitAI} from '../src/game/playerRecruitment.ts';
import {encodeGame,decodeGame,validateGameSave} from '../src/game/persistence.ts';
import {foodInventory} from '../src/game/pantry.ts';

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
