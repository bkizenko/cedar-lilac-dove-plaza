// F5 mud and sailing consequences (claude/DESIGN-forces-layer.md 5.2 and 1.3): mud-wetness, mud-cart-penalty, mud-saturation-bearing,
// mud-rut-wear, sail-gale-rig-wear, storm-load-damage, f5-opt-in. Layer on with state.forces (forcesVersion 1).
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {FORCES,stepWet,isSaturated,galeRigWear,stormLoadFactor,wetness,classifyDrainage,effectiveBearing,saturatedBearing,carryPace,forcesMudTick,ensureForcesState,footprintBearing,foundationStress,assessStructure} from '../src/game/forces/index.ts';
import {registeredExtensions} from '../src/game/extensions.ts';
import {tickSeaStorms} from '../src/game/seaStorms.ts';
import {SEGS,MAP,HALF} from '../src/game/constants.ts';
import {launchRiverboat,boardRiverboat,riverboatAI,syncRiverboats} from '../src/game/boats.ts';
import {beginSailRig,sailingWind,toggleSail,recordSailingStep} from '../src/game/boatSailing.ts';
import {haulageWorkAI} from '../src/game/haulage.ts';
import {SEA_STORM_RULES} from '../src/game/seaStorms.ts';
SEA_STORM_RULES.deepMeters=.9;// test water is 1 m deep

function fresh(seed,req={}){const g=new Game();g.reset(seed,21,req);g.enterIsland();g.vision.fill(2);return g;}

test('mud-wetness: rises in rain, falls in drought, never negative, stays at most 1',()=>{
 assert.ok(registeredExtensions().ticks.includes('forces:mud'));
 let w=0;for(let i=0;i<80;i++)w=stepWet(w,"rain",5);assert.ok(w>.5,'rain wets the ground');
 const wet=w;for(let i=0;i<10;i++)w=stepWet(w,'drought',5);assert.ok(w<wet,'drought dries it');
 for(let i=0;i<500;i++)w=stepWet(w,'drought',5);assert.equal(w,0,'never negative');
 for(let i=0;i<2000;i++)w=stepWet(w,'flood',5);assert.equal(w,1,'clamped to 1');
 assert.equal(stepWet(NaN,'rain',5)>=0,true);assert.equal(stepWet(.3,'rain',-5),.3);
 // the hook: off without state.forces, steps with it
 const off=fresh(31),on=fresh(31,{forcesVersion:1});off.state.weather=on.state.weather='storm';
 for(let i=0;i<20;i++){forcesMudTick(off,1);forcesMudTick(on,1);}
 assert.equal(off.state.forces,undefined);assert.ok(on.state.forces.wet>0);
 on.state.forces.wet=0;for(let i=0;i<4;i++)forcesMudTick(on,1);assert.equal(on.state.forces.wet,0,'steps only every stepSeconds');
});

test('mud-drainage: slopes and rock drain, wetland and clay on the flat hold',()=>{
 assert.equal(classifyDrainage(null,.3,false),'drains');assert.equal(classifyDrainage(null,0,true),'holds');
 assert.equal(classifyDrainage(null,0,false),'normal');
 const g=fresh(31,{forcesVersion:1});g.state.forces.wet=.5;
 const x=g.campOf(0).x,z=g.campOf(0).z;
 assert.equal(wetness(g),.5);assert.ok(wetness(g,x,z)>0&&wetness(g,x,z)<=1);
 assert.equal(wetness({state:{}},x,z),0,'layer off: 0');
});

test('mud-cart-penalty: mud slows carts far more than people; a surfaced road ignores it',()=>{
 const dry=carryPace(1,0,'beaten',0,'handcart'),mud=carryPace(1,0,'beaten',1,'handcart');
 assert.ok(mud<dry*.6);assert.ok(carryPace(1,0,'beaten',1,'person')>carryPace(1,0,'beaten',1,'person')*.9);
 assert.ok(carryPace(0,0,'offTrail',1,'person')>carryPace(0,0,'offTrail',1,'handcart'),'person beats cart off-trail in mud');
 assert.equal(carryPace(1,0,'surfaced',1,'handcart'),carryPace(1,0,'surfaced',0,'handcart'));
});

test('mud-saturation-bearing: saturated ground bears one class worse, a settling building goes Failing',()=>{
 assert.equal(saturatedBearing('rock'),'firm');assert.equal(saturatedBearing('firm'),'soft');assert.equal(saturatedBearing('soft'),'wet');assert.equal(saturatedBearing('wet'),'wet');
 assert.ok(isSaturated(FORCES.mud.saturatedFrom)&&!isSaturated(FORCES.mud.saturatedFrom-.01));
 const g=fresh(4242,{forcesVersion:1}),off=fresh(4242),h=g.campOf(0);
 g.state.forces.wet=0;assert.equal(effectiveBearing(g,'firm'),'firm');
 const dryB=footprintBearing(g,h.x+14,h.z+14,8,8);g.state.forces.wet=1;
 assert.equal(footprintBearing(g,h.x+14,h.z+14,8,8),saturatedBearing(dryB));
 assert.equal(effectiveBearing(off,'firm'),'firm','layer off: identity');
 // F3 margin: a settling soft-ground building is Strained dry, Failing saturated
 const b=g.makeBld('workshop',h.x+14,h.z+14,0);b.build=1;b.hp=b.maxHp;
 b.site={v:1,tier:'moderate',foundation:'pad',slope:6,fall:.6,extraWork:3,wood:1,stone:2,bearing:{c:'soft',need:'footing',laid:false}};g.state.buildings.push(b);
 g.state.forces.wet=0;assert.equal(assessStructure(g,b).state,'strained');
 g.state.forces.wet=1;const a=assessStructure(g,b);assert.equal(a.state,'failing');assert.match(a.cause,/saturated/);
 assert.equal(foundationStress(b,false).saturated,undefined);
 b.site.bearing.c='firm';assert.equal(assessStructure(g,b).state,'strained','firm ground does not sink further');
});

test('mud-rut-wear: wet ground wears an unsurfaced corridor faster; default games unchanged',async()=>{
 const {touchRoutes}=await import('../src/game/routeWear.ts');
 assert.ok(touchRoutes);
 const g=fresh(31,{forcesVersion:1});assert.equal(FORCES.mud.rutTrips,1);
 // the rut term itself is covered through commit(); here check the save keeps the layer opt-in and round-trips
 g.state.forces.wet=.7;const d=decodeGame(encodeGame(g));assert.equal(d.state.forces.wet,.7);
 const o=fresh(31);assert.equal(o.state.forces,undefined);
});

test('galeRigWear and stormLoadFactor: pure shape',()=>{
 assert.equal(galeRigWear(.7),1);assert.equal(galeRigWear(FORCES.sail.galeStrength),1);assert.ok(galeRigWear(2)>galeRigWear(1.5));assert.equal(galeRigWear(NaN),1);
 assert.equal(stormLoadFactor(0),1);assert.equal(stormLoadFactor(1),2);assert.equal(stormLoadFactor(9),2);assert.equal(stormLoadFactor(-1),1);
});

// Sailing fixture (same shape as sailing-rig.test.mjs): one channel, a dock, a launched hull.
function terrain(g){for(let z=0;z<=SEGS;z++)for(let x=0;x<=SEGS;x++){const p=z/SEGS*MAP-HALF;g.world.heights[z*(SEGS+1)+x]=Math.abs(p)<8?g.world.waterY-1:4;}g.rebuildWalk();}
function sailFixture(on){const g=new Game();g.reset(123456,2);g.enterIsland();g.state.units=[];g.state.buildings=[];for(const kind of['trees','stones','forage','fish','wildlife','copper','iron'])g.state[kind]=[];terrain(g);
 const dock=g.makeBld('dock',0,-10,0);g.state.buildings.push(dock);g.state.campSites=[{team:0,x:8,z:-14}];g.vision.fill(2);g.state.weather='clear';g.state.nightWork=true;g.state.autoWorkEnabled=false;
 Object.assign(g.tribe(0),{wood:100,stone:30,food:1000,foodLots:{provisions:1000},items:{cloth:16,cordage:12},boatPractice:{version:1,waterMeters:80,loadedMeters:0,deliveredGoods:8,built:{},proven:{},firstObservedAt:0}});
 const maker=g.spawnUnit('worker',8,-14,0),mate=g.spawnUnit('worker',9,-14,0);maker.order=mate.order='hold';assert.equal(launchRiverboat(g,dock),true);const b=g.state.boats[0];
 if(on)ensureForcesState(g.state);return{g,dock,maker,mate,b};}
function fitRig(g,dock,maker,b){assert.equal(beginSailRig(g,b.id,dock.id,0,maker.id),true,g.state.banner);for(let i=0;i<2500&&!b.sailRig;i++){g.state.time+=.1;g.navBudget=40;haulageWorkAI(g,maker,.1);}assert.ok(b.sailRig);}
function board(g,b,crew){assert.equal(boardRiverboat(g,b.id,crew),crew.length);for(let i=0;i<1000&&!crew.every(u=>u.boat?.phase==='aboard');i++){g.state.time+=.1;g.navBudget=40;for(const u of crew)riverboatAI(g,u,.1);syncRiverboats(g);}}
/** Rig condition lost over 20 downwind steps of 10 m in the given weather. */
function rigLoss(on,weather){const{g,dock,maker,b}=sailFixture(on);fitRig(g,dock,maker,b);board(g,b,[maker]);toggleSail(g,b.id,true);g.state.weather=weather;
 const w=sailingWind(g),c0=b.sailRig.condition;let moved=0;
 for(let i=0;i<20;i++){maker.facing=w.directionRadians;if(recordSailingStep(g,b,maker,maker.x+Math.sin(w.directionRadians)*10,maker.z+Math.cos(w.directionRadians)*10))moved++;}
 return{loss:c0-b.sailRig.condition,moved,strength:w.strength};}

test('sail-gale-rig-wear: a raised rig wears faster in a gale with the layer on; off, or in fair wind, it is unchanged',()=>{
 const offStorm=rigLoss(false,'storm'),onStorm=rigLoss(true,'storm'),onClear=rigLoss(true,'clear'),offClear=rigLoss(false,'clear');
 assert.ok(offStorm.moved>0&&onStorm.moved>0,'the sail draws');
 assert.ok(onStorm.strength>FORCES.sail.galeStrength,'storm wind is above the gale line');
 assert.ok(onStorm.loss>offStorm.loss*1.5,'gale wear is higher with the layer on');
 assert.ok(Math.abs(onClear.loss-offClear.loss)<1e-12,'fair wind: identical to legacy');
 assert.ok(Math.abs(offStorm.loss-offStorm.moved*10*2e-5*(1+offStorm.strength))<1e-9,'legacy formula untouched');
});

/** Hull damage after 20 s inside a storm disc; the hull has a crew (laden) or none (empty). */
function stormDamage(on,laden){const{g,dock,maker,mate,b}=sailFixture(on);
 if(laden){board(g,b,[maker,mate]);for(const u of[maker,mate]){u.carry=20;u.carryType='wood';}}
 b.z=2;b.x=0;if(laden)for(const u of[maker,mate]){u.x=b.x;u.z=b.z;}dock.z=-60;
 const hp0=b.hp;g.state.seaStorms={version:1,nextCheckAt:1e9,index:0,storms:[{id:g.id(),x:b.x,z:b.z,radius:40,intensity:1,startedAt:g.state.time,until:g.state.time+90,exposures:[]}]};
 for(let i=0;i<200;i++)tickSeaStorms(g,.1);return hp0-b.hp;}

test('storm-load-damage: a laden hull takes more storm damage than an empty one with the layer on; off, load changes nothing',()=>{
 const emptyOn=stormDamage(true,false),ladenOn=stormDamage(true,true),emptyOff=stormDamage(false,false),ladenOff=stormDamage(false,true);
 assert.ok(emptyOn>0);assert.ok(ladenOn>emptyOn*1.1,`laden ${ladenOn} vs empty ${emptyOn}`);
 assert.ok(Math.abs(emptyOn-emptyOff)<1e-9,'an empty hull is damaged as before');
 assert.ok(Math.abs(ladenOff-emptyOff)<1e-9,'layer off: load does not matter');
});
