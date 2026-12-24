// Steam before its age: a toy for a skilled bronze people, a pump only where flooded pits, coal beside them, good metal and dear hands meet. It drains the pits,
// burns the seam and brings smoke. Most peoples never get past the toy. Player and rival alike.
import test from 'node:test';import assert from 'node:assert/strict';
import {ageFixture,run,saved} from './helpers/age-buildings.mjs';
import {atStores,knows,work} from './helpers/eras.mjs';
import {flooded,pitPace,handsDear,sooty,wetPits,STEAM} from '../src/game/eras/steam/index.ts';
import {eraIllness} from '../src/game/eras/hooks.ts';
import {evidenceMissing,methodDef,methodAdjacent,methodTrialIssue} from '../src/game/methods/index.ts';
import {agePeace,planAgeBuilding,serviceLine,workAgeBuildings} from '../src/game/ages/runtime.ts';
import {buildingEraIssue} from '../src/game/methodGates.ts';
import {productionIssue} from '../src/game/production.ts';
const ore=(g,left,x=40,z=60)=>{const n={id:g.id(),kind:'iron',x,z,y:4,amount:left,maxAmt:100,regenT:0,scale:1,rich:1};g.state.iron.push(n);return n;};
const coal=(g,amount=60,x=50,z=70)=>{g.state.ladderE=1;const n={id:g.id(),kind:'coal',x,z,y:4,amount,maxAmt:amount,regenT:0,scale:1,rich:1};(g.state.lodes??=[]).push(n);return n;};
const busy=f=>{for(const u of f.people)u.order='gather';};
for(const team of [0,1]){const who=team?'a rival':'the player';
test(`${who}: a low pit fills with water as it is dug out, and a high or fresh one does not`,()=>{
 const f=ageFixture(team,2),{g}=f,wet=ore(g,30),fresh=ore(g,90,60);assert.equal(flooded(g,wet),true);assert.equal(flooded(g,fresh),false);assert.equal(pitPace(g,wet),STEAM.wet);assert.equal(pitPace(g,fresh),1);
 const h=g.height.bind(g);g.height=(x,z)=>h(x,z)+40;assert.equal(flooded(g,wet),false,'a hill pit drains itself');
});
test(`${who}: the pump pays only where all four things meet; without one of them it stays a toy`,()=>{
 const all=(o={})=>{const f=ageFixture(team,3),{g,t}=f;knows(f,'metal.alloying','metal.bronzeCasting','power.steamToy','build.limeBurning','build.stoneDressing');t.iron=o.iron??30;t.productionPractice={consolidateIron:{batches:6,failedBatches:0,usefulOutputs:24,firstAt:0,lastAt:0,makers:[]}};if(!o.dry)ore(g,30);if(!o.coalless)coal(g);if(!o.idle)busy(f);else for(const u of f.people)u.order='idle';return evidenceMissing(g,team,methodDef('power.steamPump'));};
 assert.deepEqual(all(),[]);assert.ok(all({dry:true}).length);assert.ok(all({coalless:true}).some(x=>/coal/.test(x)));assert.ok(all({idle:true}).some(x=>/hands/.test(x)));assert.ok(all({iron:4}).some(x=>/iron/.test(x)));
 const f=ageFixture(team,2);knows(f,'metal.alloying');assert.equal(methodAdjacent(f.g,team,'power.steamPump'),false,'nobody jumps from a bronze pot to a pump');
 assert.ok(methodTrialIssue(f.g,team,'power.steamPump'));
});
test(`${who}: the pump dries the pits, opens deeper ore, burns the seam and fills the street with smoke`,()=>{
 const f=ageFixture(team,3),{g}=f;knows(f);assert.match(buildingEraIssue(g,'pumpHouse',team),/steam pump/);knows(f,'power.steamToy','power.steamPump');assert.equal(buildingEraIssue(g,'pumpHouse',team),null);
 const b=f.add('pumpHouse');assert.match(productionIssue(g,'pumpMine',b.id),/flooded pit/);const pit=ore(g,300,b.x+12,b.z+30);pit.maxAmt=1000;const old=ore(g,0,b.x+16,b.z+34);assert.match(productionIssue(g,'pumpMine',b.id),/coal seam/);const seam=coal(g,60,b.x+20,b.z+30);
 const calm=agePeace(g,team).calm,ill=eraIllness(g,team);work(f,'pumpMine');
 assert.equal(pitPace(g,pit),STEAM.dry);assert.ok(old.amount>=1,'a pit given up gives ore again from below the water');assert.equal(seam.amount,54);assert.equal(sooty(g,team),true);assert.equal(agePeace(g,team).calm,calm-STEAM.soot);assert.ok(eraIllness(g,team)>ill);assert.match(serviceLine(g,b),/^Pumping/);
 const back=saved(g);assert.equal(pitPace(back,back.state.iron[0]),STEAM.dry,'a save keeps it running');
 g.state.time+=STEAM.term*10;assert.equal(pitPace(g,pit),STEAM.wet,'nobody stokes it, and the water comes back');seam.amount=0;assert.match(productionIssue(g,'pumpMine',b.id),/coal seam/);
});
test(`${who}: puts the pump house by the flooded pit and stokes it`,()=>{
 const f=ageFixture(team,3),{g,t}=f;g.state.autoWorkEnabled=true;knows(f,'power.steamToy','power.steamPump');t.iron=20;const pit=ore(g,30);assert.notEqual(planAgeBuilding(g,team),'pumpHouse');
 g.state.buildings=g.state.buildings.filter(b=>b.hp>0&&g.finished(b));coal(g);t.iron=20;assert.equal(planAgeBuilding(g,team),'pumpHouse');const b=g.state.buildings.at(-1);assert.ok(Math.hypot(b.x-pit.x,b.z-pit.z)<=STEAM.reach);
 b.build=1;b.hp=b.maxHp;g.rebuildWalk();if(team)atStores(f);run(g,120,()=>{workAgeBuildings(g,team);return g.state.production?.projects.some(p=>p.recipe==='pumpMine');});assert.equal(wetPits(g,team).length,1);assert.equal(typeof handsDear(g,team),'boolean');
});}
