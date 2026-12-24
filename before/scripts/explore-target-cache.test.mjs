// PERF-EXPLORE: findExploreTarget reads a cached walkable/region cell list. It must pick the same target AND draw the same Math.random sequence as the old full-grid scan.
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {FULL_HEARTHWILD_FLAGS} from '../src/game/startOptions.ts';
import {connectedForUnit} from '../src/game/waterTravel.ts';
import {habitatKindAt} from '../src/game/ecology.ts';
import {HERD} from '../src/game/husbandry.ts';
function reference(g,u,goatPen){
 const n=g.fowW,cell=g.world.size/n;let best=null,bd=1e12;
 for(let iz=1;iz<n-1;iz+=2)for(let ix=1;ix<n-1;ix+=2){
  if(g.vision[iz*n+ix]!==0)continue;
  const wx=-(g.world.size/2)+(ix+.5)*cell,wz=-(g.world.size/2)+(iz+.5)*cell;
  if(goatPen&&Math.hypot(wx-goatPen.x,wz-goatPen.z)>=HERD.searchRadiusMeters)continue;
  if(!g.walkable(wx,wz))continue;if(!connectedForUnit(g,u,wx,wz))continue;
  if(!g.world.options&&Math.hypot(wx,wz)>g.world.islandR-8)continue;
  const d=Math.hypot(wx-u.x,wz-u.z);if(d<12)continue;
  const habitat=goatPen?habitatKindAt(g,wx,wz):undefined;
  const score=d*(habitat==='hills'?.6:habitat==='forest'?.8:1)+Math.random()*8;
  if(score<bd){bd=score;best={x:wx,z:wz};}
 }
 return best;
}
function seeded(seed){let s=seed>>>0;return()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};}
test('cached findExploreTarget matches the full-grid scan (target and random draws), across revealing ground and a walk rebuild',()=>{
 const g=new Game();g.reset(345,21,{preset:'continents',size:1040,difficulty:'normal',...FULL_HEARTHWILD_FLAGS});g.enterIsland();
 const units=[];for(let i=0;i<4;i++){const u=g.spawnUnit('worker',-6+i*3,2+i,0);u.ageT=40000;units.push(u);}
 const real=Math.random;
 try{
  for(let round=0;round<4;round++){
   for(const u of units){
    for(const canoe of [false,true]){
     u.haulage=canoe?'canoe':undefined;
     Math.random=seeded(77+round);const a=g.findExploreTarget(u);const ra=Math.random();
     Math.random=seeded(77+round);const b=reference(g,u);const rb=Math.random();
     assert.deepEqual(a,b,`round ${round} unit ${u.id} canoe ${canoe}`);assert.equal(ra,rb,'same number of random draws');
    }
    u.haulage=undefined;
   }
   const t=g.findExploreTarget(units[0]);if(t)g.stampVision(t.x,t.z,60,1);
   if(round===1){g.state.walkDirty=true;g.rebuildWalk();}
   if(round===2)g.stampVision(units[0].x,units[0].z,400,1);
  }
 }finally{Math.random=real;}
});

test('a farther frontier still draws once, while visited and too-close cells draw nothing',()=>{
 const points=[[12,0],[0,40],[9,3],[12,0],[50,0],[0,-14],[-40,1]];
 const g={
  vision:Uint8Array.of(0,0,0,0,1,0,0),workBoard:{componentAt:()=>1},
  exploreCellsFor:()=>({
   xs:points.map(p=>p[0]),zs:points.map(p=>p[1]),vi:points.map((_,i)=>i),
   byComp:new Map([[1,Int32Array.from(points,(_,i)=>i)]])
  })
 };
 const previous=Math.random,draws=[.75,.15,.5,0,.1];
 let count=0;
 try{
  Math.random=()=>draws[count++];
  const target=Game.prototype.findExploreTarget.call(g,{x:0,z:0,searchJob:'food'});
  assert.deepEqual(target,{x:0,z:-14});
  assert.equal(count,draws.length);
 }finally{Math.random=previous;}
});
