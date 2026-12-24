import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewStrategy} from '../src/game/strategy/brain.ts';
import {measure} from '../src/game/mind/runtime.ts';
import {dispatchRivalBarter} from '../src/game/rivalTrade.ts';
import {fixture,goods,offer} from './helpers/deals-fixture.mjs';
import {encodeGame,decodeGame,validateGameSnapshotForWrite} from '../src/game/persistence.ts';
import {visitorAI,visitorPrice,acceptVisitorTrade} from '../src/game/visitors.ts';
import {facts,answer,weigh,propose,issue,returnedCounter,proposeFromReport} from '../src/game/deals/index.ts';

function travel(g,u,until){
 for(let i=0;i<1300&&u.visit&&u.visit.phase!==until;i++){g.state.time+=.1;g.navBudget=10;visitorAI(g,u,.1);}
 assert.equal(u.visit?.phase,until,u.workReason);
}
test('a ruler compares two futures without changing play or reading private terms from a distant hall',()=>{
 const g=fixture(),d=offer(0,1),before=structuredClone(g.state);
 const f=facts(g,0,1),w=weigh(g,1,d);
 assert.ok(w.withDeal>w.withoutDeal,JSON.stringify(w));
 assert.deepEqual(weigh(g,1,d),w);
 assert.equal(answer(g,1,d).kind,'yes');
 assert.equal(answer(g,2,d).kind,'no');
 assert.deepEqual(g.state,before);
 g.tribe(1).wood=0;
 assert.deepEqual(facts(g,0,1),f);
 assert.equal(issue(g,d),null);
 assert.equal(answer(g,1,d).kind,'no');
});
test('a named counter is affordable and improves the very same forecast',()=>{
 const g=fixture(1,2),d=offer(1,2,32,15);g.tribe(2).wood=11;
 assert.equal(answer(g,2,d).kind,'no','no smaller exchange improves this outlook');
 g.tribe(2).food=90;
 const a=answer(g,2,d);
 assert.equal(a.kind,'counter',JSON.stringify(a));
 assert.ok(a.counter.get[0].amount<=11);
 assert.equal(answer(g,2,a.counter).kind,'yes');
 assert.deepEqual(d,offer(1,2,32,15));
});
test('unsupported clauses and incomplete or invalid amounts cannot launch a visit',()=>{
 const g=fixture(),d=offer(0,1);
 for(const term of [{kind:'passage'},{kind:'tribute'},{...goods('food',24),yearly:true},goods('food',.5),goods('food',-1),goods('food',Infinity),goods('wood',8),goods('bogus',12)]){
  const invalid={...d,give:[term]};assert.ok(issue(g,invalid));assert.equal(propose(g,invalid).ok,false);
 }
 assert.equal(g.state.units.some(u=>u.visit),false);
});
for(const [from,to] of [[0,1],[1,0],[1,2]])test('paid visit '+from+' to '+to+' saves both ways and news reaches only the returning carrier’s home',()=>{
 let g=fixture(from,to);const d=offer(from,to),r=propose(g,d);assert.ok(r.ok,r.reason);
 const find=()=>g.state.units.find(u=>u.id===r.id);
 let u=find();
 if(u.visit.loading){
  const unpaid=encodeGame(g);validateGameSnapshotForWrite(unpaid);
  assert.equal(g.tribe(from).food,1100);assert.equal(u.carry,0);
  g=decodeGame(unpaid);u=find();
  for(let i=0;i<300&&u.visit?.loading;i++){g.state.time+=.1;g.navBudget=10;visitorAI(g,u,.1);}
 }
 assert.equal(u.carry,32,u.workReason);assert.equal(g.tribe(to).food,5);
 const raw=encodeGame(g);validateGameSnapshotForWrite(raw);
 for(const change of [{getAmt:NaN},{giveAmt:26},{get:'food'},{unknown:true}]){
  const bad=structuredClone(raw);Object.assign(bad.state.units.find(p=>p.id===r.id).visit.quote,change);
  assert.throws(()=>decodeGame(bad));
 }
 g=decodeGame(raw);u=find();g.vision.fill(2);
 travel(g,u,to===0?'waiting':'return');
 if(to===0){
  assert.equal(visitorPrice(g,u,'stone'),null);assert.equal(visitorPrice(g,u,'wood'),6);
  assert.equal(g.tribe(0).wood,160);
  assert.equal(acceptVisitorTrade(g,u.id,'wood').accepted,true);
  assert.equal(acceptVisitorTrade(g,u.id,'wood').accepted,false);
 }
 assert.equal(u.carry,6);assert.equal(u.carryType,'wood');assert.equal(g.tribe(to).food,37);
 assert.equal(g.tribe(from).wood,0);assert.equal(g.tribe(to).wood,154);
 assert.equal(facts(g,from,to).remembers.length,0);
 const returning=encodeGame(g);validateGameSnapshotForWrite(returning);g=decodeGame(returning);u=find();travel(g,u,undefined);
 assert.equal(g.tribe(from).food,1068);assert.equal(g.tribe(from).wood,6);
 assert.match(facts(g,from,to).remembers.join(' '),/trade/i);
 assert.equal(facts(g,3,to).remembers.length,0);
 assert.doesNotThrow(()=>decodeGame(encodeGame(g)));
});

test('unknown halls and personal orders are respected and no unavailable cargo is taken',()=>{
 const g=fixture(),d=offer(0,1),sites=g.state.observedSettlements;g.state.observedSettlements=[];
 assert.match(issue(g,d),/hall/);assert.equal(propose(g,d).ok,false);g.state.observedSettlements=sites;
 for(const u of g.state.units)if(u.team===0)u.stationOnArrival=true;
 assert.equal(propose(g,d).ok,false);assert.equal(g.tribe(0).food,1100);
 for(const u of g.state.units)if(u.team===0)u.stationOnArrival=false;
 const r=propose(g,d);assert.ok(r.ok);const u=g.state.units.find(p=>p.id===r.id);
 assert.ok(u.visit.loading);
 g.tribe(0).food=30;travel(g,u,undefined);
 assert.equal(g.tribe(0).food,30);assert.equal(g.tribe(1).food,5);
});
test('a shortfall at the far hall brings back the exact load and a dated refusal',()=>{
 const g=fixture(1,2),d=offer(1,2);g.tribe(2).wood=0;
 const r=propose(g,d);assert.ok(r.ok,r.reason);
 const u=g.state.units.find(p=>p.id===r.id);
 travel(g,u,'return');assert.equal(u.carry,32);assert.equal(g.tribe(2).food,5);
 assert.deepEqual(facts(g,1,2).remembers,[]);travel(g,u,undefined);
 assert.equal(g.tribe(1).food,1100);assert.match(facts(g,1,2).remembers.join(' '),/turned down/);
 assert.equal(facts(g,0,2).wants,'Unknown');
 g.state.time+=1900;assert.equal(facts(g,1,2).wants,'Unknown');
});

test('counter comes home on the same trader with the original payment unspent',()=>{
 const g=fixture(1,2);g.tribe(2).food=200;g.tribe(2).wood=11;
 const d=offer(1,2,32,15),r=propose(g,d);assert.ok(r.ok,r.reason);
 const u=g.state.units.find(p=>p.id===r.id);
 travel(g,u,'return');assert.equal(u.carry,32);assert.equal(g.tribe(2).food,200);
 assert.equal(returnedCounter(g,1,2),undefined);
 const raw=encodeGame(g);validateGameSnapshotForWrite(raw);
 const copy=decodeGame(raw);travel(copy,copy.state.units.find(p=>p.id===r.id),undefined);
 const counter=returnedCounter(copy,1,2);
 assert.ok(counter);assert.ok(counter.get[0].amount<=11);assert.equal(counter.give[0].amount,32);
 assert.equal(copy.tribe(1).food,1100);assert.equal(copy.tribe(2).wood,11);
 assert.equal(returnedCounter(copy,0,2),undefined);
 validateGameSnapshotForWrite(encodeGame(copy));
});
test('a partial load cannot fulfil an offer or strand the next save',()=>{
 const g=fixture(0,1);g.tribe(0).wood=50;
 const r=propose(g,{from:0,to:1,give:[goods('wood',20)],get:[goods('food',5)]});
 assert.ok(r.ok,r.reason);
 const u=g.state.units.find(p=>p.id===r.id);
 for(let i=0;i<300&&u.visit?.loading;i++){g.state.time+=.1;g.navBudget=10;visitorAI(g,u,.1);}
 assert.equal(u.carry,20);u.carry=15;
 const raw=encodeGame(g);validateGameSnapshotForWrite(raw);
 const copy=decodeGame(raw),actor=copy.state.units.find(p=>p.id===r.id);
 assert.equal(actor.visit,undefined);assert.equal(actor.carry,15);assert.equal(copy.tribe(0).wood,30);
});

for(const to of [0,2])test('a ruler can initiate a visit to '+to+' from a real returned report only',()=>{
 const g=fixture(1,to);
 assert.equal(proposeFromReport(g,1,to).ok,false);
 const first=propose(g,offer(1,to));assert.ok(first.ok,first.reason);
 const u=g.state.units.find(p=>p.id===first.id);
 travel(g,u,to===0?'waiting':'return');
 if(!to)assert.ok(acceptVisitorTrade(g,u.id,'wood').accepted);
 assert.equal(proposeFromReport(g,1,to).ok,false);
 travel(g,u,undefined);
 const report=g.state.tradeIntel.reports.find(x=>x.observer===1&&x.partner===to);
 assert.ok(report);
 // The far village has changed since the report. Only its visitor can find out.
 g.tribe(to).wood=0;
 reviewStrategy(g,1,measure(g,1));
 assert.equal(dispatchRivalBarter(g,1),true,JSON.stringify(report.goods));
 const actor=g.state.units.find(p=>p.visit?.quote);
 assert.ok(actor);assert.equal(actor.visit.team??0,to);
 assert.equal(actor.visit.quote.get,'wood');assert.equal(actor.visit.quote.give,'food');
 assert.equal(proposeFromReport(g,1,to).ok,false);
});
