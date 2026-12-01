// L2: with the feature off leaderDialogue output carries no speech or blocked field (scripts/leader-dialogue.test.mjs pins the strings);
// with it on, a fully understood society gives the same reply and choices plus speech only.
import test from 'node:test';import assert from 'node:assert/strict';
import {leaderDialogue,leaderScreenView} from '../src/game/leaderDialogue.ts';
import {speechLineWrap} from '../src/game/languages/index.ts';
import {world,meeting} from './languages-fixture.mjs';
const TOPICS=['welcome','needs','trade','relations','treaties'];
const views=(g,p,s)=>TOPICS.map(t=>leaderDialogue(g,p.id,s.id,t));

test('feature off: no speech, no blocked, and the wrap hook is absent',()=>{
 const g=world(false);const {player,speaker}=meeting(g,1);
 for(const v of views(g,player,speaker)){assert.equal('speech' in v,false);for(const c of v.choices)assert.equal('blocked' in c,false);}
 assert.equal(speechLineWrap(g,1),undefined);
 const input={name:'Asha',society:'the Krau',mood:'neutral',manner:'warm',culture:'river',actions:[{id:'greet',available:true}],seed:3};
 assert.deepEqual(leaderScreenView(input),leaderScreenView({...input}));
});
test('feature on with the same tongue: identical replies and choices, plus speech whose subtitle is the English line',()=>{
 const off=world(false),on=world();const a=meeting(off,1),b=meeting(on,1);
 on.state.languages.byTeam['1']=on.state.languages.byTeam['0'];
 const A=views(off,a.player,a.speaker),B=views(on,b.player,b.speaker);
 for(let i=0;i<A.length;i++){const {speech,...rest}=B[i];assert.deepEqual(rest,A[i]);if(A[i].reply){assert.ok(speech);assert.equal(speech.subtitle.map(w=>w.text).join(' '),A[i].reply.split(/\s+/).filter(Boolean).join(' '));assert.equal(speech.tier,'fluent');}}
});
