// F4 carry pace, carts and roads (claude/DESIGN-forces-layer.md section 4 and 7): pace-parity, pace-haulage-figures,
// pace-cart-road, pace-wheel-grade, pace-surfaced-road, pace-assigner, pace-cache. Layer on with state.forces (forcesVersion 1).
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {FORCES,carryPace,loadTerm,surfaceTerm,carrierOf,surfaceAt,tripSeconds,roadQuote,roadIssue,queueRoadSurfacing,roadProgress,forcesRoadsTick,ensureForcesState} from '../src/game/forces/index.ts';
import {HAULAGE,loadedHaulSpeed,forcesHaulPace,carryingCapacity,transportGain,shareLocalTransport} from '../src/game/haulage.ts';
import {DRAFT_CART_RULES} from '../src/game/draftCart.ts';
import {burdenPace} from '../src/game/carriedLoad.ts';
import {stepPace,walkSlopeGrid,carrierSlopeGrid,wheelSlopeGrid} from '../src/game/walkSlope.ts';
import {pathPace} from '../src/game/trails.ts';
import {touchRoutes,roadSurfaced,routeSurfaceAt} from '../src/game/routeWear.ts';

/** Flat (or shaped) clear-weather fixture with no units or buildings; forces on or off. */
function fixture(on,height=()=>4){
 const g=new Game();g.reset(345,2);g.enterIsland();g.state.units=[];g.state.buildings=[];g.vision.fill(2);g.waterAt=()=>-10;
 g.height=height;g.world.heights=g.world.heights.slice();g.state.weather='clear';g.state.trails=[];
 g.state.routeWear={version:1,enabled:true,nextId:1,corridors:[]};
 if(on)ensureForcesState(g.state);else delete g.state.forces;
 g.state.walkDirty=true;g.rebuildWalk();return g;
}
/** A beaten corridor (well above ROUTE_RULES.beaten) along z=zLine from x0 to x1. */
function road(g,x0,x1,zLine=1,trips=40){
 const s=g.state.routeWear,n=8,pts=[];for(let i=0;i<=n;i++)pts.push(x0+(x1-x0)*i/n,zLine);
 const c={id:s.nextId++,ax:x0,az:zLine,bx:x1,bz:zLine,pts,len:Math.abs(x1-x0),trips,count:10,last:g.state.time,byTeam:{0:trips}};
 s.corridors.push(c);touchRoutes(g);return c;
}
function load(u,f=1){u.carryType='wood';u.carry=Math.round(carryingCapacity(u,'wood')*f);return u;}
const worker=(g,x,z,haulage)=>{const u=g.spawnUnit('worker',x,z,0);u.y=g.travelHeight(x,z);u.order='idle';if(haulage)u.haulage=haulage;return u;};
/** Speed for one step from (u.x,u.z) toward (tx,tz): travelSpeed times the per-step grade term, as sim.ts steer applies them. */
const stepSpeed=(g,u,tx,tz)=>g.travelSpeed(u)*stepPace(g,u.x,u.z,tx,tz,u);

test('pace-haulage-figures: carry pace for sled, pack and both carts matches HAULAGE / DRAFT_CART_RULES (drift fails)',()=>{
 const pairs=[['sled',HAULAGE.sled.loadedSpeed],['pack',HAULAGE.pack.loadedSpeed],['handcart',HAULAGE.cart.loadedSpeed],['draftCart',DRAFT_CART_RULES.loadedSpeed]];
 for(const[c,v]of pairs){
  assert.equal(FORCES.load[c].loadedSpeed,v,`${c}: rules table`);
  assert.equal(loadTerm(c,1),v,`${c}: full-load term`);assert.equal(loadTerm(c,0),1,`${c}: empty`);
  // carryPace on level ground divided by its surface term is the HAULAGE figure, on every surface and wetness
  for(const s of ['offTrail','trail','beaten','surfaced','snow'])for(const w of [0,.6]){
   const p=carryPace(1,0,s,w,c);if(p>FORCES.minimumPace)assert.ok(Math.abs(p/surfaceTerm(c,s,w)-v)<1e-12,`${c} ${s} ${w}`);}
 }
 // Through the wiring: a laden cart's forces pace over its surface term equals today's loadedHaulSpeed.
 const g=fixture(true);
 for(const kind of ['sled','cart','pack']){const u=load(worker(g,0,20,kind));const c=carrierOf(u);
  assert.ok(Math.abs(forcesHaulPace(g,u)/surfaceTerm(c,surfaceAt(g,u.x,u.z),0)-loadedHaulSpeed(u))<1e-12,`${kind}: wired load term`);}
});

test('pace-parity: person on flat open ground equals burdenPace; layer off leaves pace, grade and routing grids untouched',()=>{
 const on=fixture(true),off=fixture(false);
 for(const f of [0,.25,.5,1]){
  const a=load(worker(on,0,20),f),b=load(worker(off,0,20),f);
  assert.equal(carrierOf(a),'person');
  assert.equal(forcesHaulPace(on,a),loadedHaulSpeed(a),`load ${f}: forces = legacy load factor`);
  assert.equal(forcesHaulPace(on,a),burdenPace(Math.min(1.5,f)),`load ${f}: = burdenPace`);
  assert.equal(on.travelSpeed(a),off.travelSpeed(b),`load ${f}: whole travelSpeed identical on flat open ground`);
  assert.equal(stepPace(on,0,20,10,25,a),stepPace(off,0,20,10,25,b));
 }
 // The off game never reads the forces pace: grade per step, slope grid and the path term are today's for every carrier.
 const hill=fixture(false,(x,z)=>4+Math.max(0,x)*.3);road(hill,-30,30);
 for(const kind of [undefined,'sled','cart','pack']){const u=load(worker(hill,-2,1,kind));
  assert.equal(carrierOf(u)===null,false);
  assert.equal(stepPace(hill,u.x,u.z,u.x+5,u.z,u),stepPace(hill,u.x,u.z,u.x+5,u.z),`${kind}: legacy grade`);
  assert.equal(carrierSlopeGrid(hill,u,hill.walkW),walkSlopeGrid(hill,hill.walkW),`${kind}: shared slope grid`);
  assert.ok(pathPace(hill,u.x,u.z)>1,'legacy road bonus still read');}
});

test('pace-parity (whole game): a default game runs with no forces state and identical per-step pace for every unit',()=>{
 const g=new Game();g.reset(4242,10);g.enterIsland();assert.equal(g.state.forces,undefined);
 let checked=0;
 for(let i=0;i<150;i++){g.step(.1);
  if(i%15)continue;
  for(const u of g.state.units){if(u.hp<=0)continue;const tx=u.x+3,tz=u.z+2;
   assert.equal(stepPace(g,u.x,u.z,tx,tz,u),stepPace(g,u.x,u.z,tx,tz),'grade term');
   if(u.haulage!=='canoe')assert.equal(carrierSlopeGrid(g,u,g.walkW),walkSlopeGrid(g,g.walkW),'route cost grid');checked++;}
 }
 assert.ok(checked>20,`checked ${checked} unit samples`);
 assert.equal(g.state.forces,undefined,'still no forces state');
 assert.ok(!(g.state.routeWear?.corridors??[]).some(c=>c.surface),'no road surfaces');
});

test('pace-cart-road: a laden cart beats a porter on a beaten level route and loses to one uphill off-trail (FD4 a)',()=>{
 const g=fixture(true,(x,z)=>4+(z<-20?(-20-z)*.15:0));road(g,-40,40,1);
 assert.equal(surfaceAt(g,0,1),'beaten');assert.equal(surfaceAt(g,0,-40),'offTrail');
 // one body in both roles, so per-person predisposition cancels out
 const u=worker(g,0,1),as=(h,fn)=>{u.haulage=h;load(u);try{return fn();}finally{u.haulage=undefined;}};
 const cmp=(x,z,tx,tz)=>{u.x=x;u.z=z;u.y=g.travelHeight(x,z);return[as('cart',()=>stepSpeed(g,u,tx,tz)),as(undefined,()=>stepSpeed(g,u,tx,tz))];};
 let[c,p]=cmp(0,1,20,1);assert.ok(c>p,`cart faster on the road ${c} vs ${p}`);
 [c,p]=cmp(0,-40,0,-50);assert.ok(c<p,`porter faster uphill off-trail ${c} vs ${p}`);
 // mud: wet ground slows the cart off a surfaced road more than the porter
 const dry=cmp(0,1,20,1);g.state.forces.wet=1;g.state.time+=FORCES.surface.cacheSeconds;const wet=cmp(0,1,20,1);
 assert.ok(wet[0]/dry[0]<wet[1]/dry[1]&&wet[0]<dry[0],'mud hurts carts more');
});

test('pace-wheel-grade: a cart detours round a segment steeper than its wheel limit; a walker goes over it',()=>{
 // a 0.4 rise/run ridge (walk class 2, no walking penalty) across x=0 for |z|<40; open flat ground beyond its ends
 const g=fixture(true,(x,z)=>4+(Math.abs(z)<40?Math.max(0,6-Math.abs(x)*.4):0));
 const W=g.walkW,wheel=wheelSlopeGrid(g,W,FORCES.slope.wheelGradeLimit.handcart),walk=walkSlopeGrid(g,W);
 assert.ok(wheel.some((v,i)=>v===4&&walk[i]<4),'wheel grid marks the ridge');
 assert.equal(wheelSlopeGrid(g,W,FORCES.slope.wheelGradeLimit.handcart),wheel,'cached per grid and limit');
 const run=(u,tx,tz)=>{let len=0,maxY=0,px=u.x,pz=u.z;for(let i=0;i<4000&&Math.hypot(u.x-tx,u.z-tz)>1.5;i++){g.state.time+=.1;g.navBudget=6;u.order='move';u.tx=tx;u.tz=tz;g.steer(u,.1);len+=Math.hypot(u.x-px,u.z-pz);px=u.x;pz=u.z;maxY=Math.max(maxY,u.y);}return{len,maxY,done:Math.hypot(u.x-tx,u.z-tz)<=1.5};};
 const walker=worker(g,-25,0),w=run(walker,25,0);
 assert.ok(w.done&&w.len<56&&w.maxY>8,`walker straight over: ${w.len.toFixed(1)} m, peak ${w.maxY.toFixed(1)}`);
 const cart=worker(g,-25,0,'cart'),c=run(cart,25,0);
 assert.ok(c.done,`cart arrived at ${cart.x.toFixed(1)},${cart.z.toFixed(1)}`);
 assert.ok(c.len>60&&c.maxY<6,`cart went round: ${c.len.toFixed(1)} m, peak ${c.maxY.toFixed(1)}`);
 // a grade above the limit is a crawl, never a stall
 assert.equal(stepPace(g,-3,0,0,0,cart),FORCES.minimumPace);
 assert.equal(tripSeconds(g,'handcart',-25,0,25,0,0),Infinity,'trip estimate: wheels cannot take the straight line');
 assert.ok(Number.isFinite(tripSeconds(g,'person',-25,0,25,0,0)));
});

test('pace-surfaced-road: paid surfacing of a beaten route; the road ignores mud and keeps the top wheel bonus',()=>{
 const g=fixture(true),c=road(g,-40,40,1),faint=road(g,-40,40,30,2);
 const t=g.tribe(0);t.stone=0;t.wood=0;
 assert.match(roadIssue(g,0,c.id),/stone/);assert.match(roadIssue(g,0,faint.id),/beaten/);assert.match(roadIssue(g,0,999),/No such/);
 const q=roadQuote(c.len);t.stone=q.stone+5;t.wood=q.wood+5;
 assert.equal(queueRoadSurfacing(g,0,c.id).accepted,true);assert.equal(t.stone,5);assert.equal(t.wood,5);
 assert.match(roadIssue(g,0,c.id),/under way/);assert.equal(roadProgress(c),0);
 const cart=load(worker(g,0,1,'cart'));
 g.state.forces.wet=1;g.state.time+=FORCES.surface.cacheSeconds;const muddy=g.travelSpeed(cart);
 for(let s=0;s<q.work+2;s+=.5)forcesRoadsTick(g,.5);
 assert.equal(roadSurfaced(c),true);assert.equal(routeSurfaceAt(g,0,1).paved,true);g.state.time+=FORCES.surface.cacheSeconds;
 assert.equal(surfaceAt(g,0,1),'surfaced');
 const paved=g.travelSpeed(cart);g.state.forces.wet=0;g.state.time+=FORCES.surface.cacheSeconds;
 assert.equal(g.travelSpeed(cart),paved,'surfaced: no mud penalty');assert.ok(paved>muddy,'faster than the muddy beaten track');
 // the road does not fade or drift with traffic
 const pts=c.pts.slice();g.state.routeWear.corridors.forEach(r=>r.trips*=.01);for(let i=0;i<5;i++)g.step(.1);
 assert.ok(g.state.routeWear.corridors.includes(c)&&c.trips>=FORCES.road.keepTrips);assert.deepEqual(c.pts,pts);
 // save round trip keeps it; a game without the layer strips it; the off game refuses the order
 const back=decodeGame(JSON.parse(JSON.stringify(encodeGame(g))));
 assert.ok(roadSurfaced(back.state.routeWear.corridors.find(r=>r.id===c.id)));
 const raw=JSON.parse(JSON.stringify(encodeGame(g)));delete raw.state.forces;
 const stripped=decodeGame(raw);assert.ok(stripped.state.routeWear.corridors.every(r=>r.surface===undefined),'no layer: no surface records');
 const off=fixture(false),oc=road(off,-40,40);off.tribe(0).stone=999;off.tribe(0).wood=999;
 assert.match(roadIssue(off,0,oc.id),/not part/);assert.equal(queueRoadSurfacing(off,0,oc.id).accepted,false);
});

test('pace-assigner: an idle cart goes to the gatherer on the road job, not the one up the hill',()=>{
 // road along z=1 to the east; a 0.3 hillside to the south
 const g=fixture(true,(x,z)=>4+(z<-6?(-6-z)*.3:0));road(g,-10,60,1);
 g.state.time=200;// daytime
 const hall=g.makeBld('townhall',0,12,0);hall.build=hall.maxBuild??hall.build;g.state.buildings=[hall];
 const roadJob=worker(g,1,2),hillJob=worker(g,-1,2);
 Object.assign(roadJob,{order:'gather',job:'wood',node:{id:9001,kind:'tree',x:50,z:1,y:4,amount:50}});
 Object.assign(hillJob,{order:'gather',job:'wood',node:{id:9002,kind:'tree',x:-1,z:-40,y:14,amount:50}});
 assert.ok(transportGain(g,'cart',roadJob)>1,'cart pays on the road job');
 assert.equal(transportGain(g,'cart',hillJob),0,'wheels cannot take the hill line');
 assert.ok(transportGain(g,'sled',hillJob)>0,'a sled can');
 const donor=worker(g,0,2,'cart');g.buildingWorkReached=()=>true;
 const n=shareLocalTransport(g);
 assert.equal(n,1);assert.equal(roadJob.haulage,'cart');assert.equal(hillJob.haulage,undefined);
 // with only the hill job nearby the cart stays put
 roadJob.haulage=undefined;roadJob.order='idle';donor.haulage='cart';
 assert.equal(shareLocalTransport(g),0);assert.equal(hillJob.haulage,undefined);assert.equal(donor.haulage,'cart');
});

test('pace-cache: surface reads are cached per cell and refresh when routes change',()=>{
 const g=fixture(true);assert.equal(surfaceAt(g,5,1),'offTrail');
 road(g,-40,40,1);assert.equal(surfaceAt(g,5,1),'beaten','route change drops the cache');
 const t0=performance.now();for(let i=0;i<200000;i++)surfaceAt(g,(i%80)-40,1);
 assert.ok(performance.now()-t0<400,'200k cached reads stay cheap');
});
