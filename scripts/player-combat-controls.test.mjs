import test from 'node:test';
import assert from 'node:assert/strict';
import {moment} from '../src/game/strike.ts';
import {Game} from '../src/game/sim.ts';
import {Engine} from '../src/game/engine.ts';
import {boxPlayerCombatants,sameKindOnScreen} from '../src/game/playerCombatSelection.ts';
import {applyEngineCommand,isEngineDispatchCommand} from '../src/game/engineDispatch.ts';

const project=(x,y,z)=>({x,y:z});
const screen={minx:0,maxx:100,miny:0,maxy:100};
function fixture(){
 const g=new Game();g.reset(42,10,{size:1040,layout:'pangaea'});g.enterIsland();g.world.heights.fill(4);
 g.state.units=[];g.state.buildings=[g.makeBld('townhall',0,38,0)];g.state.autoWorkEnabled=false;g.vision.fill(2);g.rebuildWalk();
 const spear=g.spawnUnit('spearman',30,38,0),other=g.spawnUnit('spearman',40,38,0),archer=g.spawnUnit('archer',35,40,0),worker=g.spawnUnit('worker',32,40,0),foe=g.spawnUnit('spearman',45,38,3),far=g.spawnUnit('spearman',120,38,0);
 g.tribe(3).hostile=true;
 for(const u of g.state.units){u.order='hold';u.y=4;}
 return {g,spear,other,archer,worker,foe,far};
}
function engine(f,worker=false){
 const e=Object.create(Engine.prototype),commands=[],selection=[];
 e.game=f.g;e.canvas={clientWidth:100,clientHeight:100,focus(){}};
 e.attackMoveArmed=false;e.pushHud=()=>{};e.presentationNotice=()=>{};
 let target=null;
 e.view={project,pickEntity:()=>target,groundAt:()=>({x:65,z:38})};
 e.dispatch=async command=>{commands.push(command);return applyEngineCommand(f.g,command);};
 if(worker)e.workerHost={select:s=>{selection.push(s);}};
 return{e,commands,selection,aim:u=>{target=u;}};
}

test('drag prioritizes only owned fighters, retains a plain worker/raider fallback and selects armed militia',()=>{
 const f=fixture(),{g,spear,other,archer,worker,foe}=f;
 const hidden=g.spawnUnit('spearman',33,38,0);hidden.shelterId=1;
 const dead=g.spawnUnit('spearman',34,38,0);dead.hp=0;
 assert.deepEqual(boxPlayerCombatants(g.state.units,screen,project),[spear.id,other.id,archer.id]);
 assert.equal(boxPlayerCombatants(g.state.units,{minx:31,maxx:33,miny:39,maxy:41},project),null);
 worker.militia=true;
 assert.deepEqual(boxPlayerCombatants(g.state.units,screen,project),[spear.id,other.id,archer.id,worker.id]);
 assert.ok(!boxPlayerCombatants(g.state.units,screen,project).includes(foe.id));
});
test('double-click uses input time and selects only the same kind in view',t=>{
 let handledAt=1200;
 t.mock.method(performance,'now',()=>handledAt);
 const f=fixture(),{g,spear,other,archer,worker,foe}=f;
 const hidden=g.spawnUnit('spearman',37,38,0);hidden.shelterId=1;
 assert.deepEqual(sameKindOnScreen(g.state.units,spear,screen,project),[spear.id,other.id]);
 assert.deepEqual(sameKindOnScreen(g.state.units,foe,screen,project),[]);
 for(const workerSession of [false,true]){
  const x=engine(f,workerSession);g.clearSelect();x.aim(spear);
  assert.equal(x.e.groupDoubleClick(30,38,false,100),false);
  handledAt+=677;
  assert.equal(x.e.groupDoubleClick(30,38,false,101),true,'render stalls do not split a double-click');
  assert.equal(x.e.groupDoubleClick(30,38,false,600),false);
  assert.equal(x.e.groupDoubleClick(30,38,false,951),false,'slow input stays two separate clicks even if processed together');
  if(workerSession)assert.deepEqual(x.selection.at(-1).selectedUnitIds,[spear.id,other.id]);
  else assert.deepEqual(g.selectedUnits().map(u=>u.id),[spear.id,other.id]);
 }
});
test('right-click targets the actual enemy on main and worker paths; ground moves only original soldiers',()=>{
 for(const workerSession of [false,true]){
  const f=fixture(),{g,spear,other,archer,worker,foe}=f,x=engine(f,workerSession);
  g.selectEntity(spear);g.selectEntity(archer,true);x.aim(foe);
  x.e.rightClick(45,38);
  for(const u of [spear,archer]){assert.equal(u.order,'attack');assert.equal(u.target,foe);}
  assert.equal(other.order,'hold');assert.equal(worker.order,'hold');assert.equal(foe.order,'hold');
  if(workerSession)assert.deepEqual(x.commands[0],{kind:'attack',unitIds:[spear.id,archer.id],targetId:foe.id,targetKind:'unit'});
  x.aim(null);x.e.rightClick(65,38);
  // Soldiers sent somewhere deal with whom they meet on the way; men already trading blows are simply pulled out.
  for(const u of [spear,archer]){assert.equal(u.order,'attackmove');assert.equal(u.target,null);}
  for(const u of [spear,archer])moment(u).blowAt=g.state.time;x.e.rightClick(65,38);
  for(const u of [spear,archer]){assert.equal(u.order,'move');assert.equal(u.target,null);}
  assert.equal(other.order,'hold');assert.equal(worker.order,'hold');
  assert.notDeepEqual([spear.tx,spear.tz],[archer.tx,archer.tz]);
 }
});
test('one Attack-Move click resolves to fighter IDs only, and Escape cancels without deselecting',()=>{
 const f=fixture(),{g,spear,archer,worker}=f,x=engine(f);
 g.selectEntity(spear);g.selectEntity(archer,true);g.selectEntity(worker,true);
 x.e.toggleAttackMove();assert.equal(x.e.attackMoveArmed,true);
 assert.equal(x.e.escapeSelection(),true);assert.equal(x.e.attackMoveArmed,false);assert.equal(g.selectedUnits().length,3);
 x.e.toggleAttackMove();x.e.leftClick(65,38,false);
 assert.deepEqual(x.commands[0],{kind:'move',unitIds:[spear.id,archer.id],x:65,z:38,attackMove:true});
 assert.equal(x.e.attackMoveArmed,false);
 for(const u of [spear,archer]){assert.equal(u.order,'attackmove');assert.ok(u.attackDestination);}
 assert.equal(worker.order,'hold');
});
test('typed attack refuses forged, empty, hidden, dead, or unavailable targets without changing orders',()=>{
 const f=fixture(),{g,spear,other,foe}=f;
 const cmd={kind:'attack',unitIds:[spear.id],targetId:foe.id,targetKind:'unit'};
 for(const invalid of [{...cmd,unitIds:[]},{...cmd,unitIds:[foe.id]},{...cmd,unitIds:[spear.id,spear.id]},{...cmd,targetId:other.id},{...cmd,targetId:999999},{...cmd,targetKind:'building'}]){
  assert.equal(applyEngineCommand(g,invalid).accepted,false);assert.equal(spear.order,'hold');
 }
 g.vision.fill(0);assert.equal(applyEngineCommand(g,cmd).accepted,false);g.vision.fill(2);
 foe.hp=0;assert.equal(applyEngineCommand(g,cmd).accepted,false);
 assert.equal(isEngineDispatchCommand(cmd),true);assert.equal(spear.order,'hold');
});
