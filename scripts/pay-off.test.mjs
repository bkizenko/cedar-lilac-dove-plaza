import test from 'node:test';import assert from 'node:assert/strict';import {town} from './helpers/future.mjs';import {saved} from './helpers/age-buildings.mjs';
import {payOff,raidOdds} from '../src/game/payOff.ts';
for(const [a,b] of [[0,1],[2,1]])test(`raiders of ${a} in force before a town of ${b} go home with goods and no blood; a handful gets nothing`,()=>{
 const f=town(a,2,12),{g}=f,o=f.other(b,f.hall.x+90,f.hall.z,6,2);f.meet(a,b);o.t.food=800;o.t.foodLots={provisions:800};
 const party=f.people.slice(0,10);party.forEach((u,i)=>Object.assign(u,{type:'swordsman',militia:true,dmg:24,x:o.hall.x-65+i%5,z:o.hall.z+Math.floor(i/5)*2,pillage:b,townGoal:'raid',order:'attackmove',carry:0}));
 for(const u of party.slice(4))u.townGoal=undefined;assert.equal(payOff(g,party[0]),false,'four are a handful');g.state.time+=61;for(const u of party)u.townGoal='raid';
 assert.ok(raidOdds(g,party,b)>1);const before=o.t.food;assert.equal(payOff(g,party[0]),true);const carried=party.reduce((s,u)=>s+u.carry,0);assert.ok(carried>=60);assert.ok(Math.abs(before-o.t.food-carried)<1e-6,'nothing is made');assert.ok(party.every(u=>u.order==='return'&&u.townGoal===undefined));saved(g);
 g.state.time+=61;for(const u of party)Object.assign(u,{dmg:1,townGoal:'raid',pillage:b,carry:0,carryType:null,carryFoodLots:undefined});assert.equal(payOff(g,party[0]),false,'the weak are not paid');
});
