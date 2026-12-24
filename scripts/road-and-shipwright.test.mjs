// Roads worn by trade and laid by hands where the traffic repays them; ships asked for and wanted for a reason.
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {ensureForcesState,FORCES} from '../src/game/forces/index.ts';
import {orderRoad,reviewRoads,roadWorth,bestRoad} from '../src/game/forces/roadCrews.ts';
import {touchRoutes,roadSurfaced,routeCorridors,traceStep,tickRouteWear,corridorOwner} from '../src/game/routeWear.ts';
import {askForShip,shipUse,hullChoices} from '../src/game/shipwright.ts';
import {channel} from './helpers/channel-villages.mjs';

function land(team=1){const g=new Game();g.reset(345,3);g.enterIsland();g.state.units=[];g.state.buildings=[];g.vision.fill(2);g.waterAt=()=>-10;g.height=()=>4;g.world.heights=g.world.heights.slice().fill(4);g.state.weather='clear';g.state.weatherT=1e4;g.state.raidT=1e4;g.state.trails=[];g.state.autoWorkEnabled=false;
 for(const k of ['trees','stones','forage','fish','wildlife','copper','iron'])g.state[k]=[];for(const t of g.state.tribes)Object.assign(t,{food:3000,foodLots:undefined,wood:400,stone:400,thinkT:1e4});
 g.state.routeWear={version:1,enabled:true,nextId:1,corridors:[]};ensureForcesState(g.state);g.state.walkDirty=true;g.rebuildWalk();
 g.state.buildings.push(g.makeBld('townhall',-45,8,team));for(let i=0;i<8;i++){const u=g.spawnUnit('worker',-40+i*2,2,team);u.y=4;u.order='idle';}
 if(team!==0){g.state.buildings.push(g.makeBld('townhall',-200,-200,0));g.spawnUnit('worker',-200,-190,0).order='hold';}return g;}
function way(g,x0,x1,trips,team=1){const s=g.state.routeWear,pts=[];for(let i=0;i<=8;i++)pts.push(x0+(x1-x0)*i/8,1);const c={id:s.nextId++,ax:x0,az:1,bx:x1,bz:1,pts,len:x1-x0,trips,count:10,last:g.state.time,byTeam:{[team]:trips}};s.corridors.push(c);touchRoutes(g);return c;}

test('road-wear: traders walking the same way between two halls tread a path that belongs to them',()=>{
 const g=land(),u=g.state.units[0];u.tradeNeedsId=7;u.order='hold';
 for(let trip=0;trip<4;trip++){const [a,b]=trip%2?[150,-20]:[-20,150];u.x=a;u.z=1;for(let i=0;i<1200&&Math.abs(u.x-b)>24;i++){g.state.time+=.1;const nx=u.x+Math.sign(b-a)*.25;traceStep(g,u,nx,1,b,1);u.x=nx;}g.state.time+=3;tickRouteWear(g,.1);} // they halt at the edge of the hall's yard
 const c=routeCorridors(g);assert.ok(c.length>=1&&c.length<=2,`${c.length} ways`);assert.ok(c.some(c=>c.len>100&&c.trips>1&&corridorOwner(c)===1));
});
test('road-hands: a road is laid by people who walk to it, survives a save, and speeds those who use it',{timeout:120000},()=>{
 let g=land(),c=way(g,-30,30,30);const u=g.state.units[7];Object.assign(u,{x:0,z:1});const before=g.travelSpeed(u);Object.assign(u,{x:-20,z:2});
 const r=orderRoad(g,1,c.id);assert.ok(r.accepted,r.reason);assert.ok(g.state.units.some(u=>u.roadWorkId===c.id));assert.ok(g.tribe(1).stone<400);
 for(let i=0;i<150;i++){g.state.paused=false;g.step(.1);}assert.ok(c.surface.progress>0&&!roadSurfaced(c),`${c.surface.progress} of ${c.surface.need}`);
 const back=decodeGame(JSON.parse(JSON.stringify(encodeGame(g))));assert.equal(back.state.routeWear.corridors[0].surface.hands,true);assert.ok(back.state.units.some(u=>u.roadWorkId===c.id));
 for(let i=0;i<2500&&!roadSurfaced(c);i++){g.state.paused=false;g.step(.1);}assert.ok(roadSurfaced(c));assert.ok(g.state.units.every(u=>u.roadWorkId===undefined));assert.deepEqual(g.simulationErrors,[]);
 g.state.time+=5;Object.assign(u,{x:0,z:1});u.carry=0;assert.ok(g.travelSpeed(u)>before*1.1,`${g.travelSpeed(u)} against ${before}`);
});
test('road-worth: the same rule for every people: a busy way is worth a road, a quiet or unaffordable one is not; the player\'s people wait for Auto',()=>{
 for(const team of [0,1]){const g=land(team),busy=way(g,-30,30,60,team),w=roadWorth(g,busy);assert.ok(w.savedPerYear*3>w.cost);busy.trips=11;assert.ok(roadWorth(g,busy).savedPerYear<w.savedPerYear/4);busy.trips=60;
  g.tribe(team).stone=5;assert.equal(bestRoad(g,team),undefined);g.tribe(team).stone=400;assert.equal(bestRoad(g,team),busy);
  if(team===0){reviewRoads(g);assert.equal(busy.surface,undefined);g.state.autoWorkEnabled=true;g.state.time+=60;}
  reviewRoads(g);assert.equal(busy.surface?.team,team);assert.ok(FORCES.load.person.surface.surfaced>FORCES.load.person.surface.beaten);}
});
test('ship-ask: ask and it is built, or one plain reason comes back; no timber is spent on a refusal',()=>{
 const g=channel(),t=g.tribe(1);t.wood=10;let r=askForShip(g,1);assert.equal(r.ok,false);assert.match(r.reason,/^River ferry: needs 40 logs, 4 stone$/);assert.equal(t.wood,10);
 t.wood=200;t.stone=20;r=askForShip(g,1);assert.equal(r.ok,true,r.reason);assert.equal(t.wood,160);assert.equal(t.stone,16);assert.match(askForShip(g,1).reason,/being built/);assert.equal(t.wood,160,'asking twice costs nothing');
 for(const u of g.state.units)if(u.team===2)u.order='build';g.tribe(2).wood=200;assert.equal(askForShip(g,2).reason,'Nobody is free to build it');
 g.state.buildings=g.state.buildings.filter(b=>b.type!=='dock'||b.team!==2);for(const u of g.state.units)if(u.team===2)u.order='hold';r=askForShip(g,2);assert.ok(r.ok,r.reason);assert.match(r.reason,/dock/);assert.ok(g.state.buildings.some(b=>b.team===2&&b.type==='dock'&&b.build<1));
});
test('ship-use: a people wants a boat to reach someone across the water, and not when it knows nobody there',()=>{
 const g=channel();assert.equal(shipUse(g,1)?.why,'reach');assert.equal(shipUse(g,1).partner,2);g.state.observedSettlements=[];assert.equal(shipUse(g,1),null);
 assert.ok(hullChoices(g,1).every((c,i,a)=>!i||a[i-1].loads>=c.loads));
});
