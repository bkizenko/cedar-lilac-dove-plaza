// AGE6: with the shipped defaults (auto:false, rivals:false) flint must leave a seeded shared-routes Auto run bit-identical to AGE6_OFF.
// (Regression: flint in the trade tables gave every rival a standing flint need and re-rolled the seeded trade review; fam6-measure RSEED 2 lost 35 food-0 s.)
import test from'node:test';import assert from'node:assert/strict';import fs from'node:fs';import{Game}from'../src/game/sim.ts';
import{FULL_HEARTHWILD_FLAGS}from'../src/game/startOptions.ts';import{encodeGame}from'../src/game/persistence.ts';
import{AGE6_RULES,age6TradeOn}from'../src/game/ladder/age6.ts';import{tradeKindsFor,tradeNeed,tradeSurplus}from'../src/game/tradeNeeds.ts';
const DEFAULTS={...AGE6_RULES};
const run=(arm,seconds)=>{
 const was={...AGE6_RULES};if(arm==='off'){AGE6_RULES.flint=false;AGE6_RULES.auto=false;AGE6_RULES.rivals=false;}
 const clk=performance.now.bind(performance);let c=0;performance.now=()=>(c+=.002);const rnd=Math.random;let s=7;Math.random=()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};
 try{
  const g=new Game();g.reset(345,21,{preset:'continents',size:1040,difficulty:'normal',...FULL_HEARTHWILD_FLAGS});g.enterIsland();g.setAutoWork(true);
  for(let i=0;i<16;i++){const u=g.spawnUnit('worker',-6+i%10,2+Math.floor(i/10),0);u.ageT=40000;}
  g.state.paused=false;g.checkVictory=()=>{};
  const rival=g.state.tribes.find(t=>t.id!==0&&t.alive);
  const probe={kinds:tradeKindsFor(g).includes('flint'),needs:rival?tradeNeed(g,rival.id,'flint'):0,surplus:rival?tradeSurplus(g,rival.id,'flint'):0};
  while(g.state.time<seconds)g.step(.34);
  return{probe,digest:JSON.stringify(encodeGame(g))};
 }finally{Object.assign(AGE6_RULES,was);performance.now=clk;Math.random=rnd;}
};
test('AGE6: shipped defaults keep auto and rivals off',()=>{assert.equal(DEFAULTS.auto,false);assert.equal(DEFAULTS.rivals,false);});
test('AGE6: shipped defaults: flint is not in the trade tables of a shared-routes world and rivals do not need it',()=>{
 const g=new Game();g.reset(345,21,{preset:'continents',size:1040,difficulty:'normal',...FULL_HEARTHWILD_FLAGS});g.enterIsland();
 assert.equal(age6TradeOn(g),false);assert.equal(tradeKindsFor(g).includes('flint'),false);
 for(const t of g.state.tribes)assert.equal(tradeNeed(g,t.id,'flint'),0,'tribe '+t.id);
 AGE6_RULES.rivals=true;try{assert.equal(age6TradeOn(g),true);assert.equal(tradeKindsFor(g).includes('flint'),true);}finally{AGE6_RULES.rivals=false;}
});
test('AGE6: shipped-default flint rules leave a short seeded shared-routes Auto run identical to AGE6_OFF',()=>{
 const a=run('off',240),b=run('default',240);
 assert.deepEqual(b.probe,a.probe);assert.equal(b.digest.length,a.digest.length);assert.ok(b.digest===a.digest,'run diverged from the AGE6_OFF baseline');
});
