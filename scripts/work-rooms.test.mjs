/** Workplaces can be gone into: each has its own inside, nothing stands in anything else, the way in is free, and those who work there are seen. */
import test from 'node:test';import assert from 'node:assert/strict';
const {WORK_ROOMS}=await import('../src/game/workRooms.ts');const {roomPlan,roomKind,roomStep,roomSeen,sizeOf,SIZE}=await import('../src/game/roomPlan.ts');const {BUILDINGS}=await import('../src/game/constants.ts');const {table}=await import('../src/scene/human/motions.ts');
const world=(age,units=[])=>({isNight:()=>false,finished:()=>true,tribe:()=>({age,items:{rifle:9},spears:5,blades:2,bows:1}),state:{units}}),house=(type,x=0)=>({type,id:7,team:0,x,z:0,w:BUILDINGS[type].w,d:BUILDINGS[type].d,hp:9});
test('every workplace lets one in, through a free way, to things that do not stand in each other',()=>{
 for(const [type,r] of Object.entries(WORK_ROOMS))for(const age of new Set([BUILDINGS[type]?.age,Math.max(BUILDINGS[type]?.age??0,8)])){
  assert.ok(BUILDINGS[type],`${type} is a building`);assert.equal(roomKind({type}),r.look);const p=roomPlan(world(age),house(type)),name=`${type} in age ${age}`;
  const solid=p.things.filter(t=>sizeOf(t)[0]);for(const t of solid){const [w,d]=sizeOf(t);assert.ok(Math.abs(t.x)+w/2<=p.w/2+.01&&Math.abs(t.z)+d/2<=p.d/2+.01,`${name}: ${t.k} is in the wall`);}
  for(let i=0;i<solid.length;i++)for(let j=i+1;j<solid.length;j++){const a=solid[i],b=solid[j],[aw,ad]=sizeOf(a),[bw,bd]=sizeOf(b);assert.ok(Math.abs(a.x-b.x)>=(aw+bw)/2-.01||Math.abs(a.z-b.z)>=(ad+bd)/2-.01,`${name}: ${a.k} stands in ${b.k}`);}
  const asked=(r.back?.length??0)+(r.left?.length??0)+(r.right?.length??0)+(r.mid?.length??0);assert.ok(p.things.filter(t=>t.k!=='lamp').length>=asked-1,`${name}: ${p.things.length} of ${asked}`);
  const at={x:0,z:p.d/2-.9};assert.equal(roomSeen(p,at.x,at.z,Math.PI,()=>'').what,'door');
  // walk wherever feet can go: the far half of the room is reached
  const seen=new Set(),todo=[at];let deep=p.d;while(todo.length&&seen.size<9000){const q=todo.pop(),key=`${Math.round(q.x*5)},${Math.round(q.z*5)}`;if(seen.has(key))continue;seen.add(key);deep=Math.min(deep,q.z);for(const [dx,dz] of [[.2,0],[-.2,0],[0,.2],[0,-.2]]){const n=roomStep(p,q.x,q.z,dx,dz);if(n.x!==q.x||n.z!==q.z)todo.push(n);}}
  assert.ok(deep<0,`${name}: one comes only to ${deep.toFixed(1)}`);
 }
});
test('who works in the house is seen at work in it, on free floor, with a motion that exists',()=>{
 for(const [type,r] of Object.entries(WORK_ROOMS)){const b=house(type),units=[1,2,3].map(i=>({id:i,team:0,hp:9,type:'worker',order:'gather',node:b,x:3,z:3})),p=roomPlan(world(BUILDINGS[type].age,units),b);assert.ok(p.people.length>=1,type);
  for(const q of p.people){assert.ok(table(q.does));for(const t of p.things){const [w,d]=sizeOf(t);if(w)assert.ok(Math.abs(q.x-t.x)>w/2||Math.abs(q.z-t.z)>d/2,`${type}: somebody stands in a ${t.k}`);}assert.ok(Math.abs(q.x)<p.w/2&&Math.abs(q.z)<p.d/2);}
  assert.equal(roomPlan(world(BUILDINGS[type].age,units.map(u=>({...u,team:1}))),b).people.length,0);}
});
test('all that has walls and a roof can be gone into; only yards, fields, wells and works in the open cannot',()=>{
 const open=['palisade','gate','stonewall','trench','moat','kiln','trainingGround','threshingFloor','grindingStone','oven','hearth','butcher','vineyard','henhouse','stakePit','graves','snare','dryrack','tanner','cornerstone','farm','lumber','quarry','dock','bridge','watchtower','pen','cairn','grove','well','cistern','greatCistern','aqueduct','fishpond','plantation','bloomery','saltworks','fountainHouse','masonYard','golfCourse','windFarm','soilWorks','solarField','saltpetreWorks','coalPit','silverYard','cottonGround','guanoDiggings','canal'];
 assert.deepEqual(Object.keys(BUILDINGS).filter(t=>!roomKind({type:t})).sort(),open.filter(t=>BUILDINGS[t]).sort());for(const k of Object.keys(SIZE))assert.equal(SIZE[k].length,2);
});
