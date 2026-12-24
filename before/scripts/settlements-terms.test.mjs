// S1: every Allegiance term stays inside its range, names a cause and a lever, and the terms sum to the reported Allegiance.
import test from 'node:test';import assert from 'node:assert/strict';
import {computeTerms,evaluateHall,TERM_DEFS,TERM_RULES,ALLEGIANCE_BASE,frontierCloseness} from '../src/game/settlements/terms.ts';
import {TERM_IDS,TERM_RANGES} from '../src/game/settlements/schema.ts';
import {baseView,worstView,bestView,randomView,rng} from './settlements-fixture.mjs';
const ctx={load:1,capacity:3};

test('21 terms in a fixed order, each with a range, a lever and a cause line, over random halls',()=>{
 assert.equal(TERM_IDS.length,21);const r=rng(7);
 for(let i=0;i<400;i++){
  const v=randomView(r),terms=computeTerms(v,{load:Math.floor(r()*9),capacity:2+Math.floor(r()*4)});
  assert.deepEqual(terms.map(t=>t.id),[...TERM_IDS]);
  for(const t of terms){const [lo,hi]=TERM_RANGES[t.id];
   assert.ok(t.value>=lo&&t.value<=hi,`${t.id} ${t.value} outside ${lo}..${hi}`);assert.equal(t.min,lo);assert.equal(t.max,hi);
   assert.ok(t.lever&&t.lever===TERM_DEFS[t.id].lever,t.id);assert.ok(t.cause.length>3,t.id);assert.ok(Number.isFinite(t.value));
   assert.equal(t.kind,TERM_DEFS[t.id].kind);}
 }
});

test('the sum of the terms plus the base 60 is the reported Allegiance, clamped',()=>{
 const r=rng(11);let inside=0;
 for(let i=0;i<300;i++){
  const ev=evaluateHall(randomView(r),{load:3,capacity:3});if(!ev.tracked)continue;
  const sum=Math.round(ev.terms.reduce((t,x)=>t+x.value,0)*10)/10;
  assert.equal(ev.sum,sum);const raw=ALLEGIANCE_BASE+sum;assert.equal(ev.allegiance,Math.round(Math.max(0,Math.min(100,raw))*10)/10);
  if(raw>=0&&raw<=100){inside++;assert.ok(Math.abs(ev.allegiance-raw)<1e-9);}
  assert.ok(Math.abs(ev.pressure-(1-ev.allegiance/100))<1e-12);
 }
 assert.ok(inside>20);
});

test('extremes: the worst hall hits every pull floor and no hold; the best hits every hold ceiling',()=>{
 const w=computeTerms(worstView(),{load:20,capacity:2}),b=computeTerms(bestView(),{load:0,capacity:5});
 for(const t of w){if(t.id==='frontier'){assert.equal(t.value,-6);continue;}
  if(TERM_RANGES[t.id][1]<=0)assert.equal(t.value,TERM_RANGES[t.id][0],`worst ${t.id}`);else assert.equal(t.value,t.id==='charter'?0:0,`worst hold ${t.id}`);}
 for(const t of b){if(TERM_RANGES[t.id][0]===0)assert.equal(t.value,TERM_RANGES[t.id][1],`best ${t.id}`);}
 assert.equal(evaluateHall(worstView(),{load:20,capacity:2}).allegiance,0);
});

test('a plain hall: near, quiet, unprotected sits at the base 60 minus nothing but its own legitimacy hold',()=>{
 const ev=evaluateHall(baseView({legitimacy:50}),ctx);assert.equal(ev.allegiance,66);
 assert.deepEqual(ev.top.map(t=>t.id),['legitimacy']);
});

test('levy follows 0,-4,-10,-18 and distance runs 0 to -20 across near..far metres',()=>{
 const lv=n=>computeTerms(baseView({levy:n}),ctx).find(t=>t.id==='levy').value;
 assert.deepEqual([0,1,2,3].map(lv),TERM_RULES.levyPull);
 const d=m=>computeTerms(baseView({routeMetres:m}),ctx).find(t=>t.id==='distance').value;
 assert.equal(d(100),0);assert.equal(d(120),0);assert.equal(d(600),-20);assert.equal(d(5000),-20);assert.ok(d(360)<-9.9&&d(360)>-10.1);
});

test('fading holds fade: aid, leader came, old quarrel',()=>{
 const t=(o,id)=>computeTerms(baseView(o),ctx).find(x=>x.id===id).value;
 assert.equal(t({aidAge:0,aidGoods:60},'aid'),10);assert.ok(t({aidAge:450,aidGoods:60},'aid')<6&&t({aidAge:450,aidGoods:60},'aid')>4);assert.equal(t({aidAge:900,aidGoods:60},'aid'),0);
 assert.equal(t({leaderAge:0},'leaderCame'),6);assert.equal(t({leaderAge:900},'leaderCame'),0);
 assert.equal(t({coercedAge:0},'oldQuarrel'),-10);assert.equal(t({coercedAge:3600},'oldQuarrel'),0);
});

test('Frontier pressure: a backed claim beside a rival holds, a bare one drifts, no rival is zero',()=>{
 const f=(m,c)=>computeTerms(baseView({frontier:{rivalMeters:m,claimStrength:c}}),ctx).find(x=>x.id==='frontier');
 assert.equal(f(null,1).value,0);assert.equal(f(400,0).value,0);
 assert.equal(f(60,1).value,6);assert.equal(f(60,0).value,-6);assert.equal(f(60,.5).value,0);
 assert.ok(f(120,1).value>0&&f(120,1).value<6);assert.ok(f(120,0).value<0);
 assert.equal(frontierCloseness(180),0);assert.equal(frontierCloseness(60),1);assert.match(f(100,0).cause,/thin/);assert.match(f(100,1).cause,/backed/);
 assert.match(TERM_DEFS.frontier.lever,/guards/);
 // Common threat is a separate hold, not the same number.
 const both=computeTerms(baseView({hostileNear:1,frontier:{rivalMeters:60,claimStrength:1}}),ctx);
 assert.equal(both.find(x=>x.id==='commonThreat').value,8);assert.equal(both.find(x=>x.id==='frontier').value,6);
});

test('pure and deterministic: the same view gives the same rows; the view is not mutated',()=>{
 const v=randomView(rng(5)),copy=JSON.stringify(v);
 assert.deepEqual(computeTerms(v,ctx),computeTerms(v,ctx));assert.equal(JSON.stringify(v),copy);
});
