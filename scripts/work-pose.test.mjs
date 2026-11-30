import test from'node:test';import assert from'node:assert/strict';
import{Game}from'../src/game/sim.ts';
import{WORK_POSES,workPoseFor,workPresentation,hiddenIndoors}from'../src/game/workPose.ts';
import{INDOOR_WORKPLACES,stationPoint,workFacePoint,hasInterior}from'../src/game/workFace.ts';
import{PRODUCTION_RECIPES}from'../src/game/production.ts';
function fixture(type='workshop'){const g=new Game();g.reset(345,2);g.enterIsland();g.state.units=[];g.state.buildings=[];
 const b=g.makeBld(type,0,0,0);b.build=1;b.hp=b.maxHp;g.state.buildings=[b];const u=g.spawnUnit('worker',0,0,0);u.x=b.x;u.z=b.z;return{g,b,u};}
test('every enclosed or open workplace has a complete pose row and the town hall is a real room for crafting',()=>{
 for(const [type,p] of Object.entries(WORK_POSES)){assert.ok(['enclosed','open'].includes(p.mode),type);assert.ok(p.station>0&&p.station<1,type);assert.ok(p.anim&&p.cue,type);if(p.mode==='open')assert.equal(p.hideBody,false,type+' open-air work stays visible');}
 assert.equal(workPoseFor('townhall').mode,'enclosed');assert.ok(INDOOR_WORKPLACES.has('townhall'));
 for(const t of ['forge','oven','smokehouse','tanner','tailor','potter','butcher','fibreWorkshop','workshop','kiln'])assert.ok(INDOOR_WORKPLACES.has(t),t);
 const used=new Set(Object.values(PRODUCTION_RECIPES).map(r=>r.workplace));
 for(const t of used)if(!['quarry','watermill','windmill'].includes(t))assert.ok(workPoseFor(t),'production workplace without a pose: '+t);
});
test('the station is inside the footprint, deeper for enclosed rooms than the open-air forge edge',()=>{
 for(const type of ['workshop','forge','townhall']){const{g,b}=fixture(type);if(Math.min(b.w,b.d)<3.6)continue;
  const wall={x:b.x,z:b.z+b.d*.4+.2};const s=stationPoint({r:.4},b,wall);
  assert.ok(Math.abs(s.x-b.x)<=b.w*.4&&Math.abs(s.z-b.z)<=b.d*.4,type+' station inside footprint');assert.ok(Math.hypot(s.x-b.x,s.z-b.z)<Math.hypot(wall.x-b.x,wall.z-b.z),type);}
});
test('a worker inside an enclosed room is hidden while a batch is working; an open forge worker never is',()=>{
 for(const [type,hidden] of [['workshop',true],['forge',false]]){const{g,b,u}=fixture(type);
  g.state.production={version:1,projects:[{id:1,team:0,actorId:u.id,workplace:b.id,phase:'working',recipe:'x'}]};
  const w=workPresentation(g,u);if(Math.min(b.w,b.d)<3.6){assert.equal(hiddenIndoors(g,u),false);continue;}
  assert.ok(w,type);assert.equal(w.hidden,hidden,type);
  u.x=b.x+b.w;assert.equal(hiddenIndoors(g,u),false,'outside the walls nobody is hidden');}
});
