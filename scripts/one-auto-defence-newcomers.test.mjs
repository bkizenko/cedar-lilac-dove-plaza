// One Auto: every village builds against a coming host, meets raiders it can see, and can be chosen by people looking for a home.
import test from 'node:test';import assert from 'node:assert/strict';
import {village,bothPeoples} from './one-auto-world.mjs';import {foodDemand} from '../src/game/settlement.ts';
import {tickAutoDefence} from '../src/game/autoDefence.ts';import {welcomeOf,chooseVillage,tickNewcomers} from '../src/game/newcomers.ts';
bothPeoples(test,'an idle armed hand goes to meet a raider that is seen near the hall',team=>{
 const v=village(team),{g,crew}=v;g.started=true;g.state.conflict='normal';const guard=crew[0];Object.assign(guard,{militia:true,order:'hold'});
 const foe=g.spawnUnit('spearman',-8,10,3);foe.homeCamp=undefined;foe.order='attack';tickAutoDefence(g,team);assert.equal(guard.order,'attack',guard.workReason);assert.equal(guard.target,foe);
});
bothPeoples(test,'food, beds and safety make a village worth walking to; hunger or a full house do not',team=>{
 const v=village(team,{people:4}),{g}=v;v.put('hut',-14,30);v.put('hut',-14,40);v.food(3000*Math.max(.055,foodDemand(g,team)));const a=welcomeOf(g,team);assert.ok(a>=.44,String(a));
 v.food(0);assert.equal(welcomeOf(g,team),0);
});
test('people pick the better village more often, and nobody picks one that has nothing to offer',()=>{
 const rows=[{team:0,appeal:.5},{team:1,appeal:.9},{team:2,appeal:0}],got=[0,0,0];for(let i=0;i<100;i++)got[chooseVillage(rows,(i+.5)/100)]++;
 assert.ok(got[1]>got[0]*3);assert.ok(got[0]>0);assert.equal(got[2],0);assert.equal(chooseVillage([{team:1,appeal:0}],.5),null);
});
test('newcomers walk to another people, clothed, and eat from its own store',()=>{
 const v=village(1,{people:4}),{g}=v;g.started=true;v.put('hut',-14,30);v.put('hut',-14,40);g.rebuildWalk();v.food(3000*Math.max(.055,foodDemand(g,1)));const food=v.tribe.food,n=g.popNow(1);
 let came=[];for(let i=0;i<2000&&!came.length;i++){g.state.time+=1;came=tickNewcomers(g);}
 assert.ok(came.length>0);assert.equal(g.popNow(1),n+came.length);assert.ok(came.every(u=>u.garment&&u.team===1));assert.equal(v.tribe.food,food-8*came.length);
});
