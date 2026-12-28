import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {writeFileSync} from 'node:fs';
import test from 'node:test';
import {Game} from '../src/game/sim.ts';
import {reachedSupplyDrop,supplyApproach} from '../src/game/campAnchor.ts';
import {acceptPrisonerSurrender,presentPrisonerGuard,releasePrisoner} from '../src/game/captivity.ts';
import {enableCombatDoctrine} from '../src/game/combatDoctrine.ts';
import {assignGuardDuty,dutyOf} from '../src/game/guardDuty.ts';
import {callVillageDefense} from '../src/game/defense.ts';
import {withdrawingRaider} from '../src/game/demobilization.ts';
import {decodeGame,encodeGame,validateGameSnapshotForWrite} from '../src/game/persistence.ts';
import {serializeStoredSave} from '../src/game/storageCodec.ts';
import {initializeSurvival} from '../src/game/survivalNeeds.ts';
import {seededRandom} from './year100-witness.mjs';

const TEAM=1;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const terrain=g=>createHash('sha256').update(JSON.stringify({
 heights:Array.from(g.world.heights),rivers:g.world.rivers,features:g.world.features,
})).digest('hex');

function ring(g,center,from,to,fits){
 for(let radius=from;radius<=to;radius+=2){
  for(let i=0;i<32;i++){
   const angle=i*Math.PI/16;
   const x=center.x+radius*Math.cos(angle),z=center.z+radius*Math.sin(angle);
   const point={x,z,y:g.height(x,z)};
   if(g.walkable(x,z)&&g.workBoard.connected(g,center.x,center.z,x,z)&&fits(point))return point;
  }
 }
 assert.fail(`No connected site in ${from}–${to} m ring`);
}

function step(g,seconds,done,label,diagnose=()=>({})){
 const end=g.state.time+seconds;
 while(g.state.time<end&&!done()){
  const before=g.state.time;
  g.state.paused=false;
  g.step(.1);
  assert.ok(g.state.time>before,'simulation advances');
  assert.deepEqual(g.simulationErrors,[]);
 }
 assert.ok(done(),label+' '+JSON.stringify(diagnose()));
}

function newRaider(g,point,hall,victim){
 const escape=ring(g,point,58,78,p=>distance(p,hall)>74);
 const e=g.spawnUnit('spearman',point.x,point.z,3);
 e.hp=e.maxHp*.44;
 e.seaRaid={x:escape.x,z:escape.z,goalX:hall.x,goalZ:hall.z,phase:'raid',thinkAt:0,departAt:g.state.time+480};
 e.order='attack';e.target=victim;
 return e;
}
const repelled=e=>e.hp<e.maxHp*.42&&(e.hp<=0||withdrawingRaider(e));

test('generated rival custody keeps the spear through Continue and resumes locked wood work',t=>{
 const originalRandom=Math.random;
 t.after(()=>{Math.random=originalRandom;});
 Math.random=seededRandom(74451).next;
 const g=new Game();g.reset(42,21,{size:1040,layout:'pangaea',flowFieldVersion:1,mountainVersion:1});g.enterIsland();
 enableCombatDoctrine(g);
 const before=terrain(g);
 const u=g.state.units.find(p=>p.team===TEAM&&p.type==='worker');
 const player=g.state.units.find(p=>p.team===0&&p.type==='worker');
 assert.ok(u&&player);
 const home={x:u.x,z:u.z};
 Object.assign(g.state,{
  units:[player,u],buildings:[],wildlife:[],campSites:(g.state.campSites??[]).filter(p=>p.team===0),
  autoWorkEnabled:false,nightWork:true,weather:'clear',weatherT:10000,raidT:10000,birthT:10000,
  visitorTimer:900,conflict:'balanced',survivalVersion:1,
 });
 g.calamityT=10000;
 delete g.state.fullAutonomy;
 for(const tribe of g.state.tribes)tribe.thinkT=10000;
 const stock=g.tribe(TEAM);
 Object.assign(stock,{alive:true,age:2,wood:0,stone:0,food:1000,foodLots:{provisions:1000},spears:1,bows:0,blades:0,items:{},stoneStage:0});
 Object.assign(g.tribe(0),{spears:5,food:1000,foodLots:{provisions:1000}});
 g.tribe(3).alive=true;
 player.jobLock=true;
 initializeSurvival(g);stock.survival.waterLiters=100;
 const site=ring(g,home,8,52,p=>g.placementIssue('townhall',p.x,p.z,TEAM)===null);
 const hall=g.makeBld('townhall',site.x,site.z,TEAM);
 g.state.buildings.push(hall);g.rebuildWalk();
 const frontage=supplyApproach(g,u,hall);assert.ok(frontage);
 Object.assign(u,frontage,{y:g.height(frontage.x,frontage.z),job:'wood',jobLock:true,homeHall:hall.id});
 const tree=g.state.trees.filter(n=>n.amount>=29&&distance(n,hall)<55&&g.walkable(n.x,n.z)&&g.workBoard.connected(g,frontage.x,frontage.z,n.x,n.z))
  .sort((a,b)=>distance(a,hall)-distance(b,hall))[0];
 assert.ok(tree,'real connected tree on generated terrain');
 g.state.trees=[tree];
 const retreatSite=ring(g,frontage,34,42,p=>distance(p,hall)>32);
 const firstPoint=ring(g,frontage,19,28,p=>distance(p,retreatSite)>42);
 const first=newRaider(g,firstPoint,hall,u);
 assert.equal(callVillageDefense(g,hall,[first],false,TEAM).ready,1);
 assert.ok(u.emergency?.autoArmed);assert.equal(stock.spears,0);
 const info=(p=u,game=g)=>({time:game.state.time,x:p.x,z:p.z,order:p.order,reason:p.workReason,hp:p.hp,target:p.target?.id,returning:p.demobilizing,emergency:p.emergency});
 step(g,40,()=>repelled(first),'first raid is repelled',()=>({defender:info(),foe:info(first)}));

 Object.assign(u,retreatSite);g.invalidateRoute(u);
 assert.equal(reachedSupplyDrop(g,u),undefined);
 assert.ok(supplyApproach(g,u,hall));
 step(g,35,()=>u.demobilizing,'a physical return is pending',info);
 assert.equal(stock.spears,0);
 const captiveSpot=ring(g,u,2,8,()=>true);
 const guardSpot=ring(g,captiveSpot,2,6,p=>distance(p,u)>1.5);
 const guard=g.spawnUnit('spearman',guardSpot.x,guardSpot.z,TEAM);
 guard.order='hold';
 const captive=g.spawnUnit('worker',captiveSpot.x,captiveSpot.z,2);
 delete captive.maturesAt;
 const surrender=acceptPrisonerSurrender(g,captive,TEAM);
 assert.ok(surrender.accepted,surrender.reason);
 const assigned=g.guardPrisoner(captive.id,u.id);
 assert.ok(assigned.accepted,assigned.reason);
 step(g,65,()=>captive.prisoner?.phase==='custody','the escort reaches custody',info);

 // A separate survivor of the first wave is already withdrawing. Keep its
 // feet still to isolate the second alarm from any actual renewed contact here.
 const stalled=ring(g,u,13,19,p=>distance(p,hall)<28);
 const escape=ring(g,stalled,65,82,p=>distance(p,hall)>74);
 const withdrawing=g.spawnUnit('spearman',stalled.x,stalled.z,3);
 const retreatPace=withdrawing.speed;
 Object.assign(withdrawing,{speed:0,order:'move',seaRaid:{x:escape.x,z:escape.z,goalX:hall.x,goalZ:hall.z,
  phase:'retreat',thinkAt:0,departAt:g.state.time+480}});
 const secondPoint=ring(g,frontage,46,58,p=>distance(p,u)>50&&distance(p,captive)>53&&distance(p,withdrawing)<58&&distance(p,hall)<65);
 const guardPoint=ring(g,secondPoint,3,7,()=>true);
 Object.assign(guard,guardPoint,{order:'hold'});
 g.invalidateRoute(guard);
 const post=assignGuardDuty(g,guard.id,'post',guard.x,guard.z);
 assert.ok(post.accepted,post.reason);
 const second=newRaider(g,secondPoint,hall,guard);
 step(g,20,()=>guard.emergency?.defending&&guard.target===second,'the distant guard responds',()=>({guard:info(guard),foe:info(second)}));
 assert.ok(withdrawingRaider(withdrawing)&&distance(u,withdrawing)<25);
 assert.equal(presentPrisonerGuard(g,captive)?.id,u.id,JSON.stringify({resident:info(),guard:info(guard),
  withdrawing:info(withdrawing),second:info(second),retreatDistance:distance(u,withdrawing),secondDistance:distance(u,second)}));
 assert.equal(stock.spears,0);

 const raw=JSON.parse(JSON.stringify(encodeGame(g)));
 assert.equal(raw.state.worldgenVersion,21);
 assert.equal(raw.state.worldOptions.flowFieldVersion,1);
 validateGameSnapshotForWrite(raw);
 assert.equal(terrain(g),before);
 const loaded=decodeGame(raw);
 assert.equal(terrain(loaded),before);
 const lookup=id=>loaded.state.units.find(p=>p.id===id);
 const borrower=lookup(u.id),survivor=lookup(captive.id),defender=lookup(guard.id),attacker=lookup(second.id);
 assert.equal(presentPrisonerGuard(loaded,survivor)?.id,borrower.id);
 assert.equal(loaded.tribe(TEAM).spears,0);
 assert.equal(defender.target?.id,attacker.id);
 if(process.env.HW_MODERN_RIVAL_FIXTURE)writeFileSync(process.env.HW_MODERN_RIVAL_FIXTURE,JSON.stringify({
  payload:serializeStoredSave(raw),actor:u.id,captive:captive.id,guard:guard.id,foe:second.id,hall:hall.id,withdrawing:withdrawing.id,retreatPace,terrain:before,time:g.state.time,
 }));
 const returns=[];
 loaded.observeDefenseKit=(action,person,store)=>action==='return'&&person.id===borrower.id?()=>returns.push({team:store.team,id:store.id}):undefined;
 step(loaded,50,()=>repelled(attacker),'the second raid is repelled',()=>({guard:info(defender,loaded),foe:info(attacker,loaded)}));
 assert.equal(presentPrisonerGuard(loaded,survivor)?.id,borrower.id);
 assert.deepEqual(returns,[]);
 assert.equal(loaded.tribe(TEAM).spears,0);
 assert.ok(releasePrisoner(loaded,survivor.id));
 step(loaded,70,()=>returns.length===1,'the spear reaches the rival hall',()=>info(borrower,loaded));
 const survivorOfFirstWave=lookup(withdrawing.id);
 assert.ok(withdrawingRaider(survivorOfFirstWave)&&distance(borrower,survivorOfFirstWave)<25);
 // Let the stalled survivor finish their getaway before measuring work.
 survivorOfFirstWave.speed=retreatPace;
 const receipt=()=>loaded.state.simulationEvents?.recent.find(r=>r.kind==='cargo_delivered'&&r.actorId===u.id&&r.team===TEAM&&r.resource==='wood');
 step(loaded,180,receipt,'the former borrower delivers timber',()=>({borrower:info(borrower,loaded),returns,stock:loaded.tribe(TEAM).spears}));
 assert.equal(receipt().storeId,hall.id);
 assert.ok(receipt().amount>0);
 assert.deepEqual(returns,[{team:TEAM,id:hall.id}]);
 assert.equal(loaded.tribe(TEAM).spears,1);
 assert.equal(loaded.tribe(0).spears,5);
 assert.equal(borrower.type,'worker');assert.equal(borrower.job,'wood');assert.equal(borrower.jobLock,true);
 assert.equal(defender.type,'spearman');assert.equal(dutyOf(loaded,defender)?.kind,'post');
 validateGameSnapshotForWrite(encodeGame(loaded));
 console.log('modern rival return',JSON.stringify({terrain:before,actor:u.id,hall:hall.id,tree:tree.id,time:receipt().timeSeconds,retreatDistance:distance(u,withdrawing),secondDistance:distance(u,second),wood:receipt().amount,playerSpears:5,returns}));
});
