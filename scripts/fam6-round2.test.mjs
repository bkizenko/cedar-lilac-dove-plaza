// FAM6 round 2: raw ration, fish backlog gate, birth gates. Each fails when its switch is off.
import test from'node:test';import assert from'node:assert/strict';import{Game}from'../src/game/sim.ts';
import{FULL_HEARTHWILD_FLAGS}from'../src/game/startOptions.ts';
import{FAM6_RULES,FAM6_RAW_RATION,FAM6_BIRTH_FLOOR}from'../src/game/foodSafeguards.ts';
import{consumeAndSpoilFood,EMERGENCY_RATIONS,emergencyNourishment,birthReserveOpen,birthFoodCoverage}from'../src/game/pantry.ts';
import{foodDemand}from'../src/game/settlement.ts';
function world(flow=true,n=14){
 const g=new Game();g.reset(345,21,{preset:'continents',size:1040,difficulty:'normal',...(flow?FULL_HEARTHWILD_FLAGS:{})});g.enterIsland();g.setAutoWork(true);
 for(let i=0;i<n;i++){const u=g.spawnUnit('worker',-6+i%10,2+Math.floor(i/10),0);u.ageT=40000;}
 return g;
}
const withSwitch=(k,v,f)=>{const o=FAM6_RULES[k];FAM6_RULES[k]=v;try{return f();}finally{FAM6_RULES[k]=o;}};
test('FAM6 ration: raw grain eaten as the last resort gives more nourishment per unit in shared-routes Auto',()=>{
 const eat=(flow,on)=>withSwitch('ration',on,()=>{const g=world(flow);const t=g.tribe(0);t.food=100;t.foodLots={grain:100};t.items={};consumeAndSpoilFood(g,0,1,1);return 100-g.tribe(0).foodLots.grain;});
 const on=eat(true,true),off=eat(true,false);
 assert.ok(off>on*2,`burned ${off} units off vs ${on} on`);assert.ok(Math.abs(on-1/FAM6_RAW_RATION)<.5);
 assert.equal(emergencyNourishment(world(false),0),EMERGENCY_RATIONS.nourishment,'legacy world unchanged');
});
test('FAM6 births: 300 s of ready reserve opens the round without the 2x larder test and coverage is floored',()=>{
 const g=world();g.state.time=3000;const need=()=>1000;
 assert.equal(birthReserveOpen(g,0,350,1050,need),true);
 withSwitch('births',false,()=>assert.equal(birthReserveOpen(g,0,350,1050,need),false));
 assert.equal(birthReserveOpen(g,0,200,5000,need),false,'under 300 s stays shut');
 g.tribe(0).food=foodDemand(g,0)*320; // about 320 s of ready reserve, far under the projected need
 const on=birthFoodCoverage(g,0),off=withSwitch('births',false,()=>birthFoodCoverage(g,0));
 assert.ok(on>=FAM6_BIRTH_FLOOR&&on>off,`${on} vs ${off}`);
});
