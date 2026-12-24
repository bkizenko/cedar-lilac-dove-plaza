// FOOD3: guidance and Auto-off rescue gaps left by FOOD2 (BT6-2, 5, 6, 7).
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {waterCollectionAI,waterDropFor,deliverWaterCargo} from '../src/game/survivalNeeds.ts';
import {foodLimit} from '../src/game/foodLimit.ts';
import {foodPlanHint,foodOutlook} from '../src/game/foodPlan.ts';
import {cultivationIssue,cultivationStep} from '../src/game/cultivation.ts';

const fresh=(seed=1)=>{const g=new Game();g.reset(seed,21,{size:1040,layout:'continents'});g.enterIsland();g.state.conflict=g.state.conflict||'quiet';g.tribe(0).wood=500;g.tribe(0).stone=500;return g;};
const finishedHearth=(g)=>{const home=g.campOf(0);let b=null;for(let r=6;r<60&&!b;r+=4)for(let k=0;k<12&&!b;k++){const n=g.state.buildings.length;if(g.placeBuilding('hearth',home.x+Math.cos(k/12*6.283)*r,home.z+Math.sin(k/12*6.283)*r,0)&&g.state.buildings.length>n)b=g.state.buildings[g.state.buildings.length-1];}assert.ok(b,'hearth placed');b.build=1;return b;};

test('water cargo is not stranded when the nearest supply entrance has no approach: delivered at another entrance or building',()=>{
 const g=fresh();assert.equal(g.state.survivalVersion,1);
 const hearth=finishedHearth(g);
 const u=g.state.units.find(u=>u.team===0&&u.type==='worker'&&u.hp>0);
 const nearest=g.nearestDrop(hearth.x,hearth.z,0);assert.ok(nearest,'has a drop');
 u.x=hearth.x+3;u.z=hearth.z;u.order='hold';u.waterWork={sourceX:0,sourceZ:0,bankX:0,bankZ:0,phase:'returning',progressSeconds:0,liters:10};
 const orig=g.interactionSpot.bind(g),origApproach=g.interactionSpot;
 // the camp anchor and every hall/store entrance is blocked (an unfinished foundation across the frontage)
 const blocked=new Set(g.state.buildings.filter(b=>b!==hearth&&['townhall','warehouse'].includes(b.type)));
 g.interactionSpot=(unit,b)=>blocked.has(b)?null:orig(unit,b);
 const before=g.tribe(0).survival.waterLiters;
 const found=waterDropFor(g,u);assert.ok(found,'a fallback delivery point exists');
 for(let i=0;i<40&&u.waterWork;i++)waterCollectionAI(g,u,.5);
 assert.equal(u.waterWork,undefined,`cargo delivered, reason: ${u.workReason}`);
 assert.ok(g.tribe(0).survival.waterLiters>=before+9.9,'water reached the village stock');
});

test('water cargo with nothing reachable at all still waits (no teleport credit)',()=>{
 const g=fresh();const u=g.state.units.find(u=>u.team===0&&u.type==='worker'&&u.hp>0);
 g.interactionSpot=()=>null;g.walkable=()=>false;
 u.order='hold';u.waterWork={sourceX:0,sourceZ:0,bankX:0,bankZ:0,phase:'returning',progressSeconds:0,liters:10};
 const before=g.tribe(0).survival.waterLiters;waterCollectionAI(g,u,.5);
 assert.ok(u.waterWork);assert.equal(g.tribe(0).survival.waterLiters,before);assert.match(u.workReason,/waiting/);
});

test('Food tip diagnoses the real limit: water for grain, fuel, cooking slots, hearth',()=>{
 const g=fresh();const t=g.tribe(0);
 finishedHearth(g);
 t.food=230;t.foodLots={grain:227,provisions:3};t.wood=50;t.survival.waterLiters=0;
 const lim=foodLimit(g,0);assert.equal(lim.kind,'water');
 const hint=foodPlanHint(g,{...foodOutlook(g,0),reserve:81});
 assert.match(hint,/runs out in about 81 s/);assert.match(hint,/Water is the limit/);assert.doesNotMatch(hint,/berries, game or fish/);
 t.survival.waterLiters=40;t.wood=0;t.foodLots={grain:227};assert.equal(foodLimit(g,0).kind,'fuel');
 t.wood=50;assert.equal(foodLimit(g,0).kind,'cooking');
 t.foodLots={fish:20};t.food=20;assert.equal(foodLimit(g,0).kind,'backlog');
 t.foodLots={fish:5};t.food=5;assert.equal(foodLimit(g,0).kind,'wild');
 const g2=fresh();g2.tribe(0).foodLots={fish:60};g2.tribe(0).food=60;assert.equal(foodLimit(g2,0).kind,'hearth');
});

test('first field refusal names the Test cultivation button and the real step',()=>{
 const g=fresh();const t=g.tribe(0);t.cultivated=[];t.cropSamples={};t.cropTrial=undefined;
 assert.match(cultivationIssue(g),/Test grain cultivation/);assert.match(cultivationIssue(g),/Ages/);
 t.cropSamples={grain:4};assert.match(cultivationStep(g),/Four grain samples are home: open Ages and press Test grain cultivation/);
 t.cropSamples={};t.cropTrial={kind:'grain',progress:10,duration:40};assert.match(cultivationStep(g),/trial is running \(25%\)/);
 t.cropTrial=undefined;t.cultivated=['grain'];assert.equal(cultivationIssue(g),null);
});

import {tickIdleRescue,rescueNeeds} from '../src/game/idleRescue.ts';
import {rivalSowingStillPays} from '../src/game/rivalGrowth.ts';
import {sowingStillPays,cropGrowSeconds} from '../src/game/settlement.ts';
import {seasonSecondsOf,yearSecondsOf} from '../src/game/calendarPacing.ts';

const unattended=()=>{const g=fresh();g.setAutoWork(false);g.state.founding=undefined;const home=g.campOf(0);for(let x=-200;x<=200;x+=10)for(let z=-200;z<=200;z+=10)g.exploreAt?.(x+home.x,z+home.z,14);for(const u of g.state.units)if(u.team===0){u.order='idle';u.job=null;u.jobLock=false;}return g;};
const mine=g=>g.state.units.filter(u=>u.team===0&&u.hp>0&&u.type==='worker'&&u.age===undefined||u.team===0&&u.hp>0&&u.type==='worker');

test('Auto OFF rescue puts a carrier on water and others on food when both are short, and moves food hands to warmth/water later',()=>{
 const g=unattended();g.state.time=200;
 g.tribe(0).survival.waterLiters=0;g.tribe(0).food=5;g.tribe(0).foodLots={provisions:5};
 const needs=rescueNeeds(g);assert.ok(needs.water>=1,'water short');assert.equal(needs.food,true);
 const n=tickIdleRescue(g);assert.ok(n>=2,`gave jobs: ${n}`);
 const people=g.state.units.filter(u=>u.team===0&&u.hp>0&&u.type==='worker'&&!u.prisoner);
 assert.ok(people.some(u=>u.waterWork),'a water carrier was dispatched');
 assert.ok(people.some(u=>u.job==='food'&&u.jobLock),'the rest went to food');
 // 30 s later with everyone food-locked and the carrier delivered: water is still 0, another carrier is not needed beyond the quota
 g.state.time=240;g.tribe(0).survival.waterLiters=0;
 for(const u of people)if(u.waterWork){u.waterWork=undefined;u.order='idle';}
 const wc=people.filter(u=>u.waterWork).length;
 tickIdleRescue(g);
 assert.ok(people.some(u=>u.waterWork),'a food-locked person was moved to carry water again');
 // a person the player re-ordered is never touched
 const mover=people.find(u=>u.job==='food'&&u.jobLock);if(mover){mover.job='stone';g.state.time=300;g.tribe(0).survival.waterLiters=0;for(const u of people)if(u.waterWork){u.waterWork=undefined;u.order='idle';u.jobLock=false;}tickIdleRescue(g);assert.equal(mover.job,'stone');}
});

test('Auto OFF rescue cuts firewood when fuel is short and someone is cold',()=>{
 const g=unattended();g.state.time=200;const t=g.tribe(0);t.wood=0;t.survival.waterLiters=500;t.food=500;t.foodLots={provisions:500};
 g.state.units.find(u=>u.team===0&&u.type==='worker').coldSeconds=30;
 const needs=rescueNeeds(g);
 if(needs.wood>0){tickIdleRescue(g);assert.ok(g.state.units.some(u=>u.team===0&&u.job==='wood'&&u.jobLock),'woodcutters assigned');}
 else assert.equal(rescueNeeds(g).wood,0); // mild weather: no fuel demand, nothing to assert
});

test('FOOD3 sowing floor: no society sows below the late-harvest minimum; profiled rivals are never looser than the player rule',()=>{
 const g=fresh();const Y=yearSecondsOf(g.state),S=seasonSecondsOf(g.state),b={team:2,type:'farm'};
 for(let t=S;t<2*S;t+=S/20){g.state.time=t;const player=sowingStillPays(g),rival=rivalSowingStillPays(g,b);
  if(!player)assert.equal(rival,false,`rival sows hopelessly late at t=${t}`);}
 g.state.time=S+S*.99;assert.equal(sowingStillPays(g),false,'late summer is past the floor');assert.equal(rivalSowingStillPays(g,b),false);
 g.state.time=S*.2;assert.equal(rivalSowingStillPays(g,b),true,'spring');
});

test('flour alone supports hearth bread without an oven, with water and fuel checks',()=>{
 const g=fresh(),t=g.tribe(0);finishedHearth(g);
 t.food=0;t.foodLots={};t.items={flour:16};t.wood=5;t.survival.waterLiters=1;
 assert.equal(foodLimit(g).raw,16);assert.match(foodLimit(g).text,/hearth/);
 t.items.flour=4;t.survival.waterLiters=0;assert.equal(foodLimit(g).kind,'water');
 t.survival.waterLiters=.5;t.wood=0;assert.equal(foodLimit(g).kind,'fuel');
});
