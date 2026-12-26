// The Solar Age played from both sides: real people and loads leave the map, a town on another world starts near the beginning, lives or dies by its loops, and is free when they close.
import test from 'node:test';import assert from 'node:assert/strict';
import {town,run,work,saved} from './helpers/future.mjs';
import {settle,settleIssue,supply,supplyIssue,found,live,daily,closed,runsOut,answerFreedom,coloniesOf,worldsPrestige,COLONY} from '../src/game/eras/solar/colony.ts';
import {worldOf} from '../src/game/eras/solar/system.ts';
import {planWorlds} from '../src/game/eras/solar/index.ts';
import {futureState} from '../src/game/eras/future.ts';
import {choicesFor,answerEraChoice} from '../src/game/eras/choices.ts';
import {serviceLine} from '../src/game/ages/runtime.ts';
import {readCounter} from '../src/game/methods/insight.ts';
import {civicPrestige} from '../src/game/civicPrestige.ts';
const pack=t=>Object.assign(t.items,{starship:1,airTank:20,steel:60,solarPanel:12,microchip:12,rocket:6,motorFuel:40});
const years=(g,c,n)=>{for(let i=0;i<n*90;i++){g.state.time+=COLONY.look;live(g,c);}};
for(const team of [0,1]){const who=team?'a rival':'the player';
test(`${who}: a ship takes real people and real loads, and they land as the first people of a world`,()=>{
 const f=town(team,10,40),{g,t}=f;f.power();const port=f.add('spaceport');assert.match(settleIssue(g,team,'mars'),/colony ship/);pack(t);const n=g.popNow(team),food=t.food,tanks=t.items.airTank;g.state.time+=1;assert.equal(settleIssue(g,team,'moon'),null);
 const v=settle(g,team,'moon');assert.ok(v);assert.equal(g.popNow(team),n-COLONY.crew);assert.equal(t.items.starship,0);assert.equal(t.items.airTank,tanks-6);assert.ok(t.food<=food-COLONY.load.food);assert.equal(readCounter(g,team,'worlds:sent'),1);assert.equal(saved(g).state.future.voyages.length,1);
 v.arrives=g.state.time+2;run(g,10,()=>coloniesOf(g,team).length===1);const c=coloniesOf(g,team)[0];assert.equal(Math.floor(c.people),8);assert.equal(c.world,'moon');assert.match(serviceLine(g,port),new RegExp(c.name));assert.ok(worldsPrestige(g,team)>=20);
 assert.equal(saved(g).state.future.colonies[0].name,c.name);run(g,40,()=>c.at>=0&&c.loops.air>.2);
});
test(`${who}: without parts and tanks from home the first town dies; with them it learns`,()=>{
 const f=town(team,10,20),{g}=f,a=found(g,team,'moon',8,{food:40},0),b=found(g,team,'mars',8,{...COLONY.load},4);assert.ok(daily(a).air<0);assert.ok(runsOut(a).looks<40);years(g,a,2);assert.ok(a.people<1,`left ${a.people}`);
 const loops=b.loops.water;for(let y=0;y<12&&!closed(b);y++){years(g,b,1);if(!b.free){b.food+=80;b.parts+=14;b.nitrogen+=24;}}assert.ok(b.people>=8,`${b.people}`);assert.ok(b.loops.water>loops+.2);
});
}
test('what was learned living sealed in at home saves lives there',()=>{
 const f=town(1,10,20),{g}=f,raw=found(g,1,'mars',8,{...COLONY.load},0),wise=found(g,1,'mars',8,{...COLONY.load},5);assert.ok(wise.loops.air>raw.loops.air+.2);assert.ok(runsOut(wise).looks>runsOut(raw).looks);
 f.power();f.add('closedGarden');f.t.items.airTank=1;work(f,'liveSealed');assert.equal(f.t.productionPractice.liveSealed.batches,1);
});
test('the day its loops close it asks to go: yes and it stays kin, no and it goes anyway; the word takes its time',()=>{
 const f=town(0,10,20),{g}=f,c=found(g,0,'mars',20,{...COLONY.load,food:400},4);Object.assign(c,{air:500,water:500,nitrogen:200,parts:60,panels:40,homes:4});c.loops={air:.97,water:.97,soil:.97};live(g,c);assert.equal(c.free,'asked');const m=c.mail.find(m=>m.ask);assert.ok(m.at>=g.state.time+worldOf(g.state.seed,'mars').word-1);
 g.state.realm??={version:1,nextId:1,reports:[],regions:[],policies:[],orders:[],ledgers:[]};const port=f.add('spaceport'),list=choicesFor(g,port);assert.ok(list.some(x=>/stay kin/.test(x.label)));assert.equal(answerEraChoice(g,`era:world:0:yes-${c.id}`).ok,true);assert.equal(c.free,'kin');
 assert.ok(daily(c).air>=-1&&!runsOut(c).what||runsOut(c).looks>50,JSON.stringify(runsOut(c)));const d=found(g,1,'moon',14,{...COLONY.load},4);d.free='asked';assert.ok(answerFreedom(g,d,false));assert.equal(d.free,'broke');assert.equal(answerFreedom(g,d,true),false);assert.ok(worldsPrestige(g,0)>worldsPrestige(g,1));assert.ok(civicPrestige(g,0).total>=20);
});
test('metal asked of a town there comes home and costs its goodwill',()=>{
 const f=town(1,10,20),{g,t}=f,c=found(g,1,'moon',20,{...COLONY.load,food:900},4);Object.assign(c,{air:900,water:900,nitrogen:300,parts:90,panels:40,homes:4,asked:1});const mood=c.mood;years(g,c,.5);assert.ok(c.mood<mood);t.items.silver=0;const end=g.state.time+1;run(g,3,()=>g.state.time>end);g.state.time+=910;run(g,3,()=>g.state.future.voyages.some(v=>v.home));g.state.future.voyages.find(v=>v.home).arrives=g.state.time;run(g,3,()=>t.items.silver>0);
});
test('a rival with a ship ready goes by itself, and helps its people when they run short; Auto helps and never sends people away unasked',()=>{
 const f=town(1,10,40),{g,t}=f;f.power();f.add('spaceport');pack(t);g.state.time+=1;assert.equal(planWorlds(g,1),true);assert.equal(futureState(g.state).voyages.length,1);const v=g.state.future.voyages[0];g.state.future.voyages=[];const c=found(g,1,v.world,8,{food:10},0);assert.equal(supplyIssue(g,1,c),null);assert.equal(planWorlds(g,1),true);assert.equal(g.state.future.voyages[0].colony,c.id);assert.equal(supply(g,1,c),null,'one ship at a time');
 const p=town(0,10,40);p.power();p.add('spaceport');pack(p.t);p.g.state.time+=1;assert.equal(planWorlds(p.g,0),false);
});
