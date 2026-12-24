import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {fishingBank} from '../src/game/fishing.ts';
import {FISHING_BANK_RADII,SHALLOW_FISH_SITE_RULES} from '../src/game/shallowFishSites.ts';
import {exactWaterMemoReport} from '../src/game/exactWaterMemo.ts';

function setup(){
 const g=Object.create(Game.prototype);
 g.world={size:128,localWaterVersion:17,waterY:0,baseWaterY:0,waterBodies:[],waterfalls:[]};
 g.height=()=>1;
 g.travelHeight=g.height;
 g.walkable=()=>true;
 g.canStep=()=>true;
 g.workBoard={connected:()=>true};
 g.navigationRevision=()=>0;
 return g;
}

// Use the direct walking query at every candidate, independent of the bank cache.
function direct(g,u,n){
 let best=null,d=Infinity;
 for(const radius of FISHING_BANK_RADII)for(let i=0;i<16;i++){
  const x=n.x+Math.sin(i*Math.PI/8)*radius,z=n.z+Math.cos(i*Math.PI/8)*radius;
  if(g.height(x,z)<=g.waterAt(x,z)+SHALLOW_FISH_SITE_RULES.dryClearanceMetres||
   !g.walkable(x,z)||!g.workBoard.connected(g,u.x,u.z,x,z)||
   !g.canStep({...u,y:g.travelHeight(x,z)},x,z))continue;
  const score=Math.hypot(x-u.x,z-u.z);
  if(score<d){best={x,z};d=score;}
 }
 return best;
}

test('bank previews share exact levels across workers without sharing a destination or a tide',()=>{
 const g=setup(),w=g.world,n={x:.3125,z:-.6875};
 const left={team:0,x:-15,z:0},right={team:2,x:15,z:0};
 const check=u=>{
  const p=fishingBank(g,u,n);
  assert.deepEqual(p,direct(g,u,n));
  return p;
 };
 assert.ok(check(left).x<0);
 const initial=exactWaterMemoReport(w);
 assert.ok(initial.entries>0);
 assert.ok(check(right).x>0);
 assert.ok(exactWaterMemoReport(w).hits>initial.hits);
 w.seaTideY=1;
 assert.equal(check(left),null);
 w.seaTideY=0;
 assert.ok(check(left));
 w.waterY=1;
 assert.equal(check(left),null);
 w.waterY=0;
 w.waterBodies=[{kind:'lake',id:'pond',x:0,z:0,rx:20,rz:20,surfaceY:2}];
 assert.equal(check(right),null);
 w.baseWaterY=2;
 assert.ok(check(right));
 w.baseWaterY=0;
 w.waterBodies=[];
 assert.ok(check(right));
 assert.ok(exactWaterMemoReport(w).invalidations>=2);
});

test('moving fish, changing access, falls and fractional banks match direct probes',()=>{
 const g=setup(),w=g.world,n={x:0,z:0},u={x:10,z:1,team:1};
 w.waterBodies=[{kind:'river',id:'r',surfaceVersion:2,width:5,startCap:'round',
  pts:[{x:-20,z:-6,y:3},{x:0,z:0,y:2},{x:21,z:11,y:1}]}];
 for(let i=0;i<240;i++){
  if(i%60===0)w.waterfalls=i%120?[]:[{x:0,z:0,upperY:6,lowerY:1,width:7,dx:4,dz:7}];
  n.x=i%3===0?0:Math.sin(i)*7;
  n.z=i%3===0?0:Math.cos(i)*4;
  u.x=Math.cos(i/3)*17;u.z=Math.sin(i/3)*17;
  w.seaTideY=.2*Math.sin(i);
  g.height=(x,z)=>1.3+.6*Math.cos(x*z+i);
  g.walkable=x=>x>i%6-5;
  g.canStep=(_,x,z)=>x-z<i%9;
  g.workBoard.connected=(_,x,z,tx,tz)=>x*tx+z*tz>=-30;
  assert.deepEqual(fishingBank(g,u,n),direct(g,u,n));
 }
});

test('legacy banks follow direct edits to water heights without retaining a surface',()=>{
 const g=setup(),w=g.world,n={x:0,z:0},u={x:10,z:10};
 w.localWaterVersion=16;
 w.waterHeights=new Float32Array(4);
 assert.ok(fishingBank(g,u,n));
 w.waterHeights.fill(3);
 assert.equal(fishingBank(g,u,n),null);
 assert.equal(exactWaterMemoReport(w),null);
});
