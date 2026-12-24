import test from 'node:test';
import assert from 'node:assert/strict';
import {advanceMatch,arenaField,ARENA_TYPES,deploy,standing,LIMIT,STEP} from '../src/game/combatArena.ts';
import {FORMATION_KINDS,FORMATION_RULES} from '../src/game/formations.ts';
import {TYPES} from './combat-arena.mjs';

const side=(type='spearman',count=16,formation='line')=>({type,count,formation});

test('the flat arena offers every headless weapon and both sides can form independently',()=>{
 const g=arenaField();
 assert.deepEqual(ARENA_TYPES,TYPES);
 assert.ok(g.isFoe(1,2)&&g.isFoe(2,1));
 for(let x=-44;x<=44;x+=2)for(let z=-25;z<=25;z+=2){
  assert.ok(Math.abs(g.height(x,z)-4)<1e-12);assert.ok(g.walkable(x,z));
 }
 for(const [i,type] of TYPES.entries()){
  const left=side(type,48,FORMATION_KINDS[i%4]),right=side(type,7,FORMATION_KINDS[(i+1)%4]);
  const m=deploy(g,left,right);
  assert.deepEqual(g.state.formations.map(f=>[f.team,f.kind,f.memberIds.length]),[[1,left.formation,48],[2,right.formation,7]]);
  assert.equal(g.state.units.length,55);
  for(const k of ['hp','range','dmg','speed','rof'])assert.equal(m.a[0][k],m.b[0][k]);
  for(const u of g.state.units){
   assert.equal(u.order,'attackmove');assert.ok(g.walkable(u.x,u.z));
   assert.ok(u.team===1?u.x<0&&u.tx>0:u.x>0&&u.tx<0);
  }
 }
 const small=deploy(g,side('archer',1),side('cavalry',3));
 assert.equal(g.state.formations.length,0);
 assert.equal(small.a.length,1);assert.equal(small.b.length,3);
 for(const n of [0,1.5,NaN,FORMATION_RULES.maximumMembers+1])assert.throws(()=>deploy(g,side('archer',n),side()),RangeError);
});

test('live fighters move, fire, break and stop without advancing a village',()=>{
 const g=arenaField(),m=deploy(g,side('archer',16,'loose'),side('spearman',12,'wedge'));
 const home=g.tribe(0),food=home.food,x=m.b[0].x;
 advanceMatch(m);assert.equal(m.steps,0);
 g.state.paused=false;
 let fired=false;
 while(m.steps<LIMIT/STEP&&!m.result){
  advanceMatch(m);
  if(g.state.projectiles.length)fired=true;
 }
 assert.ok(fired);assert.notEqual(x,m.b[0].x);
 assert.ok(!standing(m.a)||!standing(m.b));
 assert.equal(m.result,standing(m.a)?'West wins':standing(m.b)?'East wins':'Draw');
 assert.ok(g.state.paused);assert.equal(home.food,food);
 assert.throws(()=>deploy(g,side(),side()),/Reset/);
 const steps=m.steps;advanceMatch(m);assert.equal(m.steps,steps);
 assert.deepEqual(g.simulationErrors,[]);
 const fresh=deploy(arenaField(),side(),side());
 assert.equal(fresh.steps,0);assert.equal(fresh.result,'');assert.ok(fresh.g.state.paused);
 assert.equal(fresh.g.state.projectiles.length,0);
 assert.equal(standing(fresh.a)+standing(fresh.b),32);
 assert.equal(m.steps,steps);
});

test('a rout ends the fight, and the time limit stops a stalemate',()=>{
 for(const rout of [true,false]){
  const g=arenaField(),m=deploy(g,side(),side());
  if(rout)for(const u of m.b)u.rout={since:g.state.time,x:70,z:0,why:'Break',feltAt:g.state.time};
  else m.steps=LIMIT/STEP-1;
  g.state.paused=false;advanceMatch(m);
  assert.equal(m.result,rout?'West wins':'Time up · draw');
  assert.equal(g.state.paused,true);
 }
});
