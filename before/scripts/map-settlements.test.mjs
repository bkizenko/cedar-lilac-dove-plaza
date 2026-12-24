import test from 'node:test';
import assert from 'node:assert/strict';
import {mapHalls,cycleHall,hallAtPointer,nearestHall} from '../src/ui/mapSettlements.ts';
const hall=(id,x,o={})=>({id,x,z:0,team:0,type:'townhall',hp:100,build:1,...o});
function fixture(){
 return {state:{buildings:[hall(8,-150),hall(3,200,{team:1}),hall(9,0,{build:.3}),hall(7,70,{hp:0}),hall(11,90),hall(13,4,{type:'hut'})],
 settlements:{capital:11,halls:[{hall:8,charter:'town'}]},communities:[{hall:8,name:'Amber',team:0},{hall:3,name:'Unknown',team:1}]},
 finished:b=>b.build===1,exploredAt:()=>{throw Error('own markers require no terrain reads')}};
}
test('all living home halls, including sites and legacy halls, never foreign or ruined buildings',()=>{
 const g=fixture(),before=JSON.stringify(g),halls=mapHalls(g);
 assert.deepEqual(halls.map(h=>[h.id,h.kind]),[[11,'Capital'],[8,'Town'],[9,'Building']]);
 assert.equal(halls[1].name,'Amber');assert.equal(halls[2].built,false);
 assert.equal(JSON.stringify(g),before);
 delete g.state.settlements;assert.deepEqual(mapHalls(g).map(h=>h.id),[8,9,11]);
});
test('camera cycle wraps in both directions and follows current position after dragging or losing a hall',()=>{
 const g=fixture(),halls=mapHalls(g);
 const at=cycleHall(halls,{x:92,z:1},1);
 assert.equal(at.id,8);assert.equal(cycleHall(halls,at,1).id,9);
 assert.equal(cycleHall(halls,halls[2],1).id,11);
 assert.equal(cycleHall(halls,halls[0],-1).id,9);
 assert.equal(cycleHall(halls,{x:-130,z:1},0).id,8);
 g.state.buildings[2].hp=0;
 assert.equal(cycleHall(mapHalls(g),at,1).id,11);
 assert.equal(cycleHall([],at,1),undefined);
 assert.equal(nearestHall([],at),-1);
});
test('hover and taps snap only inside marker radius at each map scale',()=>{
 const halls=mapHalls(fixture());
 for(const size of [1040,2080])for(const width of [160,244]){
  assert.equal(hallAtPointer(halls,{x:0,z:6*size/width},size,width),2);
  assert.equal(hallAtPointer(halls,{x:0,z:8*size/width},size,width),-1);
 }
});
test('identical old hearth names receive distinct display labels without touching the save',()=>{
 const g=fixture();g.state.communities=g.state.buildings.filter(b=>b.team===0&&b.type==='townhall').map(b=>({hall:b.id,team:0,name:'Dawnfolk hearth'}));
 const before=JSON.stringify(g.state),h=mapHalls(g);
 assert.equal(h[0].name,'Dawnfolk hearth');assert.equal(new Set(h.map(x=>x.name)).size,h.length);
 assert.equal(JSON.stringify(g.state),before);
});
test('map dots remain clickable and show a single house only for a focused town',async()=>{
 const React=(await import('react')).default,{WorldMinimap}=await import('../src/ui/WorldMinimap.tsx'),{renderToStaticMarkup}=await import('react-dom/server');
 const g=fixture();g.world={size:1040};
 const draw=look=>renderToStaticMarkup(React.createElement(WorldMinimap,{engine:{game:g,view:{look}},hud:{}}));
 const away=draw({x:205,z:205});
 assert.equal((away.match(/class="map-town-dot/g)||[]).length,3);
 assert.equal((away.match(/class="map-hall-marker/g)||[]).length,0);
 assert.match(away,/aria-label="Zoom in"/);assert.match(away,/aria-label="Zoom out"/);
 const near=draw({x:0,z:0});assert.equal((near.match(/class="map-town-dot/g)||[]).length,2);
 assert.equal((near.match(/class="map-hall-marker/g)||[]).length,1);
});
