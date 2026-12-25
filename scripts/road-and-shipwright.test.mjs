// Roads worn by trade and laid by hands where the traffic repays them; ships asked for and wanted for a reason.
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {ensureForcesState,FORCES} from '../src/game/forces/index.ts';
import {orderRoad} from '../src/game/forces/roadCrews.ts';import {reviewRoads,roadWorth,bestRoad,roadWish,wayByRoad} from '../src/game/forces/roadPlan.ts';import {roadPath} from '../src/game/forces/roadPath.ts';import {roadJoins} from '../src/game/routeWear.ts';import {linkScore,hallRouteMetres} from '../src/game/settlements/routes.ts';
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
 g.state.time+=5;Object.assign(u,{x:0,z:1});u.carry=0;assert.ok(g.travelSpeed(u)>before*1.03,`${g.travelSpeed(u)} against ${before}`);
});
const place=(g,type,x,z,team)=>{const b=g.makeBld(type,x,z,team);b.build=1;b.hp=b.maxHp;g.state.buildings.push(b);g.rebuildWalk();return b;};
const finish=(g,c)=>{c.surface.progress=c.surface.need;for(const u of g.state.units)if(u.roadWorkId!==undefined){delete u.roadWorkId;u.order='idle';}touchRoutes(g);};
const later=g=>{g.state.time+=300;reviewRoads(g);};
test('road-worth: the same rule for every people: a road goes from one settlement to another people walk to, never out to a workplace; none without traffic, a place to go to, or the goods; the player\'s people wait for Auto',()=>{
 for(const team of [0,1]){const g=land(team),way0=way(g,-30,45,60,team);assert.equal(bestRoad(g,team),undefined,'a worn way to nowhere gets no road');
  const pit=place(g,'quarry',55,1,team);way0.trips=60;g.state.time+=60;assert.equal(bestRoad(g,team),undefined,'no road out to a quarry');g.state.buildings=g.state.buildings.filter(b=>b!==pit);const q=place(g,'townhall',55,1,team);g.state.time+=60;way0.trips=.5;assert.equal(bestRoad(g,team),undefined,'nobody walks there');way0.trips=60;g.state.time+=60;
  assert.ok(roadWorth(g,team,75,60).savedPerYear>roadWorth(g,team,75,11).savedPerYear*4);
  g.tribe(team).stone=5;assert.equal(bestRoad(g,team),undefined);assert.match(roadWish(g,team).why,/stone/);g.tribe(team).stone=400;const best=bestRoad(g,team);assert.equal(best?.to.id,q.id,roadWish(g,team).why);
  if(team===0){later(g);assert.ok(routeCorridors(g).every(c=>!c.surface));g.state.autoWorkEnabled=true;}
  later(g);const road=routeCorridors(g).find(c=>c.surface?.team===team);assert.ok(road);
  const ends=[[road.ax,road.az],[road.bx,road.bz]],near=p=>Math.min(...ends.map(e=>Math.hypot(e[0]-p.x,e[1]-p.z)));assert.ok(near(q)<15&&near({x:-45,z:8})<15,'it reaches both, no stub');}
});
test('road-one: one road at a time, the next starts from the road there is, and what is joined is left alone',()=>{
 for(const team of [0,1]){const g=land(team);g.state.autoWorkEnabled=true;const t=g.tribe(team);t.stone=t.wood=2000;place(g,'townhall',90,8,team);place(g,'townhall',90,130,team);
  way(g,-30,78,20,team);const s=g.state.routeWear,pts=[];for(let i=0;i<=8;i++)pts.push(-40+i*14,14+i*13);s.corridors.push({id:s.nextId++,ax:-40,az:14,bx:72,bz:118,pts,len:153,trips:20,count:10,last:g.state.time,byTeam:{[team]:20}});touchRoutes(g);
  later(g);let roads=routeCorridors(g).filter(c=>c.surface);assert.equal(roads.length,1);later(g);assert.equal(routeCorridors(g).filter(c=>c.surface).length,1,'finish one before starting another');
  finish(g,roads[0]);for(const c of routeCorridors(g))if(!c.surface)c.trips=20;later(g);roads=routeCorridors(g).filter(c=>c.surface);assert.equal(roads.length,2);finish(g,roads[1]);
  assert.ok(roadJoins(g,{x:90,z:8},{x:90,z:130}),'one net joins all three');for(let i=0;i<3;i++){for(const c of routeCorridors(g))if(!c.surface)c.trips=20;later(g);}assert.equal(routeCorridors(g).filter(c=>c.surface).length,2);}
});
test('road-water: a road that would stop at the water is not begun',()=>{
 const g=land();const far=place(g,'townhall',90,8,1);way(g,-30,78,20,1);assert.ok(bestRoad(g,1));
 const h=g.height;g.height=(x,z)=>Math.abs(x-30)<6?-20:h(x,z);g.waterAt=()=>0;g.state.walkDirty=true;g.rebuildWalk();g.state.time+=300;assert.equal(bestRoad(g,1),undefined);assert.ok(far);later(g);assert.ok(routeCorridors(g).every(c=>!c.surface));
});
test('road-gain: a little on foot, much for a pack animal or cart, and mud does not matter on it',()=>{
 const L=FORCES.load,gain=k=>L[k].surface.surfaced/L[k].surface.beaten;assert.ok(gain('person')<1.08&&gain('pack')>1.2&&gain('handcart')>1.4&&gain('draftCart')>1.5);assert.ok(L.person.surface.surfaced<=1.25);
});
test('road-use: people take the road when it is quicker, carts go further out of their way for it, and nobody does for a poor one',()=>{
 const g=land(),c=way(g,-40,80,20);c.surface={v:1,team:1,progress:9,need:9,hands:true};touchRoutes(g);
 const a={x:-40,z:12},b={x:80,z:12};assert.equal(wayByRoad(g,a,{x:-10,z:12},1.2),null);const w=wayByRoad(g,a,b,1.2);assert.ok(w&&w.some(p=>Math.abs(p.z-1)<.5));assert.deepEqual(w.at(-1),b);
 const off={x:-40,z:32},to={x:80,z:32};assert.equal(wayByRoad(g,off,to,1.2),null);assert.ok(wayByRoad(g,off,to,2.6));
 const u=g.state.units[0];Object.assign(u,{x:-40,z:10,order:'gather',tx:80,tz:10});assert.ok(roadPath(g,u,80,10));let on=0;for(let i=0;i<900&&Math.hypot(u.x-80,u.z-10)>2;i++){u.tx=80;u.tz=10;g.navBudget=9;g.directBudget=9;g.state.time+=.1;g.steer(u,.1);if(Math.abs(u.z-1)<1.5)on++;}
 assert.ok(Math.hypot(u.x-80,u.z-10)<3,`${u.x},${u.z}`);assert.ok(on>100,`${on} steps on the road`);assert.ok(routeCorridors(g).length===1,'a walk along the road is traffic on it, not a new path');
});
test('road-close: a daughter town joined by road stands nearer its capital and holds to it, for every people',()=>{
 const g=land(),a={x:-45,z:8,id:1},b={x:200,z:8,id:2},rec=()=>({routeMetres:0,routeRev:0});g.state.trails=[];assert.equal(linkScore(g,b,a,1),0);const far=hallRouteMetres(g,rec(),b,a);
 const c=way(g,-40,190,30);assert.ok(linkScore(g,b,a,1)>.8,'a worn way counts');c.surface={v:1,team:1,progress:9,need:9,hands:true};touchRoutes(g);assert.equal(linkScore(g,b,a,1),1);assert.ok(hallRouteMetres(g,rec(),b,a)<=far*.61);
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
