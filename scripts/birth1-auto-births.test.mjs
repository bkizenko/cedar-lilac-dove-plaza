// BIRTH1: with Auto work on, a healthy village (ready reserve >= 480 s) is not frozen by the until-harvest food horizon; default games keep it.
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {growthFoodNeed,AUTO_BIRTH_HORIZON_SECONDS} from '../src/game/pantry.ts';
import {reserveSeconds,foodDemand} from '../src/game/settlement.ts';
function village(auto){const g=new Game();g.reset(71,2);g.enterIsland();g.state.time=1000;g.state.weather='clear';
 g.state.units=g.state.units.filter(u=>u.team===0);g.state.buildings=g.state.buildings.filter(b=>b.team===0);
 for(const t of g.state.tribes)if(t.id!==0)t.alive=false;g.state.autoWorkEnabled=true;if(auto){g.state.worldOptions={...(g.state.worldOptions||{}),flowFieldVersion:1};g.popCap=()=>20;}g.state.birthT=0;return g;}
test('Auto work caps the growth food horizon to a season; default keeps the full horizon',()=>{
 const d=village(false),full=growthFoodNeed(d,0),a=village(true);
 assert.ok(growthFoodNeed(a,0)<full,'capped need is lower in autumn');
 assert.ok(growthFoodNeed(a,0)<=(foodDemand(a,0)*AUTO_BIRTH_HORIZON_SECONDS*1.2+80)*3,'bounded by one season of appetite');
});
test('Auto work: a reserve above 480 s but below the full-horizon need still permits a birth; default does not',()=>{
 for(const auto of [false,true]){
  const g=village(auto),before=g.popNow(0);g.tribe(0).food=growthFoodNeed(village(true),0)+30;
  assert.ok(reserveSeconds(g,0)>=480);
  g.tickPeople(.1);
  if(auto)assert.equal(g.popNow(0),before+1,'healthy reserve grows');else assert.equal(g.popNow(0),before,'default games unchanged');
 }
});
test('Auto work still blocks births on a thin reserve',()=>{
 const g=village(true),before=g.popNow(0);g.tribe(0).food=foodDemand(g,0)*300;g.tickPeople(.1);assert.equal(g.popNow(0),before);
});
test('MAN3: manual play (Auto off) in a shared-routes world gets the same capped horizon and grows; default worlds keep the full horizon',()=>{
 const d=village(false);d.state.autoWorkEnabled=false;const full=growthFoodNeed(d,0);
 const m=village(true);m.state.autoWorkEnabled=false;
 assert.ok(growthFoodNeed(m,0)<full,'manual capped need is lower in autumn');
 const before=m.popNow(0);m.tribe(0).food=growthFoodNeed(m,0)+30;assert.ok(reserveSeconds(m,0)>=480);m.tickPeople(.1);
 assert.equal(m.popNow(0),before+1,'manual healthy reserve grows');
});
