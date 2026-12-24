// One Auto: hands are lent to other work by what the larder can bear, not by a fixed store. Where food is dear a village must still dig, build and sew its way out of want.
import test from 'node:test';import assert from 'node:assert/strict';
import {village,bothPeoples} from './one-auto-world.mjs';
import {foodDemand} from '../src/game/settlement.ts';
import {larderOf,spares,settled,byReturn,lend} from '../src/game/autoWorth.ts';
import {labourBoosts} from '../src/game/autoLabour.ts';import {planAutoGrowth} from '../src/game/autoGrowth.ts';
/** Let the larder be watched for a while: it starts at `from` seconds of food and ends at `to`. */
function watched(v,from,to,secs=100){const d=()=>Math.max(.055,foodDemand(v.g,v.team));for(let t=0;t<=secs;t+=5){v.food((from+(to-from)*t/secs)*d());larderOf(v.g,v.team);if(t<secs)v.g.state.time+=5;}}
const feed=v=>v.crew.forEach((u,i)=>{if(i<v.crew.length*.5)Object.assign(u,{order:'gather',job:'food'});});
for(const difficulty of ['normal','apocalypse']){
 bothPeoples(test,`${difficulty}: a small store that holds steady can spare hands, one that is running out cannot`,team=>{
  const a=village(team);a.g.state.difficulty=difficulty;feed(a);watched(a,80,80);assert.ok(Math.abs(larderOf(a.g,team).trend)<.05);assert.equal(spares(a.g,team,1,60),true);
  const b=village(team);b.g.state.difficulty=difficulty;feed(b);watched(b,110,32);assert.equal(spares(b.g,team,1,60),false);
 });
 bothPeoples(test,`${difficulty}: with little but steady food the village still wants stone and logs`,team=>{
  const v=village(team,{wood:4,stone:0});v.g.state.difficulty=difficulty;feed(v);watched(v,80,80);const b=labourBoosts(v.g,v.crew.at(-1));assert.ok(b&&b.stone>0&&b.wood>0);
 });
 bothPeoples(test,`${difficulty}: with little but steady food a home is still raised for people without beds`,team=>{
  const v=village(team,{people:14,wood:200,stone:100});v.g.state.difficulty=difficulty;v.put('hearth',-14,30);v.g.rebuildWalk();feed(v);watched(v,90,90);
  const n=v.g.state.buildings.length;for(let i=0;i<4;i++){planAutoGrowth(v.g,team);v.g.state.time+=21;}
  assert.ok(v.g.state.buildings.length>n,'something was begun');
 });
}
bothPeoples(test,'hands already lent are counted',team=>{const v=village(team);feed(v);watched(v,60,60);assert.equal(spares(v.g,team,1,60),true);lend(v.g,team,6);assert.equal(spares(v.g,team,1,60),false);});
bothPeoples(test,'starving people are spared for nothing else',team=>{const v=village(team);feed(v);for(const u of v.crew)u.hunger=70;watched(v,80,80);assert.equal(spares(v.g,team,1,20),false);assert.equal(settled(v.g,team),false);});
bothPeoples(test,'in want, what pays back most comes first; in plenty the planner keeps its order',team=>{
 const v=village(team,{people:20});v.put('hearth',-14,30);v.g.rebuildWalk();feed(v);watched(v,50,50);v.g.state.time=600*3*.8;watched(v,50,50);
 const order=byReturn(v.g,team,['barracks','henhouse','hut']);assert.equal(order[0],'hut',order.join());
 watched(v,900,900);assert.deepEqual(byReturn(v.g,team,['barracks','henhouse','hut']),['barracks','henhouse','hut']);
});
bothPeoples(test,'held to food with no food to gather, people turn to other work instead of waiting',team=>{
 const v=village(team,{wood:0,stone:0}),{g,crew}=v;v.node('trees','tree',10,44,300);v.node('trees','tree',14,44,300);watched(v,60,60);
 for(const u of crew){u.order='idle';u.workCheckAt=0;}g.workBoard.reset();for(const u of crew)g.workBoard.assign(g,u);
 assert.ok(crew.some(u=>u.order==='gather'&&u.job==='wood'),crew.map(u=>u.order+':'+u.workReason).join(' | '));
});
