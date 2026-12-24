import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {nativeTradeFixture} from './diagnostics/player-trade-fixture.mjs';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {applyEngineCommand,isEngineDispatchCommand} from '../src/game/engineDispatch.ts';
import {playerTradeModel} from '../src/game/playerTrade.ts';
import {TRADE_INTEL_RULES} from '../src/game/tradeIntel.ts';
import {tradeAnswerBlocker} from '../src/game/tradeNeeds.ts';
import {choices,firstDraft,limit} from '../src/ui/tradeChoices.ts';
import {NeedsTradeSheet} from '../src/ui/NeedsTradeControls.tsx';

const draw=(model,inboxOnly=false)=>renderToStaticMarkup(React.createElement(NeedsTradeSheet,{
 model,inboxOnly,busy:false,run:()=>assert.fail('render must be read-only')
})).replace(/<!--.*?-->/g,'');
const good=(kind,held,worth)=>({kind,label:kind,lot:1,maxOffer:36,held,offerWorth:worth,askWorth:worth});
const food=good('food',20,2),wood=good('wood',16,1),stone=good('stone',13,1);
const model={kind:'needs-trade',team:1,partnerKnown:true,partners:[{id:1,name:'Village'}],goods:[food,wood,stone],offers:[]};

test('two tile grids, affordable lots, no typing or extra orders',()=>{
 const before=JSON.stringify(model),html=draw(model);
 assert.match(html,/You give/);assert.match(html,/They give/);assert.match(html,/>Offer</);
 assert.match(html,/20 held/);assert.match(html,/Unknown/);
 assert.doesNotMatch(html,/<select|<input|<details|Strike coins|caravan/i);
 assert.equal(JSON.stringify(model),before);
 assert.equal(limit({...food,promised:12}),8);
 assert.equal(limit({...food,held:200,maxOffer:400}),36);
 const q=choices({...food,lot:8},{...wood,lot:4,maxOffer:24});
 assert.equal(q.min,8);assert.deepEqual(q.lots.at(-1),{amount:12,take:24});
 assert.deepEqual(firstDraft([food,wood,stone]),{give:'food',get:'wood',amount:1});
 assert.deepEqual(choices({...food,promised:20},wood).lots,[]);
});

test('one payable invitation, no dead history, and a shortage replaces Accept with a counter',()=>{
 const o={id:8,from:1,to:0,partner:1,partnerName:'Birch',give:{kind:'food',amount:8},get:{kind:'wood',amount:16},phase:'proposed',canAnswer:true};
 const dead={...o,id:5,partnerName:'Closed',phase:'declined',canAnswer:false};
 assert.equal(draw({...model,offers:[dead]},true),'');
 const html=draw({...model,offers:[dead,o,{...o,id:9,partnerName:'Next village'}]},true);
 assert.match(html,/16 Timber/);assert.match(html,/8 Food/);assert.match(html,/>Accept</);assert.match(html,/>No thanks</);
 assert.doesNotMatch(html,/Closed|Next village/);
 const short=draw({...model,offers:[{...o,answerIssue:'Need 14 more timber'}]},true);
 assert.match(short,/Need 14 more timber/);assert.match(short,/Suggest something else/);assert.doesNotMatch(short,/>Accept</);
});

test('only current observations and reports reach the tiles, never private stocks',()=>{
 const {save,team}=nativeTradeFixture('outgoing'),g=decodeGame(save);
 const item=()=>playerTradeModel(g,team).goods.find(v=>v.kind==='wood');
 assert.equal(item().seen,undefined);assert.equal(item().report,undefined);
 g.state.tradeReports=[{team,time:g.state.time,observation:{stocks:{wood:'plentiful',food:'scarce'}}}];
 g.state.tradeNeeds={offers:[],observations:[{viewer:0,partner:team,observedAt:g.state.time,stock:{wood:46}}]};
 const before=JSON.stringify(g.state);assert.equal(item().seen,46);assert.equal(item().report,'plenty');
 assert.equal(JSON.stringify(g.state),before);
 g.tribe(team).wood=123456;
 assert.equal(item().seen,46);
 g.state.time+=TRADE_INTEL_RULES.freshSeconds+1;
 assert.equal(item().seen,undefined);assert.equal(item().report,undefined);
});

test('failed or stale counter leaves the original open, successful counter replaces it once without spending',()=>{
 const {save,team,offerId}=nativeTradeFixture('incoming'),g=decodeGame(save);
 g.tribe(0).wood=2;
 const old=g.state.tradeNeeds.offers.find(o=>o.id===offerId);
 assert.match(playerTradeModel(g,team).offers[0].answerIssue,/14 more timber/);
 const cmd={kind:'propose-needs-trade',team,give:'food',get:'stone',amount:30,counterTo:offerId};
 assert.ok(isEngineDispatchCommand(cmd));
 for(const bad of [{counterTo:0},{expectedReturn:-1}])assert.equal(isEngineDispatchCommand({...cmd,...bad}),false);
 for(const bad of [{counterTo:offerId+10},{expectedReturn:999},{amount:1}]){
  assert.equal(applyEngineCommand(g,{...cmd,...bad}).accepted,false);
  assert.equal(old.phase,'proposed');assert.equal(g.state.tradeNeeds.offers.length,1);
 }
 const held=g.tribe(0).food,r=applyEngineCommand(g,cmd);
 assert.equal(r.accepted,true,r.reason);assert.equal(old.phase,'declined');
 assert.equal(g.tribe(0).food,held);assert.equal(g.tribe(0).wood,2);
 assert.equal(applyEngineCommand(g,cmd).accepted,false);
 assert.equal(g.state.tradeNeeds.offers.length,2);
 assert.doesNotThrow(()=>decodeGame(encodeGame(g)));
});

test('an impossible trip is hidden and cannot be accepted from a stale card',()=>{
 const {save,team,offerId}=nativeTradeFixture('incoming'),g=decodeGame(save);
 assert.equal(tradeAnswerBlocker(g,offerId),'');
 for(const u of g.state.units)if(u.team===team)u.militia=true;
 assert.equal(tradeAnswerBlocker(g,offerId),'no-carriers');
 const m=playerTradeModel(g,team),html=draw(m,true);
 assert.ok(m.offers[0].unavailable);
 assert.match(html,/Try again later/);assert.doesNotMatch(html,/>Accept<|>No thanks</);
 assert.equal(applyEngineCommand(g,{kind:'answer-needs-trade',offerId,accept:true}).accepted,false);
 assert.equal(g.state.tradeNeeds.offers[0].phase,'proposed');
});

test('war blocks an incoming trade even when we are also short of payment',()=>{
 const {save,team,offerId}=nativeTradeFixture('incoming'),g=decodeGame(save);
 g.tribe(0).wood=2;
 g.isFoe=()=>true;
 const m=playerTradeModel(g,team),html=draw(m,true);
 assert.equal(tradeAnswerBlocker(g,offerId),'foe');
 assert.ok(m.offers[0].unavailable);
 assert.match(html,/Make peace/);
 assert.doesNotMatch(html,/Suggest something else|>Accept</);
 assert.equal(applyEngineCommand(g,{kind:'answer-needs-trade',offerId,accept:true}).accepted,false);
 assert.equal(g.state.tradeNeeds.offers[0].phase,'proposed');
});
