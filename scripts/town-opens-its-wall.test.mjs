// Long studies showed whole villages starving inside and outside their own new wall: both gates stood on corners of the line, with wall behind them. Gates belong on straight stretches with
// ground on both sides, and a wall that still shuts people out is opened. And a famine thins a people, frail first, instead of ending it in an hour.
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';import {FULL_HEARTHWILD_FLAGS} from '../src/game/startOptions.ts';
import {openWay,throughway,WALL_TYPES} from '../src/game/wallRing.ts';import {endurance} from '../src/game/people.ts';import {tickGates} from '../src/game/fortifications.ts';
const g0=new Game();g0.reset(7,21,{preset:'continents',size:1040,difficulty:'normal',...FULL_HEARTHWILD_FLAGS});g0.enterIsland();
const flat=()=>{const g=g0,s=g.state;s.units=[];s.buildings=[];s.trees=[];s.stones=[];s.forage=[];g.height=()=>5;g.travelHeight=()=>5;g.waterAt=()=>-9;g.vision.fill(2);s.walkDirty=true;return g;};
/** an L-shaped line of 4 m cells round (0,0): it has corners that look inward */
function line(){const out=[];const go=(x,z,dx,dz,n)=>{for(let i=0;i<n;i++)out.push({x:x+dx*4*i,z:z+dz*4*i,k:'w'});};go(-16,-16,1,0,5);go(4,-16,0,1,2);go(4,-8,1,0,3);go(16,-8,0,1,6);go(16,16,-1,0,8);go(-16,16,0,-1,8);return out;}
test('a gate belongs on a straight stretch, never on a corner',()=>{
 const g=flat(),cells=line();g.rebuildWalk();const at=(x,z)=>cells.findIndex(c=>c.x===x&&c.z===z);
 for(const [x,z] of [[-16,-16],[4,-16],[4,-8],[16,-8],[16,16],[-16,16]])assert.equal(throughway(g,cells,at(x,z)),false,`corner ${x},${z}`);
 assert.ok(throughway(g,cells,at(-16,0)));assert.ok(throughway(g,cells,at(16,4)));
});
test('people shut out by their own wall get a way in',()=>{
 const g=flat(),s=g.state,cells=line(),hall={x:0,z:4};
 for(const c of cells){const b=g.makeBld('palisade',c.x,c.z,0);b.build=1;s.buildings.push(b);}
 // the only gate is on the inward corner
 const k=cells.findIndex(c=>c.x===4&&c.z===-8),b=s.buildings.find(b=>b.x===4&&b.z===-8);b.type='gate';b.gateFacing='north';cells[k].k='g';
 for(const [x,z] of [[0,2],[2,6],[-40,0],[-42,2],[-38,3]])g.spawnUnit('worker',x,z,0);
 s.walkDirty=true;tickGates(g);g.rebuildWalk();g.workBoard.reset();const away=()=>s.units.filter(u=>!g.workBoard.connected(g,0,2,u.x,u.z)).length;
 assert.equal(away(),3);assert.equal(openWay(g,0,cells,hall),3);g.rebuildWalk();g.workBoard.reset();assert.equal(away(),0);
 assert.equal(cells.filter(c=>c.k==='g').length,2,'the opening is kept for a gate');assert.equal(openWay(g,0,cells,hall),null,'one opening is enough');
 assert.equal(s.buildings.filter(b=>WALL_TYPES.has(b.type)&&b.hp>0).length,cells.length-1);
});
test('hunger takes the frail first',()=>{
 const g=flat(),v=Array.from({length:400},()=>endurance(g.spawnUnit('worker',0,0,0))).sort((a,b)=>a-b);
 assert.ok(v[0]>=.75&&v[399]<=3.35);assert.ok(v[200]>1&&v[200]<1.8,`median ${v[200]}`);assert.ok(v[360]>2*v[40]);
});
