// Medieval buildings: open at their age and not before, each does its job with real goods and a real worker, a rival builds and works each one, saves keep them.
import test from 'node:test';import assert from 'node:assert/strict';
import {ageFixture,run,batch,openAtAge,rivalBuilds,saved} from './helpers/age-buildings.mjs';
import {AGE_BUILDINGS} from '../src/game/ages/table.ts';
import {agePeace,planAgeBuilding} from '../src/game/ages/runtime.ts';
import {serviceOn} from '../src/game/ages/serving.ts';
import {settlementCraftRate} from '../src/game/settlementSkills.ts';
import {tradeReviewSeconds} from '../src/game/tradeNeeds.ts';
import {tradeCapacityMax} from '../src/game/tradeFleet.ts';
import {ensureFireState,igniteBuilding,suppression} from '../src/game/forces/fire.ts';
import {foodSpoilage} from '../src/game/pantry.ts';
import {bookPracticeBonus} from '../src/game/lateAgeRules.ts';
import {PRODUCTION_RECIPES} from '../src/game/production.ts';
const TYPES=Object.keys(AGE_BUILDINGS).filter(t=>AGE_BUILDINGS[t].age===4);
test('eight Medieval buildings open with the Medieval Age',()=>{assert.equal(TYPES.length,8);openAtAge(TYPES,4);});
test('guild hall: every workshop of its people works a tenth faster while the masters meet',()=>{
 const f=ageFixture(0,4),{g,t}=f;f.add('guildHall');const shop=f.add('workshop');t.items.cloth=1;const rate=settlementCraftRate(g,shop,'weaveCloth');
 batch(f,'holdGuild');assert.ok(Math.abs(settlementCraftRate(g,shop,'weaveCloth')/rate-1.1)<1e-9);assert.equal(settlementCraftRate(g,{...shop,team:1},'weaveCloth'),1);
});
test('fulling mill: felt by the load, broadcloth fixed with alum',()=>{
 const f=ageFixture(0,4),{t}=f;f.add('fullingMill');t.items.cleanWool=16;batch(f,'fullFelt');assert.equal(t.items.felt,8);
 Object.assign(t.items,{woolCloth:9,alum:10});batch(f,'fullBroadcloth');assert.equal(t.items.broadcloth,9);
 const a=PRODUCTION_RECIPES.fullFelt,b=PRODUCTION_RECIPES.feltWool;assert.ok(a.workSeconds/a.outputs.felt<b.workSeconds/b.outputs.felt*.6);
});
test('monastery: the hungriest eat, people are calmer, and copied books speed every craft',()=>{
 const f=ageFixture(0,4),{g,t}=f;f.add('monastery');t.foodLots={provisions:2000,bread:8};t.food=2008;const poor=f.people.slice(-3);
 for(const u of poor)u.hunger=40;batch(f,'feedPoor');assert.ok(poor.every(u=>(u.hunger??0)<20));assert.equal(agePeace(g,0).calm,3);
 t.items.leather=2;assert.equal(bookPracticeBonus(g,0),0);batch(f,'copyBook');assert.equal(t.items.book,1);assert.ok(bookPracticeBonus(g,0)>0);
});
test('inn: trade offers come round a third more often, and partners deal in larger lots',()=>{
 const f=ageFixture(0,4),{g,t}=f;f.add('inn');t.foodLots={provisions:2000,bread:4};t.food=2004;const wait=tradeReviewSeconds(g,0),room=tradeCapacityMax(g,0);
 batch(f,'hostTraders');assert.ok(tradeReviewSeconds(g,0)<wait*.76);assert.equal(tradeCapacityMax(g,0),room+25);
});
test('bell tower: a real fire near a watched tower burns far slower, further off it does not',()=>{
 const f=ageFixture(0,4),{g}=f,b=f.add('bellTower'),near=f.add('hut'),far=g.makeBld('hut',b.x+120,b.z,0);g.state.buildings.push(far);ensureFireState(g.state);batch(f,'keepWatch');
 assert.equal(suppression(g,near.x,near.z,0),.5);assert.equal(suppression(g,far.x,far.z,0),0);
 const one=igniteBuilding(g,near,'raid',true),two=igniteBuilding(g,far,'raid',true),end=g.state.time+20;run(g,30,()=>g.state.time>=end);assert.ok(one.progress<two.progress*.75,`${one.progress} against ${two.progress}`);
});
test('great barn: room for 1200 food, which keeps longer when it is stacked',()=>{
 const f=ageFixture(0,4),{g,t}=f,cap=g.stockCap(0);f.add('titheBarn');assert.ok(g.stockCap(0)>=cap+1200);t.foodLots={grain:600};t.food=600;const loss=foodSpoilage(g,0);
 batch(f,'stackBarn');assert.ok(foodSpoilage(g,0)<loss*.7);
});
test('blast forge and armoury: a great load of ore to iron, iron to steel, steel and iron to swords',()=>{
 const f=ageFixture(0,4),{t}=f;f.knowIron();f.add('blastForge');f.add('armoury');t.iron=0;Object.assign(t.items,{ironOre:40,charcoal:40});
 batch(f,'blastIron');assert.equal(t.iron,26);batch(f,'makeSteelBar');assert.equal(t.items.steel,6);assert.equal(t.iron,18);
 batch(f,'forgeSwordSet');assert.equal(t.items.ironBlade,6);assert.equal(t.iron,2);t.items.steel=16;batch(f,'forgeSteelSet');assert.equal(t.items.steelBlade,6);
});
const need={guildHall:f=>{f.grow(28);for(const s of ['workshop','potter','tailor','kiln'])f.add(s);f.t.items.cloth=6;},fullingMill:f=>{f.t.items.cleanWool=30;},monastery:f=>{f.grow(24);f.t.foodLots.bread=100;f.t.food+=100;},
 inn:f=>{f.grow(20);f.t.foodLots.bread=100;f.t.food+=100;f.g.state.conflict='quiet';},bellTower:f=>{f.grow(24);ensureFireState(f.g.state);},titheBarn:f=>{f.add('warehouse');f.t.food=f.g.stockCap(f.team)*.95;f.t.foodLots={provisions:f.t.food};},
 blastForge:f=>{f.knowIron();f.add('forge');Object.assign(f.t.items,{ironOre:60,charcoal:20});f.t.iron=10;},armoury:f=>{f.add('barracks');f.t.iron=60;f.t.items.charcoal=9;}};
for(const half of [TYPES.slice(0,4),TYPES.slice(4)])test('a rival builds and works: '+half.join(', '),()=>{for(const type of half)rivalBuilds(type,4,need[type]);});
test('Auto builds from the same planner when the need is there, and not before',()=>{
 const f=ageFixture(0,4);f.g.state.autoWorkEnabled=true;assert.equal(planAgeBuilding(f.g,0),null);need.fullingMill(f);assert.equal(planAgeBuilding(f.g,0),'fullingMill');
});
test('a save keeps the buildings and what they are giving',()=>{
 const f=ageFixture(0,4),{g}=f;for(const type of TYPES)f.add(type);batch(f,'keepWatch');const back=saved(g);
 for(const type of TYPES)assert.ok(back.state.buildings.some(b=>b.type===type),type);assert.equal(serviceOn(back,0,'keepWatch'),true);
});
