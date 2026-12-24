// One Auto: the food rules of the player's village hold for every people.
import test from 'node:test';import assert from 'node:assert/strict';
import {village,bothPeoples} from './one-auto-world.mjs';
import {foodDemand,calendar,yearSeconds} from '../src/game/settlement.ts';
import {foodGuardActive,foodGuardHolds,foodGuardPullHands,urgentFoodResponse} from '../src/game/foodGuard.ts';
import {planFoodField,outlookFoodUrgency} from '../src/game/foodPlan.ts';
import {labourFloors,labourBoosts} from '../src/game/autoLabour.ts';
import {deepCold} from '../src/game/coldRoutine.ts';
const seconds=(v,s)=>v.food(s*Math.max(.055,foodDemand(v.g,v.team)));
bothPeoples(test,'a thin larder holds a share of the hands to food and calls woodcutters back',team=>{
 const v=village(team),{g,crew}=v;const tree=v.node('trees','tree',10,44);for(const x of [-14,-10,-6])v.node('forage','forage',x,44);
 for(const u of crew)Object.assign(u,{order:'gather',job:'wood',node:tree});
 seconds(v,2000);assert.equal(foodGuardActive(g,team),false,'plenty in store');assert.equal(foodGuardPullHands(g,team),0);
 g.state.time+=4;seconds(v,100);assert.equal(foodGuardActive(g,team),true);
 const held=crew.filter(u=>foodGuardHolds(g,u)).length;assert.ok(held>=Math.ceil(crew.length*.4),`held ${held}`);
 assert.ok(foodGuardPullHands(g,team)>=1);const free=crew.find(u=>u.order==='idle'&&foodGuardHolds(g,u));free.workCheckAt=0;g.workBoard.reset();g.workBoard.assign(g,free);
 assert.equal(free.job,'food',free.workReason);
});
bothPeoples(test,'widespread hunger is an emergency for everybody',team=>{
 const v=village(team),{g,crew}=v;v.food(0);for(const u of crew)u.hunger=70;assert.equal(urgentFoodResponse(g,crew[0]),true);
 assert.equal(crew.every(u=>foodGuardHolds(g,u)),true);
});
bothPeoples(test,'fields are laid in spring for the mouths there are, and none in autumn',team=>{
 const v=village(team,{people:12}),{g}=v;seconds(v,300);assert.equal(calendar(g).phase,0);
 const farms=()=>g.state.buildings.filter(b=>b.team===team&&b.type==='farm').length;
 assert.equal(planFoodField(g,team),true);assert.ok(farms()>=1);assert.ok(g.tribe(team).seeds<100,'real seed is paid');
 const w=village(team,{people:12});w.g.state.time=yearSeconds(w.g)*.6;assert.equal(planFoodField(w.g,team),false,'the harvest comes first');
});
bothPeoples(test,'stores that will not last until spring raise the call for food from summer on',team=>{
 const v=village(team),{g}=v;g.state.time=yearSeconds(g)*.6;seconds(v,200);assert.ok(outlookFoodUrgency(g,team)>0);
 seconds(v,1e6);assert.equal(outlookFoodUrgency(g,team),null);
});
bothPeoples(test,'low stocks of logs and stone draw a bounded crew once food is safe',team=>{
 const v=village(team,{wood:2,stone:0}),{g,crew}=v;seconds(v,2000);const f=labourFloors(g,g.popNow(team),team);assert.ok(f.wood>=40&&f.stone>=30);
 const b=labourBoosts(g,crew[0]);assert.ok(b.wood>0&&b.stone>0);
 const tree=v.node('trees','tree',10,44,500);for(const u of crew.slice(1,6))Object.assign(u,{order:'gather',job:'wood',node:tree});assert.equal(labourBoosts(g,crew[0]).wood,0,'enough cutters are out');
 g.state.time+=1;seconds(v,60);assert.equal(labourBoosts(g,crew[0])?.wood??0,0,'not while food is short');
});
test('Auto off leaves the player alone and never stops another people',()=>{
 const v=village(0,{auto:false}),{g}=v;assert.equal(planFoodField(g,0),false);assert.equal(labourBoosts(g,v.crew[0]),null);
 const r=village(1);assert.equal(r.g.state.autoWorkEnabled,false);assert.equal(planFoodField(r.g,1),true);
});
test('the coldest weeks count for every people with hearths',()=>{for(const team of [0,1]){const v=village(team);v.g.state.time=yearSeconds(v.g)*.88;const cold=v.g.clockState().weather;assert.equal(deepCold(v.g,team),Number(cold.match(/(-?\d+)°C/)?.[1]??10)<=2,cold);}});
bothPeoples(test,'in winter ground is cleared ahead for spring, only with seed beyond what the standing fields need',team=>{
 const v=village(team,{people:12}),{g}=v;g.state.time=yearSeconds(g)*.85;seconds(v,900);v.put('farm',-30,60);v.tribe.seeds=5;assert.equal(planFoodField(g,team),false);
 v.tribe.seeds=100;g.state.time+=21;assert.equal(planFoodField(g,team),true);
});
test('one plot still being cleared does not hold up the others a village on Auto is short of',()=>{
 const v=village(0,{people:20}),{g}=v;seconds(v,900);let n=0;for(let i=0;i<4;i++){if(planFoodField(g,0))n++;g.state.time+=21;}assert.ok(n>=2,String(n));
});
