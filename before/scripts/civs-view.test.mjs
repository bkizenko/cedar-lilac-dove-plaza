// S4: pure view models for the Peoples panel: life-cycle lines, rumours, arrival offers and answers. Null/empty without state.civs.
import test from 'node:test';import assert from 'node:assert/strict';
import {seeded,world,rivals} from './civs-fixture.mjs';
import {civsView,civsBadge,civLines,rumourLines,arrivalOffers,answeredArrivals,TREND_LABEL} from '../src/game/civs/view.ts';
import {answerArrival} from '../src/game/civs/behaviour.ts';
import {landArrival} from '../src/game/civs/landing.ts';

let W;const mk=()=>W??=seeded(21,()=>world(2));

test('absent state.civs: nothing is returned',()=>{
 const g=seeded(5,()=>world(1,{civs:false,warm:5}));
 assert.equal(civsView(g),null);assert.equal(civsBadge(g),null);assert.deepEqual(civLines(g),[]);assert.deepEqual(rumourLines(g),[]);assert.deepEqual(arrivalOffers(g),[]);assert.deepEqual(answeredArrivals(g),[]);
});

test('life-cycle lines: label, vigour, trend, causes only for the failing, failing first',()=>{
 const g=mk(),s=g.state,[a,b]=rivals(g);
 s.civs.records=[{team:a,phase:'settled',vigour:.8,trend:0,causes:[],since:0,origin:'native'},{team:b,phase:'declining',vigour:.3,trend:-.4,causes:['no food','lost halls'],since:0,origin:'native',phaseSince:10}];
 const l=civLines(g);assert.equal(l[0].team,b);assert.equal(l[0].troubled,true);assert.match(l[0].line,/are declining: no food, lost halls/);assert.equal(l[0].trend,'slipping');assert.equal(l[0].vigour,30);
 assert.equal(l[1].label,'settled');assert.equal(l[1].troubled,false);assert.match(l[1].where.text,/m |here/);
 assert.equal(TREND_LABEL(.5),'gaining');assert.equal(TREND_LABEL(0),'steady');assert.equal(civsView(g).troubled,1);
});

test('rumours: direction and a vague landing time, never the exact one; trader or lookout source',()=>{
 const g=mk(),s=g.state;
 s.civs.rumours=[{id:90,at:s.time-10,side:'e',kind:'seaRaiders',lands:s.time+900},{id:91,at:s.time-10,side:'w',kind:'landSeekers',lands:s.time+100,heardFrom:rivals(g)[0]},{id:92,at:s.time+5,side:'n',kind:'exiles',lands:s.time+900}];
 const l=rumourLines(g);assert.equal(l.length,2,'a rumour not yet written is not shown');
 const sea=l.find(x=>x.id===90),land=l.find(x=>x.id===91);
 assert.equal(sea.direction,'from the east');assert.equal(sea.source,'lookout');assert.match(sea.soon,/within about 2 seasons/);assert.doesNotMatch(sea.soon,/\d{3}/);
 assert.equal(land.source,'trader');assert.equal(land.soon,'within a season');assert.equal(civsBadge(g).rumours,2);
});

test('arrival offers: options, disabled reasons, expiry; answering moves them to the answered list',()=>{
 const g=mk(),s=g.state;s.civs.rumours=[];
 const res=landArrival(g,{id:7,at:s.time-450,side:'e',kind:'seaRaiders',lands:s.time});assert.ok(res);
 g.tribe(0).food=0;g.tribe(0).wood=0;
 let o=arrivalOffers(g);assert.equal(o.length,1);assert.equal(o[0].team,res.team);assert.equal(o[0].kind,'seaRaiders');assert.equal(o[0].hostile,true);assert.ok(o[0].expiresIn>0);
 assert.deepEqual(o[0].options.map(x=>x.id),['fight','payOff','hire']);
 assert.equal(o[0].options.find(x=>x.id==='payOff').disabled,true);assert.match(o[0].options.find(x=>x.id==='payOff').reason,/You need \d+ food and \d+ wood/);assert.ok(!o[0].options.find(x=>x.id==='fight').disabled);
 assert.equal(civsBadge(g).pending,1);assert.ok(civLines(g).some(c=>c.team===res.team&&c.phase==='arriving'));
 const r=answerArrival(g,res.team,'fight');assert.equal(r.ok,true);
 assert.deepEqual(arrivalOffers(g),[]);const a=answeredArrivals(g);assert.equal(a[0].team,res.team);assert.equal(a[0].answer,'fight');assert.match(a[0].label,/Fight/);
 assert.equal(civsBadge(g).pending,0);
});

test('a lapsed offer shows no buttons and is recorded as unanswered',()=>{
 const g=mk(),s=g.state,rec=s.civs.records.find(r=>r.offer);
 const base=rec?.team;if(base===undefined)return;rec.offer.answer=undefined;s.time=rec.offer.until+5;
 assert.ok(!arrivalOffers(g).some(x=>x.team===base));rec.offer.answer='none';assert.match(answeredArrivals(g).find(x=>x.team===base).label,/no answer/);
});
