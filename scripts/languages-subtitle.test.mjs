// L2: resolved words only ever increase as understanding rises; Fluent equals the English line; names always show; goods first.
import test from 'node:test';import assert from 'node:assert/strict';
import {renderSpeech,wordThreshold,speechFor,speechLineWrap,subtitleText,conceptOf} from '../src/game/languages/index.ts';
import {leaderScreenView,OPENING} from '../src/game/leaderDialogue.ts';
import {world,meeting,setUnderstanding} from './languages-fixture.mjs';

const LINES=[...Object.values(OPENING).flatMap(m=>Object.values(m).flat()).map(s=>s.replace(/\{name\}/g,'Asha').replace(/\{society\}/g,'the Krau')),'We want copper, five iron and food for peace.'];
test('subtitles are monotonic in understanding and equal the English line at Fluent',()=>{
 const g=world();meeting(g,1);setUnderstanding(g,1,0);const L=g.state.languages,theirs=L.langs.find(l=>l.id===L.byTeam['1']),own=L.langs.find(l=>l.id===L.byTeam['0']);
 for(const line of LINES){let prev=null;
  for(let u=0;u<=1.0001;u+=.05){const r=renderSpeech(g.state.seed,theirs,own,line,u,['Asha','the Krau']);
   if(prev)prev.forEach((w,i)=>{if(w.known)assert.equal(r.subtitle[i].known,true,`${line} @${u}`);});
   if(u>=.8)assert.equal(r.subtitle.map(w=>w.text).join(' '),line.split(/\s+/).join(' '));
   prev=r.subtitle;}
  assert.equal(renderSpeech(g.state.seed,theirs,own,line,.3).native,renderSpeech(g.state.seed,theirs,own,line,.3).native,'deterministic');
 }
 const r=renderSpeech(g.state.seed,theirs,own,'I am Asha of the Krau.',0,['Asha','the Krau']);
 assert.ok(r.subtitle.find(w=>w.text==='Asha').known);assert.ok(r.native.includes('Asha'));
 assert.ok(r.subtitle.some(w=>!w.known&&/·/.test(w.text)));
});
test('goods and number words resolve earlier on average',()=>{
 const goods=['food','copper','iron','wood','salt','five','two','many'],other=['peace','war','friend','come','listen','honour','winter','road'];
 let sg=0,so=0;for(let lang=0;lang<40;lang++){for(const c of goods)sg+=wordThreshold(21,lang,c);for(const c of other)so+=wordThreshold(21,lang,c);}
 assert.ok(sg<so*.7);assert.equal(conceptOf('Fires,'),'fire');
});
test('speech record and the leader-screen wrap carry native line, subtitle and tongue chip',()=>{
 const g=world();const {player}=meeting(g,1);setUnderstanding(g,1,.35);
 const sp=speechFor(g,1,'Show me your goods.',{at:{x:player.x,z:player.z}});
 assert.equal(sp.tier,'trade-talk');assert.ok(Math.abs(sp.understood-.35)<1e-9);assert.match(sp.chip,/You follow a little/);assert.ok(sp.why.length>=1);assert.notEqual(sp.native,'Show me your goods.');
 const w=speechLineWrap(g,1,{x:0,z:0});const input={name:'Asha',society:'the Krau',mood:'neutral',manner:'warm',culture:'river',actions:[{id:'greet',available:true}],seed:3};
 const plain=leaderScreenView(input).line,wrapped=leaderScreenView({...input,wrapLine:w.wrap}).line;
 assert.equal(wrapped,subtitleText(w.speech));assert.equal(w.speech.subtitle.length,plain.split(/\s+/).length);
 assert.equal(leaderScreenView({...input,last:{action:'gift',ok:true,text:'A carrier sets out.'},wrapLine:w.wrap}).line,'A carrier sets out.','narration is not translated');
 setUnderstanding(g,1,.9);assert.equal(leaderScreenView({...input,wrapLine:speechLineWrap(g,1).wrap}).line,plain);
});
