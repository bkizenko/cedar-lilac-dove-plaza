import test from'node:test';import assert from'node:assert/strict';
import{Game}from'../src/game/sim.ts';
import{planBridge,bridgeDeckTop,validBridgeSpan}from'../src/game/transport.ts';
import{findPath}from'../src/game/navigation.ts';
/** Fresh worlds the player actually gets (worldgen 21, owned local water) have rivers whose surface sits
 * above the sea-level water read at the dry bank. A deck at bank height +0.18 was under that river:
 * the renderer drew it above the water, but people could not stand on it or route over it. */
function spansNearHome(seed,count=8){
 const g=new Game();g.reset(seed,21,{});g.enterIsland();g.vision.fill(2);
 const home=g.campOf(0),spans=[];
 for(let x=home.x-150;x<home.x+150&&spans.length<count;x+=5)for(let z=home.z-150;z<home.z+150&&spans.length<count;z+=5){
  if(g.height(x,z)>g.waterAt(x,z)+.12)continue;const s=planBridge(g,x,z);
  if(s&&!spans.some(o=>Math.hypot(o.ax-s.ax,o.az-s.az)<20))spans.push(s);
 }
 return{g,spans};
}
function finish(g,s){const b=g.makeBld('bridge',0,0,0,undefined,s);b.build=1;b.hp=b.maxHp;g.state.buildings.push(b);g.state.walkDirty=true;g.rebuildWalk();g.workBoard.reset();return b;}
for(const seed of[1234,77])test(`every planned bridge on a fresh worldgen-21 world (seed ${seed}) carries people and routes over its deck`,()=>{
 const{g,spans}=spansNearHome(seed);assert.ok(spans.length>=6,'the world has bridgeable water near home');
 const W=g.walkW,cell=g.world.size/W,half=g.world.size/2,idx=(x,z)=>Math.floor((z+half)/cell)*W+Math.floor((x+half)/cell);
 const failures=[];
 for(const s of spans){
  const b=finish(g,s),L=Math.hypot(s.bx-s.ax,s.bz-s.az),ux=(s.bx-s.ax)/L,uz=(s.bz-s.az)/L;
  for(let t=0;t<=L;t+=.5){const x=s.ax+ux*t,z=s.az+uz*t;
   if(!g.walkable(x,z)){failures.push(`deck point ${t}/${L.toFixed(1)} not walkable (deck ${g.travelHeight(x,z).toFixed(2)} water ${g.waterAt(x,z).toFixed(2)})`);break;}}
  // Route between the nearest dry walk cells off each end (a pond can sit just beyond a bank).
  const end=(x,z,sx,sz)=>{for(let r=3;r<=9;r+=1){const i=idx(x+sx*r,z+sz*r);if(g.walk[i])return i;}return -1;};
  const A=end(s.ax,s.az,-ux,-uz),B=end(s.bx,s.bz,ux,uz);const p=A<0||B<0?[]:findPath(g.walk,W,A,B,200000);
  if(!p||p.length>(L+18)/cell*1.5+4)failures.push(`span ${L.toFixed(1)} m: route ${p?p.length+' cells (detour)':'NONE'}`);
  g.state.buildings.splice(g.state.buildings.indexOf(b),1);
  g.state.walkDirty=true;g.rebuildWalk();
 }
 assert.deepEqual(failures,[]);
});
test('a person on a fresh worldgen-21 world walks over the deck of a long bridge to the far bank',()=>{
 const{g,spans}=spansNearHome(1234);const s=spans.reduce((a,b)=>Math.hypot(b.bx-b.ax,b.bz-b.az)>Math.hypot(a.bx-a.ax,a.bz-a.az)?b:a);
 g.state.units=[];g.state.buildings=g.state.buildings.filter(b=>b.type!=='bridge');finish(g,s);
 const L=Math.hypot(s.bx-s.ax,s.bz-s.az),ux=(s.bx-s.ax)/L,uz=(s.bz-s.az)/L,mx=(s.ax+s.bx)/2,mz=(s.az+s.bz)/2;
 const sx=s.ax-ux*5,sz=s.az-uz*5,ex=s.bx+ux*5,ez=s.bz+uz*5;
 const u=g.spawnUnit('worker',sx,sz,0);u.order='move';u.tx=ex;u.tz=ez;let deck=false,steps=0;
 for(;steps<3000&&Math.hypot(u.x-ex,u.z-ez)>1.5;steps++){g.state.time+=.1;g.navBudget=4;g.steer(u,.1);if(Math.hypot(u.x-mx,u.z-mz)<2)deck=true;}
 assert.ok(deck,'crossed on the deck, not around the river');assert.ok(Math.hypot(u.x-ex,u.z-ez)<=1.6,'arrived on the far bank');
 assert.ok(steps<(L+10)*10/1,'took a direct route');
});
test('the planner never offers a span whose deck would leave an unclimbable ledge at a bank (worldgen 21)',()=>{
 const g=new Game();g.reset(5,21,{});g.enterIsland();const bad=[];let n=0;
 for(let x=-g.world.size/2+20;x<g.world.size/2-20;x+=29)for(let z=-g.world.size/2+20;z<g.world.size/2-20;z+=29){
  if(g.height(x,z)>g.waterAt(x,z)+.12)continue;const s=planBridge(g,x,z);if(!s)continue;n++;
  const top=bridgeDeckTop(g,s),step=Math.max(top-g.height(s.ax,s.az),top-g.height(s.bx,s.bz));
  if(step>2.2)bad.push(`span at ${s.ax.toFixed(0)},${s.az.toFixed(0)}: ${step.toFixed(2)} m ledge`);
  if(!validBridgeSpan(g,s))bad.push(`span at ${s.ax.toFixed(0)},${s.az.toFixed(0)} planned but rejected as a drawn span`);
 }
 assert.ok(n>=6,'surveyed real bridge sites');assert.deepEqual(bad,[]);
});
