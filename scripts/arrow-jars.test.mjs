import test from 'node:test';import assert from 'node:assert/strict';
import {town} from './helpers/future.mjs';
const {tickJars,sheafOf,JARS}=await import('../src/game/arms/jars.ts');const {arrowsOf}=await import('../src/game/arms/quiver.ts');
for(const team of [0,1])test(`people ${team}: bowmen take sheaves along, stand them in jars, fill up and bring the rest home`,()=>{
 const {g}=town(team,1),t=g.tribe(team);t.items={arrows:200};const h=g.state.buildings.find(b=>b.team===team&&b.type==='townhall');const men=[0,1,2].map(i=>g.spawnUnit('archer',h.x+6+i,h.z+7,team));for(const u of men)u.arrows=24;
 const far={x:h.x+90,z:h.z+7};for(const u of men){u.order='move';u.tx=far.x;u.tz=far.z;}
 tickJars(g);assert.deepEqual(men.map(sheafOf),[24,24,24]);assert.equal(t.items.arrows,200-72);
 men.forEach((u,i)=>{u.x=far.x+i;u.z=far.z;u.order='hold';});tickJars(g);g.state.time+=6;tickJars(g);assert.deepEqual(men.map(sheafOf),[0,0,0]);const p=g.state.piles.filter(p=>p.team===team);assert.equal(p.length,1);assert.equal(p[0].arrows,72);
 for(const u of men){u.order='move';u.tx=h.x;u.tz=h.z;}tickJars(g);assert.equal(g.state.piles.filter(p=>p.team===team).length,0);men[0].arrows=2;tickJars(g);assert.equal(arrowsOf(men[0]),24);assert.equal(sheafOf(men[0]),2);
 men.forEach((u,i)=>{u.x=h.x+6+i;u.z=h.z+7;u.order='hold';});tickJars(g);assert.equal(t.items.arrows,200-22);void JARS;
});
