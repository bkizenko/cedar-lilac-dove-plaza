import test from 'node:test';import assert from 'node:assert/strict';
import {town} from './helpers/future.mjs';
import {dropArms,takeArm,swapArm,armNear,tickSpoils,SPOILS} from '../src/game/arms/spoils.ts';import {allThings,takeThing,takeHand} from '../src/game/fighterHands.ts';
import {gameSnapshot,validateGameSave} from '../src/game/persistence.ts';import {appointCommander,commandersState,tickCommanders} from '../src/game/commanders.ts';import {fallenFlag,raiseFlag} from '../src/game/fallenFlag.ts';
import {lookedAt,doDeed} from '../src/game/walkTarget.ts';
const fighter=(g,f,type,x,z,team=0)=>{const u=g.spawnUnit(type,x,z,team);u.militia=true;u.maturesAt=0;return u;};
test('a fallen sword is picked up in person, the spear goes on the back, and the keys change between them',()=>{
 const f=town(0,2,10),{g,hall}=f,x=hall.x+22,z=hall.z+16,u=fighter(g,f,'spearman',x,z),e=fighter(g,f,'swordsman',x+30,z,0);const spear={range:u.range,dmg:u.dmg};e.x=u.x-1.2;e.z=u.z;e.hp=0;dropArms(g,e);g.state.units=g.state.units.filter(o=>o!==e);
 assert.equal(armNear(g,u.x,u.z,3)?.type,'swordsman');takeHand(g,u);const y=g.height(u.x,u.z);u.y=y;g.revealMap=true;g.updateVision(0);const s=lookedAt(g,u,{x:u.x,y:y+1.6,z:u.z},Math.atan2(1.2,0),-.92);assert.equal(s?.deed,'arm',s?.word);assert.equal(s.word,'Pick up sword');assert.ok(doDeed(g,u,s,()=>{}));
 assert.equal(u.type,'swordsman');assert.equal(u.pack.length,1);const names=allThings(g,u).map(t=>t.name);assert.ok(names.includes('Spear')&&names.includes('Sword'),names.join());validateGameSave(gameSnapshot(g));
 assert.ok(takeThing(g,u,names.indexOf('Spear')));assert.equal(u.type,'spearman');assert.ok(Math.abs(u.range-spear.range)<1e-9&&Math.abs(u.dmg-spear.dmg)<1e-6);assert.equal(u.pack[0].type,'swordsman');
});
test('a villager who takes up a bow is an archer with no arrows; at most two on the back',()=>{
 const f=town(0,2,10),{g}=f,u=f.people[0];g.state.fallenArms=[{x:u.x,z:u.z,at:0,type:'archer',n:0},{x:u.x,z:u.z,at:0,type:'swordsman'},{x:u.x,z:u.z,at:0,type:'spearman'},{x:u.x,z:u.z,at:0,type:'warden'}];
 for(const t of ['archer','swordsman','spearman','warden'])assert.ok(takeArm(g,u,g.state.fallenArms.find(a=>a.type===t)));assert.equal(u.type,'warden');assert.equal(u.pack.length,SPOILS.carry);assert.equal(g.state.fallenArms.length,1);validateGameSave(gameSnapshot(g));
});
for(const team of [0,1])test(`people ${team} carry home what lies on a quiet field`,()=>{const f=town(team,2,10),{g,t}=f,u=f.people[0],had=t.blades??0;u.order='idle';g.state.fallenArms=[{x:u.x+2,z:u.z,at:g.state.time,type:'swordsman'}];g.state.time+=SPOILS.gatherAfter+15;tickSpoils(g);assert.equal(t.blades,had+1);assert.ok(!g.state.fallenArms);});
test('the flag of a fallen leader is raised by one of theirs, or carried off by the enemy',()=>{
 for(const mine of [true,false]){const f=town(0,2,10),{g,hall}=f,men=Array.from({length:7},(_,i)=>fighter(g,f,'spearman',hall.x+22+i*1.5,hall.z+18));const r=appointCommander(g,men[0].id,'army',{free:true,team:0});const c=commandersState(g)?.roster[0];assert.ok(c,JSON.stringify(r));c.memberIds=men.slice(1).map(u=>u.id);tickCommanders(g,5);
  men[0].hp=0;tickCommanders(g,5);assert.equal(c.status,'fallen');assert.ok(fallenFlag(g,men[0].x,men[0].z,4));
  if(mine){assert.match(raiseFlag(g,men[1],c.id),/flies again/);assert.equal(c.status,'serving');assert.equal(c.unitId,men[1].id);assert.equal(c.memberIds.length,5);}
  else{const e=fighter(g,f,'spearman',men[0].x+2,men[0].z,1);assert.match(raiseFlag(g,e,c.id),/You took the flag/);assert.ok(men[2].nerve<.7);assert.equal(fallenFlag(g,men[0].x,men[0].z,4),undefined);}
  validateGameSave(gameSnapshot(g));}
});
