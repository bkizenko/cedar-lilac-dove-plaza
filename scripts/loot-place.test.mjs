import test from 'node:test';import assert from 'node:assert/strict';import {town} from './helpers/future.mjs';import {saved} from './helpers/age-buildings.mjs';
import {loadAt} from '../src/game/lootPlace.ts';import {storeLootAI} from '../src/game/storeLoot.ts';
const pair=(a,b)=>{const f=town(a,3,8),o=f.other(b,f.hall.x+90,f.hall.z,6,2);f.meet(a,b);const put=(type,x,z)=>{const q=o.at(type,x,z);q.build=1;q.hp=q.maxHp;return q;};Object.assign(o.t,{food:400,foodLots:{provisions:400},iron:80,copper:0,wood:200,stone:0,items:{gold:30}});return{...f,o,put};};
test('what is taken is what that people has, where it lies',()=>{
 const {g,o,put}=pair(0,1),granary=put('raisedGranary',14,10),market=put('market',-16,10),forge=put('forge',14,-16);
 assert.deepEqual([loadAt(g,granary,20,false).kind,loadAt(g,market,20,false).kind,loadAt(g,forge,20,false).kind],['food','gold','iron']);
 o.t.items={};o.t.iron=0;o.t.copper=0;assert.equal(loadAt(g,forge,20,false),null,'an empty forge gives nothing');assert.equal(loadAt(g,market,20,false).kind,'food');
});
for(const [a,b] of [[0,1],[2,1]])test(`raiders of ${a} carry the gold of ${b} home; nothing is made`,()=>{
 const {g,o,put,people}=pair(a,b),market=put('market',-16,10),u=people[0];o.t.food=0;o.t.foodLots={};o.t.iron=0;o.t.wood=0;g.makeHostile(a||b);g.revealMap=true;g.updateVision(0);
 for(const x of g.state.units)if(x.team===b){x.x=o.hall.x+200;x.z=o.hall.z;}const s=g.interactionSpot(u,market);Object.assign(u,{type:'spearman',militia:true,x:s.x,z:s.z,pillage:b,townGoal:'raid',order:'attack',carry:0});
 for(let i=0;i<300&&!u.itemCargo;i++)storeLootAI(g,u,.1);assert.equal(u.itemCargo?.gold,8);assert.equal(o.t.items.gold,22);assert.equal(u.townGoal,undefined);saved(g);
});
