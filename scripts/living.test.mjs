import test from 'node:test';import assert from 'node:assert/strict';
import {town} from './helpers/future.mjs';
import {SECTORS,LIVING,edge,hoursNow,knownFor,livingOf} from '../src/game/eras/society/living.ts';
import {eraCards,reviewEras} from '../src/game/eras/shared/core.ts';
import {lootAt} from '../src/game/nightRaid.ts';import {invasionModifiers} from '../src/game/invasionModifiers.ts';
import {eraPace} from '../src/game/ages/serving.ts';import {tradeSpread} from '../src/game/tradeNeeds.ts';import {ownWork} from '../src/game/commerce/worth.ts';
import {gameSnapshot,validateGameSave} from '../src/game/persistence.ts';import {yearSecondsOf} from '../src/game/calendarPacing.ts';
const real=f=>{f.g.state.worldOptions={...f.g.state.worldOptions,flowFieldVersion:1};return f;};
const years=(g,team,n,set)=>{const s=yearSecondsOf(g.state)*n;for(let t=0;t<s;t+=20){g.state.time+=20;set?.();reviewEras(g,team,20);}};
const work=(f,jobs)=>()=>f.people.forEach((u,i)=>{u.job=jobs[i%jobs.length];u.order='gather';});
for(const team of[0,1])test(`people ${team}: diggers become good diggers, farmers good farmers, and both forget`,()=>{
 const f=real(town(team,4,20)),{g}=f;years(g,team,6,work(f,['iron','stone','food','wood']));assert.equal(knownFor(g,team),'mines');const e=edge(g,team,'mines');assert.ok(e>.15&&e<=LIVING.best.mines);assert.equal(edge(g,team,'fields'),0);
 const l=livingOf(g,team);assert.ok(Math.abs(SECTORS.reduce((n,s)=>n+l[s],0)-1)<1e-6);validateGameSave(gameSnapshot(g));
 years(g,team,9,work(f,['food']));assert.equal(knownFor(g,team),'fields');assert.equal(edge(g,team,'mines'),0);
});
test('workshops: their share quickens every workshop; lenders and carriers lose less in a trade',()=>{
 const f=real(town(1,6,20)),{g}=f;f.other(2,f.hall.x+200,f.hall.z,12,6);f.meet(1,2);const was=tradeSpread(g,1,2),pace=eraPace(g,1);
 years(g,1,.1,work(f,['food']));Object.assign(livingOf(g,1),{fields:.1,mines:.1,shops:.5,trade:.3});assert.ok(eraPace(g,1)>pace*1.2);assert.ok(tradeSpread(g,1,2)<=was);assert.ok(edge(g,1,'trade')>.08);
});
test('the market says what we live from and what our neighbours are known for; old worlds are left alone',()=>{
 const f=real(town(0,4,20)),{g,hall}=f;f.other(1,f.hall.x+200,f.hall.z,12,4);f.meet(0,1);years(g,0,6,work(f,['food']));reviewEras(g,1,20);Object.assign(livingOf(g,1)??(g.tribe(1).ways??={}, {}),{fields:.2,mines:.7,shops:.1,trade:0});
 const c=eraCards(g,hall).find(c=>c.title==='What we live from');assert.ok(c);assert.match(c.lines[1],/our fields/);if(livingOf(g,1))assert.ok(c.lines.some(l=>/live from their mines/.test(l)),c.lines.join('|'));
 const o=town(0,4,20);years(o.g,0,2,work(o,['wood']));assert.equal(livingOf(o.g,0),null);assert.equal(hoursNow(o.g,0).mines,o.people.length);
});
test('a crop that will never grow here is dearer to us than one that does',()=>{const {g}=town(1,8,20);assert.ok(ownWork(g,1,'tea')>8*20);});
test('those who live by taking carry more home and are struck sooner',()=>{
 const f=real(town(1,3,20)),{g}=f,o=f.other(2,f.hall.x+90,f.hall.z,8,3);years(g,1,3,()=>f.people.forEach((u,i)=>{u.job=i%2?'food':null;if(!(i%2))u.townGoal='raid';}));assert.equal(knownFor(g,1),'raids');validateGameSave(gameSnapshot(g));
 g.tribe(2).wood=500;g.tribe(2).food=0;g.tribe(2).items={};const b=o.at('warehouse',8,0);b.build=1;b.hp=b.maxHp;const l=lootAt(g,f.people[0],b),w=livingOf(g,1);const more=l.amount;w.raids=0;assert.ok(more>lootAt(g,f.people[0],b).amount,String(more));
 const bold=()=>invasionModifiers.reduce((n,m)=>n+m(g,2,1),0),calm=bold();w.raids=.4;assert.ok(bold()>calm);
});
