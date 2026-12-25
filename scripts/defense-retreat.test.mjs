import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {applyEngineCommand} from '../src/game/engineDispatch.ts';
import {breakAndRun,withdrawFighters} from '../src/game/battle.ts';
import {queueStandDown} from '../src/game/demobilization.ts';
import {seededRandom} from './year100-witness.mjs';

function fixture(t){
 const random=Math.random;t.after(()=>{Math.random=random;});Math.random=seededRandom(74451).next;
 const g=new Game();g.reset(123456,2);g.enterIsland();
 g.world.heights.fill(4);g.world.rivers=[];g.world.features=[];g.world.ecology=undefined;
 const hall=g.makeBld('townhall',0,30,0);
 Object.assign(g.state,{units:[],buildings:[hall],campSites:[{team:0,x:0,z:30}],autoWorkEnabled:false,
  weather:'clear',weatherT:10000,visitorTimer:900,raidT:10000,birthT:10000,calamityT:10000,
  conflict:'quiet',paused:false,contacts:[],encounter:undefined});
 for(const k of ['trees','forage','stones','copper','iron','fish','wildlife'])g.state[k]=[];
 for(const t of g.state.tribes)t.thinkT=10000;
 const stock=g.tribe(0);
 Object.assign(stock,{food:1000,foodLots:{provisions:1000},wood:0,stone:0,spears:1,bows:0,blades:0});
 if(stock.survival)stock.survival.waterLiters=100;
 g.state.trees=[{id:g.id(),kind:'tree',x:15,z:38,y:4,amount:500,maxAmt:500,regenT:0,rich:1,scale:1}];
 g.vision.fill(2);g.dayPhase=()=>.5;g.rebuildWalk();
 const u=g.spawnUnit('worker',0,36,0);u.y=4;u.homeHall=hall.id;u.order='hold';
 g.clearSelect();g.selectEntity(u);g.assignJob('wood');
 function until(seconds,done){
  const end=g.state.time+seconds;
  while(g.state.time<end&&!done()){
   const before=g.state.time;g.step(.1);assert.ok(g.state.time>before);
   assert.deepEqual(g.simulationErrors,[]);
   assert.equal(stock.spears+Number(!!u.militia),1,'one spear in stock or carried');
  }
  assert.ok(done(),JSON.stringify([u.type,u.order,u.workReason,u.demobilizing,u.withdraw]));
 }
 assert.ok(applyEngineCommand(g,{kind:'arm-town',hall:hall.id,empire:false}).accepted);
 until(25,()=>!!u.militia);
 return {g,u,stock,until};
}

test('a wounded defender who breaks during the return still deposits the spear and delivers timber',t=>{
 const {g,u,stock,until}=fixture(t);
 queueStandDown(g,u,true);u.hp=u.maxHp*.15;
 breakAndRun(g,u,'Badly wounded');
 assert.ok(u.rout);assert.ok(u.demobilizing,'flight preserves a pending return');
 until(100,()=>!!u.withdraw);
 assert.equal(u.withdraw.by,'judged');assert.ok(u.demobilizing,'rally preserves a pending return');
 assert.equal(stock.spears,0);
 until(90,()=>!u.militia&&!u.withdraw&&!u.demobilizing);
 assert.equal(stock.spears,1);assert.equal(u.job,'wood');assert.equal(u.jobLock,true);
 until(240,()=>stock.wood>0);
});

test('an automatic fallback keeps the original emergency loan and locked work',t=>{
 const {g,u,stock,until}=fixture(t);
 assert.ok(u.emergency?.autoArmed);
 assert.equal(withdrawFighters(g,[u],'judged'),1);
 assert.ok(u.emergency?.autoArmed);assert.equal(u.emergency.job,'wood');
 until(100,()=>!u.militia&&!u.emergency&&!u.demobilizing&&!u.withdraw);
 assert.equal(stock.spears,1);assert.equal(u.job,'wood');assert.equal(u.jobLock,true);
});

test('an explicit retreat can still replace a stand-down without duplicating the weapon',t=>{
 const {g,u,stock}=fixture(t);
 queueStandDown(g,u,true);
 assert.equal(withdrawFighters(g,[u],'order',{x:18,z:32}),1);
 assert.equal(u.withdraw.by,'order');assert.ok(!u.demobilizing);
 assert.equal(stock.spears,0);assert.ok(u.militia);
});
