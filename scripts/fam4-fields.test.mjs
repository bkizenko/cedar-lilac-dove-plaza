// FAM4: when the nearest free field ring has no dry route, Auto restarts the plot search farther out instead of laying no field.
import test from'node:test';import assert from'node:assert/strict';import{Game}from'../src/game/sim.ts';
import{FULL_HEARTHWILD_FLAGS}from'../src/game/startOptions.ts';
import{findRivalFarmSpot}from'../src/game/rivalFarming.ts';
function world(flow){
 const g=new Game();g.reset(345,21,{preset:'continents',size:1040,difficulty:'normal',...(flow?FULL_HEARTHWILD_FLAGS:{})});g.enterIsland();g.world.heights.fill(4);g.rebuildWalk();g.setAutoWork(true);
 for(let i=0;i<14;i++){const u=g.spawnUnit('worker',-6+i%10,2+Math.floor(i/10),0);u.ageT=40000;}
 const hall=g.campOf(0);const near={x:Math.round(hall.x+34),z:Math.round(hall.z)},far={x:Math.round(hall.x),z:Math.round(hall.z+60)};
 // wall the near plot in: no walkable cell within 9 cells of it
 const W=g.walkW,c=g.world.size/W;const cx=Math.floor((near.x+g.world.size/2)/c),cz=Math.floor((near.z+g.world.size/2)/c);
 for(let dz=-9;dz<=9;dz++)for(let dx=-9;dx<=9;dx++){const x=cx+dx,z=cz+dz;if(x>=0&&z>=0&&x<W&&z<W)g.walk[z*W+x]=0;}
 const asked=[];g.findOpenSpot=(x,z,t,team,from)=>{asked.push(from);return from===undefined?near:far;};
 return{g,hall,near,far,asked};
}
test('FAM4: a walled-in nearest ring falls through to a farther reachable plot (grown Auto village)',()=>{
 const{g,hall,far,asked}=world(true);
 const s=findRivalFarmSpot(g,0,hall.x,hall.z);
 assert.ok(s,'a plot is found');assert.equal(s.z,far.z);assert.ok(asked.some(f=>f>=38));
});
test('FAM4: worlds without flowFieldVersion 1 keep the old single-band search',()=>{
 const{g,hall}=world(false);
 const asked=[];const orig=g.findOpenSpot;g.findOpenSpot=(...a)=>{asked.push(a[4]);return orig(...a);};findRivalFarmSpot(g,0,hall.x,hall.z);
 assert.ok(asked.every(f=>f===undefined),'no far bands outside flowFieldVersion 1');
});
