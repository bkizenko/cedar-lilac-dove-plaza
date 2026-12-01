// L2: each event kind raises familiarity once; gains shrink near 1; the log names the cause; one hook, no tick.
import test from 'node:test';import assert from 'node:assert/strict';
import {notifySocietyEvent,registeredExtensions} from '../src/game/extensions.ts';
import {learnLanguage,LEARN_GAINS,MEETING_WINDOW,guestReturned,languageTransferFactor,NATIVE_SKILL,GUEST_SKILL} from '../src/game/languages/index.ts';
import {methodTransferFactor} from '../src/game/methods/index.ts';
import {world,meeting,setUnderstanding} from './languages-fixture.mjs';

test('one society-event hook and no tick hook are registered',()=>{
 const r=registeredExtensions();assert.ok(r.societyEvents.includes('languages:learning'));assert.equal(r.societyEvents.filter(x=>x.startsWith('languages:')).length,1);
 assert.deepEqual(r.ticks.filter(x=>x.startsWith('languages')),[]);
});
test('each event kind raises familiarity once, logged with its cause',()=>{
 const g=world();const {speaker}=meeting(g,1);const id=setUnderstanding(g,1,0),L=g.state.languages,k=()=>L.known[String(id)]??0;
 const cases=[[{kind:'meeting',team:0,other:1,action:'trade',unitId:speaker.id},'meeting'],[{kind:'trade',team:0,other:1,via:'tradeMeeting',unitId:speaker.id},'trade'],[{kind:'trade',team:0,other:1,via:'visitor',unitId:speaker.id},'visit']];
 for(const [ev,cause] of cases){const before=k();notifySocietyEvent(g,ev);assert.ok(Math.abs(k()-before-LEARN_GAINS[cause]*(1-before))<1e-9,cause);assert.equal(L.log.at(-1).cause,cause);}
 const before=k();notifySocietyEvent(g,{kind:'meeting',team:0,other:1,action:'question',unitId:speaker.id});assert.equal(k(),before,'a second action in the same meeting adds nothing');
 g.state.time+=MEETING_WINDOW+1;notifySocietyEvent(g,{kind:'meeting',team:0,other:1,action:'trade',unitId:speaker.id});assert.ok(k()>before,'a later meeting counts again');
 // a person joining: medium gain once, recorded as a native speaker
 const newcomer=g.spawnUnit('worker',1,1,0),b2=k();
 notifySocietyEvent(g,{kind:'joined',team:0,from:1,unitId:newcomer.id,via:'migrant'});
 assert.ok(Math.abs(k()-b2-LEARN_GAINS.joined*(1-b2))<1e-9);assert.deepEqual(L.speakers.find(s=>s.unitId===newcomer.id),{unitId:newcomer.id,lang:id,skill:NATIVE_SKILL});
 const b3=k();notifySocietyEvent(g,{kind:'joined',team:0,from:1,unitId:newcomer.id,via:'migrant'});assert.equal(k(),b3,'the same person counts once');
 // events where the player is not the receiving side, and non-contact events, change nothing
 const snap=JSON.stringify(L);
 notifySocietyEvent(g,{kind:'meeting',team:2,other:1,action:'trade',unitId:speaker.id});notifySocietyEvent(g,{kind:'hallFounded',team:0,hallId:1,via:'built'});notifySocietyEvent(g,{kind:'societyFell',team:2});
 assert.equal(JSON.stringify(L),snap);
 const guest=g.spawnUnit('worker',1,2,0),b4=k();assert.ok(guestReturned(g,1,guest.id)>0);assert.ok(k()>b4);assert.equal(L.speakers.find(s=>s.unitId===guest.id).skill,GUEST_SKILL);
});
test('gains shrink as familiarity nears 1 and never pass it',()=>{
 const g=world();meeting(g,1);const id=setUnderstanding(g,1,0),L=g.state.languages;
 let last=Infinity;for(let i=0;i<200;i++){const gain=learnLanguage(g,1,'visit');assert.ok(gain<=last+1e-12);last=gain;}
 assert.ok(L.known[String(id)]<=1&&L.known[String(id)]>.99);assert.ok(L.log.length<=32);
});
test('own tongue, unknown team and the feature off learn nothing',()=>{
 const g=world();const L=g.state.languages;L.byTeam['1']=L.byTeam['0'];assert.equal(learnLanguage(g,1,'trade'),0);assert.equal(learnLanguage(g,7,'trade'),0);
 const off=world(false);notifySocietyEvent(off,{kind:'trade',team:0,other:1,via:'tradeMeeting',unitId:1});assert.equal(off.state.languages,undefined);assert.equal(learnLanguage(off,1,'trade'),0);
});
test('foreign method insight scales with understanding; off = factor 1',()=>{
 const g=world();meeting(g,1);setUnderstanding(g,1,0);
 const ctx={fromTeam:1,toTeam:0,methodId:'x',channel:'lesson'};
 assert.ok(Math.abs(languageTransferFactor(g,ctx)-.25)<1e-9);assert.ok(Math.abs(methodTransferFactor(g,ctx)-.25)<1e-9);
 setUnderstanding(g,1,1);assert.ok(Math.abs(languageTransferFactor(g,ctx)-1)<1e-9);
 setUnderstanding(g,1,0);assert.ok(languageTransferFactor(g,{...ctx,channel:'watching'})>languageTransferFactor(g,ctx));
 assert.equal(languageTransferFactor(world(false),ctx),1);
});
