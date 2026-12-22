import test from 'node:test';import assert from 'node:assert/strict';
import {raidSighting,initialCriticalNotice,advanceCriticalNotice,dismissCriticalNotice} from '../src/ui/hearth/criticalNoticeModel.ts';
import {readFileSync} from 'node:fs';
const alert=(kind,severity='critical',count=1)=>({kind,severity,count,tip:`${count} ${kind}`});
test('restored existing crises do not replay, warnings never interrupt, fresh crises queue once by priority',()=>{
 let s=initialCriticalNotice([alert('raiders')]);assert.deepEqual(s.queue,[]);
 s=advanceCriticalNotice(s,[alert('raiders'),alert('starving','warning')],100);assert.deepEqual(s.queue,[]);
 s=advanceCriticalNotice(s,[alert('raiders'),alert('thirsty'),alert('starving')],200);assert.deepEqual(s.queue,['starving','thirsty']);
 s=dismissCriticalNotice(s,'starving',300);assert.deepEqual(advanceCriticalNotice(s,[alert('raiders'),alert('starving','critical',40),alert('thirsty')],400).queue,['thirsty']);
});
test('cleared incidents disappear, and a genuinely fresh incident can return after a grace period',()=>{
 let s=initialCriticalNotice([]);s=advanceCriticalNotice(s,[alert('raiders')],100);assert.deepEqual(s.queue,['raiders']);s=dismissCriticalNotice(s,'raiders',200);
 s=advanceCriticalNotice(s,[],300);s=advanceCriticalNotice(s,[alert('raiders')],400);assert.deepEqual(s.queue,[]);
 s=advanceCriticalNotice(s,[],500);s=advanceCriticalNotice(s,[alert('raiders')],46000);assert.deepEqual(s.queue,['raiders']);
 s=advanceCriticalNotice(s,[],47000);assert.deepEqual(s.queue,[]);
});
test('the real council opens its advisor seats, not the village work controls; critical dialogs have actionable buttons',()=>{
 const source=p=>readFileSync(new URL('../src/ui/hearth/'+p,import.meta.url),'utf8');
 const councils=source('screens.tsx'),government=source('GovernmentControl.tsx'),notice=source('CriticalNotice.tsx');
 assert.match(councils,/initial\|\|'advisors'/);assert.match(councils,/active==='advisors'&&<AdvisorControls/);assert.doesNotMatch(government,/AdvisorControls/);
 assert.match(notice,/role="alertdialog"/);assert.match(source('alertAction.ts'),/kind:'defense-horn',empire:true/);assert.match(notice,/alertAction\(a,engine\)/);assert.match(notice,/locateAlert\(a,engine\)/);
});

test('raid notices use only the disclosed sighting, with the map name of the closest completed hall',()=>{
 const halls=[{id:4,x:6,z:8},{id:1,x:-6,z:-8}],names=new Map([[4,'Westhaven'],[1,'Riverside']]);
 assert.equal(raidSighting(1,undefined,halls,names),'1 raider');
 assert.equal(raidSighting(2,{x:0,z:0},halls,names),'2 raiders · 10 m from Riverside');
 assert.equal(raidSighting(1,{x:3,z:4},halls,names),'1 raider · 5 m from Westhaven');
});
