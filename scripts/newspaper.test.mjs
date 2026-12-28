import test from 'node:test';import assert from 'node:assert/strict';import {saved} from './helpers/age-buildings.mjs';
const {Game}=await import('../src/game/sim.ts');const {newWorldArgs,coreStartOptions,defaultStartOptions}=await import('../src/game/startOptions.ts');const {reviewEras,eraMood,eraCards,eraChoice,tell:say}=await import('../src/game/eras/shared/core.ts');const {waysOf}=await import('../src/game/eras/shared/state.ts');const {yearSecondsOf}=await import('../src/game/calendarPacing.ts');
const world=team=>{const g=new Game(5);g.reset(5,21,newWorldArgs(coreStartOptions({...defaultStartOptions(),startAge:6})).request);g.started=true;g.awaitingStart=false;g.banner=()=>{};
 const b=g.state.buildings.find(b=>b.team===team&&b.type==='printShop');assert.ok(b,'a town of the age of steam prints');
 g.tribe(team).items.paper=40;delete waysOf(g,team)?.press;const year=yearSecondsOf(g.state);return{g,b,year,look:(n=1)=>{for(let i=0;i<n;i++){g.state.time+=year/4;reviewEras(g,team,year/4);}}};};
const line=(g,team)=>eraMood(g,team).why.find(w=>/paper|news/i.test(w));
for(const team of [0,2])test(`people ${team}: the paper tells what happened, uses paper, and a paper of praise loses belief`,()=>{
 const {g,b,look}=world(team),tell=(g,t,s)=>{g.state.time++;say(g,t,s);};tell(g,team,'Three people died in a fire');look();const p=waysOf(g,team).press;assert.ok(p.issues===1);assert.equal(g.tribe(team).items.paper,39);
 p.rule='free';p.chosen=true;tell(g,team,'Two houses burnt down');tell(g,team,'A new bridge is open');look();assert.ok(eraCards(g,b).find(c=>c.title==='Newspaper').lines.includes('Two houses burnt down'));
 p.rule='ruler';tell(g,team,'Four people died of fever');look();assert.ok(!p.news.some(n=>/died/.test(n)));assert.equal(line(g,team),'The paper praises the ruler');
 look(14);assert.ok(p.doubt>.5);assert.equal(line(g,team),'Nobody believes the paper');p.rule='free';look(12);assert.ok(p.doubt<.2);
 g.tribe(team).items.paper=0;look();assert.equal(line(g,team),undefined);saved(g);
});
test('the player chooses on the printing shop',()=>{const {g,b,look}=world(0);look();assert.ok(eraChoice(g,0,b.id,'press:ruler').accepted);look();assert.equal(waysOf(g,0).press.rule,'ruler');});
