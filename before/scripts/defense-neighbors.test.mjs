import test from 'node:test';import assert from 'node:assert/strict';
import {beginDefenseNeighbors,updateDefenseNeighbors,endDefenseNeighbors,defenseNeighbors,DEFENSE_NEIGHBOR_RULES} from '../src/game/defenseNeighbors.ts';
function fixture(){const units=Array.from({length:200},(_,i)=>({id:i,x:(i%20)*80-800,z:Math.floor(i/20)*80-400}));return {state:{time:5,units}};}
function exact(units,center){return units.filter(u=>Math.hypot(u.x-center.x,u.z-center.z)<65);}
test('spatial candidates retain every exact neighbor in original order over signed cell boundaries',()=>{const g=fixture();beginDefenseNeighbors(g);for(let z=-450;z<=450;z+=31)for(let x=-850;x<=850;x+=29){const center={x,z};assert.deepEqual(exact(defenseNeighbors(g,center),center),exact(g.state.units,center));}});
test('processed actors cross multiple cells and immediately enter/leave later actors current neighborhoods',()=>{const g=fixture(),moved=g.state.units[199],center={x:0,z:0};beginDefenseNeighbors(g);assert.ok(!defenseNeighbors(g,center).includes(moved));moved.x=3;moved.z=2;updateDefenseNeighbors(g,moved);assert.ok(defenseNeighbors(g,center).includes(moved));assert.deepEqual(exact(defenseNeighbors(g,center),center),exact(g.state.units,center));moved.x=900;updateDefenseNeighbors(g,moved);assert.ok(!defenseNeighbors(g,center).includes(moved));});
test('bucket swap removals preserve original ordinal tie order',()=>{const g=fixture();g.state.units.forEach((u,i)=>{u.x=i%2?-8:8;u.z=0;});beginDefenseNeighbors(g);const moved=g.state.units[0];moved.x=800;updateDefenseNeighbors(g,moved);moved.x=8;updateDefenseNeighbors(g,moved);assert.deepEqual(defenseNeighbors(g,{x:0,z:0}),g.state.units);});
test('direct calls outside active loop and post-loop cross-actor relocation use original live full scan',()=>{const g=fixture();assert.equal(defenseNeighbors(g,{x:0,z:0}),g.state.units);beginDefenseNeighbors(g);endDefenseNeighbors(g);g.state.units[100].x=0;g.state.units[100].z=0;assert.equal(defenseNeighbors(g,{x:0,z:0}),g.state.units);beginDefenseNeighbors(g);assert.deepEqual(exact(defenseNeighbors(g,{x:0,z:0}),{x:0,z:0}),exact(g.state.units,{x:0,z:0}));});
test('uncertain insertion/removal, array/state/time replacement and invalid coordinates fall back immediately',()=>{for(const mutate of [g=>g.state.units.push({id:900,x:0,z:0}),g=>g.state.units.pop(),g=>g.state.units=[...g.state.units],g=>g.state={...g.state},g=>g.state.time++,g=>{g.state.units[0].x=NaN;updateDefenseNeighbors(g,g.state.units[0]);}]){const g=fixture();beginDefenseNeighbors(g);mutate(g);assert.equal(defenseNeighbors(g,{x:0,z:0}),g.state.units);}});
test('current live death/shelter/team values are retained, not snapshotted into geometry buckets',()=>{const g=fixture(),u=g.state.units[10];u.x=0;u.z=0;beginDefenseNeighbors(g);u.hp=0;u.team=5;u.shelterId=3;const candidate=defenseNeighbors(g,{x:0,z:0}).find(e=>e===u);assert.equal(candidate,u);assert.equal(candidate.hp,0);assert.equal(candidate.team,5);assert.equal(candidate.shelterId,3);});
test('sparse settlement layout bounds candidate visits and small camps keep cheap original scan',()=>{const g=fixture();beginDefenseNeighbors(g);assert.ok(defenseNeighbors(g,{x:0,z:0}).length<g.state.units.length/5);g.state.units=g.state.units.slice(0,DEFENSE_NEIGHBOR_RULES.minimumIndexedUnits-1);beginDefenseNeighbors(g);assert.equal(defenseNeighbors(g,{x:0,z:0}),g.state.units);});

// Optional emergency-only pruning: exact original filtered subsequence, never
// a snapshot of diplomacy or death/shelter status.
test('dense same-team population is omitted before sorting while foreign ordinal order is exact',()=>{const g=fixture();g.state.units.forEach((u,i)=>{u.x=i%2?-8:8;u.z=0;u.team=i%5===0?2:0;});const center={x:0,z:0,team:0};beginDefenseNeighbors(g);const all=defenseNeighbors(g,center),expected=all.filter(u=>u.team!==0);assert.equal(all.length,200);assert.deepEqual(defenseNeighbors(g,center,0),expected);assert.equal(defenseNeighbors(g,center,0).length,40);});
test('optional team exclusion reads live conversions and preserves foreign death/shelter data',()=>{const g=fixture();g.state.units.forEach(u=>{u.x=0;u.z=0;u.team=0;});const center={x:0,z:0,team:0},u=g.state.units[50];beginDefenseNeighbors(g);assert.equal(defenseNeighbors(g,center,0).length,0);u.team=2;u.hp=0;u.shelterId=9;assert.deepEqual(defenseNeighbors(g,center,0),[u]);assert.equal(defenseNeighbors(g,center).length,200);u.team=0;assert.equal(defenseNeighbors(g,center,0).length,0);});
test('optional pruning retains original full-array fallback identity for every uncertain scope',()=>{for(const mutate of[g=>g.state.units.push({id:900,x:0,z:0,team:0}),g=>g.state.units=[...g.state.units],g=>g.state={...g.state},g=>g.state.time++,g=>endDefenseNeighbors(g)]){const g=fixture();g.state.units.forEach(u=>u.team=0);beginDefenseNeighbors(g);mutate(g);assert.equal(defenseNeighbors(g,{x:0,z:0,team:0},0),g.state.units);}const g=fixture();g.state.units.length=20;beginDefenseNeighbors(g);assert.equal(defenseNeighbors(g,{x:0,z:0,team:0},0),g.state.units);});
test('cross-cell movement and swap removals preserve exact foreign tie sequence',()=>{const g=fixture();g.state.units.forEach((u,i)=>{u.x=i%2?-8:8;u.z=0;u.team=i%3;});const center={x:0,z:0,team:0},first=g.state.units[1];beginDefenseNeighbors(g);first.x=800;updateDefenseNeighbors(g,first);first.x=8;updateDefenseNeighbors(g,first);assert.deepEqual(defenseNeighbors(g,center,0),defenseNeighbors(g,center).filter(u=>u.team!==0));});
async function distantTarget(connected=true,x=20){
 const {emergencyResponse}=await import('../src/game/defense.ts');
 const {Game}=await import('../src/game/sim.ts');
 const u={id:1,kind:'unit',type:'spearman',team:0,x:-70,z:0,hp:100,maxHp:100,order:'hold',range:2,militia:true,pillage:-1,emergency:{defending:true,until:50}},foe={id:2,kind:'unit',type:'spearman',team:3,x,r:1,z:0,hp:100,maxHp:100,order:'hold',range:2};
 u.target=foe;
 const units=[u,foe,...Array.from({length:70},(_,i)=>({id:i+3,kind:'unit',type:'worker',team:0,x:-70+i*.01,z:0,hp:100}))];
 let attacked=null;
 const g={attackDistance:Game.prototype.attackDistance,workBoard:{connected:()=>connected},
   state:{time:5,units,buildings:[{id:100,type:'townhall',team:0,x:0,z:0,hp:100,build:1}],rivalMissions:[]},finished:b=>b.hp>0&&b.build>=1,isFoe:(a,b)=>a!==b,visibleAt:()=>true,combatAI(actor){attacked=actor.target;}};
 beginDefenseNeighbors(g);
 assert.equal(defenseNeighbors(g,u,0).includes(foe),false,'assigned target is beyond65m bucket neighborhood');
 assert.equal(emergencyResponse(g,u,.05),true);
 endDefenseNeighbors(g);
 return {u,foe,attacked};
}
test('actual emergency response retains a horn-assigned foreign target outside the spatial radius',async()=>{
 const {u,foe,attacked}=await distantTarget();
 assert.equal(u.target,foe);assert.equal(attacked,foe);assert.equal(u.order,'attack');
});
test('a distant horn target cannot pull a defender across disconnected land or past the village alarm',async()=>{
 for(const [connected,x] of [[false,20],[true,49]]){
   const {u,attacked}=await distantTarget(connected,x);
   assert.equal(u.target,null);assert.equal(attacked,null);assert.equal(u.order,'hold');
 }
});
