import test from 'node:test';import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {DEFAULT_START_OPTIONS,TUTORIAL_START_OPTIONS,defaultStartOptions,sanitizeStartOptions,newWorldArgs,startSummary,startChoices,loadStartOptions,saveStartOptions,START_OPTIONS_KEY} from '../src/game/startOptions.ts';
import {DEFAULT_YEAR_SECONDS} from '../src/game/calendarPacing.ts';
import {loadProgress} from '../src/game/loadProgress.ts';
import {LoadingScreen} from '../src/ui/LoadingScreen.tsx';
import {StartScreen,startScreenWanted} from '../src/ui/StartScreen.tsx';
const mem=()=>{const m=new Map();return {getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,v),m};};
test('newWorldArgs builds the same request the New world form always sent',()=>{
 const a=newWorldArgs({...DEFAULT_START_OPTIONS,fullHearthwild:false});
 assert.deepEqual(a.request,{preset:'random',size:1560,difficulty:'normal',skin:{mode:'preset',skinId:'civ:skoldar'},flowFieldVersion:1,tideVersion:2});
 assert.equal(a.wildCraft,true);assert.equal(a.previewRiverbanks,false);
 const b=newWorldArgs({...DEFAULT_START_OPTIONS,fullHearthwild:false,yearLength:3600,sharedRoutes:false,seaTides:false,previewRiverbanks:true,preset:'steppe',size:1040,skin:{mode:'preset',skinId:'civ:aureline'}});
 assert.deepEqual(b.request,{preset:'steppe',size:1040,difficulty:'normal',skin:{mode:'preset',skinId:'civ:aureline'},yearLength:3600});
 assert.equal(b.previewRiverbanks,false,'riverbanks preview only in test mode');assert.equal(newWorldArgs({...DEFAULT_START_OPTIONS,previewRiverbanks:true},true).previewRiverbanks,true);
 assert.equal('yearLength' in a.request,false,'Classic year sends no yearLength');assert.equal(DEFAULT_START_OPTIONS.yearLength,DEFAULT_YEAR_SECONDS);
});
test('tutorial defaults: small, forgiving, long year; difficulty carried for new games',()=>{
 const t=defaultStartOptions('tutorial');assert.equal(t.size,TUTORIAL_START_OPTIONS.size);assert.equal(t.difficulty,'easy');assert.equal(t.yearLength,3600);
 assert.equal(defaultStartOptions('new','hard').difficulty,'hard');assert.equal(defaultStartOptions('new','bogus').difficulty,'normal');
});
test('sanitize keeps valid fields and drops anything invalid',()=>{
 const s=sanitizeStartOptions({preset:'atlantis',size:999,difficulty:'godmode',yearLength:1234,skin:{mode:'preset'},wildCraft:'yes',seaTides:false});
 assert.deepEqual(s,{...DEFAULT_START_OPTIONS,seaTides:false});
 assert.deepEqual(sanitizeStartOptions(null),DEFAULT_START_OPTIONS);
 assert.equal(sanitizeStartOptions({preset:'island',size:2080,difficulty:'hard',yearLength:7200}).size,2080);
});
test('options persist through storage and survive corrupt records',()=>{
 const st=mem();saveStartOptions({...DEFAULT_START_OPTIONS,size:2080,preset:'lakeland'},st);
 assert.equal(loadStartOptions(st).size,2080);assert.equal(loadStartOptions(st).preset,'lakeland');
 st.setItem(START_OPTIONS_KEY,'{not json');assert.deepEqual(loadStartOptions(st),DEFAULT_START_OPTIONS);
 assert.deepEqual(loadStartOptions(null),DEFAULT_START_OPTIONS);
});
test('choices, summary and when the start screen opens',()=>{
 assert.deepEqual(startChoices(true),['continue','new','tutorial']);assert.deepEqual(startChoices(false),['new','tutorial']);
 assert.equal(startSummary('tutorial',defaultStartOptions('tutorial'),p=>p==='river-valley'?'River valley':p),'Tutorial · Standard world · River valley · Easy · Long year');
 assert.equal(startScreenWanted(''),true);assert.equal(startScreenWanted('?quick'),false);assert.equal(startScreenWanted('?start=0'),false);
 assert.equal(startScreenWanted('',true),false,'automated browsers skip it');assert.equal(startScreenWanted('?start=1',true),true);
});
test('start screen renders Continue only with a save; loading screen shows the chosen options',()=>{
 const noop=()=>{};
 const withSave=renderToStaticMarkup(React.createElement(StartScreen,{engine:null,hasSave:true,onContinue:noop,onBegin:noop}));
 assert.match(withSave,/data-start="continue"/);assert.match(withSave,/data-start="new"/);assert.match(withSave,/data-start="tutorial"/);assert.match(withSave,/role="dialog"/);
 const fresh=renderToStaticMarkup(React.createElement(StartScreen,{engine:null,hasSave:false,onContinue:noop,onBegin:noop,error:'Nope'}));
 assert.doesNotMatch(fresh,/data-start="continue"/);assert.match(fresh,/Nope/);
 loadProgress.reset();loadProgress.prepare('Tutorial · Standard world');loadProgress.start('new');
 assert.equal(loadProgress.get().note,'Tutorial · Standard world');
 assert.match(renderToStaticMarkup(React.createElement(LoadingScreen,{snapshot:loadProgress.get()})),/hw-loading-note">Tutorial · Standard world/);
 loadProgress.finish();loadProgress.start('save');assert.equal(loadProgress.get().note,undefined,'a note is used by one load only');
 loadProgress.reset();
});

test('Full Hearthwild preset turns on every opt-in system and leaves the default request untouched',()=>{
 const full=newWorldArgs({...DEFAULT_START_OPTIONS,fullHearthwild:true}).request;
 for(const k of ['methodsVersion','realmVersion','forcesVersion','fireVersion','languagesVersion','civsVersion','settlementsVersion','questsVersion','victoryVersion','injuriesVersion','siegeVersion','shipsVersion','flowFieldVersion'])assert.equal(full[k],1,k);
 assert.equal(full.tideVersion,2);
 assert.equal(newWorldArgs({...DEFAULT_START_OPTIONS,fullHearthwild:false}).request.fireVersion,undefined);
 assert.equal(sanitizeStartOptions({fullHearthwild:true}).fullHearthwild,true);
});
