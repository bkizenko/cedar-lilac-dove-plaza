// L2: treaties are blocked below Conversant with a stated cause; trade works at Gestures; nothing is blocked when the feature is off.
import test from 'node:test';import assert from 'node:assert/strict';
import {leaderDialogue,chooseLeaderDialogue} from '../src/game/leaderDialogue.ts';
import {performContactAction} from '../src/game/encounters.ts';
import {gateLeaderActions,languageGate} from '../src/game/languages/index.ts';
import {resolveGate} from '../src/game/extensions.ts';
import {world,meeting,setUnderstanding} from './languages-fixture.mjs';

function offerPeace(g,speaker,term){const t=g.tribe(speaker.team);t.hostile=true;t.peaceOffer={from:speaker.team,term,expires:g.state.time+100};g.state.diplomaticMessages=[{version:1,id:999,team:speaker.team,kind:'peaceOffer',term,phase:'delivered',carrierId:speaker.id,createdAt:g.state.time,account:{}}];}
const acts=()=>['greet','talk','trade','gift','peace','tribute','ally','marry','leave'].map(id=>({id,available:true}));

test('tiers gate topics, peace terms and leader actions with the cause and remedy',()=>{
 const g=world();const {player,speaker}=meeting(g,1);setUnderstanding(g,1,.1);
 let v=leaderDialogue(g,player.id,speaker.id,'welcome');
 const by=id=>v.choices.find(c=>c.id===id);
 assert.match(by('topic:relations').blocked,/need Conversant \(you have Gestures/);assert.match(by('topic:needs').blocked,/need Trade-talk/);assert.equal(by('topic:trade').blocked,undefined);
 assert.match(by('topic:relations').blocked,/Bring someone who speaks their tongue/);
 const refused=chooseLeaderDialogue(g,player.id,speaker.id,'welcome','topic:relations');assert.equal(refused.accepted,false);assert.match(refused.reply,/You lack the words/);
 assert.match(leaderDialogue(g,player.id,speaker.id,'relations').reply,/You lack the words for asking how things stand/);
 // trade works at Gestures
 Object.assign(player,{carry:4,carryType:'wood'});Object.assign(speaker,{carry:4,carryType:'food',carryFood:'provisions'});
 v=leaderDialogue(g,player.id,speaker.id,'trade');const ex=v.choices.find(c=>c.kind==='exchange');assert.ok(ex&&!ex.blocked,v.reply);
 assert.equal(chooseLeaderDialogue(g,player.id,speaker.id,'trade',ex.id).accepted,true);
 // leader actions
 const a=gateLeaderActions(g,1,acts(),{x:0,z:0});const st=id=>a.find(x=>x.id===id);
 for(const id of ['greet','talk','trade','gift','leave'])assert.equal(st(id).available,true,id);
 for(const id of ['peace','tribute','ally','marry'])assert.equal(st(id).available,false,id);
 assert.match(st('ally').reason,/You lack the words for a pact: need Conversant/);
 setUnderstanding(g,1,.6);const b=gateLeaderActions(g,1,acts());assert.equal(b.find(x=>x.id==='ally').available,true);assert.match(b.find(x=>x.id==='marry').reason,/need Fluent/);
});
test('a white peace needs Trade-talk; tribute terms need Conversant',()=>{
 const g=world();const {player,speaker}=meeting(g,1);
 offerPeace(g,speaker,'whitePeace');setUnderstanding(g,1,.1);
 let offer=leaderDialogue(g,player.id,speaker.id,'treaties');assert.match(offer.reply,/need Trade-talk/);assert.equal(offer.choices.some(c=>c.kind==='peace'),false);
 setUnderstanding(g,1,.3);offer=leaderDialogue(g,player.id,speaker.id,'treaties');const c=offer.choices.find(x=>x.kind==='peace');assert.ok(c&&!c.blocked,offer.reply);
 offerPeace(g,speaker,'tribute');const t=leaderDialogue(g,player.id,speaker.id,'treaties').choices.find(x=>x.kind==='peace');
 if(t){assert.match(t.blocked,/need Conversant/);assert.equal(chooseLeaderDialogue(g,player.id,speaker.id,'treaties',t.id).accepted,false);assert.equal(g.tribe(1).hostile,true);}
 assert.match(gateLeaderActions(g,1,[{id:'accept-peace',available:true}],undefined,'tribute')[0].reason,/need Conversant/);
});
test('contact actions that need words are refused with the cause; force and barter are not',()=>{
 const g=world();const {player,speaker}=meeting(g,1);setUnderstanding(g,1,.1);
 assert.match(resolveGate(g,1,`contact:question@${speaker.id}`),/need Trade-talk/);assert.equal(resolveGate(g,1,`contact:attack@${speaker.id}`),undefined);
 const r=performContactAction(g,'question',speaker.id,player.id,'overview');assert.equal(r.accepted,false);assert.match(r.reason,/You lack the words for questions/);
 setUnderstanding(g,1,.3);assert.equal(resolveGate(g,1,`contact:question@${speaker.id}`),null);
});
test('nothing is blocked when the feature is off',()=>{
 const g=world(false);const {player,speaker}=meeting(g,1);
 for(const topic of ['welcome','needs','trade','relations','treaties'])for(const c of leaderDialogue(g,player.id,speaker.id,topic).choices)assert.equal('blocked' in c,false);
 const a=acts();assert.equal(gateLeaderActions(g,1,a),a);assert.ok(a.every(x=>x.available&&x.reason===undefined));
 assert.equal(languageGate(g,1,'leader:ally'),undefined);assert.equal(resolveGate(g,1,`contact:question@${speaker.id}`),undefined);
});
