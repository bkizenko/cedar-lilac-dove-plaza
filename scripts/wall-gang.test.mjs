// Walls get finished. Measured in natural games on 2026-12-24 (seeds 21, 77, 345): of 66 sections laid by hand the last two belonged to nobody for good, with Auto off 57 of 58
// waited years for timber nobody cut, and Auto rings stood 74 of 76 closed because a house stood near the line.
import test from 'node:test';import assert from 'node:assert/strict';
import {ageFixture,run} from './helpers/age-buildings.mjs';
import {planDrawnWall,layDrawnWall} from '../src/game/drawnWall.ts';
import {reviewWallGang,wallsApart,handLaidSections} from '../src/game/wallGang.ts';
import {noWayIn,reportNoWay} from '../src/game/construction.ts';import {wallsCanWait,giveUpUnreachable,mayWiden} from '../src/game/mind/runtime.ts';import {ensureForcesState} from '../src/game/forces/index.ts';
const town=(people=20)=>{const f=ageFixture(0,1,people);ensureForcesState(f.g.state);f.g.state.autoWorkEnabled=false;f.t.food=9000;return f;};
const holders=(g,b)=>g.state.units.filter(u=>u.hp>0&&u.type==='worker'&&!u.militia&&(u.buildOrder===b.id||u.constructionQueue?.sites.includes(b.id)));
function ring(g,r=36){const plan=planDrawnWall(g,'palisade','circle',{x:0,z:40},{x:r,z:40},4),l=layDrawnWall(g,plan);assert.ok(l.laid.length>64,`${l.laid.length} ${l.reason}`);return l.laid;}
test('wall-gang: a wall longer than one builder\'s list has someone for every section, and those who go are replaced',()=>{
 const {g,t}=town(12);t.wood=0;const laid=ring(g);assert.ok(laid.some(b=>!holders(g,b).length),'the old fault: some belong to nobody');
 for(let i=0;i<4;i++){g.state.time+=6;reviewWallGang(g);}assert.ok(laid.every(b=>holders(g,b).length),'every section has somebody');
 const gone=holders(g,laid[0]);for(const u of g.state.units)if(u.constructionQueue)u.militia=true;assert.ok(gone.length);assert.equal(holders(g,laid[0]).length,0);
 for(let i=0;i<4;i++){g.state.time+=6;reviewWallGang(g);}assert.ok(laid.every(b=>holders(g,b).length),'others have taken their place');
});
test('wall-gang: with Auto off and no timber in store the gang cuts it and closes the wall',{timeout:280000},()=>{
 const {g,t}=town(24);t.wood=0;let id=9e5;for(let i=0;i<40;i++)g.state.trees.push({id:id++,kind:'tree',x:-60+i*3,z:90,y:g.height(-60+i*3,90),amount:60,maxAmt:60,scale:1});g.workBoard.reset();
 const plan=planDrawnWall(g,'palisade','circle',{x:0,z:40},{x:18,z:40},2),{laid}=layDrawnWall(g,plan);assert.ok(laid.length>=20);
 let left=laid.length;const end=g.state.time+700;while(left&&g.state.time<end){g.state.paused=false;g.step(.1);left=laid.filter(b=>!g.finished(b)).length;}assert.deepEqual(g.simulationErrors,[]);
 assert.equal(left,0,`${left} of ${laid.length} still open, wood ${t.wood} ${laid.filter(b=>!g.finished(b)).map(b=>JSON.stringify([b.type,b.x,b.z,b.build,b.plannedCost,b.planPaused,noWayIn(g,b),holders(g,b).map(u=>[u.order,u.workReason,u.x,u.z])]))}`);
});
test('wall-gang: hunger comes first, and two walls are closed one after the other',()=>{
 const {g,t}=town();t.wood=0;const a=layDrawnWall(g,planDrawnWall(g,'palisade','line',{x:-40,z:40},{x:-12,z:40},0)).laid,b=layDrawnWall(g,planDrawnWall(g,'palisade','line',{x:12,z:40},{x:40,z:40},0)).laid;
 const w=wallsApart(handLaidSections(g));assert.equal(w.length,2);assert.equal(w[0][0].id,a[0].id);assert.equal(w[1].length,b.length);
 t.food=0;t.foodLots=undefined;assert.equal(reviewWallGang(g),0);
});
test('wall-gang: a wall section may pass close to a house of ours whose door stays free',()=>{
 const {g}=town(),h=g.makeBld('hut',0,60,0);h.build=1;h.hp=h.maxHp;g.state.buildings.push(h);g.state.worldOptions={...g.state.worldOptions,flowFieldVersion:1};g.rebuildWalk();
 const near=[4,5,6].map(d=>g.placementIssue('palisade',0,60+Math.round((h.d*.4+1.6+d-3)/1)*1,0));assert.ok(near.some(v=>v===null),near.join('|'));assert.match(g.placementIssue('hut',h.w*.8+1,60,0)??'',/walkway|close/i);
});
test('wall-gang: a wall more than half closed is finished before new homes; one only drawn still waits',()=>{
 const f={foodSeconds:400,threat:.35,beds:10,pop:14};assert.ok(wallsCanWait(f,true,.3));assert.equal(wallsCanWait(f,true,.6),null);assert.ok(wallsCanWait({...f,foodSeconds:200},true,.9));assert.equal(wallsCanWait({...f,foodSeconds:500},true,.2),'homes come first');
});
test('wall-gang: a section on ground nobody can reach counts as closed and its goods come back; one that can be reached never does',()=>{
 for(const team of [0,1]){const {g,t}=ageFixture(team,1,8),put=(x,z)=>{const b=g.makeBld('palisade',x,z,team);b.build=0;g.state.buildings.push(b);return b;},near=put(20,60),far=put(-20,60),plan={cx:0,cz:40,plannedAt:0,started:true,cells:[{x:20,z:60,k:'w'},{x:-20,z:60,k:'w'}]};
  t.wood=10;const spot=g.interactionSpot.bind(g),reached=g.buildingWorkReached.bind(g);g.interactionSpot=(u,b)=>b===far?null:spot(u,b);g.buildingWorkReached=(u,b)=>b===far?false:reached(u,b);
  for(const b of [near,far])reportNoWay(g,b);assert.equal(giveUpUnreachable(g,team,plan),0,'one try is not enough');for(const b of [near,far])reportNoWay(g,b);
  assert.equal(giveUpUnreachable(g,team,plan),1);assert.deepEqual(plan.cells.map(c=>c.k),['w','n']);assert.equal(t.wood,16);assert.ok(near.hp>0);}
});
test('wall-gang: a wall just closed is not opened again by a wider one at once, nor without timber',()=>{
 for(const team of [0,1]){const {g,t}=ageFixture(team,1,8);t.wood=400;g.state.time=5000;assert.equal(mayWiden(g,team,{}),false);assert.equal(mayWiden(g,team,{closedAt:4990}),false);assert.equal(mayWiden(g,team,{closedAt:0}),true);t.wood=20;assert.equal(mayWiden(g,team,{closedAt:0}),false);}
});
