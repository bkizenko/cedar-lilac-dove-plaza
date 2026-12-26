import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {encodeGame,decodeGame,validateGameSnapshotForWrite} from '../src/game/persistence.ts';
import {applyEngineCommand} from '../src/game/engineDispatch.ts';
import {validPlayerTactical,PLAYER_TACTICS} from '../src/game/playerTactical.ts';
import {mulberry32} from '../src/game/rng.ts';

function battlefield(count=10,flat=true){
 const g=new Game();g.reset(42,10,{size:1040,layout:'pangaea'});g.enterIsland();
 if(flat){g.world.heights.fill(4);g.world.rivers=[];g.world.features=[];}
 g.state.units=[];g.state.buildings=[g.makeBld('townhall',-30,38,0)];g.state.autoWorkEnabled=false;g.state.paused=false;
 for(const k of ['trees','stones','copper','iron','forage','fish','wildlife'])g.state[k]=[];
 g.tribe(3).hostile=true;g.rebuildWalk();g.vision.fill(2);
 const makes=(n,team,x)=>Array.from({length:n},(_,i)=>{
  const u=g.spawnUnit(i%4===3?'archer':'spearman',x+(i%4)*1.5,30+Math.floor(i/4)*1.7,team);
  u.y=g.travelHeight(u.x,u.z);u.order='hold';u.cd=5;return u;
 });
 const A=makes(count,0,20),B=makes(count,3,36);
 const worker=g.spawnUnit('worker',22,34,0);worker.order='hold';
 return{g,A,B,worker};
}
const dst=u=>[u.tx,u.tz];
function orderAttack(g,units,target){
 const t=performance.now(),r=applyEngineCommand(g,{kind:'attack',unitIds:units.map(u=>u.id),targetId:target.id,targetKind:target.kind});
 assert.equal(r.accepted,true,r.reason);
 return performance.now()-t;
}
function ticks(g,units,steps=1){
 for(let i=0;i<steps;i++){g.state.time+=.1;g.navBudget=100;for(const u of units)if(u.hp>0)g.combatAI(u,.1);g.separate(.1);g.updateProjectiles(.1);}
}

for(const count of [10,40])test(`${count}v${count}: one click issues all original fighters distinct approach slots and physical movement, not pillage`,()=>{
 const{g,A,B,worker}=battlefield(count),target=B[0],before=A.map(u=>[u.x,u.z]);
 const commandMs=orderAttack(g,A,target);
 // One man of a band was clicked: bows keep him as their mark, foot go at the band in their ranks instead of all crowding round him.
 const bows=A.filter(u=>u.type==='archer'),foot=A.filter(u=>u.type!=='archer');
 assert.ok(bows.every(u=>u.order==='attack'&&u.target===target&&u.pillage===-1));
 assert.ok(foot.every(u=>u.order==='attackmove'&&u.assault&&u.pillage===-1));
 const destinations=new Set(A.map(u=>dst(u).map(n=>n.toFixed(3)).join(',')));
 assert.equal(worker.order,'hold');assert.ok(B.every(u=>u.order==='hold'&&!u.playerTactical));
 // Exercise the native executor with the original physical bodies and orders.
 ticks(g,A,10);
 assert.ok(A.some((u,i)=>Math.hypot(u.x-before[i][0],u.z-before[i][1])>.5),'real walking must start');
 assert.equal(destinations.size,count,'native attack waypoints must not collapse onto a single target');
 console.log(`native ${count}v${count}: ${count} ordered, ${destinations.size} distinct approach waypoints; synchronous command ${commandMs.toFixed(2)}ms (not rendered input latency)`);
});

test('focus attack pursues at most 12m from original target position, then physically returns to the saved rally and holds',()=>{
 const{g,A,B}=battlefield(10,false),a=A[0],enemy=B[0];
 assert.ok(g.walkable(a.x,a.z)&&g.walkable(enemy.x,enemy.z),'natural dry seed arena');
 orderAttack(g,[a],enemy);
 const initial={...a.playerTactical.anchor},rally={...a.playerTactical.rally};
 const loaded=decodeGame(encodeGame(g)),actor=loaded.state.units.find(u=>u.id===a.id),foe=loaded.state.units.find(u=>u.id===enemy.id);
 assert.deepEqual(actor.playerTactical,a.playerTactical);assert.equal(actor.target,foe);
 // An enemy within the leash is still pursued; one that has fled past it is not.
 foe.x=initial.x+PLAYER_TACTICS.pursuitMeters-1;
 ticks(loaded,[actor],1);assert.equal(actor.order,'attack');assert.equal(actor.target,foe);
 foe.x=initial.x+PLAYER_TACTICS.pursuitMeters+1;
 ticks(loaded,[actor],1);assert.equal(actor.order,'move');assert.equal(actor.target,null);assert.equal(actor.pillage,-1);assert.deepEqual(dst(actor),[rally.x,rally.z]);
 ticks(loaded,[actor],250);
 assert.equal(actor.order,'hold');assert.equal(actor.playerTactical,undefined);
 assert.ok(Math.hypot(actor.x-rally.x,actor.z-rally.z)<2.5);
});

test('attack-move resumes its original formation destination after pursuit ends and does not immediately re-acquire the escaping enemy',()=>{
 const{g,A,B}=battlefield(10),a=A[0],enemy=B[0];
 for(const o of B.slice(1))o.hp=0;
 enemy.x=a.x+6;enemy.z=a.z;
 const r=applyEngineCommand(g,{kind:'move',unitIds:[a.id],x:78,z:30,attackMove:true});
 assert.equal(r.accepted,true);const rally={...a.playerTactical.rally};
 ticks(g,[a]);assert.equal(a.order,'attack');assert.equal(a.target,enemy);
 // Approach the old target so the newly-fled target is still within acquisition radius.
 a.x=enemy.x+7;a.z=enemy.z;enemy.x+=PLAYER_TACTICS.pursuitMeters+1;
 ticks(g,[a]);assert.equal(a.order,'attackmove');assert.equal(a.target,null);assert.equal(a.playerTactical.ignoredTarget,enemy.id);assert.deepEqual(dst(a),[rally.x,rally.z]);
 ticks(g,[a]);assert.equal(a.order,'attackmove');assert.equal(a.target,null);
 const loaded=decodeGame(encodeGame(g)),actor=loaded.state.units.find(u=>u.id===a.id);
 assert.equal(actor.playerTactical.ignoredTarget,enemy.id);
 // An independent new order clears the old tactical tag and ignored target.
 loaded.clearSelect();loaded.selectEntity(actor);loaded.issueMove(66,66,false);
 assert.equal(actor.playerTactical,undefined);assert.equal(actor.order,'move');
});

test('focus attack ending in a kill neither raids nearby buildings nor takes a second target',()=>{
 const{g,A,B}=battlefield(10),a=A[0],target=B[0],nearby=B[1];
 const store=g.makeBld('warehouse',39,34,3);g.state.buildings.push(store);g.rebuildWalk();
 orderAttack(g,[a],target);target.hp=0;ticks(g,[a]);
 assert.equal(a.pillage,-1);assert.equal(a.order,'move');assert.equal(a.target,null);assert.equal(nearby.hp,nearby.maxHp);assert.equal(store.hp,store.maxHp);
});

test('posted self-defense returns past a passive enemy after Continue and answers the next hit',t=>{
 const random=Math.random;
 t.after(()=>{Math.random=random;});
 Math.random=mulberry32(57);
 const {g,A,B}=battlefield(1,false), opening=A[0];
 g.state.units=g.state.units.filter(u=>u!==B[0]);
 g.makeHostile(2);
 const post={x:opening.x,z:opening.z};
 opening.stationOnArrival=true;
 const spawn=(type,x,z)=>{
  assert.ok(g.walkable(x,z),'generated terrain must be dry');
  const u=g.spawnUnit(type,x,z,2);
  u.order='hold';u.cd=90;
  return u;
 };
 const first=spawn('archer',post.x+8,post.z);
 const passing=spawn('spearman',post.x+3,post.z+8);
 const hurt=(game,source,actor)=>{
  const hp=actor.hp;
  game.applyCombatDamage(source.team,actor,3,source.id);
  assert.ok(actor.hp<hp);
  assert.equal(actor.emergency,undefined);
 };
 const tick=game=>{game.step(.1);assert.deepEqual(game.simulationErrors,[]);};
 const until=(game,limit,done)=>{
  for(let i=0;i<limit&&!done();i++)tick(game);
  assert.ok(done(),'simulation did not reach the expected order or destination');
 };
 const reload=game=>{
  const snapshot=encodeGame(game);
  validateGameSnapshotForWrite(snapshot);
  const loaded=decodeGame(snapshot);
  loaded.state.paused=false;
  return loaded;
 };
 const find=(game,unit)=>game.state.units.find(u=>u.id===unit.id);
 const distance=u=>Math.hypot(u.x-post.x,u.z-post.z);
 hurt(g,first,opening);
 until(g,30,()=>opening.target===first&&opening.order==='attack');
 until(g,40,()=>distance(opening)>2);
 let game=reload(g), actor=find(game,opening), source=find(game,first), bystander=find(game,passing);
 assert.equal(actor.target,source);
 assert.equal(actor.playerTactical.mode,'post');
 assert.deepEqual(actor.playerTactical.rally,post);

 // A rival withdrawing under orders also ends contact before the distance leash.
 const withdrawal=reload(game), pursuer=find(withdrawal,opening), leaving=find(withdrawal,first);
 leaving.order='move';leaving.target=null;
 leaving.withdraw={x:leaving.x+6,z:leaving.z,since:withdrawal.state.time,by:'order'};
 withdrawal.state.time+=5;
 tick(withdrawal);
 assert.equal(pursuer.order,'move');
 assert.equal(pursuer.target,null);
 assert.deepEqual(dst(pursuer),[post.x,post.z]);

 // Move the original attacker just beyond the pursuit limit while the other stays put.
 source.x+=PLAYER_TACTICS.pursuitMeters+2;
 source.y=game.travelHeight(source.x,source.z);
 tick(game);
 assert.equal(actor.target,null);
 game=reload(game);actor=find(game,opening);bystander=find(game,passing);
 assert.equal(actor.order,'move');
 assert.equal(actor.attackDestination,null);
 assert.deepEqual(actor.playerTactical.rally,post);

 const redirected=reload(game), ordered=find(redirected,opening), destination={x:post.x-7,z:post.z-3};
 assert.ok(redirected.walkable(destination.x,destination.z));
 const result=applyEngineCommand(redirected,{kind:'move',unitIds:[ordered.id],...destination,attackMove:false});
 assert.equal(result.accepted,true,result.reason);
 assert.equal(ordered.playerTactical,undefined);
 until(redirected,120,()=>ordered.order==='hold'&&Math.hypot(ordered.x-destination.x,ordered.z-destination.z)<1);

 const hp=bystander.hp, away=distance(actor);
 tick(game);
 console.log(JSON.stringify({returnOrder:actor.order,acquired:actor.target?.id,passive:bystander.id,away}));
 assert.equal(actor.target,null,'an unrelated enemy must not redirect the return');
 until(game,100,()=>actor.order==='hold'&&distance(actor)<1);
 assert.ok(away-distance(actor)>1);
 assert.equal(bystander.hp,hp);
 assert.equal(actor.playerTactical,undefined);
 hurt(game,bystander,actor);
 until(game,20,()=>actor.order==='attack'&&actor.target===bystander);
 console.log(JSON.stringify({heldAt:distance(actor),answeredRenewedHit:true}));
});

test('new tactical state rejects malformed data and applies no player behavior to a rival order',()=>{
 const{g,A,B}=battlefield(10);orderAttack(g,[A[0]],B[0]);
 const t=A[0].playerTactical;
 assert.equal(validPlayerTactical(t,g.world.size/2,g.state.nextId),true);
 for(const bad of [{...t,rally:{x:Infinity,z:0}},{...t,slot:-1},{...t,ignoredTarget:NaN},{...t,mode:'raid'},{...t,extra:true}]){
  assert.equal(validPlayerTactical(bad,g.world.size/2,g.state.nextId),false);
  const saved=encodeGame(g);saved.state.units.find(u=>u.id===A[0].id).playerTactical=bad;assert.throws(()=>decodeGame(saved));
 }
 const enemy=B[1];enemy.target=A[1];enemy.order='attack';enemy.pillage=0;
 ticks(g,[enemy]);assert.equal(enemy.playerTactical,undefined);assert.equal(enemy.target,A[1]);assert.equal(enemy.pillage,0);
});
