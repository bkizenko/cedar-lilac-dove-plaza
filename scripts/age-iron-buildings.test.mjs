// Iron Age buildings: each opens at its age and not before, does its job with real goods and a real worker, is built and worked by a rival on its own,
// and survives a save.
import test from 'node:test';import assert from 'node:assert/strict';
import {ageFixture,run,batch,openAtAge,rivalBuilds,saved} from './helpers/age-buildings.mjs';
import {AGE_BUILDINGS} from '../src/game/ages/table.ts';
import {serviceOn,serviceLine,nailPace,cartPace,agePeace,planAgeBuilding,workAgeBuildings} from '../src/game/ages/runtime.ts';
import {foodSpoilage} from '../src/game/pantry.ts';
import {civicPressure} from '../src/game/settlements/civicLife.ts';
import {PRODUCTION_RECIPES} from '../src/game/production.ts';
const IRON=Object.keys(AGE_BUILDINGS).filter(t=>AGE_BUILDINGS[t].age===2);

test('eight Iron Age buildings: two-line cards, closed in the Bronze Age, open in the Iron Age',()=>{
 assert.equal(IRON.length,8);openAtAge(IRON,2);
});
test('bloomery: bulk smelting saves charcoal and time against the forge, and ends as iron in the stores',()=>{
 const f=ageFixture(0,2),{t}=f;f.knowIron();f.add('bloomery');Object.assign(t.items,{ironOre:24,charcoal:12});t.iron=0;
 batch(f,'smeltBlooms');assert.equal(t.items.ironBloom,13);assert.equal(t.items.ironOre,0);
 batch(f,'forgeBlooms');assert.equal(t.iron,12);assert.equal(t.items.charcoal,1);
 const y=PRODUCTION_RECIPES.smeltBlooms,o=PRODUCTION_RECIPES.smeltIron,per=(r,n)=>n/r.outputs.ironBloom;
 assert.ok(per(y,y.workSeconds)<per(o,o.workSeconds)*.6&&per(y,y.inputs.charcoal)<per(o,o.inputs.charcoal)*.75);
});
test('smithy: nails speed a building site by a quarter and stay in the finished building; tools come in threes',()=>{
 const f=ageFixture(0,2),{g,t}=f;f.add('smithy');Object.assign(t.items,{charcoal:4});t.iron=20;
 const site=g.makeBld('warehouse',-26,44,0);site.build=0;assert.equal(nailPace(g,site),1);
 batch(f,'forgeNails');assert.equal(t.items.nails,24);assert.equal(nailPace(g,site),1.25);
 batch(f,'forgeAxes');assert.equal(t.items.ironAxe,3);
 const p=g.findOpenSpot(-30,40,'warehouse',0);assert.ok(g.placeBuilding('warehouse',p.x,p.z,0));const b=g.state.buildings.at(-1);
 for(const u of f.people){u.order='build';u.node=b;}run(g,300,()=>g.finished(b));assert.equal(t.items.nails,16);
});
test('saltworks: earth and wood give salt, and salt keeps fish through any weather',()=>{
 const f=ageFixture(0,2),{g,t}=f;f.add('saltworks');batch(f,'boilSaltPans');assert.equal(t.items.saltLoaf,3);
 t.foodLots={provisions:2000,fish:12};t.food=2012;g.state.weather='rain';batch(f,'saltFish');assert.equal(t.foodLots.driedFish>=11.9,true);assert.equal(t.items.saltLoaf,2);
});
test('wheelwright: loaded carts go a quarter faster while the tyres last, others do not',()=>{
 const f=ageFixture(0,2),{g,t}=f,b=f.add('wheelwright');t.iron=2;const cart={team:0,haulage:'cart',carry:10};
 assert.equal(cartPace(g,cart),1);assert.match(serviceLine(g,b),/^Idle/);batch(f,'shoeCarts');
 assert.equal(cartPace(g,cart),1.25);assert.equal(cartPace(g,{...cart,carry:0}),1);assert.equal(cartPace(g,{...cart,haulage:undefined}),1);assert.equal(cartPace(g,{...cart,team:1}),1);
 assert.match(serviceLine(g,b),/^Working/);g.state.time=b.service.until+1;assert.equal(cartPace(g,cart),1,'they wear out');
});
test('raised granary: more food room, and turned grain hardly rots',()=>{
 const f=ageFixture(0,2),{g,t}=f,cap=g.stockCap(0);f.add('raisedGranary');assert.ok(g.stockCap(0)>=cap+400);
 t.foodLots={grain:300};t.food=300;const before=foodSpoilage(g,0);batch(f,'turnGrain');assert.ok(foodSpoilage(g,0)<before*.45);
});
test('moot hall: a moot settles quarrels and lowers unrest for a while',()=>{
 const f=ageFixture(0,2),{g}=f;f.add('mootHall');for(const u of f.people)u.fatigue=1;
 const p0=civicPressure(g,0).pressure;batch(f,'holdMoot');assert.equal(agePeace(g,0).calm,5);
 for(const u of f.people)u.fatigue=1;g.state.time+=20;const now=civicPressure(g,0);assert.ok(now.pressure<p0,`${p0} to ${now.pressure}`);assert.ok(now.why.includes('Quarrels are settled at the moot'));
});
test('weaving hall and dye house: yarn to cloth in bulk, cloth to blue cloth',()=>{
 const f=ageFixture(0,2),{t}=f;f.add('weavingHall');f.add('dyeHouse');Object.assign(t.items,{yarn:16});
 batch(f,'loomCloth');assert.equal(t.items.cloth,8);t.foodLots={provisions:2000,berries:20};t.food=2020;
 batch(f,'dyeBerryCloth');assert.equal(t.items.blueCloth,3);assert.equal(t.items.cloth,5);
});
test('a rival builds each one for its own need and works it; Auto uses the same planner; nobody builds without need',()=>{
 const stock={bloomery:f=>{f.knowIron();f.add('forge');f.t.items.ironOre=30;f.t.items.charcoal=12;},smithy:f=>{f.t.iron=30;f.t.items.charcoal=4;},saltworks:f=>{f.t.foodLots.fish=60;f.t.food+=60;},
  wheelwright:f=>{f.t.iron=8;for(const u of f.people.slice(0,4))u.haulage='cart';},raisedGranary:f=>{f.add('warehouse');f.t.foodLots.grain=400;f.t.food+=400;},mootHall:f=>f.grow(20),
  weavingHall:f=>{f.grow(16);f.t.items.yarn=40;},dyeHouse:f=>{f.g.state.ladderC=1;f.t.items.cloth=12;f.t.foodLots.berries=60;f.t.food+=60;}};
 for(const team of [0,1]){const f=ageFixture(team,2);f.g.state.autoWorkEnabled=true;assert.equal(planAgeBuilding(f.g,team),null,'no need, no building');}
 for(const type of IRON)rivalBuilds(type,2,stock[type]);
});
test('a save keeps the buildings, their goods and what they are giving; an old save without them opens',()=>{
 const f=ageFixture(0,2),{g,t}=f;for(const type of IRON)f.add(type);t.items.nails=9;t.iron=3;batch(f,'shoeCarts');
 const back=saved(g);for(const type of IRON)assert.ok(back.state.buildings.some(b=>b.type===type),type);
 assert.equal(back.tribe(0).items.nails,9);assert.equal(serviceOn(back,0,'shoeCarts'),true);
 saved(ageFixture(0,1).g);
});
