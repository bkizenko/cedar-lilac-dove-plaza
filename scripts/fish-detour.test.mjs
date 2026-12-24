import test from 'node:test';
import assert from 'node:assert/strict';
import {mulberry32} from '../src/game/rng.ts';
import {fishingBank} from '../src/game/fishing.ts';
import {FISHING_BANK_RADII,SHALLOW_FISH_SITE_RULES} from '../src/game/shallowFishSites.ts';

// Exhaust all candidate points, preserving the runtime tie order.
function reference(g,u,n){
  let best=null,score=Infinity;
  for(const radius of FISHING_BANK_RADII)for(let i=0;i<16;i++){
    const x=n.x+Math.sin(i*Math.PI/8)*radius,z=n.z+Math.cos(i*Math.PI/8)*radius;
    if(g.height(x,z)<=g.waterAt(x,z)+SHALLOW_FISH_SITE_RULES.dryClearanceMetres||
       !g.walkable(x,z)||!g.workBoard.connected(g,u.x,u.z,x,z)||
       !g.canStep({...u,y:g.travelHeight(x,z)},x,z))continue;
    const distance=Math.hypot(x-u.x,z-u.z);
    if(distance<score){score=distance;best={x,z};}
  }
  return best;
}
test('bank selection matches exhaustive dry ground, connectivity, clearance and distance checks',()=>{
  const rand=mulberry32(1729);
  const g={world:{waterY:0},navigationRevision:()=>0,
    height:(x,z)=>Math.sin(x)+Math.cos(z),waterAt:()=>g.world.waterY,
    travelHeight:(x,z)=>g.height(x,z),
    walkable:(x,z)=>x*z<80,
    workBoard:{connected:(_g,ax,az,x,z)=>ax*x+az*z>=-20},
    canStep:(u,x,z)=>u.y===g.height(x,z)&&x+z<12};
  for(let i=0;i<2500;i++){
    const n={x:rand()*40-20,z:rand()*40-20};
    const u={x:i%3?n.x:rand()*200-100,z:i%5?rand()*200-100:n.z};
    g.world.waterY=rand()*5-2.5;
    assert.deepEqual(fishingBank(g,u,n),reference(g,u,n));
  }
});
test('a stationary bank stays selected until the water level or navigation changes',()=>{
  let revision=0,open=true;
  const g={world:{waterY:0},navigationRevision:()=>revision,height:()=>1,
    waterAt:()=>g.world.waterY,travelHeight:()=>1,walkable:()=>open,
    workBoard:{connected:()=>true},canStep:()=>true};
  const n={x:0,z:0},u={x:0,z:10,node:n,order:'gather',stuckT:0};
  const p=fishingBank(g,u,n);
  assert.deepEqual(p,{x:0,z:6.5});
  u.z=-10;
  assert.equal(fishingBank(g,u,n),p);
  g.world.waterY=1;
  assert.equal(fishingBank(g,u,n),null);
  g.world.waterY=.25;
  assert.ok(fishingBank(g,u,n).z<0);
  open=false;revision++;
  assert.equal(fishingBank(g,u,n),null);
});
