import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import test from 'node:test';
import {Game} from '../src/game/sim.ts';
import {breakAndRun,ownSpot,safetyFrom} from '../src/game/battle.ts';
import {queueStandDown} from '../src/game/demobilization.ts';
import {applyEngineCommand} from '../src/game/engineDispatch.ts';
import {supplyApproach} from '../src/game/campAnchor.ts';
import {coreStartOptions,defaultStartOptions,newWorldArgs} from '../src/game/startOptions.ts';
import {decodeGame,encodeGame,validateGameSnapshotForWrite} from '../src/game/persistence.ts';
import {serializeStoredSave} from '../src/game/storageCodec.ts';
import {run} from './helpers/age-buildings.mjs';

const shore={
 refuge:{x:-39,z:307},
 offset:{x:-44.8638250362736,z:309.5458900101872},
 defender:{x:-71.84147809382833,z:298.2001524665143},
 enemy:{x:-79.56888470414087,z:296.1296001056941},
 hall:{x:-77.61845068018121,z:281.1230746211531},
};
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const reachable=(g,a,b)=>g.workBoard.connected(g,a.x,a.z,b.x,b.z);
function place(g,u,p){
 Object.assign(u,{x:p.x,z:p.z,y:g.height(p.x,p.z),tx:p.x,tz:p.z,vx:0,vz:0,stuckT:0});
 g.invalidateRoute(u);
}
function save(g){
 const raw=JSON.parse(JSON.stringify(encodeGame(g)));
 validateGameSnapshotForWrite(raw);
 return raw;
}

test('a defender fleeing beside a split bank keeps a reachable refuge and returns to actual work after Continue',()=>{
 const {request}=newWorldArgs(coreStartOptions({...defaultStartOptions(),startAge:6,seed:42}));
 const opening=new Game();
 opening.reset(42,21,request);opening.enterIsland();
 const u=opening.state.units.find(u=>u.team===0&&u.id===2565&&u.type==='worker'&&!u.maturesAt);
 const tree=opening.state.trees.find(t=>t.id===1289);
 assert.ok(u&&tree);
 const hall=opening.makeBld('townhall',shore.hall.x,shore.hall.z,0);
 Object.assign(opening.state,{units:[u],buildings:[hall],trees:[tree],wildlife:[],livestock:[],autoWorkEnabled:false,
  weather:'clear',weatherT:10000,raidT:10000,birthT:10000,visitorTimer:900,nightWork:true,conflict:'balanced'});
 delete opening.state.fullAutonomy;
 opening.calamityT=10000;
 for(const t of opening.state.tribes)t.thinkT=10000;
 opening.tribe(3).alive=true;
 const stock=opening.tribe(0);
 Object.assign(stock,{spears:1,bows:0,blades:0,items:{},wood:0,food:1200,foodLots:{provisions:1200}});
 if(stock.survival)stock.survival.waterLiters=100;
 opening.rebuildWalk();
 place(opening,u,shore.defender);
 const frontage=supplyApproach(opening,u,hall);
 assert.ok(frontage);
 place(opening,u,frontage);u.homeHall=hall.id;
 opening.selectEntity(u);opening.assignJob('wood');
 assert.ok(applyEngineCommand(opening,{kind:'arm-town',hall:hall.id,empire:false}).accepted);
 opening.clearSelect();
 run(opening,25,()=>u.militia);
 assert.equal(u.emergency?.autoArmed,true);
 assert.equal(u.type,'spearman');assert.equal(stock.spears,0);
 queueStandDown(opening,u,true);
 assert.equal(u.job,'wood');assert.equal(u.jobLock,true);

 place(opening,u,shore.defender);
 // The new contact happens while the borrower is already due to take the spear back.
 const foe=opening.spawnUnit('spearman',shore.enemy.x,shore.enemy.z,3);
 foe.order='attack';foe.target=u;
 const refuge=safetyFrom(opening,u,[foe]);
 assert.ok(distance(refuge,shore.refuge)<.001);
 assert.ok(opening.walkable(refuge.x,refuge.z)&&reachable(opening,u,refuge));
 assert.ok(opening.walkable(shore.offset.x,shore.offset.z));
 assert.equal(reachable(opening,u,shore.offset),false,'both destinations are dry, on different banks');
 const wet=Array.from({length:15},(_,i)=>({x:refuge.x+(shore.offset.x-refuge.x)*i/14,z:refuge.z+(shore.offset.z-refuge.z)*i/14}))
  .some(p=>opening.height(p.x,p.z)<opening.waterAt(p.x,p.z));
 assert.ok(wet,'natural water divides the two dry destinations');
 const open=ownSpot(opening,u,shore.defender);
 assert.ok(distance(open,shore.defender)>3&&reachable(opening,u,open),'room on the home bank still uses a personal offset');

 u.hp=u.maxHp*.15;
 breakAndRun(opening,u,'Badly wounded');
 assert.ok(u.rout&&u.demobilizing);
 console.log('bank destination',JSON.stringify({actor:u.id,refuge,rout:u.rout,connected:reachable(opening,u,u.rout)}));
 assert.ok(reachable(opening,u,u.rout),'the rout cannot target the far bank');
 assert.ok(distance(u.rout,refuge)<.001,'keep the connected refuge when the offset crosses water');
 assert.equal(stock.spears,0);

 // Continue with the route in progress just after the last threat leaves.
 opening.state.units=opening.state.units.filter(person=>person!==foe);
 const raw=save(opening);
 if(process.env.HW_RETREAT_BANK_FIXTURE)writeFileSync(process.env.HW_RETREAT_BANK_FIXTURE,JSON.stringify({
  payload:serializeStoredSave(raw),actor:u.id,hall:hall.id,time:opening.state.time,refuge,offset:shore.offset,
 }));
 const g=decodeGame(raw),actor=g.state.units.find(p=>p.id===u.id);
 assert.ok(actor.rout&&reachable(g,actor,actor.rout));
 assert.equal(reachable(g,actor,shore.offset),false);
 const returns=[];
 g.observeDefenseKit=(action,person,cache)=>action==='return'&&person.id===actor.id?()=>returns.push(cache.id):undefined;
 const receipt=()=>g.state.simulationEvents?.recent.find(e=>e.kind==='cargo_delivered'&&e.actorId===actor.id&&e.resource==='wood');
 run(g,260,()=>!!receipt());
 assert.deepEqual(returns,[hall.id]);
 assert.equal(g.tribe(0).spears,1);
 assert.equal(actor.type,'worker');assert.equal(actor.job,'wood');assert.equal(actor.jobLock,true);
 assert.equal(receipt().storeId,hall.id);assert.ok(receipt().amount>0);
 console.log('bank return',JSON.stringify({actor:actor.id,returns,timber:receipt().amount,spears:g.tribe(0).spears}));
 save(g);
});
