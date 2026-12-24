import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup as render} from 'react-dom/server';
import {VillageCare} from '../src/ui/hearth/VillageCare.tsx';
import {applyEngineCommand,isEngineDispatchCommand} from '../src/game/engineDispatch.ts';
import {householdSites} from '../src/game/householdBuild.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {Game} from '../src/game/sim.ts';
const page=(game,key)=>render(React.createElement(VillageCare,{engine:{game,dispatchEpoch:1},page:key,onClose(){}}));
for(const [key,type] of [['clothing','tailor'],['animals','pen']]){
 test(key+' opens directly, orders a real building once, and shows its controls on completion',()=>{
 const g=new Game();g.reset(42,10);g.enterIsland();g.tribe(0).wood=120;
 const state=JSON.stringify(g.state),before=page(g,key);assert.equal(JSON.stringify(g.state),state);
 assert.match(before,/Build (animal pen|clothing shelter)/);
 const cmd={kind:'build-household',building:type};
 assert.ok(isEngineDispatchCommand(cmd));assert.ok(!isEngineDispatchCommand({...cmd,building:'tower'}));
 const r=applyEngineCommand(g,cmd);assert.ok(r.accepted,r.reason);
 const b=householdSites(g,type)[0];assert.ok(b&&!g.finished(b));
 const wood=g.tribe(0).wood;
 assert.ok(!applyEngineCommand(g,cmd).accepted);assert.equal(g.tribe(0).wood,wood);
 assert.equal(householdSites(g,type).length,1);
 assert.ok(!page(g,key).includes('Choose spot'));assert.ok(g.state.units.some(u=>u.buildOrder===b.id||u.sitePreparationId===b.id)||b.sitePreparation);
 b.build=1;b.hp=b.maxHp;delete b.sitePreparation;delete b.plannedCost;
 const after=page(g,key);
 if(key==='clothing'){
  assert.match(after,/Stop automatic clothing/);
  assert.ok(applyEngineCommand(g,{kind:'outfit-village',enabled:false,standing:true}).accepted);
  assert.match(page(g,key),/Keep everyone clothed/);
  const action=applyEngineCommand(g,{kind:'outfit-village',enabled:true,standing:true});assert.ok(action.accepted,action.reason);
  assert.match(page(g,key),/Stop automatic clothing/);
 }else{
  assert.match(after,/Find and capture goat/);assert.equal(b.penPolicy,'harvest');
 }
 });
}
test('new camp tells players how to unlock both buildings without offering invalid orders',()=>{
 const g=new Game();g.reset(42,21,{stoneCampVersion:1});g.enterIsland();g.state.stoneCampVersion=1;g.tribe(0).age=0;g.tribe(0).stoneStage=0;
 for(const key of ['animals','clothing'])assert.match(page(g,key),/Mesolithic/);
});
