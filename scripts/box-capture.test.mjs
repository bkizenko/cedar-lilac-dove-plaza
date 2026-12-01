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
