import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {applyEngineCommand,isEngineDispatchCommand} from '../src/game/engineDispatch.ts';
import {beginExpedition,expeditionAI} from '../src/game/journeys.ts';
import {decodeGame,encodeGame} from '../src/game/persistence.ts';

function setup(){
 const g=new Game();
 g.reset(123456);g.enterIsland();
 const u=g.state.units.find(a=>a.team===0&&a.type==='worker'&&a.maturesAt===undefined);
 const home=g.campOf(0);
 Object.assign(g.tribe(0),{food:200,foodLots:{provisions:200}});
 u.x=home.x;u.z=home.z;
 assert.ok(beginExpedition(g,u));
 u.order='explore';
 return {g,u,command:{kind:'recall-explorer',unitId:u.id}};
}

test('solo recall targets the named explorer across a save and returns packed food once',()=>{
 const {g,u,command}=setup();
 const packed=u.expedition.food;
 assert.ok(packed>0);assert.equal(g.tribe(0).food,200-packed);
 const owner=decodeGame(encodeGame(g));
 const scout=owner.state.units.find(a=>a.id===u.id);
 const other=owner.state.units.find(a=>a.team===0&&a.id!==u.id);
 const prior=other.order;
 assert.ok(isEngineDispatchCommand(command));
 const reply=applyEngineCommand(owner,structuredClone(command),{selectedUnitIds:[other.id]});
 assert.equal(reply.accepted,true,reply.reason);
 assert.equal(reply.reason,'Recall ordered');
 assert.equal(other.order,prior);
 assert.equal(scout.order,'move');
 assert.ok(scout.expedition.returning);
 assert.ok(!u.expedition.returning);
 assert.equal(owner.tribe(0).food,200-packed);
 assert.equal(applyEngineCommand(owner,command).accepted,false);
 assert.equal(expeditionAI(owner,scout,1),false);
 assert.equal(scout.expedition,undefined);
 assert.equal(owner.tribe(0).food,200);
 assert.equal(applyEngineCommand(owner,command).accepted,false);
 assert.equal(owner.tribe(0).food,200);
});

test('stale, foreign, malformed or interrupted solo recalls cannot divert a resident',()=>{
 const {g,u,command}=setup();
 for(const unitId of [null,'1',undefined,1.5])assert.equal(isEngineDispatchCommand({...command,unitId}),false);
 for(const patch of [{team:1},{hp:0},{prisoner:true},{order:'hold'},{emergency:{defending:true}}]){
   const [key]=Object.keys(patch),prior=u[key];
   Object.assign(u,patch);
   assert.equal(applyEngineCommand(g,command).accepted,false,key);
   assert.ok(!u.expedition.returning);
   u[key]=prior;
 }
 assert.equal(applyEngineCommand(g,{...command,unitId:g.id()}).accepted,false);
});
