import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {beginWaterCollection,initializeSurvival,SURVIVAL_RULES,waterCollectionAI} from '../src/game/survivalNeeds.ts';
import {decodeGame,encodeGame,validateGameSnapshotForWrite} from '../src/game/persistence.ts';
import {supplyApproach} from '../src/game/campAnchor.ts';

function setup(){
 const g=new Game();
 g.reset(42,10,{size:1040,layout:'pangaea'});
 g.enterIsland();
 initializeSurvival(g);
 g.exploredAt=()=>true;
 for(const p of g.state.units)Object.assign(p,{order:'hold',jobLock:true});
 const u=g.state.units.find(p=>p.team===0&&p.type==='worker');
 Object.assign(u,{selected:true,jobLock:false,order:'idle'});
 assert.equal(beginWaterCollection(g).actorId,u.id);
 return {g,u};
}

test('idle carriers resume the same bank and partial fill, then deliver once after a strict reload',()=>{
 const {g,u}=setup(),w=u.waterWork,stock=g.tribe(0).survival;
 const before=stock.waterLiters,delivered=stock.waterDeliveredLiters;
 u.order='idle';
 g.workerAI(u,.1);
 assert.equal(u.order,'hold');
 assert.equal(u.waterWork,w);
 assert.equal(w.phase,'outbound');
 assert.equal(w.liters,0);
 u.x=w.bankX;u.z=w.bankZ;
 waterCollectionAI(g,u,1);
 assert.equal(w.phase,'collecting');
 assert.equal(w.progressSeconds,1);
 u.order='idle';
 g.workerAI(u,1);
 assert.equal(w.progressSeconds,2);
 assert.equal(u.order,'hold');
 waterCollectionAI(g,u,SURVIVAL_RULES.collectSeconds);
 const load=w.liters;
 assert.equal(w.phase,'returning');
 assert.ok(load>0);
 assert.equal(stock.waterLiters,before);
 u.order='idle';
 const raw=JSON.parse(JSON.stringify(encodeGame(g)));
 validateGameSnapshotForWrite(structuredClone(raw));
 const game=decodeGame(raw),v=game.state.units.find(p=>p.id===u.id);
 assert.equal(v.waterWork.liters,load);
 const restored=game.tribe(0).survival;
 game.workerAI(v,.1);
 assert.equal(v.order,'hold');
 assert.equal(v.waterWork.liters,load);
 assert.equal(restored.waterLiters,before);
 const spot=supplyApproach(game,v,game.nearestDrop(v.x,v.z,v.team));
 assert.ok(spot);
 v.x=spot.x;v.z=spot.z;
 game.workerAI(v,.1);
 assert.equal(v.waterWork,undefined);
 assert.equal(v.order,'idle');
 assert.equal(waterCollectionAI(game,v,.1),false);
 assert.equal(restored.waterDeliveredLiters,delivered+load);
 assert.equal(restored.waterLiters,before+load);
});

test('idle recovery respects paused jobs, other assignments, emergencies, and explicit orders',()=>{
 const {g,u}=setup();
 for(const change of [{order:'move'},{order:'attack'},{order:'build'},{order:'gather'},
  {order:'return'},{recalled:true},{emergency:{defending:true}},{productionProjectId:17},
  {carry:1},{resting:true},{militia:true},{waterWork:{...u.waterWork,paused:true}}]){
  const actor={...u,order:'idle',...change};
  const work=structuredClone(actor.waterWork);
  assert.equal(waterCollectionAI(g,actor,.1),false);
  assert.equal(actor.order,change.order??'idle');
  assert.deepEqual(actor.waterWork,work);
 }
});

test('the same recovery applies to rival workers and keeps cargo if every drop is blocked',()=>{
 const {g,u}=setup();
 const actor={...u,team:1,order:'idle',waterWork:{...u.waterWork,phase:'returning',liters:24}};
 // Camps survive loss of a hall. Block both building and camp approaches.
 g.walkable=()=>false;
 g.interactionSpot=()=>null;
 const stock=g.tribe(1).survival,before=stock.waterLiters;
 assert.equal(waterCollectionAI(g,actor,.1),true);
 assert.equal(actor.order,'hold');
 assert.equal(actor.waterWork.liters,24);
 assert.equal(stock.waterLiters,before);
 assert.match(actor.workReason,/waiting for a reachable/);
});
