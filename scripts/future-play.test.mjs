// A ready-made town of the Electric Age that lives by what it learns: a rival on its own and the player's Auto go on into the Atomic Age by building a reactor and running it, on real goods, and nobody starves for it.
import test from 'node:test';import assert from 'node:assert/strict';
import {town,run,saved,atStores} from './helpers/future.mjs';
import {ensureMethodsState} from '../src/game/methods/index.ts';
import {ageProgress,agePracticeIssue} from '../src/game/methods/ages.ts';
import {topicsOf} from '../src/game/methods/tinker.ts';
import {evidenceMissing,readCounter} from '../src/game/methods/insight.ts';
import {FUTURE_METHOD_DEFS} from '../src/game/methods/defs-future.ts';
import {INDUSTRY_METHOD_DEFS} from '../src/game/methods/defs-industrial.ts';
import {ELECTRIC_METHOD_DEFS} from '../src/game/methods/defs-electric.ts';
import {knows} from './helpers/eras.mjs';
import {planAgeBuilding,workAgeBuildings} from '../src/game/ages/runtime.ts';
import {recipeSkill} from '../src/game/skillRuntime.ts';
import {FUTURE_RECIPES} from '../src/game/eras/ages.ts';
import {gridOf} from '../src/game/ladder/power.ts';
test('every craft can be reached: its evidence is something these people can do, and the work trains the right hands',()=>{
 for(const r of Object.keys(FUTURE_RECIPES))assert.ok(recipeSkill(r),r+' trains nobody');
});
for(const team of [1,0])test(`${team?'a rival':'the player on Auto'} at the Electric Age: from ore to a running reactor, and the next age comes by itself`,()=>{
 const f=town(team,7,44),{g,t}=f;ensureMethodsState(g.state).teams[String(team)]={};knows(f,...INDUSTRY_METHOD_DEFS.map(d=>d.id),...ELECTRIC_METHOD_DEFS.map(d=>d.id),...FUTURE_METHOD_DEFS.filter(d=>d.eraHint===7).map(d=>d.id));
 f.power(3);f.seam('uranium',70,90,200);for(const k of ['warehouse','machineShop','ironworks','enrichmentWorks'])f.add(k);f.at('uraniumMine',66,86);if(team===0)g.state.autoWorkEnabled=true;
 const p0=ageProgress(g,team,8);assert.ok(!p0.ready);const enriching=FUTURE_METHOD_DEFS.find(d=>d.id==='power.enriching');assert.deepEqual(evidenceMissing(g,team,enriching),[],'a seam and enough current are reason enough');assert.ok(topicsOf(g,team).some(x=>x.d.id==='power.enriching'),'somebody will puzzle over it');
 // the craft once known, the work is theirs
 knows(f,...INDUSTRY_METHOD_DEFS.map(d=>d.id),...ELECTRIC_METHOD_DEFS.map(d=>d.id),...FUTURE_METHOD_DEFS.filter(d=>d.eraHint===7||['power.enriching','power.reactor','record.radar'].includes(d.id)).map(d=>d.id));
 for(const m of Object.values(g.state.methods.teams[String(team)]))m.holders=f.people.slice(0,8).map(u=>u.id);Object.assign(t.items,{steel:20,lead:4,copperWire:60});const alive=g.popNow(team);
 const top=()=>{Object.assign(t,{wood:900,stone:900,iron:200,copper:200});t.survival.waterLiters=Math.max(600,t.survival.waterLiters);t.items.coal=40;atStores(f);};let placed=null;
 const step=()=>{top();workAgeBuildings(g,team);if(!placed){const b=g.state.buildings.find(b=>b.team===team&&b.type==='reactor');if(b){placed=b;b.build=1;b.hp=b.maxHp;g.rebuildWalk();}else{const k=planAgeBuilding(g,team);if(k&&k!=='reactor'){const x=g.state.buildings.at(-1);x.build=1;x.hp=x.maxHp;g.rebuildWalk();}}}};
 let next=0;run(g,1500,()=>{if(g.state.time>=next){next=g.state.time+8;step();}return readCounter(g,team,'practice:tendReactor')>=1;});
 assert.ok(t.items.spentFuel>=1);const now=()=>JSON.stringify([gridOf(g,team).stations,placed.service,g.state.time,g.state.future.cores]);const first=now();run(g,2);assert.ok(gridOf(g,team).supply>=20,first+now());assert.equal(agePracticeIssue(g,team),null,'the age is what they do');assert.ok(g.popNow(team)>=alive);
 g.commitAge(team,'econ');assert.equal(t.age,8);assert.equal(saved(g).tribe(team).age,8);
});
