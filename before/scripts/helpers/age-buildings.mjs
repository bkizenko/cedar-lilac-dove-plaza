// Shared fixture for the later-age building tests: flat, dry, empty ground, one people with goods in hand, real workers and the real game loop.
import assert from 'node:assert/strict';
import {Game} from '../../src/game/sim.ts';
import {BUILDINGS,BUILD_ORDER} from '../../src/game/constants.ts';
import {buildingEraIssue} from '../../src/game/methodGates.ts';
import {beginProduction,productionIssue,PRODUCTION_RECIPES} from '../../src/game/production.ts';
import {encodeGame,decodeGame,validateGameSave} from '../../src/game/persistence.ts';
import {planAgeBuilding,workAgeBuildings} from '../../src/game/ages/runtime.ts';
import {AGE_WORK,AGE_NEEDS} from '../../src/game/ages/runtime.ts';
import {buildingHelp} from '../../src/ui/buildingHelp.ts';
import {carvedBuildingSpec} from '../../src/scene/buildingStyleMap.ts';
// Making a world is the slow part, so it is made once and copied.
let made;
function freshWorld(){const g=new Game();if(!made){g.reset(345,14);made={world:structuredClone(g.world),state:structuredClone(g.state)};g.enterIsland();return g;}
 g.world=structuredClone(made.world);g.state=structuredClone(made.state);g.started=true;g.enterIsland();return g;}
export function ageFixture(team=0,age=2,people=12){
 const g=freshWorld();g.world.heights.fill(4);g.world.rivers=[];g.world.features=[];g.world.waterBodies=[];g.world.waterfalls=[];g.world.waterHeights=undefined;g.world.ecology=undefined;
 for(const k of ['units','buildings','trees','stones','forage','copper','iron','fish','wildlife'])g.state[k]=[];
 g.state.campSites=[];g.state.autoWorkEnabled=false;g.state.nightWork=true;g.state.conflict='quiet';g.state.weather='clear';g.state.weatherT=10000;g.state.raidT=10000;g.state.visitorTimer=1000;g.state.birthT=10000;g.calamityT=10000;
 for(const t of g.state.tribes)t.thinkT=10000;
 const t=g.tribe(team);Object.assign(t,{age,alive:true,wood:900,stone:600,iron:0,copper:0,food:3000,foodLots:{provisions:3000},items:{}});if(t.survival)t.survival.waterLiters=3000;if(team===0)g.state.age=age;
 let slot=0;const add=type=>{const d=BUILDINGS[type],i=slot++,b=g.makeBld(type,24+(i%4)*14,20+Math.floor(i/4)*14,team);void d;g.state.buildings.push(b);g.rebuildWalk();return b;};
 const hall=g.makeBld('townhall',0,40,team);g.state.buildings.push(hall);
 if(team!==0){g.state.buildings.push(g.makeBld('townhall',-200,-200,0));for(let i=0;i<2;i++)g.spawnUnit('worker',-190+i*2,-190,0);Object.assign(g.tribe(0),{food:3000,foodLots:{provisions:3000}});if(g.tribe(0).survival)g.tribe(0).survival.waterLiters=3000;}
 const list=[],grow=n=>{while(list.length<n){const u=g.spawnUnit('worker',-10+(list.length%10)*2,48+Math.floor(list.length/10)*2,team);u.homeHall=hall.id;list.push(u);}};grow(people);
 g.vision.fill(2);g.territory.fill(255);g.rebuildWalk();g.state.paused=false;
 return{g,t,hall,add,grow,team,people:list,knowIron:()=>{t.ironMetallurgyVersion=1;}};
}
export function run(g,seconds,done){const end=g.state.time+seconds;while(g.state.time<end&&!done()){const at=g.state.time;g.state.paused=false;g.step(.1);assert.deepEqual(g.simulationErrors,[]);assert.ok(g.state.time>at,'the game is running');}assert.ok(done(),'finished in time');}
/** One real batch by a real worker, from goods in store to delivery. */
export function batch(f,recipe){const {g,team}=f,b=g.state.buildings.find(b=>b.team===team&&b.type===PRODUCTION_RECIPES[recipe].workplace);assert.equal(productionIssue(g,recipe,b.id),null);assert.equal(beginProduction(g,recipe,b.id),true);
 const p=g.state.production.projects.at(-1);run(g,PRODUCTION_RECIPES[recipe].workSeconds*2+90,()=>p.phase==='complete');}
export function openAtAge(types,age){
 const f=ageFixture(0,age-1);
 for(const type of types){const d=BUILDINGS[type];assert.ok(BUILD_ORDER.includes(type));assert.equal(d.age,age);
  assert.match(buildingEraIssue(f.g,type,0),/Requires/,type+' is closed before its age');f.t.age=age;assert.equal(buildingEraIssue(f.g,type,0),null,type);f.t.age=age-1;
  const help=buildingHelp(type,d.hint);assert.ok(help.length<=110&&help.split(/(?<=[.!?])\s+/).length<=2,type+' card is short');
  assert.ok(AGE_WORK[type].length&&AGE_WORK[type].every(w=>PRODUCTION_RECIPES[w.recipe].workplace===type),type+' has work');assert.equal(typeof AGE_NEEDS[type],'function');
  assert.ok(carvedBuildingSpec({worldSeed:7,type,id:3,era:age,footprint:{w:d.w,d:d.d}}).parts.length>3,type+' is drawn');}
}
/** A rival with the need lays the building out, its own people raise it, and they begin its work. */
export function rivalBuilds(type,age,need){
 const f=ageFixture(1,age),{g}=f;need(f);let got=planAgeBuilding(g,1);
 for(let i=0;i<6&&got&&got!==type;i++){const b=g.state.buildings.at(-1);b.build=1;b.hp=b.maxHp;g.rebuildWalk();Object.assign(f.t,{wood:900,stone:600});got=planAgeBuilding(g,1);} // earlier wants are already met
 assert.equal(got,type,`a rival wants a ${type}`);
 const b=g.state.buildings.find(b=>b.team===1&&b.type===type);assert.ok(b&&b.build<1);
 for(const u of f.people.slice(0,4)){u.order='build';u.node=b;}
 run(g,300,()=>g.finished(b));
 run(g,300,()=>{workAgeBuildings(g,1);return g.state.production?.projects.some(p=>p.workplace===b.id&&p.team===1);});
 return f;
}
export function saved(g){const raw=encodeGame(g);validateGameSave(raw);return decodeGame(raw);}
