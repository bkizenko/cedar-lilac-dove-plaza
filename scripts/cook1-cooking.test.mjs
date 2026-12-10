// COOK1: raw grain is cooked beside raw fish; the Auto hearth cap follows the raw backlog.
import {autoScope} from '../src/game/autoScope.ts';autoScope.startsNewBuildings=true; // legacy Auto growth planner under test (Boris 12-09: live default no longer starts new buildings)
import{foodDemand,reserveSeconds}from'../src/game/settlement.ts';
import test from 'node:test';import assert from 'node:assert/strict';
import{nativeDairyVillage}from'./helpers/native-dairy-village.mjs';import{decodeGame}from'../src/game/persistence.ts';
import{reviewAutomaticFoodProcessing}from'../src/game/cerealProcessing.ts';import{autoHearthCap,COOK_RULES}from'../src/game/cerealRules.ts';
test('autoHearthCap: pop rule unchanged without a backlog, grows with raw stock, bounded',()=>{
 assert.equal(autoHearthCap(5,0),2);assert.equal(autoHearthCap(74,0),8);assert.equal(autoHearthCap(74,2000),8+COOK_RULES.maxExtraHearths-1);assert.equal(autoHearthCap(74,99999),8+COOK_RULES.maxExtraHearths);assert.equal(autoHearthCap(8,100),2);
});
function village(flow){const f=nativeDairyVillage(),g=decodeGame(structuredClone(f.save));if(flow){g.state.worldOptions={...(g.state.worldOptions||{}),flowFieldVersion:1};g.state.autoWorkEnabled=true;}
 const home=g.campOf(0);for(let i=0;i<7;i++)g.state.buildings.push(g.makeBld('hearth',home.x+8+(i%4)*7,home.z+8+Math.floor(i/4)*7,0)); // FAM6 cookSlots wants a hearth per 100 raw: enough standing hearths that no site is laid (builders would take the hands first) and the tests see cooking itself
 const t=g.tribe(0);t.food=400;t.foodLots={fish:60,grain:340};t.survival.waterLiters=200;t.wood=200;return g;}
const kinds=g=>(g.state.production?.projects||[]).filter(p=>p.team===0&&!['complete','lost'].includes(p.phase)).map(p=>p.recipe);
test('urgent kitchen with more raw grain than fish starts porridge first (shared-routes Auto)',()=>{
 const g=village(true);g.state.paused=false;for(let i=0;i<6&&!kinds(g).includes('cookPorridge');i++){g.step(.2);reviewAutomaticFoodProcessing(g,0);}
 assert.ok(kinds(g).includes('cookPorridge'),JSON.stringify(kinds(g)));
});
test('grain-only larder (no fish) still starts porridge at low ready reserve',()=>{
 const g=village(true);const t=g.tribe(0);t.foodLots={grain:600};t.food=600;g.state.paused=false;for(let i=0;i<6&&!kinds(g).includes('cookPorridge');i++){g.step(.2);reviewAutomaticFoodProcessing(g,0);}
 assert.ok(kinds(g).includes('cookPorridge'),JSON.stringify(kinds(g)));
});
test('every adult on non-raw food work and ready reserve nearly out: grain is still cooked (starvingWithRaw)',()=>{
 const g=village(true);const t=g.tribe(0);t.foodLots={grain:600};t.food=600;
 const node=g.state.forage?.[0];assert.ok(node);
 for(const u of g.state.units)if(u.team===0&&u.type==='worker'){u.order='gather';u.job='food';u.node={...node,kind:'tuberPatch'};u.carry=0;}
 g.state.paused=false;for(let i=0;i<8&&!kinds(g).includes('cookPorridge');i++){g.step(.2);reviewAutomaticFoodProcessing(g,0);}
 assert.ok(kinds(g).includes('cookPorridge'),JSON.stringify(kinds(g)));
});
test('COOK2: with a reserve of 250-400 s every food hand is still drawn to the hearth',()=>{
 const g=village(true);const t=g.tribe(0);const d=foodDemand(g,0);t.foodLots={grain:600,provisions:320*d};t.food=600+320*d;
 const r=reserveSeconds(g,0);assert.ok(r>250&&r<390,String(r));
 const node=g.state.forage?.[0];
 for(const u of g.state.units)if(u.team===0&&u.type==='worker'){u.order='gather';u.job='food';u.node={...node,kind:'tuberPatch'};u.carry=0;}
 g.state.paused=false;for(let i=0;i<8&&!kinds(g).includes('cookPorridge');i++){g.step(.2);reviewAutomaticFoodProcessing(g,0);}
 assert.ok(kinds(g).includes('cookPorridge'),JSON.stringify(kinds(g)));
});
import{autoGrowthWants,COOK_AUTO}from'../src/game/autoGrowth.ts';import{planPlayerCookingHearth}from'../src/game/cerealProcessing.ts';
test('COOK2: raw grain piling up earns a grinding stone, then an oven; raw fish earns more smokehouses (Auto, shared routes only)',()=>{
 const g=village(true),t=g.tribe(0),home=g.campOf(0);t.foodLots={grain:COOK_AUTO.grainForMill+50,fish:0};t.food=400;
 assert.ok(autoGrowthWants(g,0).includes('grindingStone'),JSON.stringify(autoGrowthWants(g,0)));assert.ok(!autoGrowthWants(g,0).includes('oven'));
 g.state.buildings.push(g.makeBld('grindingStone',home.x-12,home.z+12,0));assert.ok(autoGrowthWants(g,0).includes('oven'));
 g.state.buildings.push(g.makeBld('smokehouse',home.x+14,home.z-12,0));t.foodLots={grain:0,fish:450};t.wood=200;assert.ok(autoGrowthWants(g,0).includes('smokehouse'));
 const off=village(false);off.tribe(0).foodLots={grain:900};assert.ok(!autoGrowthWants(off,0).includes('grindingStone'),'default worlds untouched');
});
test('COOK2: with a big raw backlog the new Auto hearth is placed beside the storehouse farthest from the hearths',()=>{
 const g=village(true),t=g.tribe(0),home=g.campOf(0);t.foodLots={grain:900};t.food=900;
 {const hs0=g.state.buildings.filter(b=>b.type==='hearth');g.state.buildings=g.state.buildings.filter(b=>!hs0.slice(1).includes(b));}
 const w=g.makeBld('warehouse',home.x-30,home.z-30,0);g.state.buildings.push(w);const before=g.state.buildings.filter(b=>b.type==='hearth').length;
 g.state.paused=false;g.step(.2);planPlayerCookingHearth(g);
 const hs=g.state.buildings.filter(b=>b.type==='hearth');assert.equal(hs.length,before+1);const nh=hs[hs.length-1];assert.ok(Math.hypot(nh.x-w.x,nh.z-w.z)<=23,String(Math.hypot(nh.x-w.x,nh.z-w.z)));
});
