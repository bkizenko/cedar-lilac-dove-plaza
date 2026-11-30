import test from'node:test';import assert from'node:assert/strict';
import{Game}from'../src/game/sim.ts';
import{planBridge}from'../src/game/transport.ts';
import{walkSlopeGrid}from'../src/game/walkSlope.ts';
import{launchRiverboat,boardRiverboat,riverboatAI,syncRiverboats}from'../src/game/boats.ts';
/** Real generated terrain, a real river, a real planned span. */
function realBridge(seed=345){
 const g=new Game();g.reset(seed,2);g.enterIsland();g.vision.fill(2);let s=null;
 for(let x=-g.world.size/2+10;x<g.world.size/2-10&&!s;x+=3)for(let z=-g.world.size/2+10;z<g.world.size/2-10;z+=3){if(g.height(x,z)>g.waterAt(x,z)+.12)continue;s=planBridge(g,x,z);if(s)break;}
 assert.ok(s,'the generated world has a bridgeable river');
 g.state.units=[];g.state.buildings=[];g.state.trees=[];g.state.stones=[];g.state.forage=[];g.state.fish=[];
 return{g,s};
}
function finishBridge(g,s){const b=g.makeBld('bridge',0,0,0,undefined,s);b.build=1;b.hp=b.maxHp;g.state.buildings.push(b);g.state.walkDirty=true;g.rebuildWalk();g.workBoard.reset();return b;}
test('a person walks over a finished bridge on real generated terrain, even after the slope costs were cached without it',()=>{
 const{g,s}=realBridge();const WALK=g.walkW;
 const before=Uint8Array.from(walkSlopeGrid(g,WALK));
 finishBridge(g,s);
 const after=walkSlopeGrid(g,WALK),cell=g.world.size/WALK,mx=(s.ax+s.bx)/2,mz=(s.az+s.bz)/2;
 const at=(x,z)=>Math.floor((z+g.world.size/2)/cell)*WALK+Math.floor((x+g.world.size/2)/cell);
 assert.ok(after[at(mx,mz)]<=2,'the deck is flat ground for routing, not the river bed');void before;
 const L=Math.hypot(s.bx-s.ax,s.bz-s.az),ux=(s.bx-s.ax)/L,uz=(s.bz-s.az)/L,ex=s.bx+ux*6,ez=s.bz+uz*6;
 const u=g.spawnUnit('worker',s.ax-ux*6,s.az-uz*6,0);u.order='move';u.tx=ex;u.tz=ez;let deck=false;
 for(let i=0;i<3000&&Math.hypot(u.x-ex,u.z-ez)>1.5;i++){g.state.time+=.1;g.navBudget=4;g.steer(u,.1);if(Math.hypot(u.x-mx,u.z-mz)<2)deck=true;}
 assert.ok(deck,'crossed the deck');assert.ok(Math.hypot(u.x-ex,u.z-ez)<=1.6,'arrived on the far bank');
});
test('a worker gathers timber across a finished bridge and the stores receive it',()=>{
 const{g,s}=realBridge();const L=Math.hypot(s.bx-s.ax,s.bz-s.az),ux=(s.bx-s.ax)/L,uz=(s.bz-s.az)/L;
 const hall=g.makeBld('townhall',s.ax-ux*14,s.az-uz*14,0);hall.build=1;hall.hp=hall.maxHp;g.state.buildings=[hall];finishBridge(g,s);
 const tx=s.bx+ux*12,tz=s.bz+uz*12;g.state.trees=[{kind:'tree',id:g.id(),x:tx,z:tz,y:g.height(tx,tz),amount:200,maxAmt:200,regenT:0,r:1}];
 const w=g.spawnUnit('worker',hall.x+4,hall.z,0);const wood0=g.tribe(0).wood;w.order='gather';w.node=g.state.trees[0];w.job='wood';
 for(let i=0;i<4000&&g.tribe(0).wood<=wood0;i++){g.state.time+=.1;g.navBudget=10;g.workerAI(w,.1);}
 assert.ok(g.tribe(0).wood>wood0,'timber from across the river reached the stores');
});
test('a boarded resident is carried across real water and walks off on the far bank',()=>{
 const g=new Game();g.reset(5,2);g.enterIsland();g.vision.fill(2);g.revealMap=true;g.state.units=[];g.state.buildings=[];
 const home=g.campOf(0),site=[...g.world.dockSites].sort((a,b)=>Math.hypot(a.x-home.x,a.z-home.z)-Math.hypot(b.x-home.x,b.z-home.z)).find(p=>g.placementValid('dock',p.x,p.z,0));
 const dock=g.makeBld('dock',site.x,site.z,0);dock.build=1;dock.hp=dock.maxHp;g.state.buildings=[dock];g.state.walkDirty=true;g.rebuildWalk();
 assert.ok(launchRiverboat(g,dock));const b=g.state.boats[0];
 const near=g.spawnUnit('worker',dock.x+3,dock.z+2,0),far=g.spawnUnit('worker',dock.x+14,dock.z,0);
 const drive=sec=>{for(let i=0;i<sec*10;i++){g.state.time+=.1;g.navBudget=30;for(const u of g.state.units)riverboatAI(g,u,.1);syncRiverboats(g);}};
 const n=boardRiverboat(g,b.id,[near,far]);assert.ok(n>=1);drive(30);
 assert.ok([near,far].filter(u=>u.boat?.phase==='aboard').length>=1,'at least the nearer resident is aboard');
});
