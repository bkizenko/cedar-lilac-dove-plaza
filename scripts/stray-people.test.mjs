// Nobody stands for good where they cannot get on (measured in natural games: up to 44 minutes on one spot). The same for the player's people and every other.
import test from 'node:test';import assert from 'node:assert/strict';
import {jamScene} from './helpers/jam-scenes.mjs';import {noPathThere,reachableCellNear,STRAY,shunNode,nodeShunned,cutOff,seekWayHome,openLine} from '../src/game/strayPeople.ts';
import {rivalSiteClearance} from '../src/game/rivalConstruction.ts';
const step=(g,u,secs,done=()=>false)=>{for(let i=0;i<secs*10&&!done();i++){g.state.time+=.1;g.navBudget=9;g.directBudget=9;u.vx=u.vz=0;const at=g.steer(u,.1);g.separate(.1);if(at)return'arrived';}return done()?'done':'time';};
const field=(team,h=()=>4)=>{const {g,folk}=jamScene('gate',{people:1,carts:0,team,gameOnly:true});g.state.buildings=[];g.height=h;g.state.walkDirty=true;g.rebuildWalk();const u=folk[0].u;Object.assign(u,{x:0,z:0,y:h(0,0),order:'move',haulage:undefined});return{g,u};};
const wall=(g,x0,x1,z0,z1,team=0)=>{for(let x=x0;x<=x1;x+=4)for(const z of [z0,z1]){const b=g.makeBld('stonewall',x,z,team);b.build=1;b.hp=b.maxHp;g.state.buildings.push(b);}for(let z=z0+4;z<z1;z+=4)for(const x of [x0,x1]){const b=g.makeBld('stonewall',x,z,team);b.build=1;b.hp=b.maxHp;g.state.buildings.push(b);}g.state.walkDirty=true;g.rebuildWalk();};
for(const team of [0,1]){const who=team?'a rival':'the player';
 test(`stray: ${who}: on a steep little shelf that the map counts as cut off, a person climbs down and goes on`,()=>{
  const h=(x,z)=>4+9*Math.max(0,Math.min(1,(7-Math.max(Math.abs(x),Math.abs(z)))/3)),{g,u}=field(team,h);assert.equal(g.workBoard.connected(g,0,0,60,0),false,'cut off on the map');
  Object.assign(u,{tx:60,tz:0});assert.equal(step(g,u,150,()=>Math.hypot(u.x-60,u.z)<1),'done',`${u.x},${u.z}`);
 });
 test(`stray: ${who}: shut in by walls nobody climbs over them; the errand is let go and the place left alone`,()=>{
  const {g,u}=field(team);wall(g,-10,10,-10,10,team);Object.assign(u,{tx:70,tz:0});step(g,u,60,()=>u.order!=='move');
  assert.ok(Math.abs(u.x)<10&&Math.abs(u.z)<10,'still inside');assert.notEqual(u.order,'move');assert.match(u.workReason,/No path/);assert.equal(noPathThere(g,team,{x:70,z:0}),true);g.state.time+=STRAY.shunSeconds+1;assert.equal(noPathThere(g,team,{x:70,z:0}),false);
 });
 test(`stray: ${who}: a goal in the middle of a big house is reached at its wall, not in a yard nobody can enter`,()=>{
  const {g,u}=field(team),b=g.makeBld('townhall',50,0,team);b.build=1;b.hp=b.maxHp;b.w=b.d=16;g.state.buildings.push(b);g.state.walkDirty=true;g.rebuildWalk();assert.ok(reachableCellNear(g,u,50,0)>=0);
  Object.assign(u,{tx:50,tz:0});const r=step(g,u,60,()=>Math.hypot(u.x-50,u.z)<12);assert.ok(r==='done'||Math.hypot(u.x-50,u.z)<13,`${r} ${u.x},${u.z}`);
 });}
test('stray: what the player ordered by hand, and traders with goods, are never dropped',()=>{
 for(const mark of [{stationOnArrival:true},{selected:true},{tradeNeedsId:7}]){const {g,u}=field(0);wall(g,-10,10,-10,10);Object.assign(u,{tx:70,tz:0,...mark});step(g,u,40,()=>u.order!=='move');assert.equal(noPathThere(g,0,{x:70,z:0}),false,JSON.stringify(mark));}
});
test('stray: crowds still pass a narrow way both ways',()=>{const r=jamScene('pass',{people:40,carts:6,seconds:90});assert.ok(r.trips>150,JSON.stringify(r));assert.ok(r.still<2);});
test('stray: the place beside a tree up a slope is the same from wherever one looks',()=>{
 const {g,u}=field(1,(x,z)=>4+Math.max(0,x)*.55),near=[];for(const x of [0,10,20,30]){Object.assign(u,{x,z:0,y:g.height(x,0)});near.push(g.nearestWalk(u,40,0));}assert.ok(near.every(Boolean));for(const p of near)assert.ok(Math.hypot(p.x-near[0].x,p.z-near[0].z)<.1,JSON.stringify(near));
});
test('stray: wedged between two of our own houses a person squeezes out',()=>{
 {const own=true,{g,u}=field(1);for(const x of [-2.6,2.6]){const b=g.makeBld(own?'hut':'stonewall',x,0,own?1:2);b.build=1;b.hp=b.maxHp;b.w=b.d=6;g.state.buildings.push(b);}g.state.walkDirty=true;g.rebuildWalk();Object.assign(u,{x:0,z:0,y:4,tx:60,tz:0});
  step(g,u,60,()=>Math.hypot(u.x,u.z)>6);if(own)assert.ok(Math.hypot(u.x,u.z)>6,`${u.x},${u.z}`);}
});
test('stray: a stone on a steep bank off the map is climbed to; a thing nobody can get at is left alone by the whole people for a while',()=>{
 const {g,u}=field(1,(x)=>4+Math.max(0,Math.min(12,(x-20)*1.7)));assert.equal(g.walkable(24,0),false);Object.assign(u,{tx:24,tz:0});assert.equal(step(g,u,60,()=>Math.hypot(u.x-24,u.z)<.8)==='time',false,`${u.x},${u.z}`);assert.ok(Math.hypot(u.x-24,u.z)<1.2);
 assert.equal(nodeShunned(g,1,77),false);shunNode(g,1,77,5);shunNode(g,1,77,5);assert.equal(nodeShunned(g,1,77),false,'one alone may have come from a bad side');shunNode(g,1,77,6);assert.equal(nodeShunned(g,1,77),true);assert.equal(nodeShunned(g,2,77),false);shunNode(g,1,78,5,true);assert.equal(nodeShunned(g,1,78),true,'a tree on a cliff stays there');g.state.time+=STRAY.shunSeconds+1;assert.equal(nodeShunned(g,1,77),false);
});
test('stray: "finding another task" is another one: the tree one could not get at is not picked again at once',()=>{
 for(const team of [0,1]){const {g,u}=field(team),tree=(id,x)=>({id,x,z:0,y:4,amount:60,kind:'tree'});g.state.trees=[tree(901,6),tree(902,20)];g.exploredAt=()=>true;
  assert.equal(g.findNode(u,'wood')?.id,901);u.blockedTask=901;u.retryWorkAt=g.state.time+60;assert.equal(g.findNode(u,'wood')?.id,902,'own bad try');
  u.blockedTask=undefined;shunNode(g,team,901,5,true);assert.equal(g.findNode(u,'wood')?.id,902,'the whole people leave it');g.state.time+=STRAY.cliffSeconds+1;assert.equal(g.findNode(u,'wood')?.id,901,'and try again later');}
});
test('stray: a tree on a building plot nobody can get at: the same person is not sent to it over and over',()=>{
 const {g,u}=field(1),b=g.makeBld('hut',8,0,1);b.build=.2;g.state.buildings.push(b);g.state.trees=[{id:911,x:8,z:0,y:4,amount:60,kind:'tree'}];
 assert.equal(rivalSiteClearance(g,u,b),true);assert.equal(u.node?.id,911,'sent once');
 u.node=null;u.order='idle';u.blockedTask=911;u.retryWorkAt=g.state.time+60;rivalSiteClearance(g,u,b);assert.equal(u.node,null,'not again at once');
 g.state.time+=61;rivalSiteClearance(g,u,b);assert.equal(u.node?.id,911,'and tried again later');
});
test('stray: cut off means standing long with no way there, not merely standing',()=>{
 const {g,u}=field(1);Object.assign(u,{tx:70,tz:0,foundingJourney:{}});step(g,u,5);assert.equal(cutOff(g,u),false);
 Object.assign(u,{x:0,z:0});wall(g,-10,10,-10,10,1);g.paths.delete(u.id);u.tx=70;step(g,u,45);assert.equal(cutOff(g,u),true);
});
test('stray: cut off on a shelf a stone\'s throw from home: they climb back, and a wall in the way is never climbed',()=>{
 for(const team of [0,1]){
  const h=(x,z)=>4+9*Math.max(0,Math.min(1,(7-Math.max(Math.abs(x),Math.abs(z)))/3)),{g,u}=field(team,h),b=g.makeBld('hut',24,0,team);b.build=1;b.hp=b.maxHp;g.state.buildings.push(b);g.state.walkDirty=true;g.rebuildWalk();u.order='idle';
  assert.equal(g.workBoard.connected(g,0,0,24,6),false,'cut off');let i=0;for(;i<800&&!g.workBoard.connected(g,u.x,u.z,24,6);i++){g.state.time+=.1;if(!seekWayHome(g,u,.1,b))break;}
  assert.ok(g.workBoard.connected(g,u.x,u.z,24,6),`down after ${i/10} s at ${u.x},${u.z}`);
 }
 const {g,u}=field(0);wall(g,-10,10,-10,10);u.order='idle';let gave=false;for(let i=0;i<1000;i++){g.state.time+=.1;if(!seekWayHome(g,u,.1,{x:40,z:0})){gave=true;break;}}
 assert.ok(gave,'gives up for a while and works here');assert.ok(Math.abs(u.x)<10&&Math.abs(u.z)<10,'not over the wall');assert.equal(openLine(g,u,{x:20,z:0}),false);assert.equal(openLine(g,u,{x:5,z:0}),true);
});
test('stray: nobody is called to arms from where no way leads to the stores',()=>{
 const {g,u}=field(1),b=g.makeBld('townhall',60,0,1);b.build=1;b.hp=b.maxHp;g.state.buildings.push(b);u.order='idle';u.ageT=40000;g.state.walkDirty=true;g.rebuildWalk();
 const t=g.tribe(1);t.weapons={...(t.weapons||{}),spear:3};(t.items??={}).spear=3;const could=g.interactionSpot(u,b);assert.ok(could);
 wall(g,-10,10,-10,10,1);g.workBoard.reset();g.callToArms(1);assert.doesNotMatch(u.workReason||'',/take up arms/);
});
