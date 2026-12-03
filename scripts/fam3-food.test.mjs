// FAM3: the Auto field planner keeps laying fields while yield is short of a year's eating plus margin, past the headcount cap.
import test from'node:test';import assert from'node:assert/strict';import{Game}from'../src/game/sim.ts';
import{fieldYieldShort,FOOD_PLAN_RULES}from'../src/game/foodPlan.ts';
test('FAM3: yield margin above 1 and fields counted past the 1-per-3 cap',()=>{
 assert.ok(FOOD_PLAN_RULES.yieldShare>1);
 const g=new Game();g.reset(345,2);g.enterIsland();g.world.heights.fill(4);
 for(let i=0;i<36;i++){const u=g.spawnUnit('worker',-6+i%10,2+Math.floor(i/10),0);u.ageT=40000;}
 const add=n=>{for(let i=0;i<n;i++){const x=g.makeBld('farm',24+(g.state.buildings.length%20)*9,40+Math.floor(g.state.buildings.length/20)*9,0);x.build=1;x.hp=x.maxHp;g.state.buildings.push(x);}};
 add(12);assert.equal(fieldYieldShort(g),true,'12 fields (the 1-per-3 cap for 36) are short');
 add(40);assert.equal(fieldYieldShort(g),false,'enough fields cover it');
});
