// Fortifications by age and people, one plan for a drawn wall, Auto and the rivals.
import test from 'node:test';import assert from 'node:assert/strict';
import {ageFixture,run,saved} from './helpers/age-buildings.mjs';
import {planDrawnWall,layDrawnWall,layWallWorks} from '../src/game/drawnWall.ts';import {fortStyle,fortPieces,FORT_RULES} from '../src/game/fortStyle.ts';
import {insideLoop} from '../src/game/wallRing.ts';import {ensureForcesState} from '../src/game/forces/index.ts';
const skin=(g,team,wall)=>{g.state.skins??={version:1,slots:{}};g.state.skins.slots[String(team)]={id:'t',grammar:'skoldar',forms:{wall}};};
const town=(team,age,wall,people=12)=>{const f=ageFixture(team,age,people);ensureForcesState(f.g.state);skin(f.g,team,wall);Object.assign(f.t,{wood:5000,stone:5000,iron:90});return f;};
const ring=(g,team,r=30)=>{const plan=planDrawnWall(g,'palisade','circle',{x:0,z:40},{x:r,z:40},4,team);assert.equal(plan.issue,null);return plan;};
const stand=(g,l)=>{for(const b of l){b.plannedCost=undefined;b.build=1;b.hp=b.maxHp;}g.rebuildWalk();};
test('fort-style: each age adds its own works, timber peoples dig, stone peoples build heavy, and guns end the town wall',()=>{
 for(const team of [0,1]){const {g,t}=town(team,0,'log'),at=(age,wall)=>{t.age=age;skin(g,team,wall);return fortStyle(g,team);};
  let s=at(0,'log');assert.deepEqual([s.wall,s.ditch,s.gateTowers,s.keep],['palisade',true,0,false]);assert.equal(at(0,'ashlar').ditch,false);
  s=at(1,'log');assert.equal(s.gateTowers,1);assert.equal(at(2,'log').wall,'palisade');assert.equal(at(2,'drystone').wall,'stonewall');assert.equal(at(2,'drystone').ditch,false);
  s=at(3,'ashlar');assert.ok(s.towerEvery>0&&s.gateTowers===2);assert.equal(at(3,'log').wall,'stonewall');s=at(4,'mudbrick');assert.ok(s.keep&&s.moat);assert.match(s.words,/earth wall.*ditch.*towers.*keep/);
  assert.equal(at(FORT_RULES.pastAge,'ashlar').past,true);}
});
test('fort-style: pieces lie where they serve: towers inside, two by a classical gate, the ditch outside with the ways in left level; the same for player and rival',()=>{
 for(const team of [0,1]){const {g,t}=town(team,3,'log'),plan=ring(g,team);stand(g,layDrawnWall(g,plan,team).laid);const cells=plan.cells.map(c=>({x:c.x,z:c.z,k:c.k==='g'?'g':'w'})),gates=cells.filter(c=>c.k==='g'),l=fortPieces(g,team,cells);
  const towers=l.filter(p=>p.type==='watchtower'),ditch=l.filter(p=>p.why==='ditch');assert.ok(towers.length>=gates.length*2,`${towers.length} towers, ${gates.length} gates`);assert.ok(towers.every(p=>insideLoop(cells,p.x,p.z)));
  assert.ok(ditch.length>=20,`${ditch.length} of ditch`);for(const p of ditch){assert.ok(!insideLoop(cells,p.x,p.z));assert.ok(gates.every(c=>Math.hypot(c.x-p.x,c.z-p.z)>=FORT_RULES.gateGap));}
  t.age=0;assert.ok(fortPieces(g,team,cells).every(p=>p.type==='trench'));t.age=FORT_RULES.pastAge;assert.deepEqual(fortPieces(g,team,cells),[]);}
});
test('fort-style: the wall tool lays ditch and towers as plans after the wall, the game saves, and people dig',{timeout:280000},()=>{
 const {g,t}=town(0,1,'log',16);t.food=9000;const plan=ring(g,0,22),{laid}=layDrawnWall(g,plan);stand(g,laid);const {laid:more,text}=layWallWorks(g,plan);assert.match(text,/tower.* and \d+ m of ditch/);assert.ok(more.length>5);
 const dug=more.filter(b=>b.type==='trench');assert.ok(dug.every(b=>b.excavationDepth===.5));saved(g);
 run(g,400,()=>dug.filter(b=>g.finished(b)).length>=2);saved(g);
});
