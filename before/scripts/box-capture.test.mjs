import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';import {boxCaptureCommands,BOX_CAPTURE_LIMIT,MAX_LEAD_METERS} from '../src/game/boxCapture.ts';
function setup(){const g=new Game();g.reset(345,2);g.enterIsland();g.state.units=[];g.state.wildlife=[];return g;}
const critter=(g,species,x,z,id)=>{const c={id,species,x,y:0,z,hp:10};g.state.wildlife.push(c);return c;};
test('box capture orders one ordinary capture per boxed herd animal at the nearest pen',()=>{
 const g=setup(),near=g.makeBld('pen',0,0,0),far=g.makeBld('pen',MAX_LEAD_METERS*3,0,0);g.state.buildings.push(near,far);
 const a=critter(g,'goat',10,0,9001),b=critter(g,'goat',-8,4,9002),wolf=critter(g,'wolf',5,5,9003),out=critter(g,'goat',MAX_LEAD_METERS*1.5,0,9004);
 const cmds=boxCaptureCommands(g,[a,b,wolf,out]);
 assert.deepEqual(cmds.map(c=>c.animalId),[9001,9002],'unpennable species and animals beyond lead range are skipped');
 assert.ok(cmds.every(c=>c.kind==='husbandry-order'&&c.action==='capture'&&c.penId===near.id&&c.species==='goat'));
});
test('box capture needs a finished pen and is bounded',()=>{
 const g=setup();const many=Array.from({length:20},(_,i)=>critter(g,'goat',i,0,9100+i));
 assert.deepEqual(boxCaptureCommands(g,many),[],'no pen, no orders');
 const pen=g.makeBld('pen',0,0,0);g.state.buildings.push(pen);
 assert.equal(boxCaptureCommands(g,many).length,BOX_CAPTURE_LIMIT);
});
import {boxDragIntent,BOX_CAPTURE_HINT} from '../src/game/boxCapture.ts';
test('plain drag box (no modifier) captures boxed wild herd animals when no own people are in the box',()=>{
 const g=setup(),pen=g.makeBld('pen',0,0,0);g.state.buildings.push(pen);
 const a=critter(g,'goat',10,0,9201),b=critter(g,'sheep',-6,3,9202);
 const intent=boxDragIntent(g,{animals:[a,b],ownUnitsBoxed:0});
 assert.equal(intent.mode,'capture');assert.deepEqual(intent.orders.map(o=>o.animalId),[9201,9202]);
 assert.ok(/Drag a box/.test(BOX_CAPTURE_HINT)&&!/Alt/.test(BOX_CAPTURE_HINT.split(';')[0]),'the hint describes a plain drag');
});
test('a box with own people selects them unless a pen or wild herd animal is already selected',()=>{
 const g=setup(),pen=g.makeBld('pen',0,0,0);g.state.buildings.push(pen);const a=critter(g,'goat',10,0,9301);
 assert.equal(boxDragIntent(g,{animals:[a],ownUnitsBoxed:3}).mode,'select','normal unit selection is not hijacked');
 g.state.selBld=pen;assert.equal(boxDragIntent(g,{animals:[a],ownUnitsBoxed:3}).mode,'capture','pen selected: capture context');
 g.state.selBld=null;g.selectedCritter=a;assert.equal(boxDragIntent(g,{animals:[a],ownUnitsBoxed:3}).mode,'capture','herd animal selected: capture context');
 g.selectedCritter=null;assert.equal(boxDragIntent(g,{animals:[a],ownUnitsBoxed:3,altKey:true}).mode,'capture','Alt still works where available');
});
test('boxes without capturable animals stay ordinary select/gather boxes; logging mode never captures',()=>{
 const g=setup();const goat=critter(g,'goat',10,0,9401),wolf=critter(g,'wolf',4,0,9402);
 assert.equal(boxDragIntent(g,{animals:[goat],ownUnitsBoxed:0}).mode,'select','no pen: falls through to hunt/gather');
 const pen=g.makeBld('pen',0,0,0);g.state.buildings.push(pen);
 assert.equal(boxDragIntent(g,{animals:[wolf],ownUnitsBoxed:0}).mode,'select','wolves cannot be penned');
 assert.equal(boxDragIntent(g,{animals:[],ownUnitsBoxed:0}).mode,'select');
 assert.equal(boxDragIntent(g,{animals:[goat],ownUnitsBoxed:0,loggingMode:true}).mode,'select');
});
