// FAM13: idle people sealed into a small walk pocket are set down on ground that reaches the hall (Auto, shared-routes worlds only).
import test from'node:test';import assert from'node:assert/strict';import{Game}from'../src/game/sim.ts';
import{FULL_HEARTHWILD_FLAGS}from'../src/game/startOptions.ts';
import{tickIdleRescue}from'../src/game/idleRescue.ts';
import{FAM13_RULES}from'../src/game/foodSafeguards.ts';
function world(flow=true){
 const g=new Game();g.reset(345,21,{preset:'continents',size:1040,difficulty:'normal',...(flow?FULL_HEARTHWILD_FLAGS:{})});g.enterIsland();g.setAutoWork(true);
 const home=g.campOf(0);
 for(let i=0;i<10;i++){const u=g.spawnUnit('worker',home.x-6+i%5,home.z+2+Math.floor(i/5),0);u.ageT=40000;}
 // eight finished palisade sections round a point 24 m from the hall
 const cx=home.x+24,cz=home.z+10;
 for(let i=0;i<12;i++){const a=i*Math.PI/6,b=g.makeBld('palisade',cx+Math.sin(a)*5.2,cz+Math.cos(a)*5.2,0);b.build=1;g.state.buildings.push(b);}
 g.state.walkDirty=true;g.rebuildWalk();
 const u=g.spawnUnit('worker',cx,cz,0);u.ageT=40000;u.order='idle';
 return{g,u,home};
}
const sealed=(g,u,home)=>!g.workBoard.connected(g,u.x,u.z,home.x,home.z);
const run=(g,u,s)=>{for(let i=0;i<s;i++){g.state.time+=1;u.order='idle';u.job=null;u.jobLock=false;u.node=null;tickIdleRescue(g);}};
test('FAM13: a sealed idle person is released after the wait',()=>{
 const{g,u,home}=world();assert.ok(sealed(g,u,home),'setup seals the pocket');
 run(g,u,40);assert.ok(!sealed(g,u,home),'released onto ground that reaches the hall');
});
test('FAM13: switch off leaves them sealed',()=>{
 const{g,u,home}=world();assert.ok(sealed(g,u,home));
 FAM13_RULES.releasePockets=false;try{run(g,u,40);assert.ok(sealed(g,u,home),'disabled');}finally{FAM13_RULES.releasePockets=true;}
});
test('FAM13: legacy world and Auto off never release',()=>{
 {const{g,u,home}=world(false);assert.ok(sealed(g,u,home));run(g,u,40);assert.ok(sealed(g,u,home),'legacy world');}
 {const{g,u,home}=world();g.setAutoWork(false);assert.ok(sealed(g,u,home));run(g,u,40);assert.ok(sealed(g,u,home),'Auto off');}
});
