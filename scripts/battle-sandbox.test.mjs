import test from 'node:test';
import assert from 'node:assert/strict';
import {plainDials,readSettings,settingsText} from '../src/game/arenaSettings.ts';
import {assignGuardDuty} from '../src/game/guardDuty.ts';
import {inPassage} from '../src/game/passages.ts';
import {gap} from './combat-gap.mjs';
import {GROUNDS} from '../src/game/combatArena.ts';
import {tuningOf} from '../src/game/combatTuning.ts';
import {advanceMatch,arenaField,ARENA_TYPES,deploy,heart,orderWest,standing,LIMIT,STEP} from '../src/game/combatArena.ts';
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

test('played, West takes the orders a village takes',()=>{
 const start=()=>{const g=arenaField({played:true}),m=deploy(g,side('spearman',12),side('spearman',12),{played:true});g.state.paused=false;return m;};
 const mid=us=>us.reduce((n,u)=>n+u.x,0)/us.length,run=(m,s)=>{for(let i=0;i<s/STEP;i++)advanceMatch(m);};
 let m=start();assert.ok(m.a.every(u=>u.team===0));
 assert.ok(orderWest(m,m.a,{kind:'go',x:-30,z:0}));run(m,3);assert.ok(mid(m.a)<-16);
 m=start();const wing=m.a.slice(0,6);assert.ok(orderWest(m,wing,{kind:'go',x:-13,z:24}));run(m,3);
 assert.ok(wing.reduce((n,u)=>n+u.z,0)/6>5,'only the chosen men turn off');assert.ok(m.a.slice(6).every(u=>Math.abs(u.z)<14));
 m=start();assert.ok(orderWest(m,m.a,{kind:'strike',target:m.b[5]}));run(m,20);assert.ok(m.why[0].size+m.why[1].size>0);assert.ok(heart(m.a)<1);
 m=start();run(m,2.5);const x=mid(m.a);assert.ok(orderWest(m,m.a,{kind:'back'}));run(m,4);assert.ok(mid(m.a)<x-6);
 m=start();assert.ok(orderWest(m,m.a,{kind:'form',formation:'shieldWall'}));assert.equal(m.g.state.formations.find(f=>f.team===0).kind,'shieldWall');
 m.a.forEach(u=>u.hp=0);assert.equal(orderWest(m,m.a,{kind:'attack'}),false);
});

const setup=(left,right,o={})=>{const g=arenaField({played:true,...o}),m=deploy(g,left,right,{played:true,...o});g.state.paused=false;return m;};
const middle=us=>us.reduce((n,u)=>n+u.x,0)/us.length;
test('every ground can be fought over, and the wall and river really stand in the way',()=>{
 for(const ground of GROUNDS){
  const m=setup(side('spearman',12),side('spearman',12),{ground}),{g}=m;
  assert.ok([...m.a,...m.b].every(u=>g.walkable(u.x,u.z)),ground+': all stand on dry open ground');
  if(ground==='hill')assert.ok(g.height(9,0)>g.height(-20,0)+4);
  if(ground==='ford')assert.ok(!g.walkable(0,15)&&g.walkable(0,0));
  if(ground==='wall')assert.ok(!g.walkable(10,8)&&m.b.every(u=>u.x>10&&u.order==='hold'));
  for(let i=0;i<60/STEP&&!m.result;i++)advanceMatch(m);
  assert.ok([...m.a,...m.b].some(u=>u.hp<u.maxHp),ground+': they came to blows');assert.deepEqual(g.simulationErrors,[]);
 }
});
test('skill, armour, a second company and the dials reach the real fight, one side at a time',()=>{
 const dials=[{...plainDials(),health:2,damage:.5,walk:1.5,nerve:3,chase:2,charge:1.5,run:1.2},plainDials()];
 const m=setup({...side('spearman',8),armour:true,skill:3,back:{type:'archer',count:5}},side('spearman',8),{dials}),[a]=m.a,[b]=m.b;
 assert.equal(m.a.length,13);assert.ok(middle(m.a.slice(8))<middle(m.a.slice(0,8))-4,'the second company stands behind');
 assert.equal(a.maxHp,2*b.maxHp);assert.equal(a.dmg,b.dmg/2);assert.equal(a.speed,b.speed*1.5);assert.equal(a.combatXP,54);assert.equal(m.g.state.armor.assets.length,13);
 assert.deepEqual(tuningOf(m.g,0),{nerve:3,chase:2,charge:1.5,run:1.2,company:48});assert.deepEqual(tuningOf(m.g,2),{nerve:1,chase:1,charge:1,run:1,company:48});
 assert.deepEqual(tuningOf(arenaField(),0),tuningOf(m.g,2),'another field is untouched');
});
test('plain dials change nothing at all',()=>{
 const fight=o=>{const m=setup(side('cavalry',8,'wedge'),side('spearman',8),o);for(let i=0;i<150;i++)advanceMatch(m);return [...m.a,...m.b].map(u=>[u.x,u.z,u.hp,u.order]);};
 assert.deepEqual(fight({}),fight({dials:[plainDials(),plainDials()]}));
});
test('a drawn line is stood on, facing the enemy, shooters behind',()=>{
 const m=setup({...side('spearman',10),back:{type:'archer',count:6}},side('spearman',10));for(const u of m.b)u.order='hold';
 assert.ok(orderWest(m,m.a,{kind:'line',from:{x:-24,z:-9},to:{x:-24,z:9}}));for(let i=0;i<120;i++)advanceMatch(m);
 const foot=m.a.slice(0,10),bows=m.a.slice(10);assert.ok(foot.every(u=>Math.abs(u.z)<11&&Math.abs(u.x+24)<4),foot.map(u=>`${u.x|0},${u.z|0}`).join(' '));assert.ok(middle(bows)<middle(foot)-1);
});
test('the settings line can be read back',()=>{
 const s={sides:[{...side('spearman',18,'shieldWall'),armour:true,skill:2,back:{type:'archer',count:8}},side('cavalry',9,'wedge')],ground:'hill',dials:[{...plainDials(),nerve:1.5},plainDials()]};
 assert.deepEqual(readSettings(settingsText(s)),s);assert.ok(settingsText(s).length<170);
 for(const bad of ['','hello','Hearthwild battle | 99 spearman line | 5 spearman line | flat | as in the game | as in the game',settingsText(s).replace('1.5','900')])assert.equal(readSettings(bad),null);
});

test('a company goes through a narrow gap in a stream, and a guard posted there stands beside it',()=>{
 const r=gap(24);assert.equal(r.left,0);assert.ok(r.through<15&&r.standingShare<.25,JSON.stringify(r));
 const {g,a}=setup(side('spearman',4),side('spearman',4),{ground:'wall'});g.state.buildings=g.state.buildings.filter(b=>b.type!=='gate');g.rebuildWalk();
 assert.ok(inPassage(g,10,0)&&!inPassage(g,0,0));
 assert.ok(assignGuardDuty(g,a[0].id,'post',10,0).accepted);const d=g.state.guardDuties.find(d=>d.unitId===a[0].id);
 assert.ok(!inPassage(g,d.x,d.z)&&g.walkable(d.x,d.z)&&Math.hypot(d.x-10,d.z)<9.1,`${d.x},${d.z}`);
});
