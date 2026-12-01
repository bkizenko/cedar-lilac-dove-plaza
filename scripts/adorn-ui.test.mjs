import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {nativeDairyVillage} from './helpers/native-dairy-village.mjs';
import {decodeGame} from '../src/game/persistence.ts';
import {BuildingAdornPanel,RegaliaPanel,WonderFacingPanel} from '../src/ui/AdornPanel.tsx';

function world(c,d){const g=decodeGame(nativeDairyVillage().save);if(c)g.state.ladderC=1;else delete g.state.ladderC;if(d)g.state.ladderD=1;else delete g.state.ladderD;
 if(!g.state.buildings.some(b=>b.team===0&&b.type==='townhall'&&g.finished(b))){const home=g.campOf(0);g.state.buildings.push(g.makeBld('townhall',home.x,home.z,0));g.rebuildWalk();}
 const h=g.state.buildings.find(b=>b.team===0&&b.type==='townhall'&&g.finished(b));return{g,h,engine:{game:g,dispatch:async c=>({accepted:true,reason:'ok',c}),pushHud(){},disposed:false}};}
const html=(el)=>renderToStaticMarkup(el);
test('building card: hidden without ladder C or D, shows buttons with refusal reasons when stock is short',()=>{
 const {h,engine}=world(false,false);assert.equal(html(React.createElement(BuildingAdornPanel,{engine,buildingId:h.id,type:'townhall'})),'');
 const w=world(true,true),out=html(React.createElement(BuildingAdornPanel,{engine:w.engine,buildingId:w.h.id,type:'townhall'}));
 for(const s of ['Face in marble','Glaze the windows','Hang woad-blue cloth','Hang Tyrian purple cloth','Hang a broadcloth tapestry','Seal a charter'])assert.ok(out.includes(s),s);
 assert.match(out,/Needs 8 dressed marble slabs/);assert.match(out,/Needs 6 window glass panes/);assert.match(out,/disabled/);
});
test('building card: a button is enabled once the stock is held, and a temple shows no hangings',()=>{
 const w=world(true,true);Object.assign(w.g.tribe(0).items,{marbleSlab:20,glassPane:20});
 const out=html(React.createElement(BuildingAdornPanel,{engine:w.engine,buildingId:w.h.id,type:'townhall'}));
 const face=out.split('<li').find(s=>s.includes('Face in marble'));assert.ok(face&&!/ disabled=""/.test(face.split('</button>')[0]));
 const tp=html(React.createElement(BuildingAdornPanel,{engine:w.engine,buildingId:w.h.id,type:'temple'}));assert.ok(!tp.includes('Hang '));assert.ok(tp.includes('Face in marble'));
 assert.equal(html(React.createElement(BuildingAdornPanel,{engine:w.engine,buildingId:w.h.id,type:'market'})),'');
});
test('regalia and wonder facing panels appear only in ladder C worlds and give a reason',()=>{
 const off=world(false,true);assert.equal(html(React.createElement(RegaliaPanel,{engine:off.engine})),'');assert.equal(html(React.createElement(WonderFacingPanel,{engine:off.engine})),'');
 const on=world(true,false);assert.match(html(React.createElement(RegaliaPanel,{engine:on.engine})),/Robe the ruler/);assert.match(html(React.createElement(RegaliaPanel,{engine:on.engine})),/Needs 2 purple and 1 blue/);
 assert.match(html(React.createElement(WonderFacingPanel,{engine:on.engine})),/No finished wonder/);
});
