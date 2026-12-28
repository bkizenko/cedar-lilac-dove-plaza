import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import test from 'node:test';
import {Game} from '../src/game/sim.ts';
import {supplyApproach} from '../src/game/campAnchor.ts';
import {callVillageDefense} from '../src/game/defense.ts';
import {cloudsOf,gunCount} from '../src/game/arms/gunfire.ts';
import {gunsReady,issueGun} from '../src/game/arms/issueGun.ts';
import {arrowsOf,QUIVER_RULES,spendArrow} from '../src/game/arms/quiver.ts';
import {armFromStock} from '../src/game/armingCall.ts';
import {withdrawingRaider} from '../src/game/demobilization.ts';
import {unitEraIssue} from '../src/game/methodGates.ts';
import {decodeGame,encodeGame,validateGameSnapshotForWrite} from '../src/game/persistence.ts';
import {serializeStoredSave} from '../src/game/storageCodec.ts';
import {standDownKeepArms,takeUpArms} from '../src/game/soldierLife.ts';
import {coreStartOptions,defaultStartOptions,newWorldArgs} from '../src/game/startOptions.ts';
import {seededRandom} from './year100-witness.mjs';

const TEAM=1;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const rack=g=>[g.tribe(TEAM).items.rifle,g.tribe(TEAM).items.gunpowder];

function ring(g,center,from,to,fits){
 for(let radius=from;radius<=to;radius+=2){
  for(let i=0;i<32;i++){
   const angle=i*Math.PI/16,x=center.x+radius*Math.cos(angle),z=center.z+radius*Math.sin(angle);
   if(g.walkable(x,z)&&g.workBoard.connected(g,center.x,center.z,x,z)&&fits({x,z}))return {x,z};
  }
 }
 assert.fail(`No connected site in ${from}–${to} m ring`);
}

function step(g,seconds,done,label,diagnose=()=>({})){
 const end=g.state.time+seconds;
 while(g.state.time<end&&!done()){
  const before=g.state.time;
  g.state.paused=false;g.step(.1);
  assert.ok(g.state.time>before,'simulation advances');
  assert.deepEqual(g.simulationErrors,[]);
 }
 assert.ok(done(),label+' '+JSON.stringify(diagnose()));
}

function setup(t){
 const random=Math.random;
 t.after(()=>{Math.random=random;});
 Math.random=seededRandom(18452).next;
 const {request}=newWorldArgs(coreStartOptions({...defaultStartOptions(),startAge:6,seed:42}));
 const g=new Game();
 g.reset(42,21,request);g.enterIsland();
 const hall=g.state.buildings.find(b=>b.team===TEAM&&b.type==='townhall');
 const actor=g.state.units.find(u=>u.team===TEAM&&u.type==='worker'&&u.id%6!==0&&!u.maturesAt);
 const player=g.state.units.find(u=>u.team===0&&u.type==='worker');
 assert.ok(hall&&actor&&player);
 Object.assign(g.state,{units:[player,actor],buildings:[hall],wildlife:[],autoWorkEnabled:false,
  weather:'clear',weatherT:10000,raidT:10000,birthT:10000,visitorTimer:900,nightWork:true,conflict:'balanced'});
 g.calamityT=10000;delete g.state.fullAutonomy;
 for(const tribe of g.state.tribes)tribe.thinkT=10000;
 const stock=g.tribe(TEAM);
 Object.assign(stock,{items:{rifle:1,gunpowder:2},wood:0,food:1200,foodLots:{provisions:1200},spears:0,blades:0,bows:0});
 Object.assign(g.tribe(0),{items:{rifle:5,gunpowder:10}});
 player.jobLock=true;g.tribe(3).alive=true;
 if(stock.survival)stock.survival.waterLiters=100;
 g.rebuildWalk();
 const frontage=supplyApproach(g,actor,hall);assert.ok(frontage);
 Object.assign(actor,frontage,{y:g.height(frontage.x,frontage.z),job:'wood',jobLock:true,homeHall:hall.id,order:'idle'});
 g.invalidateRoute(actor);
 const tree=g.state.trees.filter(n=>n.amount>=20&&distance(n,hall)<95&&g.walkable(n.x,n.z)&&g.workBoard.connected(g,actor.x,actor.z,n.x,n.z))
  .sort((a,b)=>distance(a,hall)-distance(b,hall))[0];
 assert.ok(tree,'a reachable generated tree supplies a timber load');
 g.state.trees=[tree];
 assert.equal(unitEraIssue(g,'rifleman',TEAM),null);
 return {g,hall,actor,tree};
}

function alarm(g,hall,actor){
 const mark=ring(g,actor,16,24,p=>distance(p,hall)>15);
 const escape=ring(g,mark,60,80,p=>distance(p,hall)>68);
 const foe=g.spawnUnit('spearman',mark.x,mark.z,3);
 foe.hp=foe.maxHp*.44;foe.order='attack';foe.target=actor;
 foe.seaRaid={...escape,goalX:hall.x,goalZ:hall.z,phase:'raid',thinkAt:0,departAt:g.state.time+480};
 assert.equal(callVillageDefense(g,hall,[foe],false,TEAM).ready,1);
 assert.equal(actor.type,'rifleman');
 assert.equal(actor.emergency?.autoArmed,true);
 assert.equal(actor.emergency.job,'wood');assert.equal(actor.emergency.jobLock,true);
 assert.deepEqual(rack(g),[0,0]);
 return foe;
}

test('two temporary rifle loans preserve rounds, return one rifle and resume civilian work',t=>{
 const {g,hall,actor}=setup(t);
 const first=alarm(g,hall,actor);
 assert.equal(arrowsOf(actor),QUIVER_RULES.full);
 const firstKit=gunCount(g,actor);assert.ok(firstKit);
 step(g,25,()=>arrowsOf(actor)<QUIVER_RULES.full&&cloudsOf(g).some(c=>c.flash),'the first rifle actually fires',
  ()=>({type:actor.type,order:actor.order,foe:first.hp,loads:arrowsOf(actor),rack:rack(g)}));
 const spent=arrowsOf(actor);
 const raw=JSON.parse(JSON.stringify(encodeGame(g)));
 validateGameSnapshotForWrite(raw);
 if(process.env.HW_RIFLE_LOAN_FIXTURE)writeFileSync(process.env.HW_RIFLE_LOAN_FIXTURE,JSON.stringify({
  payload:serializeStoredSave(raw),actor:actor.id,hall:hall.id,foe:first.id,spent,time:g.state.time,
 }));
 const loaded=decodeGame(raw);
 const borrower=loaded.state.units.find(u=>u.id===actor.id),retreat=loaded.state.units.find(u=>u.id===first.id);
 assert.equal(arrowsOf(borrower),spent);
 assert.deepEqual(rack(loaded),[0,0]);
 const returns=[];
 loaded.observeDefenseKit=(action,u,store)=>action==='return'&&u.id===borrower.id?()=>returns.push({team:store.team,id:store.id}):undefined;
 const receipt=()=>loaded.state.simulationEvents?.recent.find(e=>e.kind==='cargo_delivered'&&e.team===TEAM&&e.actorId===borrower.id&&e.resource==='wood');
 step(loaded,220,receipt,'the rifle comes back and the same villager delivers timber',()=>({type:borrower.type,reason:borrower.workReason,rack:rack(loaded)}));
 assert.ok(!retreat||retreat.hp<=0||withdrawingRaider(retreat)||!loaded.state.units.includes(retreat));
 assert.deepEqual(returns,[{team:TEAM,id:hall.id}]);assert.deepEqual(rack(loaded),[1,0]);
 assert.equal(borrower.type,'worker');assert.equal(borrower.job,'wood');assert.equal(borrower.jobLock,true);
 assert.equal(receipt().storeId,hall.id);assert.ok(receipt().amount>0);
 assert.equal(loaded.tribe(0).items.rifle,5);assert.equal(loaded.tribe(0).items.gunpowder,10);

 // The second wave receives a separate two-powder allotment before its loan.
 loaded.tribe(TEAM).items.gunpowder=2;
 const second=alarm(loaded,hall,borrower);
 const secondKit=gunCount(loaded,borrower);
 console.log('rifle reissue',JSON.stringify({first:spent,returned:returns,wood:receipt().amount,second:arrowsOf(borrower),firstKit,secondKit}));
 assert.equal(arrowsOf(borrower),QUIVER_RULES.full,'fresh powder pays for a full belt on the second issue');
 assert.deepEqual(secondKit,firstKit,'no magazine or loading state is inherited');
 step(loaded,35,()=>second.hp<second.maxHp*.42&&(second.hp<=0||withdrawingRaider(second)),'the second raid is repelled',
  ()=>({foe:second.hp,order:borrower.order,reason:borrower.workReason}));
 step(loaded,110,()=>returns.length===2,'the second rifle is physically returned');
 assert.deepEqual(returns,[{team:TEAM,id:hall.id},{team:TEAM,id:hall.id}]);
 assert.deepEqual(rack(loaded),[1,0]);
 assert.equal(borrower.type,'worker');assert.equal(borrower.job,'wood');assert.equal(borrower.jobLock,true);
 validateGameSnapshotForWrite(encodeGame(loaded));
});

test('rifle readiness counts only complete rifle and powder pairs',t=>{
 const {g,actor}=setup(t),stock=g.tribe(TEAM);
 for(const [rifles,powder,ready] of [[40,1.999,0],[40,2,1],[40,3.5,1],[1.75,10,1],[40,undefined,0]]){
  stock.items={rifle:rifles,gunpowder:powder};
  assert.equal(gunsReady(g,TEAM),ready,`${rifles} rifles with ${powder} powder`);
 }
 stock.items={rifle:10,gunpowder:3.5};
 assert.ok(issueGun(g,actor));
 assert.deepEqual(rack(g),[9,1.5]);
 assert.equal(gunsReady(g,TEAM),0);
 assert.ok(spendArrow(actor));
 assert.equal(standDownKeepArms(g,[actor],true),1);
 assert.equal(actor.reserve?.type,'rifleman');
 stock.items.gunpowder=2;
 assert.equal(issueGun(g,actor),false);
 assert.equal(armFromStock(g,actor),false);
 assert.deepEqual(rack(g),[9,2]);
 assert.ok(takeUpArms(actor));
 assert.equal(arrowsOf(actor),QUIVER_RULES.full-1);
});
