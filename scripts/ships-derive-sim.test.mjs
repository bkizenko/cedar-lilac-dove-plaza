// SHP2 end to end through the real Game.step: a sectional hull is built at a slipway by the yard tick hook, launched, and
// then sails, carries and fights on its derived stats; a builder pulled away through interruptMission (leaveShipBuild)
// pauses the hull without loss; the start-screen option reaches state.ships; the same seed and steps give the same save.
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {ensureNaval} from '../src/game/navalPorts.ts';
import {BOAT_CLASSES,boatClass,validHullOrder,BOAT_PRACTICE_RULES} from '../src/game/boatClasses.ts';
import {CARRIED_LOAD_RULES,vesselLoad} from '../src/game/carriedLoad.ts';
import {designOfBoat} from '../src/game/navalFleet.ts';
import {boatServiceQuote} from '../src/game/boats.ts';
import {newWorldArgs,DEFAULT_START_OPTIONS,sanitizeStartOptions} from '../src/game/startOptions.ts';
import * as S from '../src/game/ships/index.ts';

const roundTrip=g=>decodeGame(JSON.parse(JSON.stringify(encodeGame(g))));
function harbour(request={shipsVersion:1}){
 const g=new Game();g.reset(4242,21,request);g.enterIsland();g.state.units=[];g.state.buildings=[];g.state.boats=[];g.state.trails=[];g.state.trees=[];
 g.world.waterY=0;g.world.baseWaterY=0;g.world.waterfalls=[];g.height=x=>Math.abs(x)<10?-2:1.5;g.state.conflict='quiet';g.state.weather='clear';g.vision.fill(2);g.rebuildWalk();
 const add=(type,x,z,team=0)=>{const b=g.makeBld(type,x,z,team);b.build=1;g.state.buildings.push(b);g.rebuildWalk();return b;};
 add('townhall',-40,0);const dock=add('dock',-12,0);
 Object.assign(g.tribe(0),{wood:500,stone:100,copper:20,food:500,age:3});g.tribe(0).items={cordage:60,cloth:10};
 ensureNaval(g).ports.push({dockId:dock.id,team:0,works:{slipway:{builtAt:0}}});
 const worker=(x=-14,z=4)=>g.spawnUnit('worker',x,z,0);
 return {g,dock,worker};
}
/** The real game step, as the engine runs it. */
function drive(g,seconds,done=()=>false){const end=g.state.time+seconds;while(!done()&&g.state.time<end){g.state.paused=false;g.step(.2);assert.deepEqual(g.simulationErrors,[]);}return done();}

test('built by the real step, the hull sails, carries and fights on its sections, and keeps them through a save',()=>{
 const {g,dock,worker}=harbour();const a=worker(),b=worker(-15,6),boats=g.state.boats.length;
 const r=S.beginSectionalBuild(g,dock.id,'plankBoat',[a.id,b.id]);assert.equal(r.accepted,true,r.reason);
 assert.ok(drive(g,600,()=>g.state.ships.builds.length===0),'launched within ten minutes of real steps');
 assert.equal(g.state.boats.length,boats+1);
 const boat=g.state.boats.at(-1),d=S.deriveHull(S.PLAN_TEMPLATES.plankBoat.sections),prof=boatClass(boat);
 assert.equal(boat.planId,'plankBoat');
 assert.equal(boat.capacity,d.seats,'seats from the sections');assert.equal(boat.hp,d.hp,'hull health from the sections');
 assert.notEqual(boat.capacity,BOAT_CLASSES.freightPunt.seats);assert.notEqual(boat.hp,BOAT_CLASSES.freightPunt.maxHp);
 assert.equal(prof.speed,d.speed);assert.equal(prof.maxHp,d.hp);assert.equal(prof.length,d.lengthM);assert.equal(prof.wearPerMeter,d.wearPerMeter);
 assert.equal(vesselLoad(boat,[]).capacity,d.seats*CARRIED_LOAD_RULES.boatPassengerUnits+d.cargo,'hold from the sections');
 const fight=designOfBoat(g,boat.id);assert.equal(fight.minimumCrew,d.minimumCrew);assert.equal(fight.boarding,d.boarding);assert.equal(fight.armour,d.armour);assert.equal(fight.length,d.lengthM);
 // Service is priced on the hull's own profile and the order survives validation (and a save).
 boat.hp=d.hp/2;const q=boatServiceQuote(boat),order={version:1,class:boat.hullClass,mode:'service',boatId:boat.id,startHp:boat.hp,paid:{wood:q.wood,stone:0,cordage:q.cordage},planId:'plankBoat'};
 assert.equal(validHullOrder({vessel:true,duration:BOAT_PRACTICE_RULES.serviceWorkSeconds,hullOrder:order}),true);
 assert.equal(validHullOrder({vessel:true,duration:BOAT_PRACTICE_RULES.serviceWorkSeconds,hullOrder:{...order,planId:'legacy.freightPunt'}}),false);
 const back=roundTrip(g),bb=back.state.boats.find(x=>x.id===boat.id);
 assert.equal(bb.planId,'plankBoat');assert.equal(bb.capacity,d.seats);assert.equal(bb.hp,d.hp/2);assert.deepEqual(back.state.ships.hulls,g.state.ships.hulls);
 // A planId that is no longer a yard plan falls back to the class row on load instead of refusing the save.
 const raw=JSON.parse(JSON.stringify(encodeGame(g)));raw.state.boats.find(x=>x.id===boat.id).planId='retiredPlan';
 const old=decodeGame(raw).state.boats.find(x=>x.id===boat.id);assert.equal(old.planId,undefined);assert.equal(old.capacity,BOAT_CLASSES.freightPunt.seats);
});

test('a builder pulled away through interruptMission pauses the hull without loss; new builders finish it',()=>{
 const {g,dock,worker}=harbour();const a=worker();
 assert.equal(S.beginSectionalBuild(g,dock.id,'plankBoat',[a.id]).accepted,true);
 assert.ok(drive(g,300,()=>g.state.ships.builds[0].index>=1),'the keel is laid by the real step');
 const build=g.state.ships.builds[0],paid={...build.paid},index=build.index,progress=build.progress;
 g.interruptMission(a); // the real path every player order takes: leaveShipBuild
 assert.equal(a.shipSectionId,undefined);assert.equal(build.phase,'paused');assert.match(build.waiting,/No builder/);
 drive(g,20);
 assert.equal(build.phase,'paused');assert.deepEqual(build.paid,paid,'nothing more is taken while paused');
 assert.equal(build.index,index);assert.equal(build.progress,progress,'no work while nobody builds');
 // A committed builder who dies is let go by shipBuilderCommitted inside the step.
 const c=worker(),e=worker(-15,6);assert.equal(S.resumeSectionalBuild(g,build.id,[c.id,e.id]).accepted,true);assert.deepEqual(build.paid,paid,'nothing charged again');
 drive(g,2);e.hp=0;drive(g,2);assert.deepEqual(build.builderIds,[c.id]);
 assert.ok(drive(g,600,()=>g.state.ships.builds.length===0),'the remaining builder finishes the hull');
 assert.equal(g.state.ships.hulls.length,1);assert.equal(g.state.boats.at(-1).planId,'plankBoat');
});

const mulberry32=a=>()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
test('same seed, same steps, same result: sectional building is deterministic and its runtime reads no dice or clock',async()=>{
 const {readFileSync}=await import('node:fs');
 for(const f of ['sections','legacy','profile','yard','state'])assert.doesNotMatch(readFileSync(new URL(`../src/game/ships/${f}.ts`,import.meta.url),'utf8'),/Math\.random|Date\.now|performance\.now/,f);
 const run=()=>{const random=Math.random;Math.random=mulberry32(0x5eed);try{
  const {g,dock,worker}=harbour();const a=worker(),b=worker(-15,6);S.beginSectionalBuild(g,dock.id,'sailTrader',[a.id,b.id]);drive(g,240);
  const s=JSON.parse(JSON.stringify(encodeGame(g))).state,t=s.tribes[0];
  return JSON.stringify({ships:s.ships,boats:s.boats,goods:{wood:t.wood,stone:t.stone,copper:t.copper,items:t.items},builders:s.units.filter(u=>u.id===a.id||u.id===b.id).map(u=>({id:u.id,x:u.x,z:u.z,shipSectionId:u.shipSectionId,skills:u.skills}))});
 }finally{Math.random=random;}};
 const one=run(),two=run();assert.ok(JSON.parse(one).ships.builds.length+JSON.parse(one).ships.hulls.length>0);assert.equal(one,two);
});

test('start screen: sectional ships are off by default and the option reaches a new game',()=>{
 assert.equal(DEFAULT_START_OPTIONS.sectionalShips,false);
 assert.equal(newWorldArgs({...DEFAULT_START_OPTIONS,fullHearthwild:false}).request.shipsVersion,undefined);
 const on=newWorldArgs({...DEFAULT_START_OPTIONS,fullHearthwild:false,sectionalShips:true}).request;assert.equal(on.shipsVersion,1);
 assert.equal(sanitizeStartOptions({sectionalShips:'yes'}).sectionalShips,false);assert.equal(sanitizeStartOptions({sectionalShips:true}).sectionalShips,true);
 const g=new Game();g.reset(7,21,on);assert.ok(g.state.ships);
 const d=new Game();d.reset(7,21,newWorldArgs({...DEFAULT_START_OPTIONS,fullHearthwild:false}).request);assert.equal(d.state.ships,undefined);
});

test('default games: a class hull is untouched by SHP2',()=>{
 const {g,dock,worker}=harbour({});g.state.boats.push({id:g.id(),team:0,dock:dock.id,x:0,z:0,y:0,facing:0,hp:420,capacity:8,hullClass:'freightPunt'});
 const boat=g.state.boats.at(-1);assert.equal(boatClass(boat),BOAT_CLASSES.freightPunt);
 assert.equal(vesselLoad(boat,[]).capacity,8*(CARRIED_LOAD_RULES.boatPassengerUnits+CARRIED_LOAD_RULES.boatCargoUnitsPerSeat));
 assert.equal(designOfBoat(g,boat.id).id,'civil');assert.equal(g.state.ships,undefined);
 worker();drive(g,4);const back=roundTrip(g);assert.equal(back.state.boats.at(-1).capacity,8);assert.equal(back.state.boats.at(-1).planId,undefined);
});
