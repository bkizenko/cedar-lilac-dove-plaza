import test from 'node:test';import assert from 'node:assert/strict';import {town} from './helpers/future.mjs';import {saved} from './helpers/age-buildings.mjs';
import {noteRaidCarried} from '../src/game/raidReports.ts';import {reviewEras} from '../src/game/eras/shared/core.ts';import {yearSecondsOf} from '../src/game/calendarPacing.ts';import {waysOf} from '../src/game/eras/shared/state.ts';
for(const [a,b] of [[0,1],[2,1]])test(`people ${b}, robbed by ${a}, pay to be left alone; robbed again they stop; the strong do not pay`,()=>{
 const f=town(a,2,10),{g}=f,o=f.other(b,f.hall.x+90,f.hall.z,6,3);f.meet(a,b);for(const u of f.people.slice(0,8))Object.assign(u,{type:'spearman',militia:true,dmg:12});
 const fill=()=>{o.t.food=900;o.t.foodLots={provisions:900};f.t.food=100;f.t.foodLots={provisions:100};},look=n=>{for(let i=0;i<n;i++)reviewEras(g,a,yearSecondsOf(g.state)/8);};
 fill();look(4);assert.equal(o.t.food,900,'nobody pays who was never robbed');
 noteRaidCarried(g,f.people[0],b,'food',10);look(2);assert.ok(f.t.food>=250,`${f.t.food}`);assert.ok(Math.abs(o.t.food+f.t.food-1000)<1e-6,'nothing is made');saved(g);
 noteRaidCarried(g,f.people[0],b,'food',10);fill();look(5);assert.equal(o.t.food,900,'the bargain is off');assert.ok(waysOf(g,a).feared[b].off>0);
 waysOf(g,a).feared[b]={left:1,due:0,off:0};for(const u of f.people.slice(0,8))Object.assign(u,{type:'worker',militia:false,dmg:1});for(const u of g.state.units)if(u.team===b)Object.assign(u,{type:'spearman',militia:true,dmg:20});look(4);assert.equal(o.t.food,900,'not to the weak');
});
