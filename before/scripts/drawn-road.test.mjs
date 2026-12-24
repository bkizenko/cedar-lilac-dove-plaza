// Roads drawn by hand: over the easiest ground, never over water, laid by people, saved, undone; and nothing is paved by itself while Auto is off.
import test from 'node:test';import assert from 'node:assert/strict';
import {buildGround,sandboxRiver} from '../src/game/buildSandbox.ts';
import {planDrawnRoad,layDrawnRoad,DRAWN_ROAD} from '../src/game/drawnRoad.ts';
import {routeCorridors,roadSurfaced,corridorWear,corridorLine,routeSurfaceAt,tickRouteWear,touchRoutes,roadJoins} from '../src/game/routeWear.ts';
import {orderDrawnRoad,takeUpRoad} from '../src/game/forces/roadCrews.ts';import {reviewRoads,bestRoad} from '../src/game/forces/roadPlan.ts';
import {undoPlacement,undoIssue} from '../src/ui/commandUndo.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {roadRows} from '../src/scene/roadLayer.ts';
let made;const ground=()=>made??=buildGround(),fresh=()=>{made=undefined;return ground();};
const each=(line,f)=>{for(let i=0;i+3<line.length;i+=2){const n=Math.max(1,Math.ceil(Math.hypot(line[i+2]-line[i],line[i+3]-line[i+1])));for(let k=0;k<=n;k++)f(line[i]+(line[i+2]-line[i])*k/n,line[i+1]+(line[i+3]-line[i+1])*k/n);}};
const run=(g,s,done=()=>false)=>{for(let i=0;i<s*10&&!done();i++){g.state.paused=false;g.step(.1);}assert.deepEqual(g.simulationErrors,[]);};

test('drawn-road: open ground gives a straight road with its price; houses are gone round',()=>{
 const g=ground(),p=planDrawnRoad(g,[{x:-40,z:34},{x:20,z:38}]);assert.equal(p.issue,null);assert.ok(p.metres>=60&&p.metres<68,`${p.metres} m`);assert.ok(p.stone>=30&&p.wood>=6);
 const q=planDrawnRoad(g,[{x:-34,z:-2},{x:30,z:4}]);assert.equal(q.issue,null);each(q.line,(x,z)=>assert.ok(!g.state.buildings.some(b=>Math.abs(x-b.x)<b.w/2&&Math.abs(z-b.z)<b.d/2),`through a house at ${x},${z}`));
 const home=planDrawnRoad(g,[{x:-40,z:34},{x:0,z:0}]);assert.equal(home.issue,null,'a road drawn onto the hall ends at its wall');
});
test('drawn-road: it stops at the water and says that a bridge is wanted; short, long, dear and doubled roads are refused in plain words',()=>{
 const g=ground(),far=planDrawnRoad(g,[{x:10,z:-40},{x:88,z:-40}]);assert.equal(far.issue,null);assert.match(far.note,/build a bridge/);each(far.line,(x,z)=>assert.ok(g.height(x,z)>g.waterAt(x,z)));assert.ok(far.line.at(-2)<sandboxRiver(-40));
 const x=sandboxRiver(-40)-13;assert.match(planDrawnRoad(g,[{x,z:-40},{x:x+50,z:-40}]).issue,/build a bridge first/);
 assert.match(planDrawnRoad(g,[{x:0,z:30},{x:4,z:30}]).issue,/longer/);
 const t=g.tribe(0),had=t.stone;t.stone=3;assert.match(planDrawnRoad(g,[{x:-40,z:34},{x:20,z:38}]).issue,/needs \d+ stone \(3 in store\)/);t.stone=had;
 const long=[];for(let i=0;i<5;i++)long.push({x:-30,z:i%2?100:-100},{x:-34,z:i%2?-100:100});const l=planDrawnRoad(g,long.slice(0,6));assert.match(l.issue,new RegExp(`${DRAWN_ROAD.maximumMetres} m at most`));
});
test('drawn-road: people lay it, no wear needed; it is no track before, survives a save, is faster after, and never fades',{timeout:200000},()=>{
 let g=fresh();const p=planDrawnRoad(g,[{x:-30,z:30},{x:12,z:34}]),t=g.tribe(0),stone=t.stone,{road,reason}=layDrawnRoad(g,p);assert.ok(road,reason);assert.equal(t.stone,stone-p.stone);assert.match(reason,/go(es)? to lay it/);
 assert.equal(corridorWear(road),0);tickRouteWear(g,2000);assert.ok(routeCorridors(g).some(c=>c.id===road.id),'a planned road is not forgotten');assert.equal(corridorWear(road),0);
 run(g,300,()=>road.surface.progress>5);assert.ok(road.surface.progress>5&&!roadSurfaced(road),'part of it is laid');
 g=decodeGame(JSON.parse(JSON.stringify(encodeGame(g))));const c=routeCorridors(g).find(c=>c.id===road.id);assert.equal(c.surface.drawn,true);assert.equal(c.surface.hands,true);g.started=true;
 run(g,400,()=>roadSurfaced(c));assert.ok(roadSurfaced(c),`${c.surface.progress} of ${c.surface.need}`);run(g,1);
 const line=corridorLine(c,g.state.seed,3,false),k=(line.length>>2)*2;assert.equal(routeSurfaceAt(g,line[k],line[k+1]).paved,true);tickRouteWear(g,50000);assert.ok(corridorWear(c)>.7);
 assert.match(planDrawnRoad(g,[{x:-30,z:30},{x:12,z:34}]).issue,/already a road/);assert.ok(g.state.units.every(u=>u.roadWorkId===undefined));
});
test('drawn-road: undo takes it up again and gives back what is not yet laid',()=>{
 const g=fresh(),t=g.tribe(0),before=[t.stone,t.wood],lay=()=>layDrawnRoad(g,planDrawnRoad(g,[{x:-30,z:30},{x:12,z:34}])).road,u=c=>({buildingId:-1,road:c.id,spent:{},placedAt:0});
 let c=lay();assert.ok(undoPlacement(g,u(c)).accepted);assert.deepEqual([t.stone,t.wood],before);assert.equal(routeCorridors(g).length,0);assert.ok(g.state.units.every(u=>u.roadWorkId===undefined&&u.order!=='hold'));
 c=lay();c.surface.progress=c.surface.need/2;const paid=before[0]-t.stone;undoPlacement(g,u(c));assert.ok(t.stone<before[0]&&t.stone>=before[0]-paid/2-1);
 c=lay();c.surface.progress=c.surface.need;assert.match(undoIssue(g,u(c)),/finished/);
 assert.equal(takeUpRoad(g,1,c.id).accepted,false);assert.ok(takeUpRoad(g,0,c.id).accepted);assert.equal(c.surface,undefined);assert.equal(corridorWear(c),0);
});
test('drawn-road: one net joins several towns; a gap in it does not',()=>{
 const g=fresh(),done=(...l)=>{const c=orderDrawnRoad(g,0,l);c.surface.progress=c.surface.need;touchRoutes(g);return c;},A={x:-100,z:0},B={x:0,z:20},C={x:100,z:90};
 done(-90,0,0,0);assert.ok(roadJoins(g,A,B));assert.ok(!roadJoins(g,A,C));const c=done(0,3,90,80);assert.ok(roadJoins(g,A,C)&&roadJoins(g,B,C));c.surface.progress=1;touchRoutes(g);assert.ok(!roadJoins(g,A,C));
});
test('drawn-road: with Auto off nothing is paved by itself, near the hall or by a daughter town; with Auto on it is',()=>{
 const g=fresh(),s=g.state,hall=g.makeBld('townhall',-70,40,0);hall.build=1;hall.hp=hall.maxHp;s.buildings.push(hall);for(let i=0;i<8;i++){const u=g.spawnUnit('worker',-74+i*2,48,0);u.homeHall=hall.id;u.order='idle';}g.rebuildWalk();
 s.fullAutonomy=true;const home=s.buildings.find(b=>b.type==='townhall'&&b.id!==hall.id),c=orderDrawnRoad(g,0,[home.x-8,home.z+6,hall.x+8,hall.z]);delete c.surface;c.trips=30;c.byTeam={0:30};
 for(const u of s.units)if(u.roadWorkId!==undefined){delete u.roadWorkId;u.order='idle';}touchRoutes(g);g.tribe(0).stone=g.tribe(0).wood=400;
 assert.ok(bestRoad(g,0),'the way between the two halls is worth a road');s.autoWorkEnabled=false;run(g,75);c.trips=30;s.time+=60;reviewRoads(g);
 assert.ok(routeCorridors(g).every(c=>!c.surface));assert.ok(s.units.every(u=>u.roadWorkId===undefined));
 s.autoWorkEnabled=true;s.time+=60;reviewRoads(g);assert.ok(routeCorridors(g).some(c=>c.surface),'with Auto on the people see to it');
});
test('drawn-road: the drawn rows are even and lie across the road',()=>{
 const r=roadRows([0,0,10,0,10,10],1);assert.ok(r.length>=20&&r.length<=22);for(const p of r)assert.ok(Math.abs(Math.hypot(p.nx,p.nz)-1)<1e-9);
});
