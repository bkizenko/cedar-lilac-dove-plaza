// Classical Age buildings: open at their age and not before, each does its job with real goods and a real worker, a rival builds and works each one, saves keep them.
import test from 'node:test';import assert from 'node:assert/strict';
import {ageFixture,run,batch,openAtAge,rivalBuilds,saved} from './helpers/age-buildings.mjs';
import {AGE_BUILDINGS} from '../src/game/ages/table.ts';
import {agePeace,planAgeBuilding} from '../src/game/ages/runtime.ts';
import {serviceOn,bathHealth,harbourLight} from '../src/game/ages/serving.ts';
import {waterQuality} from '../src/game/waterQuality.ts';
import {recordPractice,enableSkillModel} from '../src/game/skillRuntime.ts';
import {tradeSpread} from '../src/game/tradeNeeds.ts';
import {ensureInjuriesState} from '../src/game/injuries.ts';
import {suppression} from '../src/game/forces/fire.ts';
import {buildingEraIssue} from '../src/game/methodGates.ts';
import {commissionWaterEngineering} from '../src/game/waterEngineering.ts';
const TYPES=Object.keys(AGE_BUILDINGS).filter(t=>AGE_BUILDINGS[t].age===3);
test('eight Classical buildings open with the Classical Age; the aqueduct and the long canal wait for it too',()=>{
 assert.equal(TYPES.length,8);openAtAge(TYPES,3);
 const {g,t}=ageFixture(0,2);for(const k of ['aqueduct','canal']){assert.match(buildingEraIssue(g,k,0),/Classical/);assert.match(commissionWaterEngineering(g,k,{x:0,z:0},{x:40,z:0}).reason,/Classical/);}
 t.age=3;for(const k of ['aqueduct','canal'])assert.equal(buildingEraIssue(g,k,0),null);
});
test('public baths: a third less illness and calmer people, paid for in wood and much water',()=>{
 const f=ageFixture(0,3),{g,t}=f;f.add('bathhouse');assert.equal(bathHealth(g,0),1);const wood=t.wood;batch(f,'fillBaths');
 assert.equal(bathHealth(g,0),.67);assert.equal(agePeace(g,0).calm,3);assert.ok(t.wood<=wood-6);assert.equal(bathHealth(g,1),1,'only for its own people');
});
test('theatre: a play rests tired people and lifts the mood',()=>{
 const f=ageFixture(0,3),{g,t}=f;f.add('theatre');t.items.cloth=1;for(const u of f.people)u.fatigue=.9;const p=()=>f.people.slice(4).reduce((n,u)=>n+u.fatigue,0);const before=p();
 batch(f,'stagePlays');assert.equal(t.items.cloth,0);assert.ok(p()<before-.15*8);assert.equal(agePeace(g,0).calm,4);
});
test('fountain house: far cleaner water, and it helps against fire close by',()=>{
 const f=ageFixture(0,3),{g,t}=f,b=f.add('fountainHouse');t.items.pottery=2;f.grow(40);const foul=waterQuality(g,0).contamination;assert.ok(foul>0);
 batch(f,'mendPipes');assert.ok(waterQuality(g,0).contamination<=foul*.35);assert.ok(suppression(g,b.x+8,b.z,0)>=.44);assert.equal(suppression(g,b.x+60,b.z,0),0);
});
test('mint: coins cost their metal, and coin in store narrows the loss in trade',()=>{
 const f=ageFixture(0,3),{g,t}=f;f.add('mint');t.copper=6;t.items.charcoal=2;const spread=tradeSpread(g,0,1);
 batch(f,'strikeCopper');assert.equal(t.items.coins,36);assert.equal(t.copper,0);assert.ok(tradeSpread(g,0,1)<=spread-.039);
 t.items.silver=2;batch(f,'strikeSilver');assert.equal(t.items.coins,92);
});
test('schoolhouse: the same work teaches a quarter more while lessons last',()=>{
 const f=ageFixture(0,3),{g,t}=f;enableSkillModel(g);f.add('schoolhouse');t.items.clay=2;const [a,b]=f.people.slice(-2),got=u=>u.skills?.x.building?.[4]??0;
 const a0=got(a);recordPractice(g,a,'building',40);const plain=got(a)-a0;batch(f,'holdLessons');const b0=got(b);recordPractice(g,b,'building',40);assert.ok(Math.abs((got(b)-b0)/plain-1.25)<1e-6);
});
test('hospital: the sick get up and wounds close faster',()=>{
 const heal=staffed=>{const f=ageFixture(0,3),{g,t}=f;ensureInjuriesState(g.state);f.add('hospital');t.items.cloth=1;const sick=f.people.at(-1),hurt=f.people.at(-2);
  if(staffed){sick.sickUntil=g.state.time+500;batch(f,'nurseSick');assert.ok(!(sick.sickUntil>g.state.time),'up again');}
  g.state.injuries.wounds=[{u:hurt.id,cause:'accident',sev:.4,sev0:.4,at:g.state.time,care:2,tend:99}];const end=g.state.time+40;run(g,60,()=>g.state.time>=end);return .4-(g.state.injuries.wounds[0]?.sev??0);};
 const slow=heal(false),fast=heal(true);assert.ok(fast>slow*1.6,`${slow} against ${fast}`);
});
test('harbour light: own boats near it take half the storm damage',()=>{
 const f=ageFixture(0,3),{g}=f,b=f.add('lighthouse');batch(f,'burnLight');
 assert.equal(harbourLight(g,{team:0,x:b.x+200,z:b.z}),.5);assert.equal(harbourLight(g,{team:0,x:b.x+500,z:b.z}),1);assert.equal(harbourLight(g,{team:1,x:b.x,z:b.z}),1);
});
test("mason's yard: stone in large lots for facing walls",()=>{
 const f=ageFixture(0,3),{t}=f;f.add('masonYard');const stone=t.stone;batch(f,'dressStoneYard');assert.equal(t.items.dressedStone,19);assert.equal(t.stone,stone-24);
 batch(f,'burnLimeYard');assert.equal(t.items.lime,10);t.items.marble=12;batch(f,'sawMarble');assert.equal(t.items.marbleSlab,9);
});
test('a rival builds each one for its own need and works it',()=>{
 const need={bathhouse:f=>{f.grow(22);f.add('well');},theatre:f=>{f.grow(24);f.t.items.cloth=6;},fountainHouse:f=>{f.grow(16);f.add('well');f.t.items.pottery=8;},mint:f=>{f.t.copper=30;f.t.items.charcoal=3;},
  schoolhouse:f=>{f.grow(20);f.t.items.clay=8;},hospital:f=>{f.grow(16);f.t.items.cloth=2;for(const u of f.people.slice(-5))u.sickUntil=f.g.state.time+5000;},
  lighthouse:f=>{f.add('dock');f.g.state.boats=[{id:f.g.id(),team:1,hp:100,x:300,z:300,capacity:4}];},masonYard:f=>{f.g.state.forces??={};f.add('warehouse');}};
 for(const type of TYPES)rivalBuilds(type,3,need[type]);
});
test('Auto builds from the same planner when the need is there, and not before',()=>{
 const f=ageFixture(0,3);f.g.state.autoWorkEnabled=true;assert.equal(planAgeBuilding(f.g,0),null);f.t.copper=30;assert.equal(planAgeBuilding(f.g,0),'mint');
});
test('a save keeps the buildings and what they are giving',()=>{
 const f=ageFixture(0,3),{g}=f;for(const type of TYPES)f.add(type);batch(f,'fillBaths');const back=saved(g);
 for(const type of TYPES)assert.ok(back.state.buildings.some(b=>b.type===type),type);assert.equal(serviceOn(back,0,'fillBaths'),true);
});
