import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {realmFixture} from './settlements-runtime-fixture.mjs';
import {hallRequirements} from '../src/game/settlements/foundingCard.ts';
import {GovernmentControl} from '../src/ui/hearth/GovernmentControl.tsx';
import {HallsPanel} from '../src/ui/settlements/SettlementsHud.tsx';
import {SendSettlers} from '../src/ui/settlements/SendSettlers.tsx';
const {renderToStaticMarkup:render}=await import("react-dom/server");
test('Work and Halls offer the same manual order in unexplored worlds, even with Auto off. Survey status and recall replace the order',()=>{
 const {g,cap,capPeople}=realmFixture({capResidents:16});g.vision.fill(0);
 g.state.fullAutonomy=false;g.state.autoWorkEnabled=false;
 const engine={game:g,dispatchEpoch:1,dispatch(){assert.fail('No command during render');}};
 const html=component=>render(React.createElement(component,{engine,refresh(){}}));
 const views=[GovernmentControl,HallsPanel];
 const before=JSON.stringify(g.state);
 for(const component of views){
  const content=html(component);
  assert.equal(content.split('Send settlers').length,2,component.name);
  assert.ok(content.includes(hallRequirements(g).bill));
  assert.match(content,/self-governing/);
 }
 assert.match(html(HallsPanel),/Choose site and charter/);
 assert.equal(JSON.stringify(g.state),before);
 const party={id:44,hall:cap.id,leader:capPeople[0].id,members:capPeople.slice(1,6).map(p=>p.id),motive:'land',at:0,approved:'town',reason:'Town',waitingFor:'Scouting beyond the river',survey:true,expiresAt:300,reportId:100};
 g.state.settlements.parties=[party];
 for(const component of views){
  const content=html(component);
  assert.match(content,/Cancel survey/);assert.equal(content.split('Scouting beyond the river').length,2);assert.doesNotMatch(content,/Send settlers/);
 }
 delete g.state.settlements;
 assert.equal(html(SendSettlers),'');
});
