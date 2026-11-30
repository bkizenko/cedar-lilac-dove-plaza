import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {loadProgress,STAGE_LABEL} from '../src/game/loadProgress.ts';
import {LOADING_TIPS} from '../src/game/loadingTips.ts';
import {LoadingScreen} from '../src/ui/LoadingScreen.tsx';
const seen=()=>{const a=[];loadProgress.subscribe(()=>a.push(loadProgress.get()));return a;};
test('stages in order raise progress monotonically and finish() completes at 1',()=>{
 loadProgress.reset();const log=seen();
 loadProgress.start('new');
 for(const k of ['terrain','populate','scene','frame'])loadProgress.reach(k);
 assert.equal(loadProgress.get().phase,'loading');assert.ok(loadProgress.get().progress<1);
 loadProgress.finish();
 const ps=log.map(s=>s.progress);assert.deepEqual(ps,[...ps].sort((a,b)=>a-b));
 assert.deepEqual(log.filter(s=>s.stage).map(s=>s.stage),['terrain','populate','scene','frame']);
 assert.equal(loadProgress.get().phase,'done');assert.equal(loadProgress.get().progress,1);
});
test('skipped stages never block: a save load ignores world stages, a later stage counts earlier ones done',()=>{
 loadProgress.reset();loadProgress.start('save');
 loadProgress.reach('terrain');loadProgress.reach('populate');assert.equal(loadProgress.get().stage,null,'stages outside the plan are ignored');
 loadProgress.reach('scene');const at=loadProgress.get().progress;assert.ok(at>=.5,'save stage counted done');
 loadProgress.reach('save');assert.equal(loadProgress.get().stage,'scene','earlier stages never move it back');assert.equal(loadProgress.get().progress,at);
 loadProgress.finish();loadProgress.finish();assert.equal(loadProgress.get().phase,'done');
 loadProgress.start('boot');loadProgress.reach('scene');loadProgress.finish();assert.equal(loadProgress.get().progress,1,'boot with every earlier stage skipped still finishes');
});
test('reach outside a load is ignored; reset returns to idle; start restarts cleanly',()=>{
 loadProgress.reset();loadProgress.reach('scene');assert.equal(loadProgress.get().phase,'idle');
 loadProgress.start('new');loadProgress.reach('scene');loadProgress.start('new');assert.equal(loadProgress.get().progress,0);assert.equal(loadProgress.get().stage,null);
 loadProgress.reset();assert.equal(loadProgress.get().phase,'idle');assert.equal(loadProgress.isLoading(),false);
 loadProgress.subscribe(()=>{throw new Error('bad listener');});loadProgress.start('boot');loadProgress.finish();assert.equal(loadProgress.get().phase,'done');
 loadProgress.reset();
});
test('loading screen renders title, bar, stage, steps and a tip; renders nothing when idle or done',()=>{
 loadProgress.reset();assert.equal(renderToStaticMarkup(React.createElement(LoadingScreen)),'');
 const pending=renderToStaticMarkup(React.createElement(LoadingScreen,{pending:true}));assert.match(pending,/Hearthwild/);assert.match(pending,/role="progressbar"/);
 loadProgress.start('new');loadProgress.reach('populate');
 const html=renderToStaticMarkup(React.createElement(LoadingScreen,{snapshot:loadProgress.get()})); // server render reads the idle server snapshot, so pass the live one explicitly
 assert.match(html,/Hearthwild/);assert.match(html,new RegExp(STAGE_LABEL.populate));assert.match(html,/aria-valuenow="\d+"/);
 for(const k of ['terrain','populate','scene','frame'])assert.match(html,new RegExp(STAGE_LABEL[k]));
 assert.ok(LOADING_TIPS.some(t=>html.includes(t.replace(/'/g,'&#x27;'))||html.includes(t)));
 loadProgress.finish();assert.equal(renderToStaticMarkup(React.createElement(LoadingScreen,{pending:true,snapshot:loadProgress.get()})),'');
 loadProgress.reset();
});
