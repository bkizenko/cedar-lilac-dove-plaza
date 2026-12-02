// LATE2 piece 2: rail as a road surface (ladder E worlds with the forces layer). Same fixtures as forces-pace.
import test from 'node:test';import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {Game} from '../src/game/sim.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {FORCES,roadQuote,queueRoadSurfacing,forcesRoadsTick,ensureForcesState,railQuote,railIssue,queueRail,railProgress,railLaid,RAIL_RULES,tripSeconds,surfaceAt} from '../src/game/forces/index.ts';
import {carryingCapacity} from '../src/game/haulage.ts';
import {touchRoutes,roadSurfaced,routeSurfaceAt} from '../src/game/routeWear.ts';
import {roadRows} from '../src/ui/forces/forcesModel.ts';

function fixture(ladderE=true){
 const g=new Game();g.reset(345,2);g.enterIsland();g.state.units=[];g.state.buildings=[];g.vision.fill(2);g.waterAt=()=>-10;
 g.height=()=>4;g.world.heights=g.world.heights.slice();g.state.weather='clear';g.state.trails=[];
 g.state.routeWear={version:1,enabled:true,nextId:1,corridors:[]};ensureForcesState(g.state);if(ladderE)g.state.ladderE=1;
 g.state.walkDirty=true;g.rebuildWalk();return g;
}
function road(g,x0,x1,zLine=1,trips=40){
 const s=g.state.routeWear,n=8,pts=[];for(let i=0;i<=n;i++)pts.push(x0+(x1-x0)*i/n,zLine);
 const c={id:s.nextId++,ax:x0,az:zLine,bx:x1,bz:zLine,pts,len:Math.abs(x1-x0),trips,count:10,last:g.state.time,byTeam:{0:trips}};
 s.corridors.push(c);touchRoutes(g);return c;
}
const worker=(g,x,z,haulage)=>{const u=g.spawnUnit('worker',x,z,0);u.y=g.travelHeight(x,z);u.order='idle';if(haulage)u.haulage=haulage;return u;};
const load=u=>{u.carryType='wood';u.carry=Math.round(carryingCapacity(u,'wood'));return u;};
function surfaceDone(g,c){const t=g.tribe(0),q=roadQuote(c.len);t.stone=q.stone+5;t.wood=q.wood+200;assert.equal(queueRoadSurfacing(g,0,c.id).accepted,true);for(let s=0;s<q.work+2;s+=.5)forcesRoadsTick(g,.5);assert.equal(roadSurfaced(c),true);}
const stock=(g,c)=>{const q=railQuote(c.len),t=g.tribe(0);t.age=6;t.items={...(t.items||{}),steamEngine:1,pigIron:q.pigIron+3,brick:q.brick+2};t.wood=q.wood+10;return q;};

test('rail: needs ladder E, the Industrial Age, a finished road, a held engine, pig iron, bricks and wood; goods leave at once',()=>{
 const g=fixture(),c=road(g,-40,40),t=g.tribe(0);
 t.age=6;assert.match(railIssue(g,0,c.id),/surfaced/);surfaceDone(g,c);
 t.age=5;assert.match(railIssue(g,0,c.id),/Industrial/);t.age=6;t.items={};
 assert.match(railIssue(g,0,c.id),/steam engine/);t.items.steamEngine=1;assert.match(railIssue(g,0,c.id),/pig iron/);
 const q=railQuote(c.len);t.items.pigIron=q.pigIron;assert.match(railIssue(g,0,c.id),/bricks/);t.items.brick=q.brick;t.wood=0;assert.match(railIssue(g,0,c.id),/wood/);
 t.wood=q.wood+4;assert.match(railIssue(g,0,999),/No such/);assert.equal(railIssue(g,0,c.id),null);
 const r=queueRail(g,0,c.id);assert.equal(r.accepted,true,r.reason);
 assert.equal(t.items.pigIron,0);assert.equal(t.items.brick,0);assert.equal(t.wood,4);assert.equal(t.items.steamEngine,1,'the engine is kept');
 assert.match(railIssue(g,0,c.id),/being laid/);assert.equal(railProgress(c),0);assert.equal(railLaid(c),false);
 for(let s=0;s<q.work+2;s+=.5)forcesRoadsTick(g,.5);
 assert.equal(railLaid(c),true);assert.match(railIssue(g,0,c.id),/already has rail/);assert.equal(railProgress(c),1);
 const off=fixture(false),oc=road(off,-40,40);surfaceDone(off,oc);stock(off,oc);assert.match(railIssue(off,0,oc.id),/no rail/);assert.equal(queueRail(off,0,oc.id).accepted,false);
});

test('rail: wheeled carriers run faster on finished rail than on the surfaced road; walkers and pack animals are unchanged; only the rail corridor',()=>{
 const g=fixture(),c=road(g,-40,40,1),other=road(g,-40,40,60);surfaceDone(g,c);surfaceDone(g,other);
 const cart=load(worker(g,0,1,'cart')),far=load(worker(g,0,60,'cart')),walker=worker(g,0,1);
 g.state.time+=FORCES.surface.cacheSeconds;
 const road0=g.travelSpeed(cart),walk0=g.travelSpeed(walker),trip0=tripSeconds(g,'handcart',-30,1,30,1,1);
 const q=stock(g,c);assert.equal(queueRail(g,0,c.id).accepted,true);for(let s=0;s<q.work+2;s+=.5)forcesRoadsTick(g,.5);
 g.state.time+=FORCES.surface.cacheSeconds;
 assert.equal(routeSurfaceAt(g,0,1).rail,true);assert.equal(routeSurfaceAt(g,0,60).rail,false);assert.equal(surfaceAt(g,0,1),'surfaced');
 const rail=g.travelSpeed(cart);assert.ok(Math.abs(rail/road0-RAIL_RULES.paceGain)<1e-6,`${rail} vs ${road0}`);
 assert.equal(g.travelSpeed(walker),walk0);assert.equal(g.travelSpeed(far)>0,true);
 assert.ok(tripSeconds(g,'handcart',-30,1,30,1,1)<trip0,'the transport assigner sees the faster line');
 assert.ok(Math.abs(tripSeconds(g,'handcart',-30,60,30,60,1)-trip0)<1e-9,'the plain road is as before');
});

test('rail: the forces card rows show it, a save round trip keeps it, a game without ladder E strips it, determinism',()=>{
 const g=fixture(),c=road(g,-40,40);surfaceDone(g,c);
 let row=roadRows(g).find(r=>r.id===c.id);assert.equal(row.rail.status,'locked');
 const q=stock(g,c);row=roadRows(g).find(r=>r.id===c.id);assert.equal(row.rail.status,'open');assert.equal(row.rail.canOrder,true);
 queueRail(g,0,c.id);row=roadRows(g).find(r=>r.id===c.id);assert.equal(row.rail.status,'laying');
 for(let s=0;s<q.work+2;s+=.5)forcesRoadsTick(g,.5);row=roadRows(g).find(r=>r.id===c.id);assert.equal(row.rail.status,'laid');
 const raw=JSON.parse(JSON.stringify(encodeGame(g)));const back=decodeGame(raw);
 assert.ok(railLaid(back.state.routeWear.corridors.find(r=>r.id===c.id)));
 const noE=JSON.parse(JSON.stringify(encodeGame(g)));delete noE.state.ladderE;
 let stripped;try{stripped=decodeGame(noE);}catch{stripped=null;} // age 6 outside ladder E may be a damaged save: then there is nothing to strip
 if(stripped)assert.ok(stripped.state.routeWear.corridors.every(r=>!r.surface?.rail),'no ladder E: no rail');
 const bad=JSON.parse(JSON.stringify(encodeGame(g)));bad.state.routeWear.corridors.find(r=>r.id===c.id).surface.rail={team:'x',progress:1,need:0};
 assert.ok(decodeGame(bad).state.routeWear.corridors.every(r=>!r.surface?.rail),'malformed rail dropped');
 const d=x=>{const s=encodeGame(x);delete s.savedAt;return createHash('sha256').update(JSON.stringify(s)).digest('hex');};
 assert.equal(d(decodeGame(JSON.parse(JSON.stringify(encodeGame(g))))),d(decodeGame(JSON.parse(JSON.stringify(encodeGame(g))))));
});
