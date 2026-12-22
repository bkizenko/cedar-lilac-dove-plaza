import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {SEGS} from '../src/game/constants.ts';
import {encodeGame,decodeGame,validateGameSnapshotForWrite} from '../src/game/persistence.ts';
import {beginWaterCollection,settlementWaterBank,tickSurvival,waterCollectionAI} from '../src/game/survivalNeeds.ts';

// A physically shallow, narrow stream on the actual engine height grid. The
// short centreline describes a genuine inland watercourse, not a sea waypoint.
// As with other authored test maps, restore this terrain after a seed reload.
function terrain(g,{dry=false}={}){
 const step=g.world.size/SEGS;
 g.world.waterY=0;g.world.baseWaterY=0;g.world.seaTideY=0;
 g.world.waterBodies=[];g.world.features=[];g.world.waterfalls=[];
 g.world.rivers=[{w:4,pts:[-40,40].map(x=>({x,z:0}))}];
 for(let iz=0;iz<=SEGS;iz++)for(let ix=0;ix<=SEGS;ix++){
  const z=iz*step-g.world.size/2;
  g.world.heights[iz*(SEGS+1)+ix]=Math.abs(z)<step*.5?(dry?.1:-1):1;
 }
 g.rebuildWalk();g.workBoard.reset();g.vision.fill(2);
 for(const u of g.state.units)u.y=g.height(u.x,u.z);
 for(const b of g.state.buildings)b.y=g.height(b.x,b.z);
}
function fixture(opts={}){
 const g=new Game();g.reset(42,10,{size:1040,layout:'pangaea'});g.enterIsland();
 g.state.units=[];g.state.buildings=[];g.state.campSites=[{team:0,x:0,z:16}];
 Object.assign(g.state,{autoWorkEnabled:false,weather:'clear',weatherT:10000,raidT:10000,conflict:'quiet',time:40});
 for(const team of [0,1]){
  g.state.buildings.push(g.makeBld('townhall',team*25,16,team));
  const u=g.spawnUnit('worker',team*25,9,team);u.order='idle';u.jobLock=false;
  g.tribe(team).survival.waterLiters=0;
 }
 for(let i=0;i<19;i++){const u=g.spawnUnit('worker',-6+i%7*2,22+Math.floor(i/7),0);u.order='hold';u.jobLock=true;}
 terrain(g,opts);return g;
}
function advance(g,u,dt=.2){g.state.time+=dt;g.navBudget=10;tickSurvival(g,dt);waterCollectionAI(g,u,dt);}

test('automatic drinking-water collection uses a two-point inland stream; loaded water survives reload and feeds a 20-person village',()=>{
 let g=fixture();let u=g.state.units.find(u=>u.team===0&&!u.jobLock);const id=u.id;
 assert.ok(g.height(0,0)<g.waterAt(0,0));assert.ok(g.walkable(0,4.0625));
 tickSurvival(g,.2);
 assert.ok(u.waterWork, 'automatic water must recognize a reachable short stream while general Auto is off');
 assert.ok(g.walkable(u.waterWork.bankX,u.waterWork.bankZ));assert.ok(g.height(u.waterWork.sourceX,u.waterWork.sourceZ)<g.waterAt(u.waterWork.sourceX,u.waterWork.sourceZ));
 let n=0;while(u.waterWork?.phase!=='returning'&&n++<400)advance(g,u);
 assert.equal(u.waterWork?.phase,'returning',u.workReason);assert.equal(u.waterWork.liters,24);assert.equal(g.tribe(0).survival.waterDeliveredLiters,0);
 const checkpoint=encodeGame(g),original=JSON.stringify(checkpoint);validateGameSnapshotForWrite(checkpoint);
 g=decodeGame(checkpoint);terrain(g);u=g.state.units.find(u=>u.id===id);assert.equal(u.waterWork.liters,24);
 assert.equal(JSON.stringify(checkpoint),original);
 n=0;while(u.waterWork&&n++<400)advance(g,u);
 assert.equal(u.waterWork,undefined,u.workReason);const s=g.tribe(0).survival;assert.equal(s.waterDeliveredLiters,24);assert.ok(s.waterLiters>0);
 const shortage=s.waterShortageSeconds;
 // Continue ordinary survival reviews: no new water grant and no player
 // collection command. The same household must stay supplied across trips.
 for(let i=0;i<900;i++)advance(g,u);
 assert.ok(s.waterConsumedLiters>=28.7);assert.ok(s.waterDeliveredLiters>=48);assert.ok(s.waterLiters>0);
 assert.equal(s.waterShortageSeconds,shortage,'no more missed drinking after first delivery');
 assert.equal(g.state.units.filter(u=>u.team===0&&u.hp>0).length,20);
 assert.doesNotThrow(()=>validateGameSnapshotForWrite(encodeGame(g)));
 assert.equal(g.state.autoWorkEnabled,false);assert.ok(g.state.units.filter(u=>u.team===0&&u.id!==id).every(u=>u.jobLock));
 console.log(JSON.stringify({residents:20,time:g.state.time,waterDelivered:s.waterDeliveredLiters,waterConsumed:s.waterConsumedLiters,jars:s.waterLiters,thirstShortageSeconds:s.waterShortageSeconds}));
});

test('short streams use shared rival and settlement surveys; fog and dry channels do not create water',()=>{
 const g=fixture();const home={x:0,z:9};
 assert.ok(settlementWaterBank(g,home,0,20,()=>true));
 assert.equal(settlementWaterBank(g,home,0,20,()=>false),null);
 const result=beginWaterCollection(g,1,true);assert.equal(result.accepted,true,result.reason);
 const rival=g.state.units.find(u=>u.id===result.actorId);assert.equal(rival.team,1);
 const centerRow=Math.floor(g.fowW/2);g.vision.fill(0,centerRow*g.fowW,(centerRow+1)*g.fowW);
 assert.equal(g.exploredAt(0,0),false);assert.equal(g.exploredAt(0,9),true);
 assert.equal(beginWaterCollection(g,0).accepted,false,'known dry bank cannot grant water from an unknown short course');
 const stock=g.tribe(1).survival;for(let i=0;i<400&&rival.waterWork;i++){g.state.time+=.2;g.navBudget=10;waterCollectionAI(g,rival,.2);}
 assert.equal(rival.waterWork,undefined,rival.workReason);assert.equal(stock.waterDeliveredLiters,24);
 const dry=fixture({dry:true});assert.equal(beginWaterCollection(dry,0).accepted,false);
 assert.equal(settlementWaterBank(dry,home,0,20,()=>true),null);
});
