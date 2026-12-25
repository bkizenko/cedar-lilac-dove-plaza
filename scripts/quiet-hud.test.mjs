import test from 'node:test';
import assert from 'node:assert/strict';
import {createElement as h} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {QUIET_HUD,quietSplit,stepsBack} from '../src/ui/quietHud.ts';
import {OVERLAY_KEYS} from '../src/ui/hearth/overlayModel.ts';
import {Rail,Dock} from '../src/ui/hearth/parts.tsx';

test('today nothing steps back: the table only proposes',()=>{
 for(const r of QUIET_HUD)assert.equal(stepsBack(r.place,r.id,false),!!r.out);
 assert.equal(QUIET_HUD.filter(r=>r.out).length,0);
 assert.equal(new Set(QUIET_HUD.map(r=>r.place+r.id)).size,QUIET_HUD.length);
});
test('the proposal keeps what is needed always in sight, and something in every row',()=>{
 for(const r of QUIET_HUD)if(r.need==='always')assert.ok(!r.quiet,r.name);
 for(const place of new Set(QUIET_HUD.map(r=>r.place)))assert.ok(QUIET_HUD.some(r=>r.place===place&&!r.quiet),place);
 for(const k of OVERLAY_KEYS)assert.ok(QUIET_HUD.some(r=>r.place==='layers'&&r.id===k),k);
});
test('nothing is lost: what steps back is behind the dots, and what is switched on stays',()=>{
 const items=['auto','load','trees','recall','horn','walk','explore'].map(id=>({id,item:id}));
 const s=quietSplit('rail',items,true);assert.deepEqual([...s.shown,...s.back].map(i=>i.id).sort(),items.map(i=>i.id).sort());assert.ok(s.back.some(i=>i.id==='trees'));
 assert.ok(quietSplit('rail',items.map(i=>i.id==='trees'?{...i,live:true}:i),true).shown.some(i=>i.id==='trees'));
 assert.equal(quietSplit('rail',[{id:'something new',item:1}],true).shown.length,1);
});
test('the rail and the main bar still show every button',()=>{
 const rail=renderToStaticMarkup(h(Rail,{hud:{},engine:null,workOpen:false,onWork(){}}));
 for(const n of ['Mark trees','Empire recall','Defense horn','Walk','Explore','Workload'])assert.ok(rail.includes(`aria-label="${n}"`),n);
 const dock=renderToStaticMarkup(h(Dock,{active:null,onPick(){},hasMap:true,alerts:{}}));
 for(const n of ['Build','Village','Ages','Council','Wonders'])assert.ok(dock.includes(`aria-label="${n}"`),n);
 assert.ok(!rail.includes('hw-quiet-more')&&!dock.includes('hw-quiet-more'));
});
