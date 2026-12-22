import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {SIM_CALENDAR_RULES,simulationDaySeconds} from '../src/game/calendarPacing.ts';

function fresh(){const g=new Game();g.reset(123456);g.enterIsland();g.state.conflict='quiet';g.isNight=()=>false;return g;}
const run=(g,ticks,dt=1/30)=>{const t0=g.state.time;for(let i=0;i<ticks;i++)g.step(dt);return g.state.time-t0;};

test('a new game starts running at 1x',()=>{
 const g=fresh();assert.equal(g.state.speed,1);assert.equal(g.state.paused,false);
});
test('1x, 2x and 4x scale simulated seconds exactly per wall second',()=>{
 for(const [speed,factor] of [[1,1],[2,2],[4,4],[3,4]]){
  const g=fresh();g.state.speed=speed;
  assert.ok(Math.abs(run(g,30)-factor)<1e-9,`speed ${speed} should advance ${factor}s per wall second`);
 }
});
test('pause freezes simulation time and resuming continues at the chosen speed',()=>{
 const g=fresh();g.state.speed=2;g.state.paused=true;
 assert.equal(run(g,60),0);
 g.state.paused=false;assert.ok(Math.abs(run(g,30)-2)<1e-9);
});
test('simulated time does not depend on how wall time is sliced into steps',()=>{
 const a=fresh(),b=fresh();a.state.speed=4;b.state.speed=4;
 assert.ok(Math.abs(run(a,30,1/30)-run(b,60,1/60))<1e-9);
});
test('a single oversized step is clamped so a stall cannot skip world events',()=>{
 const g=fresh();g.state.speed=4;assert.ok(run(g,1,5)<=0.34+1e-9);
});
test('default pacing: 1x runs one sim day in under a minute and a year in half an hour',()=>{
 assert.equal(SIM_CALENDAR_RULES.yearSeconds,1800);assert.ok(simulationDaySeconds>30&&simulationDaySeconds<90);
});

test('32x advances in two bounded ticks and respects pause',()=>{
 const g=fresh();g.state.speed=32;
 assert.ok(Math.abs(run(g,3)-3.2)<1e-9);
 assert.ok(run(g,1,5)<=1.7+1e-9);
 g.state.paused=true;assert.equal(run(g,1),0);
});
test('fast forward uses bounded steps, resumes at the same speed and stops on pause',async()=>{
 const {adjacentSpeed}=await import('../src/game/simulationSpeed.ts');
 assert.equal(adjacentSpeed(512,1),512);
 const {markUpdate,resumeUpdate}=await import('../src/game/updateResume.ts');
 const g=fresh(),e={game:g,view:{look:{x:0,z:0},yaw:0,dist:40},focusMinimap(){}};
 const m=new Map(),store={getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};
 for(const [prev,speed] of [[32,48],[48,64],[64,128],[128,256],[256,512]]){
  assert.equal(adjacentSpeed(prev,1),speed);assert.equal(adjacentSpeed(speed,-1),prev);
  g.state.speed=speed;assert.ok(Math.abs(run(g,3)-speed/10)<1e-8);
  markUpdate(e,false,store);g.state.speed=1;assert.ok(resumeUpdate(e,store));assert.equal(g.state.speed,speed);
 }
 g.state.paused=true;assert.equal(run(g,1),0);
});

test('128x, 256x and 512x preserve the same seeded food, water and population after 192 simulation slices',async()=>{
 const {mulberry32}=await import('../src/game/rng.ts');
 const {encodeGame,decodeGame}=await import('../src/game/persistence.ts');
 const originalRandom=Math.random;
 try{
  Math.random=mulberry32(524);
  const village=new Game();village.reset(123456,10,{size:1040,layout:'pangaea'});village.enterIsland();
  Object.assign(village.state,{autoWorkEnabled:true,fullAutonomy:true,paused:false});
  const snap=encodeGame(village);
  function measure(speed){
   Math.random=mulberry32(524);
   const g=decodeGame(snap);g.state.speed=speed;g.state.paused=false;
   const start=performance.now(),seconds=run(g,3072/speed),wall=(performance.now()-start)/1000;
   assert.deepEqual(g.simulationErrors,[]);assert.ok(seconds>0);
   console.log(speed+'x requested, '+(seconds/wall).toFixed(1)+' simulated seconds per wall second, headless');
   return [seconds,g.state.units.length,g.tribe(0).food,g.tribe(0).survival.waterLiters];
  }
  const baseline=measure(128);assert.deepEqual(baseline,measure(256));assert.deepEqual(baseline,measure(512));
 }finally{Math.random=originalRandom;}
});
