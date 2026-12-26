// A town left to itself turns the ore in its store into metal: copper at the kiln, coke, pig iron and soft iron with coal, without being told and for rivals and player alike.
import test from 'node:test';import assert from 'node:assert/strict';
import {town,run,atStores} from './helpers/future.mjs';import {knows} from './helpers/eras.mjs';import {workAgeBuildings} from '../src/game/ages/runtime.ts';import {METAL_WORK,METAL_KEPT} from '../src/game/ages/metalWork.ts';import {PRODUCTION_RECIPES} from '../src/game/production.ts';import {matchesWorkplace} from '../src/game/workplaceTypes.ts';
const works=(f,goods,open)=>{const t=f.g.tribe(f.team);Object.assign(t,{copper:0,iron:0,wood:0,copperMetallurgyVersion:1,ironMetallurgyVersion:1});t.items={...goods};f.g.state.autoWorkEnabled=true;atStores(f);{const e=f.g.state.time+120;run(f.g,199,()=>f.g.state.time>=e);};return f.g.state.production.projects.filter(p=>p.team===f.team).map(p=>p.recipe);};
test('every row names a real recipe of its own workplace',()=>{for(const[type,rows]of Object.entries(METAL_WORK))for(const r of rows)assert.ok(PRODUCTION_RECIPES[r.recipe]&&matchesWorkplace(type,PRODUCTION_RECIPES[r.recipe].workplace),`${type} ${r.recipe}`);});
for(const team of [0,1])test(`ore, coal and idle hands become work under way (${team?'a rival':'the player on Auto'})`,()=>{
 const f=town(team,7,24);f.add('warehouse');f.add('warehouse');f.add('kiln');f.add('ironworks');if(f.g.state.methods)knows(f,'metal.oreSmelting','kiln.coking','metal.blastFurnace','metal.ironSmelting');f.g.rebuildWalk();
 const begun=works(f,{copperOre:60,charcoal:20,coal:80,ironOre:60,coke:20,pigIron:20});assert.ok(begun.includes('smeltCopper'),begun.join());assert.ok(begun.includes('puddleIron')||begun.includes('smeltPigIron'),begun.join());
});
test('nothing is smelted once there is enough metal',()=>{
 const f=town(1,7,24);f.add('warehouse');f.add('warehouse');f.add('kiln');f.add('ironworks');f.g.rebuildWalk();const t=f.g.tribe(1);t.items={copperOre:60,charcoal:20,pigIron:40};t.copper=t.iron=500;f.g.state.autoWorkEnabled=true;{const e=f.g.state.time+120;run(f.g,199,()=>f.g.state.time>=e);};const begun=(f.g.state.production?.projects??[]).filter(p=>p.team===1).map(p=>p.recipe);
 assert.ok(!begun.includes('smeltCopper')&&!begun.includes('puddleIron')&&!begun.includes('smeltPigIron'),begun.join());assert.ok(METAL_KEPT.copper<100);
});
