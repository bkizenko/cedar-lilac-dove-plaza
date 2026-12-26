// How bound a town feels: seven causes, each measured, each with plain words and something to do about it; their sum is the shown share.
import test from 'node:test';import assert from 'node:assert/strict';
import {computeTerms,evaluateHall,hearing,independenceReady,TERM_DEFS,BOND} from '../src/game/settlements/terms.ts';
import {TERM_IDS,TERM_RANGE} from '../src/game/settlements/schema.ts';
import {baseView,worstView,bestView,randomView,rng} from './settlements-fixture.mjs';
const ctx={load:1,capacity:3},val=(o,id,c=ctx)=>computeTerms(baseView(o),c).find(t=>t.id===id).value,feel=(o,c=ctx)=>evaluateHall(baseView(o),c).allegiance;

test('every cause in a fixed order, inside its range, with a cause line and a lever, over random towns',()=>{
 const r=rng(7);for(let i=0;i<400;i++){const terms=computeTerms(randomView(r),{load:Math.floor(r()*9),capacity:2+Math.floor(r()*4)});
  assert.deepEqual(terms.map(t=>t.id),[...TERM_IDS]);
  for(const t of terms){assert.ok(Number.isFinite(t.value)&&t.value>=TERM_RANGE[0]&&t.value<=TERM_RANGE[1],`${t.id} ${t.value}`);assert.ok(t.cause.length>3,t.id);assert.equal(t.lever,TERM_DEFS[t.id].lever);assert.equal(t.kind,t.value<0?'pull':'hold');}}
});
test('the causes add up to the share that is shown, held between 0 and 100',()=>{
 const r=rng(11);let inside=0;for(let i=0;i<300;i++){const ev=evaluateHall(randomView(r),{load:3,capacity:3});if(!ev.tracked)continue;const sum=Math.round(ev.terms.reduce((t,x)=>t+x.value,0)*10)/10;
  assert.equal(ev.sum,sum);assert.equal(ev.allegiance,Math.round(Math.max(0,Math.min(100,sum))*10)/10);if(sum>=0&&sum<=100)inside++;assert.ok(Math.abs(ev.pressure-(1-ev.allegiance/100))<1e-12);}
 assert.ok(inside>20);
});
test('extremes: a far, old, squeezed and wronged town has nothing to stay for; a near one that is fed and defended has everything',()=>{
 assert.equal(evaluateHall(worstView(),{load:20,capacity:2}).allegiance,0);assert.equal(evaluateHall(bestView(),{load:0,capacity:5}).allegiance,100);
 for(const t of computeTerms(worstView(),{load:20,capacity:2}))if(['dues','wrongs','governor','freedom'].includes(t.id))assert.ok(t.value<0,t.id);
});
test('a new town is loyal however far away it lies; years far from the capital make it a people of its own; years near it do not',()=>{
 assert.ok(feel({years:0,walk:600})>=95);assert.ok(feel({years:20,walk:600})<45);assert.ok(feel({years:20,walk:20})>75);
 assert.ok(feel({years:10,walk:600})<feel({years:10,walk:300})&&feel({years:10,walk:300})<feel({years:10,walk:60}));
});
test('what is given and what is taken both count, by how much of the town\'s living it is',()=>{
 assert.equal(val({fed:0},'bread'),0);assert.ok(val({fed:1},'bread')>val({fed:.3},'bread')&&val({fed:.3},'bread')>0);
 assert.equal(val({given:0},'dues'),0);assert.ok(val({given:1},'dues')<val({given:.2},'dues')&&val({given:.2},'dues')<0);
});
test('danger binds only where help can come',()=>{
 assert.equal(val({threat:0,help:1},'shield'),0);assert.equal(val({threat:1,help:0},'shield'),0);assert.ok(val({threat:.8,help:.8},'shield')>25);
});
test('strangers become one people with the years; a town taken in war starts with none of it',()=>{
 assert.equal(val({own:0,years:0},'kin'),0);assert.ok(val({own:0,years:12,walk:20},'kin')>55);assert.ok(val({own:0,years:12},'kin')<val({own:1,years:12},'kin'));
});
test('a governor holds a town, a grasping one loses it; a town that rules itself minds the distance less',()=>{
 assert.ok(val({governor:{quality:1,ambition:0}},'governor')>0);assert.ok(val({alone:1,governor:{quality:1,ambition:100}},'governor')<-20);
 const far={walk:600,years:12,alone:1};assert.ok(Math.abs(val({...far,charter:'town'},'freedom'))<Math.abs(val({...far,charter:'colony'},'freedom'))/2);assert.ok(val({alone:0,walk:900,years:50},'freedom')>=0);
});
test('more towns than the ruler can hear are all heard less',()=>{
 assert.equal(hearing(0,{load:2,capacity:2}),1);assert.equal(hearing(BOND.hearing,{load:1,capacity:2}),.5);assert.ok(hearing(100,{load:6,capacity:3})<hearing(100,{load:3,capacity:3}));
});
test('a town goes only when that has lasted, and only if it could live by itself',()=>{
 const v=baseView({residents:8,alone:.6});assert.equal(independenceReady(v,10),false);assert.equal(independenceReady(v,400),true);assert.equal(independenceReady({...v,alone:.2},400),false);assert.equal(independenceReady({...v,residents:3},400),false);
});
test('the same town gives the same answer; the view is not changed',()=>{const v=randomView(rng(5)),copy=JSON.stringify(v);assert.deepEqual(computeTerms(v,ctx),computeTerms(v,ctx));assert.equal(JSON.stringify(v),copy);});
