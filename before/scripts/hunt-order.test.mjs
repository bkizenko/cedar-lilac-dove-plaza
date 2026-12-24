import test,{after} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,writeFile,unlink} from 'node:fs/promises';
import ts from 'typescript';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {Game} from '../src/game/sim.ts';
import {huntOffer,applyHuntAnimal,clearOrders,clearHuntOn,huntersOn} from '../src/game/huntOrder.ts';
import {applyEngineCommand,isEngineDispatchCommand} from '../src/game/engineDispatch.ts';
import {ensureMegafaunaState} from '../src/game/megafauna.ts';
const source=new URL('../src/ui/WildAnimalCapture.tsx',import.meta.url);
const compiled=new URL(`../src/ui/.hunt-order-test-${process.pid}.mjs`,import.meta.url);
await writeFile(compiled,ts.transpileModule(await readFile(source,'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext,jsx:ts.JsxEmit.ReactJSX}}).outputText);
after(()=>unlink(compiled));
const {WildAnimalCapture}=await import(compiled.href);
function fixture(species='deer'){
 const g=new Game();g.reset(42);g.enterIsland();g.world.heights.fill(4);g.vision.fill(2);g.state.units=[];g.state.wildlife=[];g.state.buildings=[g.makeBld('townhall',0,50,0)];
 const near=g.spawnUnit('worker',0,30,0),far=g.spawnUnit('worker',0,45,0),third=g.spawnUnit('worker',0,60,0);
 const animal={id:g.id(),species,x:34,y:4,z:2,facing:0,vx:0,vz:0,wanderT:0,hp:20,maxHp:20,fly:0,scale:1};g.state.wildlife.push(animal);g.selectedCritter=animal;g.selectedCritters=[animal];
 for(const u of g.state.units){u.order='idle';u.selected=false;}
 return{g,animal,near,far,third};
}
const render=g=>renderToStaticMarkup(React.createElement(WildAnimalCapture,{engine:{game:g,dispatchEpoch:0,pushHud(){},dispatch:async()=>({accepted:true,reason:'',epoch:0})}}));
test('with nobody selected, Hunt picks the nearest two free people and the order is a real hunt',()=>{
 const {g,animal,near,far,third}=fixture();
 const offer=huntOffer(g,animal);assert.equal(offer.ok,true);assert.equal(offer.source,'nearest');assert.equal(offer.hunters.length,2);
 const ids=new Set(offer.hunters.map(u=>u.id));assert.ok(!ids.has(third.id));
 const out=applyHuntAnimal(g,animal.id,[]);assert.equal(out.accepted,true,out.reason);
 assert.ok(huntersOn(g,animal).length>=1);assert.ok(g.state.units.some(u=>u.huntOnly===true));
 assert.match(render(g),/Clear hunt/);
});
test('selected people are the ones sent, whatever their distance',()=>{
 const {g,animal,third}=fixture();third.selected=true;
 const offer=huntOffer(g,animal,[third.id]);assert.equal(offer.source,'selected');assert.deepEqual(offer.hunters.map(u=>u.id),[third.id]);
 const out=applyHuntAnimal(g,animal.id,[third.id]);assert.equal(out.accepted,true,out.reason);assert.equal(third.node,animal);
});
test('the panel renders a Hunt button for a wild deer and the penning note says why it cannot be penned',()=>{
 const {g}=fixture();const html=render(g);
 assert.match(html,/Hunt this deer/);assert.match(html,/Tame \/ Pen: A wild deer cannot be penned or tamed/);assert.doesNotMatch(html,/right-click/);
});
test('everyone gathering: an explicit Hunt takes the nearest gatherers off their work',()=>{
 const {g,animal}=fixture();for(const u of g.state.units)u.order='gather';
 const offer=huntOffer(g,animal);assert.equal(offer.ok,true);assert.equal(offer.source,'nearest');assert.ok(offer.hunters.length>0);
});
test('nobody free: the reason is shown and no order is wasted',()=>{
 const {g,animal}=fixture();for(const u of g.state.units){u.order='gather';u.carry=3;}
 const offer=huntOffer(g,animal);assert.equal(offer.ok,false);assert.match(offer.reason,/Nobody is free/);assert.match(render(g),/Nobody is free/);
});
test('dangerous game in a megafauna world: unarmed hunters are refused with a reason and a party suggestion',()=>{
 const {g,animal}=fixture('bear');ensureMegafaunaState(g.state);
 const offer=huntOffer(g,animal);assert.equal(offer.ok,false);assert.match(offer.reason+(offer.suggest??''),/armed|party of 3|party of three/);
 const html=render(g);assert.match(html,/too dangerous|dangerous/);assert.match(html,/select three|Select 3 armed/);
 assert.equal(applyHuntAnimal(g,animal.id,[]).accepted,false);
});
test('dangerous game with an armed party of three is allowed',()=>{
 const {g,animal}=fixture('bear');ensureMegafaunaState(g.state);
 const ids=[];for(let i=0;i<3;i++){const u=g.spawnUnit('spearman',0,30+i,0);u.militia=true;u.order='idle';ids.push(u.id);}
 const offer=huntOffer(g,animal,ids);assert.equal(offer.ok,true,offer.reason);assert.equal(offer.hunters.length,3);
});
test('without megafauna a bear is treated like ordinary game (the courage gate is that flag)',()=>{
 const {g,animal}=fixture('bear');assert.equal(huntOffer(g,animal).ok,true);
});
test('Clear orders stops the selected people and clears a hunt; Clear hunt stands down everyone on an animal',()=>{
 const {g,animal,near}=fixture();applyHuntAnimal(g,animal.id,[near.id]);assert.equal(near.node,animal);
 const res=clearHuntOn(g,animal.id);assert.equal(res.accepted,true,res.reason);assert.equal(near.node,null);assert.equal(near.huntOnly,false);assert.equal(huntersOn(g,animal).length,0);
 applyHuntAnimal(g,animal.id,[near.id]);near.selected=true;
 const r=clearOrders(g);assert.equal(r.cleared,1);assert.equal(near.order,'hold');assert.equal(near.target,null);assert.equal(near.node,null);
 assert.equal(clearOrders(g,[]).accepted,false);
});
test('hunt-animal and clear-orders are valid engine commands and run through the executor',()=>{
 const {g,animal,near}=fixture();
 assert.equal(isEngineDispatchCommand({kind:'hunt-animal',animalId:animal.id}),true);assert.equal(isEngineDispatchCommand({kind:'hunt-animal',animalId:'x'}),false);
 assert.equal(isEngineDispatchCommand({kind:'clear-orders',unitIds:[near.id]}),true);assert.equal(isEngineDispatchCommand({kind:'clear-orders',animalId:animal.id}),true);assert.equal(isEngineDispatchCommand({kind:'clear-orders',unitIds:[1.5]}),false);
 const out=applyEngineCommand(g,{kind:'hunt-animal',animalId:animal.id},{selectedUnitIds:[near.id]});assert.equal(out.accepted,true,out.reason);
 const c=applyEngineCommand(g,{kind:'clear-orders',unitIds:[near.id]},{selectedUnitIds:[near.id]});assert.equal(c.accepted,true,c.reason);assert.equal(near.order,'hold');
});
test('closing the panel (X, Deselect) really deselects the animal and people',()=>{
 const {g,animal,near}=fixture();near.selected=true;assert.equal(g.snapshot().selection.kind!=='none',true);
 g.clearSelect();assert.equal(g.selectedCritter,null);assert.equal(g.selectedCritters.length,0);assert.equal(near.selected,false);assert.equal(g.snapshot().selection.kind,'none');
});
test('the HUD puts the animal orders and Clear inside Contact & orders, and Escape twice clears orders',async()=>{
 const hud=await readFile(new URL('../src/ui/Hud.tsx',import.meta.url),'utf8');
 assert.match(hud,/label="Contact & orders" defaultOpen>.*<WildAnimalCapture engine=\{engine\}\/>.*<SelectionClear engine=\{engine\}\/>/);
 const kb=await readFile(new URL('../src/game/keyboard.ts',import.meta.url),'utf8');assert.match(kb,/e\.escapeSelection\(\)/);
 const eng=await readFile(new URL('../src/game/engine.ts',import.meta.url),'utf8');assert.match(eng,/now-prev\.at<700/);
});
