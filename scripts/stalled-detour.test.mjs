import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {DETOUR_RULES,stalledDetour} from '../src/game/stalledDetour.ts';

let game;
function ground(){
 if(!game){game=new Game();game.reset(345,2);game.enterIsland();game.world.heights.fill(4);game.vision.fill(2);}
 const g=game;
 g.paths.clear();g.state.units=[];g.state.buildings=[];g.state.time=0;g.rebuildWalk();
 function worker(x,z,extras={}){
  const u=g.spawnUnit('worker',x,z,0);
  Object.assign(u,{x,z,y:4,tx:x,tz:z,order:'hold',carry:0,haulage:undefined,...extras});
  return u;
 }
 return {g,worker};
}
const dt=.05;
function advance(g,u){
 const before={...u},speed=g.travelSpeed(u),done=g.steer(u,dt);
 assert.ok(Math.hypot(before.x-u.x,before.z-u.z)<=dt*speed+1e-8,'never teleport');
 if(before.x!==u.x||before.z!==u.z)assert.ok(g.canStep(before,u.x,u.z),'every step is clear for the real body');
 return done;
}
test('a loaded cart stuck behind parked villagers takes the open shoulder while other villagers continue walking',()=>{
 const {g,worker}=ground();
 const u=worker(-7,0,{tx:44,order:'move',carryType:'wood',carry:45,haulage:'cart'}),other=worker(-10,8,{tx:70,order:'move'});
 for(let i=-2;i<=2;i++)worker(0,i*u.r*1.9);
 // The upper shoulder is closed by a real warehouse even while the central lane is open.
 const warehouse=g.makeBld('warehouse',1,0,0);warehouse.z=-warehouse.d*.4-2.1;
 g.state.buildings.push(warehouse);g.rebuildWalk();
 let bypass=false,done=false,progress=false,spent=0,passed=false;
 for(let f=0;f<800&&!done;f++){
  g.state.time+=dt;g.navBudget=4;
  done=advance(g,u);advance(g,other);g.separate(dt);
  if(g.peekMovementRoute(u.id)?.detour){
   bypass=true;progress||=other.x>3;
   assert.equal(done,false,'finishing the shoulder is not reaching the destination');
  }
  if(Math.abs(u.x)<.6&&u.z>2.8)passed=true;
  assert.ok(g.navBudget>=0);spent+=4-g.navBudget;
  assert.equal(u.carry,45);assert.equal(u.carryType,'wood');assert.equal(u.order,'move');assert.equal(u.tx,44);
 }
 assert.ok(done&&Math.hypot(u.x-u.tx,u.z-u.tz)<.5,'cart reached the actual destination');
 assert.ok(bypass&&progress&&passed,'other walker progressed and cart used open shoulder');
 assert.ok(spent<=9,'detouring respects shared planner budget');
});

test('a sealed walker retries on a bounded clock and resumes when the obstruction is lifted',()=>{
 const {g,worker}=ground(),u=worker(0,0,{tx:45,order:'move',carry:10,carryType:'food'});
 g.state.time=dt;g.navBudget=4;advance(g,u);
 // Physical blockage appeared after the route was issued. Deliberately leave the coarse route cached.
 const wall=g.makeBld('warehouse',u.x,u.z,0);wall.w=wall.d=20;
 const original=g.canStep.bind(g);let sealed=true;
 g.canStep=(v,x,z)=>!(sealed&&v.id===u.id&&Math.hypot(x-wall.x,z-wall.z)>.03)&&original(v,x,z);
 let replans=0;
 for(let f=0;f<200;f++){
  g.state.time+=dt;g.navBudget=4;
  assert.equal(advance(g,u),false);if(g.navBudget<4)replans++;
  assert.equal(u.order,'move');assert.equal(u.carry,10);assert.equal(u.tx,45);
 }
 assert.ok(replans>0&&replans<=12,'retry is neither postponed every frame nor run every frame');
 sealed=false;let done=false;
 for(let f=0;f<600&&!done;f++){g.state.time+=dt;g.navBudget=4;done=advance(g,u);}
 assert.equal(done,true);assert.ok(Math.hypot(u.x-u.tx,u.z-u.tz)<.5);assert.equal(u.carry,10);
 delete g.canStep;
});

test('a sealed physical barrier rejects a local bypass within the sample budget',()=>{
 const {g,worker}=ground(),u=worker(0,0);
 const wall=g.makeBld('warehouse',4,0,0);wall.w=3;wall.d=50;g.state.buildings.push(wall);g.rebuildWalk();
 const before={...u},original=g.canStep.bind(g);let count=0;
 g.canStep=(v,x,z)=>{count++;return original(v,x,z);};
 assert.equal(stalledDetour(g,u,50,0,1),undefined);
 assert.ok(count>0&&count<=DETOUR_RULES.maxSamples);assert.deepEqual(u,before);
 delete g.canStep;
});
