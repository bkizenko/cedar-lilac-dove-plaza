// L3: pure language view model: subtitle rows, tier labels, why lines, first-contact line, language page, party warning, contact lock reasons.
import test from 'node:test';import assert from 'node:assert/strict';
import {speechFor,tongueChip,chipFromSpeech,wordPairs,resolvedCount,tierLine,TIER_LINES,TIERS,tierMarks,firstContactLine,gestureChoice,GESTURES,languagePages,partySendOffWarning,explorationSendOffWarning,learnLanguage,addSpeaker,GLOSSARY_CONCEPTS,NATIVE_SKILL} from '../src/game/languages/index.ts';
import {contactActions,performContactAction} from '../src/game/encounters.ts';
import {world,meeting,setUnderstanding} from './languages-fixture.mjs';

const LINE='We want copper, five iron and food for peace, friend.';
test('word pairs: subtitle resolved count is monotonic and rows line up with the native line',()=>{
 const g=world();const {player}=meeting(g,1);setUnderstanding(g,1,0);let prev=-1;
 for(let v=0;v<=1.0001;v+=.1){const L=g.state.languages;L.known={[String(L.byTeam['1'])]:Math.min(1,v)};
  const sp=speechFor(g,1,LINE,{at:{x:player.x,z:player.z},names:['Asha']});const rows=wordPairs(sp);
  assert.equal(rows.length,LINE.split(/\s+/).length);assert.ok(rows.every(r=>r.native.length>0));
  assert.ok(resolvedCount(sp)>=prev,`monotonic at ${v}`);prev=resolvedCount(sp);
  rows.forEach(r=>{if(!r.known)assert.match(r.text,/·/);});
  if(v>=.8)assert.equal(rows.map(r=>r.text).join(' '),LINE);}
 const sp0=(setUnderstanding(g,1,0),speechFor(g,1,LINE));assert.ok(wordPairs(sp0).some(r=>!r.known));
});
test('tier labels, lines and gesture choices cover every tier and action',()=>{
 for(const t of TIERS)assert.ok(TIER_LINES[t.id]&&tierLine(t.id).startsWith(t.label));
 assert.deepEqual(tierMarks().map(m=>m.at),[.2,.5,.8]);
 for(const id of ['greet','talk','trade','gift','peace','accept-peace','decline-peace','tribute','ally','marry','more','leave']){const c=gestureChoice(id);assert.ok(c.icon&&c.label&&c.label.length<=16,id);assert.equal(GESTURES[id].label,c.label);}
 assert.equal(gestureChoice('zzz').label,'zzz');
});
test('chip and why lines state tier, cause counts and interpreter',()=>{
 const g=world();const {player,speaker}=meeting(g,1);setUnderstanding(g,1,0);
 const at={x:player.x,z:player.z};
 let c=tongueChip(g,1,at);assert.equal(c.tier,'gestures');assert.match(c.text,/You follow almost nothing/);assert.match(c.whyLine,/^Why: A distant tongue/);
 learnLanguage(g,1,'trade');learnLanguage(g,1,'visit');
 c=tongueChip(g,1,at);assert.match(c.whyLine,/1 trade, 1 visit hosted/);
 const L=g.state.languages;addSpeaker(L,g,player.id,L.byTeam['1'],NATIVE_SKILL);
 c=tongueChip(g,1,at);assert.equal(c.tier,'fluent');assert.match(c.whyLine,/is interpreting/);
 const sp=speechFor(g,1,'Hello.',{at});const cs=chipFromSpeech(sp);assert.equal(cs.tier,'fluent');assert.match(cs.whyLine,/^Why:/);
 assert.equal(speaker.team,1);
});
test('first-contact line',()=>{
 const g=world();meeting(g,1);setUnderstanding(g,1,0);
 assert.equal(firstContactLine(g,1),'A distant tongue. Gestures only.');
 setUnderstanding(g,1,.3);assert.match(firstContactLine(g,1),/trade words/);
 setUnderstanding(g,1,.6);assert.match(firstContactLine(g,1),/follow most/);
 setUnderstanding(g,1,.9);assert.match(firstContactLine(g,1),/speak as they do/);
});
test('language page: log, interpreters, glossary beside the player\'s words, related tongues',()=>{
 const g=world();const {player}=meeting(g,1);setUnderstanding(g,1,0);
 assert.deepEqual(languagePages(g),[],'unmet tongue has no page');
 learnLanguage(g,1,'meeting');learnLanguage(g,1,'trade');
 let pages=languagePages(g);assert.equal(pages.length,1);let p=pages[0];
 assert.equal(p.team,1);assert.equal(p.log.length,2);assert.match(p.log[0].text,/Traded with them \(\+\d+\)/);assert.match(p.log[1].text,/Met their people/);
 assert.equal(p.interpreters.length,0);assert.equal(p.glossary.length,GLOSSARY_CONCEPTS.length);
 const L=g.state.languages;addSpeaker(L,g,player.id,L.byTeam['1'],NATIVE_SKILL);
 p=languagePages(g)[0];assert.equal(p.interpreters.length,1);assert.equal(p.interpreters[0].native,true);assert.match(p.interpreters[0].where,/camp/);
 assert.ok(p.glossary.every(r=>r.own&&r.theirs));
 // resolved glossary words only grow as familiarity rises
 let prev=-1;for(const v of [0,.2,.4,.6,.8,1]){L.known={[String(L.byTeam['1'])]:v};L.speakers=[];const n=languagePages(g)[0].glossary.filter(r=>r.resolved).length;assert.ok(n>=prev);prev=n;}
 assert.equal(languagePages(g)[0].glossary.every(r=>r.resolved),true);
 for(const r of languagePages(g)[0].related)assert.ok(r.distance>=0&&r.name);
});
test('party send-off warning: nobody speaks to the destination',()=>{
 const g=world();const {player}=meeting(g,1);setUnderstanding(g,1,0);const L=g.state.languages;
 assert.match(partySendOffWarning(g,[player.id],1),/^No one in this party speaks to .+\. Expect gestures only\./);
 assert.match(partySendOffWarning(g,'realm',1),/^No one among your people speaks to/);
 addSpeaker(L,g,player.id,L.byTeam['1'],.7);
 assert.equal(partySendOffWarning(g,[player.id],1),undefined);
 assert.equal(partySendOffWarning(g,[player.id+99],1),partySendOffWarning(g,[player.id+99],1));assert.ok(partySendOffWarning(g,[player.id+99],1));
 assert.equal(partySendOffWarning(g,[player.id],0),undefined);
 const w=explorationSendOffWarning(g,[player.id+99],{x:0,z:0});assert.ok(w===undefined||/speaks to/.test(w));
});
test('contactActions lock reasons mirror performContactAction at Gestures; open at Trade-talk',()=>{
 const g=world();const {player,speaker}=meeting(g,1);setUnderstanding(g,1,0);
 let a=contactActions(g,speaker.id,player.id);
 assert.match(a.question.reason??'',/You lack the words/);assert.match(a.conversation[0].reason??'',/You lack the words/);
 const r=performContactAction(g,'question',speaker.id,player.id);assert.equal(r.accepted,false);assert.equal(r.reason,a.question.reason);
 setUnderstanding(g,1,.3);a=contactActions(g,speaker.id,player.id);assert.ok(!/You lack the words/.test(a.question.reason??''));
});
test('inert without state.languages',()=>{
 const g=world(false);const {player,speaker}=meeting(g,1);
 assert.equal(tongueChip(g,1),undefined);assert.equal(firstContactLine(g,1),undefined);assert.deepEqual(languagePages(g),[]);
 assert.equal(partySendOffWarning(g,[player.id],1),undefined);assert.equal(explorationSendOffWarning(g,[player.id]),undefined);
 const a=contactActions(g,speaker.id,player.id);assert.ok(!/You lack the words/.test(a.question.reason??''));
});
