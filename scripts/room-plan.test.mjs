import test from 'node:test';import assert from 'node:assert/strict';
const {Game}=await import('../src/game/sim.ts');const {newWorldArgs,defaultStartOptions,coreStartOptions}=await import('../src/game/startOptions.ts');const {roomPlan,roomKind,roomStep,roomSeen,atDoor,frontTurns,canEnter,sizeOf}=await import('../src/game/roomPlan.ts');
test('every house has a room one can walk through from the door and back',()=>{
 for(const age of [1,5,9]){const g=new Game(77);g.reset(77,21,newWorldArgs(coreStartOptions({...defaultStartOptions(),startAge:age})).request);let n=0;
  for(const b of g.state.buildings){if(b.team!==0||!roomKind(b))continue;n++;assert.ok(canEnter(g,b));{const a=frontTurns(g,b)*Math.PI/2,s=Math.sin(a),c=Math.cos(a),r=(Math.abs(s)>.5?b.w:b.d)/2+1;assert.ok(atDoor(g,{x:b.x+s*r,z:b.z+c*r},b));assert.ok(!atDoor(g,{x:b.x-s*r,z:b.z-c*r},b));}const p=roomPlan(g,b);let at={x:0,z:p.d/2-(p.round?1.1:.9)};assert.equal(roomSeen(p,at.x,at.z,Math.PI,()=>'').what,'door',b.type);
   for(const t of p.things){const [w,d]=sizeOf(t);if(w)assert.ok(Math.abs(at.x-t.x)>=w/2+.28||Math.abs(at.z-t.z)>=d/2+.28,`${b.type}: a ${t.k} stands in the door`);}
   let far=0;for(const a of [0,.6,-.6,1.2,-1.2]){let q=at;for(let i=0;i<40;i++)q=roomStep(p,q.x,q.z,-Math.sin(a)*.1,-Math.cos(a)*.1);far=Math.max(far,Math.hypot(q.x-at.x,q.z-at.z));assert.ok(Math.abs(q.x)<p.w/2&&Math.abs(q.z)<p.d/2);}assert.ok(far>.8,`${b.type} ${age}: ${far}`);}
  assert.ok(n>=5);}
});
