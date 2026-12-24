// STAB3 (BT11b-9): a half-built site with no builder for thousands of seconds. Seed 178642132 Auto run: a hut at 43% from before t4800 to t6000 (pop capped at 15) because two armed ex-builders still held both
// build slots (soldiers never run the worker AI), so every adult saw the hut as occupied; plus the Auto builder rescue for any other cause that leaves a paid site without hands.
import test from'node:test';import assert from'node:assert/strict';import{Game}from'../src/game/sim.ts';import{routeStallSeconds}from'../src/game/routeProgress.ts';import{clearingApproach}from'../src/game/sitePreparation.ts';
function fixture(type='hut',treeAmount=2){const g=new Game();g.reset(345,2);g.enterIsland();g.world.heights.fill(4);g.world.waterHeights=undefined;g.world.rivers=[];g.world.waterBodies=[];g.world.features=[];g.world.ecology=undefined;g.state.units=[];g.state.buildings=[];for(const key of['trees','stones','forage','fish','copper','iron','wildlife'])g.state[key]=[];g.state.campSites=[{team:0,x:0,z:30}];g.state.autoWorkEnabled=false;g.state.weather='clear';g.state.weatherT=1e9;g.state.raidT=1e9;g.state.visitorTimer=900;g.state.birthT=1e9;g.calamityT=1e9;for(const t of g.state.tribes)t.thinkT=1e9;Object.assign(g.tribe(0),{wood:120,stone:120,seeds:100,food:1000,foodLots:{provisions:1000},cultivated:['grain'],items:{}});g.vision.fill(2);const store=g.makeBld('warehouse',0,30,0);g.state.buildings.push(store);const u=g.spawnUnit('worker',-8,0,0);u.order='hold';const tree={id:g.id(),kind:'tree',x:0,z:0,y:4,amount:treeAmount,maxAmt:treeAmount,regenT:0,rich:1,scale:1};g.state.trees.push(tree);g.rebuildWalk();return{g,u,tree,store,type};}
function drive(g,seconds,done=()=>false){for(let i=0;i<seconds*5&&!done();i++){g.state.paused=false;g.step(.2);assert.deepEqual(g.simulationErrors,[]);}return done();}
function site(){const f=fixture('hut',1);const{g}=f;g.state.trees=[];g.rebuildWalk();g.state.autoWorkEnabled=true;g.state.worldOptions={...g.state.worldOptions,flowFieldVersion:1};g.checkVictory=()=>{};
 const b=g.makeBld('hut',10,0,0);b.build=.4;b.hp=Math.floor(b.maxHp*.4);g.state.buildings.push(b);g.state.walkDirty=true;g.rebuildWalk();return{...f,b};}
test('STAB3: armed civilians that still hold a build order let go of the site and a worker finishes it',()=>{
 const{g,u,b}=site();const a=g.spawnUnit('worker',12,3,0),c=g.spawnUnit('worker',12,-3,0);
 for(const m of [a,c]){Object.assign(m,{type:'archer',militia:true,order:'build',node:b,buildOrder:b.id});}
 u.order='idle';
 assert.ok(drive(g,240,()=>g.finished(b)),'hut finished, build '+b.build);
 assert.equal(a.buildOrder,undefined);assert.equal(c.buildOrder,undefined);assert.notEqual(a.order,'build');
});
test('STAB3: Auto builder rescue sends one adult to a paid site that nobody works (work board held back)',()=>{
 const{g,u,b}=site();u.order='hold';u.blockedTask=b.id;u.retryWorkAt=1e9;
 const keep=()=>{u.blockedTask=b.id;u.retryWorkAt=1e9;};
 let sent=false;for(let i=0;i<400*5&&!sent&&!g.finished(b);i++){g.state.paused=false;g.step(.2);if(!u.buildOrder&&u.order!=='build')keep();if(u.buildOrder===b.id)sent=true;}
 assert.ok(sent||g.finished(b),'a builder was sent');assert.ok(g.state.time>=50,'not before the grace period: '+g.state.time);
});
test('STAB3: a walker that stood working for 8 s and steps to a row 2 m away does not start with a stale stall clock',()=>{
 const u={x:0,z:0},route=(x)=>({tx:x,tz:0,points:[{x,z:0}]});
 routeStallSeconds(u,route(1.0),50);routeStallSeconds(u,route(1.0),50.3); // the walk in, then 8 s of work without steering
 assert.ok(routeStallSeconds(u,route(2.0),58.7)>=3,'legacy worlds keep the old clock');
 const v={x:0,z:0};routeStallSeconds(v,route(1.0),50,true);routeStallSeconds(v,route(1.0),50.3,true);
 assert.equal(routeStallSeconds(v,route(2.0),58.7,true),0);
 const r2=route(2.0);for(const t of [59,60,61])routeStallSeconds(v,r2,t,true);
 assert.ok(routeStallSeconds(v,r2,62.1,true)>=3,'a real stall still reads as one');
});
test('STAB3: a clearing source on a lower ledge is reachable from ground 15 m away (the 2.55 m step test is asked from the source, shared-routes worlds)',()=>{
 const{g,u,tree}=fixture('hut',35);u.x=-12;u.z=0;u.y=4;const h0=g.height.bind(g);g.height=(x,z)=>Math.hypot(x,z)<3.4?.5:h0(x,z);
 assert.equal(clearingApproach(g,u,tree),null,'legacy worlds keep the unit-relative test');
 g.state.worldOptions={...g.state.worldOptions,flowFieldVersion:1};
 const at=clearingApproach(g,u,tree);assert.ok(at,'reachable from its own ground');assert.ok(Math.hypot(at.x-tree.x,at.z-tree.z)<=3.2);
});
