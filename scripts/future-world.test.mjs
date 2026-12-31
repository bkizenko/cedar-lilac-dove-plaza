// A town on another world has its own map: the ordinary generator, no water or life, real people and stores from the ship, air to make, and a way home that keeps both worlds.
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {town,run} from './helpers/future.mjs';
import {encodeGame,decodeGame,validateGameSave} from '../src/game/persistence.ts';
import {found,COLONY} from '../src/game/eras/solar/colony.ts';
import {land,report,resume,takeReport,worldRequest,worldSeed} from '../src/game/eras/solar/world.ts';
import {buildingEraIssue} from '../src/game/methodGates.ts';
import {beginProduction,productionIssue,PRODUCTION_RECIPES} from '../src/game/production.ts';
import {serviceLine} from '../src/game/ages/runtime.ts';
import {gridOf} from '../src/game/ladder/power.ts';
import {generateWorld} from '../src/game/worldgen.ts';
const home=town(0,10,30),c=found(home.g,0,'mars',9,{...COLONY.load},3);c.air=40;
const g=new Game();g.reset(worldSeed(home.g.state.seed,'mars',c.id),21,worldRequest(home.g.state));land(g,home.g.state,c,'old-world');
test('the ground is made by the same generator, with no water and nothing alive; the people of the ship stand on it with their stores',()=>{
 assert.equal(g.state.worldOptions.airless,1);assert.equal(g.world.rivers.length,0);assert.ok([...g.world.heights].every(h=>h>g.world.waterY));assert.equal(g.state.trees.length+g.state.fish.length+g.state.wildlife.length+g.state.forage.length,0);assert.ok(g.state.iron.length+g.state.stones.length>0);
 assert.equal(g.popNow(0),9);assert.ok(g.state.tribes.slice(1).every(t=>!t.alive));assert.equal(g.tribe(0).age,10);assert.ok(g.state.buildings.some(b=>b.type==='airWorks'));assert.ok(g.tribe(0).items.solarPanel>=4);assert.ok(g.tribe(0).food>=100);
 const plain=generateWorld(77,21,{size:1040,preset:'desert'}),bare=generateWorld(77,21,{size:1040,preset:'desert',airless:1});assert.deepEqual(plain.heights,bare.heights);assert.equal(plain.options.airless,undefined);assert.ok(plain.waterY>bare.waterY);
});
test('fields, herds and huts stay at home; domes and air works make no sense there',()=>{
 for(const t of ['farm','pen','hut','house','dock','well','hearth'])assert.match(buildingEraIssue(g,t,0),/without air/,t);for(const t of ['dome','airWorks','solarField','warehouse'])assert.equal(buildingEraIssue(g,t,0),null,t);assert.match(buildingEraIssue(home.g,'dome',0),/world without air/);
});
test('air runs down as they breathe, is made by real work with current, and its lack kills',()=>{
 const hour=12;g.dayPhase=()=>hour/24;const works=g.state.buildings.find(b=>b.type==='airWorks'),t=g.tribe(0);g.state.time+=1;assert.ok(gridOf(g,0).supply>0,'daylight');const a=g.state.away.town.air;run(g,45,()=>g.state.away.town.air<a-1);
 const u=g.state.units.find(u=>productionIssue(g,'makeAir',works.id,u.id)===null);assert.ok(u,productionIssue(g,'makeAir',works.id,g.state.units[0].id));const before=g.state.away.town.air,loop=g.state.away.town.loops.air;assert.equal(beginProduction(g,'makeAir',works.id,u.id),true);const p=g.state.production.projects.at(-1);run(g,PRODUCTION_RECIPES.makeAir.workSeconds*2+90,()=>p.phase==='complete');assert.ok(g.state.away.town.air>before);assert.ok(g.state.away.town.loops.air>loop);
 assert.match(serviceLine(g,works),/Air \d+/);const water=t.survival.waterLiters;assert.ok(water>0);const kept=g.state.away.town.air;g.state.away.town.air=0;const hp=g.state.units[0].hp;run(g,45,()=>g.state.units[0].hp<hp*.9);g.state.away.town.air=kept+30;
});
test('the place is saved and comes back as it was, the same ground without a sea',()=>{
 const raw=JSON.parse(JSON.stringify(encodeGame(g)));validateGameSave(raw);const back=decodeGame(raw);assert.equal(back.world.rivers.length,0);assert.equal(back.world.waterY,g.world.waterY);assert.equal(back.state.away.town.name,c.name);assert.equal(back.state.away.home.id,'old-world');assert.equal(back.popNow(0),g.popNow(0));
});
test('going home brings word of the town, and the next visit finds it grown by its own numbers',()=>{
 const word=report(g);assert.equal(word.people,g.popNow(0));const h=JSON.parse(JSON.stringify(home.g.state));assert.equal(takeReport(h,word,'mars-map'),true);const there=h.future.colonies.find(x=>x.id===c.id);assert.equal(there.map,'mars-map');assert.ok(Math.abs(there.loops.air-word.loops.air)<1e-9);assert.equal(takeReport({future:{colonies:[]},time:0},word,'x'),false);
 const built=g.state.buildings.length;there.people=14;there.parts=33;assert.equal(resume(g,there),true);assert.equal(g.popNow(0),14);assert.equal(g.tribe(0).items.steel,33);assert.equal(g.state.buildings.length,built,'what was built still stands');
});
test('planes, rockets and tanks are drawn as plain shapes where they are, and nothing is built before there are any',async()=>{
 const THREE=await import('three'),{EngineLayer,enginesAbout,engineShapes}=await import('../src/scene/engineLayer.ts'),{futureState}=await import('../src/game/eras/future.ts');
 const f=town(0,8),w=f.g;assert.equal(enginesAbout(w),false);const scene=new THREE.Scene(),layer=new EngineLayer(scene);w.spawnUnit('tank',0,70,0);const at=w.state.time;futureState(w.state).flights.push({id:1,team:0,foe:1,kind:'bomb',x:0,z:0,tx:100,tz:0,target:1,n:3,at,hit:at+10,back:at+20},{id:2,team:0,foe:1,kind:'rocket',x:0,z:0,tx:0,tz:100,target:1,n:1,at,hit:at+10,back:at+10});
 assert.equal(enginesAbout(w),true);w.state.time+=5;layer.sync(w,()=>true);const counts=scene.children.map(c=>c.count).sort();assert.deepEqual(counts,[1,1,1,3],'a tank is hull and turret (round 61)');for(const make of Object.values(engineShapes)){const g=make();assert.ok(g.getAttribute('position').count>50);g.dispose();}w.state.future.flights=[];w.state.units=w.state.units.filter(u=>u.type!=='tank');layer.sync(w,()=>true);assert.ok(scene.children.some(c=>c.count===1),'the wreck burns where the tank was lost');w.state.time+=600;layer.sync(w,()=>true);assert.ok(scene.children.every(c=>c.count===0));layer.dispose();assert.equal(scene.children.length,0);
});
test('every kind of world has landmarks nobody walks through or builds on, its own ores and its own storms; the giants have a deck and no ground',async()=>{
 const {landformsOf,footOf,FORMS,ORES,STORMS,STORM,stormNow,throughStorm,strangeGroundIssue,GROUND}=await import('../src/game/eras/solar/ground.ts'),{solarSystem,KINDS}=await import('../src/game/eras/solar/system.ts');
 for(const k of Object.keys(KINDS)){assert.ok(FORMS[k].rows.length&&ORES[k],k);}assert.equal(landformsOf(home.g).length,0,'none at home');
 const by=new Map();for(let seed=1;seed<4000&&by.size<3;seed+=7)for(const w of solarSystem(seed))if(['redDesert','fireMoon','gasGiant'].includes(w.kind)&&!by.has(w.kind))by.set(w.kind,{seed,w});
 for(const [kind,{seed,w}] of by){const old={...home.g.state,seed},town={...found(home.g,0,'mars',9,{...COLONY.load},3),world:w.id};const n=new Game();n.reset(worldSeed(seed,w.id,1),21,worldRequest(old,w.id));land(n,old,town,'old');
  assert.equal(n.state.away.kind,kind);const list=landformsOf(n);assert.ok(list.length>25,`${kind} ${list.length}`);const at=n.state.away.at;assert.ok(n.state.buildings.length>=4);
  for(const b of n.state.buildings)assert.ok(!list.some(f=>footOf(f).some(p=>Math.abs(p.x-b.x)<b.w*.4+p.r*.7&&Math.abs(p.z-b.z)<b.d*.4+p.r*.7)),'the town stands clear');
  const again=decodeGame(JSON.parse(JSON.stringify(encodeGame(n))));assert.deepEqual(landformsOf(again),list,'the same after a load');
  if(kind==='gasGiant'){assert.equal(n.walkable(at.x+GROUND.deck+6,at.z),false);assert.equal(n.walkable(at.x+40,at.z+30),true);assert.match(strangeGroundIssue(n,at.x+GROUND.deck,at.z,8,8),/cloud/);assert.equal(n.state.iron.length+n.state.stones.length+n.state.lodes.length,0);assert.equal(new Set(n.world.heights).size,1);}
  else{const f=list.find(f=>f.r>6&&f.kind!=='arch');assert.equal(n.walkable(f.x,f.z),false);assert.match(n.placementIssue('dome',f.x,f.z,0),/rock/);const kinds=new Set(n.state.lodes.map(l=>l.kind));assert.ok(kinds.size&&[...kinds].every(k=>ORES[kind].seams.includes(k)));}
  if(!STORMS[kind]){for(let t=0;t<20000;t+=50)assert.equal(stormNow({...n.state,time:t}),0);}else{let blown=0,all=0,least=1;for(let t=STORM.every;t<200000;t+=20){all++;const s={...n.state,time:t};if(stormNow(s)>0)blown++;least=Math.min(least,throughStorm(s));}assert.ok(blown/all>.05&&blown/all<.35,`${kind} storms ${blown/all}`);assert.ok(Math.abs(least-(1-STORMS[kind].dims))<.01);}
 }
 assert.equal(by.size,3);
});
