import test from'node:test';import assert from'node:assert/strict';
import{Game}from'../src/game/sim.ts';
import{planBridge}from'../src/game/transport.ts';
import{launchRiverboat,boardRiverboat,riverboatAI,syncRiverboats,commandRiverboat,landRiverboat}from'../src/game/boats.ts';
import{driftAt}from'../src/game/riverCurrents.ts';
/** A river ferry on a fresh worldgen-21 world: launched at a river dock, boarded from shore,
 * rowed across, landed on the far bank. River currents used to carry the moored hull away
 * from the dock while residents walked to it (and over falls they could not row back up). */
function riverSites(seed){
 const g=new Game();g.reset(seed,21,{});g.enterIsland();g.vision.fill(2);g.revealMap=true;
 const home=g.campOf(0),spans=[];
 for(let x=home.x-150;x<home.x+150&&spans.length<10;x+=5)for(let z=home.z-150;z<home.z+150&&spans.length<10;z+=5){
  if(g.height(x,z)>g.waterAt(x,z)+.12)continue;const s=planBridge(g,x,z);
  if(s&&Math.hypot(s.bx-s.ax,s.bz-s.az)>9&&!spans.some(o=>Math.hypot(o.ax-s.ax,o.az-s.az)<20))spans.push(s);
 }
 g.state.units=[];g.state.buildings=[];return{g,spans};
}
const drive=(g,sec)=>{for(let i=0;i<sec*10;i++){g.state.time+=.1;g.navBudget=30;for(const u of g.state.units)riverboatAI(g,u,.1);syncRiverboats(g,.1);}};
test('a river ferry carries residents from a river dock across to the far bank (worldgen 21)',()=>{
 const{g,spans}=riverSites(1234);const results=[];
 for(const s of spans){
  const L=Math.hypot(s.bx-s.ax,s.bz-s.az),ux=(s.bx-s.ax)/L,uz=(s.bz-s.az)/L;let dock=null;
  for(let r=0;r<8&&!dock;r+=1)for(const lat of[0,-3,3,-6,6]){const x=s.ax-ux*r+uz*lat,z=s.az-uz*r-ux*lat;if(g.placementValid('dock',x,z,0)){dock=g.makeBld('dock',x,z,0);break;}}
  if(!dock)continue;
  dock.build=1;dock.hp=dock.maxHp;g.state.buildings=[dock];g.state.boats=[];g.state.units=[];g.state.walkDirty=true;g.rebuildWalk();
  if(!launchRiverboat(g,dock))continue;const b=g.state.boats[0];
  const p=g.nearestWalk({x:dock.x,z:dock.z,y:g.height(dock.x,dock.z),r:.4},s.ax-ux*3,s.az-uz*3);
  const a=g.spawnUnit('worker',p.x,p.z,0),c=g.spawnUnit('worker',p.x+1,p.z,0);
  boardRiverboat(g,b.id,[a,c],0,false,160);drive(g,40);
  const aboard=[a,c].every(u=>u.boat?.phase==='aboard');
  commandRiverboat(g,b.id,s.bx-ux,s.bz-uz);drive(g,60);
  landRiverboat(g,b.id);drive(g,30);
  const ashore=[a,c].filter(u=>!u.boat&&Math.hypot(u.x-s.bx,u.z-s.bz)<Math.hypot(u.x-s.ax,u.z-s.az)).length;
  results.push(`${L.toFixed(1)} m: aboard=${aboard} ashore far side=${ashore}`);
  if(results.length>=5)break;
 }
 assert.ok(results.length>=4,'enough river dock sites');
 assert.deepEqual(results.filter(r=>!r.endsWith('aboard=true ashore far side=2')),[],results.join('\n'));
});
test('a hull moored at its dock or held by its helm stays put on a river current; an empty unmoored hull still drifts',()=>{
 const{g,spans}=riverSites(1234);let site=null;
 for(const s of spans){const mx=(s.ax+s.bx)/2,mz=(s.az+s.bz)/2,d=driftAt(g,mx,mz);if(Math.hypot(d.x,d.z)>.3){site={x:mx,z:mz};break;}}
 assert.ok(site,'a flowing river reach');
 const dock=g.makeBld('dock',site.x+6,site.z,0);dock.build=1;dock.hp=dock.maxHp;g.state.buildings=[dock];
 g.state.boats=[{id:g.id(),team:0,dock:dock.id,x:site.x,z:site.z,y:g.waterAt(site.x,site.z)+.16,facing:0,hp:300,capacity:5}];const b=g.state.boats[0];
 syncRiverboats(g,2);assert.ok(Math.hypot(b.x-site.x,b.z-site.z)<1e-6,'moored at its own dock');
 const u=g.spawnUnit('worker',site.x,site.z,0);u.x=site.x;u.z=site.z;u.boat={id:b.id,phase:'aboard'};u.haulage='canoe';u.order='hold';g.state.buildings=[];
 syncRiverboats(g,2);assert.ok(Math.hypot(b.x-site.x,b.z-site.z)<1e-6,'the helm holds station while waiting for orders');
 g.state.units=[];syncRiverboats(g,.5);assert.ok(Math.hypot(b.x-site.x,b.z-site.z)>0,'an empty hull away from any dock drifts downstream');
});
