// AGE6 inert guarantees. Shipped defaults: flint chain on, Auto on, rival stock off. (1) Where flint is not switched on for the world (default and hash worlds, flowFieldVersion 0) the shipped defaults leave a seeded run bit-identical to AGE6_OFF.
// (2) With Auto and rivals off (the switch state that gives no flint trade good) a shared-routes Auto run is bit-identical to AGE6_OFF too. (Regression: flint in the trade tables gave every rival a standing flint need and re-rolled the seeded trade review.)
// With Auto on in a shared-routes world the trade tables carry flint on purpose, so that arm is measured (fam6-measure food-0 s and population) instead of compared bit for bit.
import test from'node:test';import assert from'node:assert/strict';import fs from'node:fs';import{Game}from'../src/game/sim.ts';
import{FULL_HEARTHWILD_FLAGS}from'../src/game/startOptions.ts';import{encodeGame}from'../src/game/persistence.ts';
import{AGE6_RULES,age6TradeOn}from'../src/game/ladder/age6.ts';import{tradeKindsFor,tradeNeed,tradeSurplus}from'../src/game/tradeNeeds.ts';
const DEFAULTS={...AGE6_RULES};
const run=(arm,seconds,flow=1)=>{
 const was={...AGE6_RULES};if(arm==='off'){AGE6_RULES.flint=false;AGE6_RULES.auto=false;AGE6_RULES.rivals=false;}if(arm==='quiet'){AGE6_RULES.auto=false;AGE6_RULES.rivals=false;}
 const clk=performance.now.bind(performance);let c=0;performance.now=()=>(c+=.002);const rnd=Math.random;let s=7;Math.random=()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};
 try{
  const g=new Game();g.reset(345,21,{preset:'continents',size:1040,difficulty:'normal',...FULL_HEARTHWILD_FLAGS,flowFieldVersion:flow});g.enterIsland();g.setAutoWork(true);
  for(let i=0;i<16;i++){const u=g.spawnUnit('worker',-6+i%10,2+Math.floor(i/10),0);u.ageT=40000;}
  g.state.paused=false;g.checkVictory=()=>{};
  const rival=g.state.tribes.find(t=>t.id!==0&&t.alive);
  const probe={kinds:tradeKindsFor(g).includes('flint'),needs:rival?tradeNeed(g,rival.id,'flint'):0,surplus:rival?tradeSurplus(g,rival.id,'flint'):0};
  while(g.state.time<seconds)g.step(.34);
  return{probe,digest:JSON.stringify(encodeGame(g))};
 }finally{Object.assign(AGE6_RULES,was);performance.now=clk;Math.random=rnd;}
};
test('AGE6: shipped defaults: Auto on, rivals off',()=>{assert.equal(DEFAULTS.flint,true);assert.equal(DEFAULTS.auto,true);assert.equal(DEFAULTS.rivals,false);});
test('AGE6: with Auto on a shared-routes world lists flint to trade; with Auto and rivals off it does not and rivals need none',()=>{
 const g=new Game();g.reset(345,21,{preset:'continents',size:1040,difficulty:'normal',...FULL_HEARTHWILD_FLAGS});g.enterIsland();
 assert.equal(age6TradeOn(g),true);assert.equal(tradeKindsFor(g).includes('flint'),true);
 const was={...AGE6_RULES};AGE6_RULES.auto=false;try{
  assert.equal(age6TradeOn(g),false);assert.equal(tradeKindsFor(g).includes('flint'),false);
  for(const t of g.state.tribes)assert.equal(tradeNeed(g,t.id,'flint'),0,'tribe '+t.id);
  AGE6_RULES.rivals=true;assert.equal(age6TradeOn(g),true);assert.equal(tradeKindsFor(g).includes('flint'),true);
 }finally{Object.assign(AGE6_RULES,was);}
});
test('AGE6: default (flowFieldVersion 0) worlds: shipped defaults leave a seeded Auto run identical to AGE6_OFF, no flint anywhere',()=>{
 const a=run('off',90,0),b=run('default',90,0);
 assert.deepEqual(b.probe,{kinds:false,needs:0,surplus:0});assert.deepEqual(b.probe,a.probe);assert.ok(b.digest===a.digest,'default world diverged from the AGE6_OFF baseline');
});
test('AGE6: Auto and rivals off: a short seeded shared-routes Auto run is identical to AGE6_OFF',()=>{
 const a=run('off',90),b=run('quiet',90);
 assert.deepEqual(b.probe,a.probe);assert.equal(b.digest.length,a.digest.length);assert.ok(b.digest===a.digest,'run diverged from the AGE6_OFF baseline');
});
