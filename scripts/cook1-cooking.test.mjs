// COOK1: raw grain is cooked beside raw fish; the Auto hearth cap follows the raw backlog.
import test from 'node:test';import assert from 'node:assert/strict';
import{nativeDairyVillage}from'./helpers/native-dairy-village.mjs';import{decodeGame}from'../src/game/persistence.ts';
import{reviewAutomaticFoodProcessing}from'../src/game/cerealProcessing.ts';import{autoHearthCap,COOK_RULES}from'../src/game/cerealRules.ts';
test('autoHearthCap: pop rule unchanged without a backlog, grows with raw stock, bounded',()=>{
 assert.equal(autoHearthCap(5,0),2);assert.equal(autoHearthCap(74,0),8);assert.equal(autoHearthCap(74,2000),8+COOK_RULES.maxExtraHearths-1);assert.equal(autoHearthCap(74,99999),8+COOK_RULES.maxExtraHearths);assert.equal(autoHearthCap(8,100),2);
});
function village(flow){const f=nativeDairyVillage(),g=decodeGame(structuredClone(f.save));if(flow){g.state.worldOptions={...(g.state.worldOptions||{}),flowFieldVersion:1};g.state.autoWorkEnabled=true;}
 const home=g.campOf(0);for(let i=0;i<3;i++)g.state.buildings.push(g.makeBld('hearth',home.x+8+i*7,home.z+8,0));const t=g.tribe(0);t.food=400;t.foodLots={fish:60,grain:340};t.survival.waterLiters=200;t.wood=200;return g;}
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
