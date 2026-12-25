import test from 'node:test';
import assert from 'node:assert/strict';
import {Engine} from '../src/game/engine.ts';
import {KeyboardCommands} from '../src/game/keyboard.ts';
import {applyEngineCommand} from '../src/game/engineDispatch.ts';
import {hurried,tellTwice} from '../src/game/looseBody.ts';
import {soldierView} from '../src/ui/soldiers/SoldierBar.tsx';

const man=(id,type='spearman',x=0)=>({id,type,team:0,hp:10,x,z:0,y:0,selected:false,order:'idle'});
/** The real group code of the engine, over a list of people instead of a whole village. */
function engineOf(units){
 const e=Object.create(Engine.prototype);
 e.world={state:{units,time:0},stepOpen:false,selectedUnits:()=>units.filter(u=>u.selected&&u.hp>0),clearSelect:()=>{for(const u of units)u.selected=false;},selectEntity:u=>{u.selected=true;}};
 e.keyboard=new KeyboardCommands(e);e.pushHud=()=>{};e.sent=[];e.dispatch=async c=>{e.sent.push(c);return{accepted:true,reason:''};};e.went=null;e.lookAt=(x,z)=>{e.went={x,z};};return e;
}
const pick=(units,ids)=>{for(const u of units)u.selected=ids.includes(u.id);};

test('groups are made, picked and visited with plain presses',()=>{
 const us=[man(1),man(2),man(3,'archer',10),man(4,'archer',30),{...man(5,'worker')}],e=engineOf(us);
 assert.deepEqual(e.army(),[1,2,3,4],'a working villager is no soldier');
 pick(us,[1,2]);e.saveGroup();pick(us,[3,4]);e.saveGroup();
 assert.deepEqual(e.soldierGroups(),[{n:1,ids:[1,2]},{n:2,ids:[3,4]}]);
 e.pickSoldiers([1,2]);assert.deepEqual(us.filter(u=>u.selected).map(u=>u.id),[1,2]);assert.equal(e.went,null);
 e.pickSoldiers([3,4]);e.pickSoldiers([3,4]);assert.deepEqual(e.went,{x:20,z:0},'the second press goes there');
});
test('nobody is in two groups; the fallen drop out and an empty group is gone',()=>{
 const us=[man(1),man(2),man(3)],e=engineOf(us);
 pick(us,[1,2]);e.saveGroup();pick(us,[2,3]);e.saveGroup();
 assert.deepEqual(e.soldierGroups(),[{n:1,ids:[1]},{n:2,ids:[2,3]}]);
 us[0].hp=0;assert.deepEqual(e.soldierGroups().map(g=>g.n),[2]);
 e.dropGroup(2);assert.deepEqual(e.soldierGroups(),[]);
});
test('the bar says how many, which group is picked and of what kinds',()=>{
 const us=[man(1),man(2),man(3,'archer')],e=engineOf(us);pick(us,[1,2]);e.saveGroup();
 let v=soldierView(e);assert.equal(v.army,3);assert.equal(v.saved,true);assert.equal(v.groups[0].on,true);assert.deepEqual(v.kinds,[]);
 pick(us,[1,2,3]);v=soldierView(e);assert.equal(v.all,true);assert.equal(v.saved,false);assert.deepEqual(v.kinds,[['spearman',2],['archer',1]]);
});
test('Run: whoever is picked is told to run, and told to walk when it is pressed again',()=>{
 const us=[man(1),man(2)],e=engineOf(us);pick(us,[1]);
 e.toggleRun();e.toggleRun();
 assert.deepEqual(e.sent,[{kind:'pace',unitIds:[1],run:true},{kind:'pace',unitIds:[1],run:false}]);
});
test('the order to run is kept by those on their way, and refused for nobody',()=>{
 const u={...man(7),order:'move',tx:50,tz:0},g={state:{units:[u],time:100}};
 tellTwice(g,[u],50,0);assert.equal(hurried(g,u),false);
 assert.equal(applyEngineCommand(g,{kind:'pace',unitIds:[7],run:true}).accepted,true);assert.equal(hurried(g,u),true);
 assert.equal(applyEngineCommand(g,{kind:'pace',unitIds:[7],run:false}).accepted,true);assert.equal(hurried(g,u),false);
 assert.equal(applyEngineCommand(g,{kind:'pace',unitIds:[99],run:true}).accepted,false);
});
