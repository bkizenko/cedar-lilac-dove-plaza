import test from 'node:test';
import assert from 'node:assert/strict';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {Game} from '../src/game/sim.ts';
import {applyEngineCommand} from '../src/game/engineDispatch.ts';
import {reviewEquipment} from '../src/game/equipmentOrders.ts';
import {WEAPONS,weaponWorkAI} from '../src/game/warfare.ts';
import {WeaponsCraft,weaponRows} from '../src/ui/hearth/WeaponsCraft.tsx';

function fixture(){
 const g=new Game();g.reset(123456);g.enterIsland();g.world.heights.fill(4);g.vision.fill(2);
 Object.assign(g.state,{units:[],buildings:[],equipmentOrders:[],time:240,weather:'clear'});
 Object.assign(g.tribe(0),{wood:100,stone:30,spears:3,bows:2});
 const add=type=>{const b=g.makeBld(type,g.state.buildings.length*22,0,0);g.state.buildings.push(b);g.rebuildWalk();return b;};
 const render=()=>renderToStaticMarkup(createElement(WeaponsCraft,{engine:{game:g},onChooseSite:()=>{}}));
 return {g,add,render};
}
test('one row per weapon, cancellation follows the original order across bench changes',()=>{
 const {g,add,render}=fixture();
 assert.match(render(),/Place cooking hearth/);assert.doesNotMatch(render(),/Queue spear/);
 const hearth=add('hearth');hearth.build=.3;
 assert.match(render(),/Show unfinished cooking hearth/);hearth.build=1;
 const [spear,bow]=weaponRows(g).rows;assert.equal(spear.stock,3);assert.equal(bow.stock,2);
 assert.equal(spear.seconds,2*WEAPONS.spear.seconds);
 assert.equal(applyEngineCommand(g,spear.command).accepted,true);
 const barracks=add('barracks');
 const [cancel,next]=weaponRows(g).rows;assert.equal(next.command.workplaceId,barracks.id);assert.equal(cancel.command.workplaceId,hearth.id);
 const html=render();assert.match(html,/Cancel spear/);assert.doesNotMatch(html,/Queue spear/);assert.match(html,/Queue bow/);
 assert.equal(applyEngineCommand(g,cancel.command).accepted,true);assert.deepEqual(g.state.equipmentOrders,[]);
});
test('a bow goes through paid work to actual inventory',()=>{
 const {g,add}=fixture();add('hearth');g.spawnUnit('worker',3,0,0);g.rebuildWalk();
 const row=()=>weaponRows(g).rows[1];
 assert.equal(applyEngineCommand(g,row().command).accepted,true);
 reviewEquipment(g);
 assert.equal(g.tribe(0).wood,100-WEAPONS.bow.wood);
 assert.equal(g.tribe(0).stone,30-WEAPONS.bow.stone);assert.match(row().status,/in progress/);
 const u=g.state.units[0];
 for(let i=0;i<1500&&u.weaponWork;i++){g.state.time+=.1;g.navBudget=40;weaponWorkAI(g,u,.1);}
 assert.equal(row().stock,3);assert.equal(row().status,'');
});
