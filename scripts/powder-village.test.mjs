// A ready-made village at each age, left to itself: the player on Auto and a rival. It must find the new works by its own needs, work them with real hands, and keep everybody fed.
import test from 'node:test';import assert from 'node:assert/strict';
import {ageFixture} from './helpers/age-buildings.mjs';
import {modernOf} from '../src/game/eras/modern.ts';
import {ensureFarmDepthState} from '../src/game/farmDepth.ts';
import {encodeGame,decodeGame,validateGameSave} from '../src/game/persistence.ts';
function village(team,age){
 const f=ageFixture(team,age,26),{g,t}=f;g.state.ladderB=g.state.ladderC=g.state.ladderD=g.state.ladderE=1;ensureFarmDepthState(g.state);if(team===0)g.state.autoWorkEnabled=true;
 for(const k of ['hearth','warehouse','warehouse','barracks','weavingHall','kiln'])f.add(k);for(let i=0;i<5;i++)f.add('longhouse');
 Object.assign(t,{wood:1200,stone:900,iron:60,food:6000,foodLots:{provisions:6000}});if(t.survival)t.survival.waterLiters=6000;return f;
}
function play(f,seconds){const {g,team,t}=f,done=new Set(),end=g.state.time+seconds;while(g.state.time<end){g.state.paused=false;g.step(.2);assert.deepEqual(g.simulationErrors,[]);for(const p of g.state.production?.projects??[])if(p.team===team&&p.phase==='complete')done.add(p.recipe);if(t.survival)t.survival.waterLiters=Math.max(t.survival.waterLiters,2000);}return done;}
for(const team of [0,1]){
 test(`Renaissance: ${team?'a rival':'the player on Auto'} prints books and quarrels over them, fed`,()=>{
  const f=village(team,5),{g,t}=f;Object.assign(t.items,{cloth:40,ink:6,paper:14,coins:60});const done=play(f,700);
  assert.ok(g.state.buildings.some(b=>b.team===team&&b.type==='printShop'&&g.finished(b)),'raised a printing shop');assert.ok(done.has('printBooks'),[...done].join());assert.ok(modernOf(g.state,team).split>0);
  assert.ok(g.popNow(team)>=24,`${g.popNow(team)} live`);const raw=encodeGame(g);validateGameSave(raw);assert.equal(modernOf(decodeGame(raw).state,team).split,modernOf(g.state,team).split);
 });
 test(`Industrial: ${team?'a rival':'the player on Auto'} raises a mill for its engine, spins, and hand weavers feel it`,()=>{
  const f=village(team,6),{g,t}=f;Object.assign(t.items,{steamEngine:1,coal:30,cotton:60});const done=play(f,700);
  assert.ok(g.state.buildings.some(b=>b.team===team&&b.type==='cottonMill'&&g.finished(b)),'raised a mill');assert.ok(done.has('millCotton'),[...done].join());assert.ok(modernOf(g.state,team).loom>0);assert.ok(g.popNow(team)>=24);
 });
}
