import test from 'node:test';
import assert from 'node:assert/strict';
import {createElement as h} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {buildField,plainField} from '../src/game/battleField.ts';
import {HudRoot} from '../src/ui/HudRoot.tsx';

const g=buildField(plainField());
const engine={game:g,audio:{settings:{}},firstPerson:{active:false},view:{look:{x:0,z:0},yaw:0,dist:50,camera:{}},mapZoom:1,sessionEpoch:1,dispatchEpoch:1,runOrders:false,lineArmed:false,readModel:async()=>({}),pushHud(){},soldierGroups:()=>[]};
test('the battle page makes nothing of a village: no stores, building, council, ages, wonders, season or notices',()=>{
 for(const u of g.state.units)u.selected=u.team===0;
 const html=renderToStaticMarkup(h(HudRoot,{hud:{...g.snapshot(),started:true,awaitingStart:false},engine}));
 assert.ok(!/undefined|NaN/.test(html));
 for(const n of ['Build','Village','Ages','Council','Wonders','Journeys','Auto work','Mark trees','Explore','Food','Home'])assert.ok(!html.includes(`aria-label="${n}`),n);
 for(const c of ['hw-dock','hw-rail','hw-time"','hw-supply','hw-notes','hw-goals','hw-overlays','hw-mapdock','hw-sel-more','hw-sel-meta','hw-actions','Drill, squads','Hunt with'])assert.ok(!html.includes(c),c);
 for(const n of ['Normal speed','Menu','Map'])assert.ok(html.includes(`aria-label="${n}"`),n);
 for(const w of ['Attack','Run','Stop','Retreat'])assert.ok(html.includes(`<span>${w}</span>`),w);
});
test('the end of the battle is said on the page',()=>{
 const html=renderToStaticMarkup(h(HudRoot,{hud:{...g.snapshot(),started:true,banner:'The field is yours.'},engine}));assert.match(html,/role="status">The field is yours\./);
});
