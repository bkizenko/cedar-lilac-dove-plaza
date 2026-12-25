// Rails, lamps, wires and bridge works (build3d/late/ways.ts) show what the simulation has, and only that.
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {ensureForcesState} from '../src/game/forces/index.ts';
import {gridOf} from '../src/game/ladder/power.ts';
import {touchRoutes} from '../src/game/routeWear.ts';
import {buildWays,waysKey,WAYS} from '../src/scene/build3d/late/ways.ts';
import {pavingOf} from '../src/scene/roadLayer.ts';
function world(age){const g=new Game();g.reset(345,2);g.enterIsland();g.state.units=[];g.state.buildings=[];g.vision.fill(2);g.waterAt=()=>-10;g.height=()=>4;g.state.routeWear={version:1,enabled:true,nextId:1,corridors:[]};ensureForcesState(g.state);g.state.ladderE=1;g.state.ladderF=1;g.tribe(0).age=age;g.tribe(0).items={};return g;}
const road=(g,surface)=>{const pts=[];for(let i=0;i<=8;i++)pts.push(-40+10*i,1);const s=g.state.routeWear;s.corridors.push({id:s.nextId++,ax:-40,az:1,bx:40,bz:1,pts,len:80,trips:40,count:10,last:0,byTeam:{0:40},surface});touchRoutes(g);};
const add=(g,type,x,z)=>{const b=g.makeBld(type,x,z,0);b.build=1;b.hp=b.maxHp;g.state.buildings.push(b);return b;};
const extent=(a,k)=>{let lo=Infinity,hi=-Infinity;for(let i=k;i<a.length;i+=3){lo=Math.min(lo,a[i]);hi=Math.max(hi,a[i]);}return [lo,hi];};
test('rail is drawn as far as it is laid and no farther; a plain road has none',()=>{
 const g=world(6);road(g,{team:0,progress:10,need:10});assert.equal(buildWays(g).p.length,0);
 g.state.routeWear.corridors[0].surface.rail={team:0,progress:50,need:100};const half=buildWays(g);const [lo,hi]=extent(half.p,0);assert.ok(hi-lo>34&&hi-lo<44,'half: '+(hi-lo));
 const k=waysKey(g);g.state.routeWear.corridors[0].surface.rail.progress=100;assert.notEqual(waysKey(g),k);const all=buildWays(g),[a,b]=extent(all.p,0);assert.ok(b-a>79&&b-a<83);assert.ok(all.triangles<1300,'80 m of rail: '+all.triangles);assert.ok(all.p.every(Number.isFinite)&&all.n.every(Number.isFinite));
});
test('street lamps come with the age of steam, stand where people live, and never in a house',()=>{
 for(const [age,want] of [[5,0],[6,1],[8,1]]){const g=world(age);road(g,{team:0,progress:10,need:10});assert.equal(buildWays(g).glow.length,0,'no homes, no lamps');const h=add(g,'house',-10,8),o=buildWays(g);assert.equal(o.glow.length>0?1:0,want,'age '+age);
  for(let i=0;i<o.glow.length;i+=3){const x=o.glow[i],z=o.glow[i+2];assert.ok(Math.hypot(x-h.x,z-h.z)<WAYS.lampReach+3);assert.ok(Math.abs(x-h.x)>h.w/2||Math.abs(z-h.z)>h.d/2);}}
});
test('wires join the station to the wired shops only, and fall when the wire is gone',()=>{
 const g=world(7),st=add(g,'powerStation',0,0),m=add(g,'machineShop',40,0),far=add(g,'machineShop',300,0);g.tribe(0).items={dynamo:1,steamEngine:1,coal:5,copperWire:9};
 const grid=gridOf(g,0);assert.ok(grid.wired.has(m.id)&&!grid.wired.has(far.id));const o=buildWays(g),[lo,hi]=extent(o.wires,0);assert.ok(lo>st.x-1&&hi<m.x+1&&hi-lo>25,`${lo} ${hi}`);assert.ok(o.triangles>20,'poles stand');
 const k=waysKey(g);g.tribe(0).items={dynamo:1,steamEngine:1,coal:5};g.state.time+=1;assert.equal(buildWays(g).wires.length,0);assert.notEqual(waysKey(g),k);
 const old=world(5);add(old,'powerStation',0,0);assert.equal(buildWays(old).wires.length,0);
});
test('a truss has its frame, a hung bridge its towers and cables, a stone one its parapet; a beam bridge stays bare',()=>{
 const tall={};for(const kind of ['beam','arch','truss','suspension']){const g=world(6),b=add(g,'house',0,0);b.bridge={ax:-20,az:0,bx:20,bz:0,kind,piers:kind==='arch'||kind==='truss'?[20]:[]};const o=buildWays(g);tall[kind]=o.p.length?extent(o.p,1)[1]-extent(o.p,1)[0]:0;assert.ok(o.triangles<1500,kind+o.triangles);}
 assert.equal(tall.beam,0);assert.ok(tall.arch>.5&&tall.arch<1.5,'arch '+tall.arch);assert.ok(tall.truss>2.2,'truss '+tall.truss);assert.ok(tall.suspension>5,'hung '+tall.suspension);
});
test('roads are paved by the age that uses them',()=>{assert.deepEqual([0,3,4,5,6,7,8,9,10].map(pavingOf),[0,0,1,1,2,3,3,4,4]);});
