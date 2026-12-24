// FAM16: an unpaid storehouse plan (steep-site stone the village lacks) is withdrawn after FAM16_RULES.stuckSeconds so a payable one can be laid (Auto, shared-routes worlds; switch FAM16_RULES).
import test from'node:test';import assert from'node:assert/strict';import{Game}from'../src/game/sim.ts';
import{FULL_HEARTHWILD_FLAGS}from'../src/game/startOptions.ts';
import{planAutoGrowth,FAM16_RULES}from'../src/game/autoGrowth.ts';
function world(flow=true){
 const g=new Game();g.reset(345,21,{preset:'continents',size:1040,difficulty:'normal',...(flow?FULL_HEARTHWILD_FLAGS:{})});g.enterIsland();g.setAutoWork(true);
 const home=g.campOf(0);
 for(let i=0;i<8;i++){const u=g.spawnUnit('worker',home.x-6+i%4,home.z+2+Math.floor(i/4),0);u.ageT=40000;}
 const t=g.tribe(0);t.food=600;t.wood=400;t.stone=0;
 const w=g.makeBld('warehouse',home.x+14,home.z+14,0);w.build=0;w.plannedCost={food:0,wood:63,stone:11,copper:0,iron:0};g.state.buildings.push(w);
 return{g,w};
}
const run=(g,secs)=>{for(let s=0;s<secs;s+=20){g.state.time+=20;planAutoGrowth(g,0);}};
test('FAM16: stone-starved storehouse plan is withdrawn after the wait',()=>{
 const{g,w}=world();run(g,100);assert.ok(w.hp>0,'still waiting');run(g,100);assert.equal(w.hp,0,'withdrawn');
});
test('FAM16: paid plan, switch off and legacy world keep the plan',()=>{
 {const{g,w}=world();g.tribe(0).stone=50;run(g,300);assert.ok(w.hp>0,'payable plan stays');}
 {const{g,w}=world();FAM16_RULES.stuckStore=false;try{run(g,300);assert.ok(w.hp>0);}finally{FAM16_RULES.stuckStore=true;}}
 {const{g,w}=world(false);run(g,300);assert.ok(w.hp>0,'legacy world');}
});
