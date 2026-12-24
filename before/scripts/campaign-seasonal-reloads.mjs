/** Disposable native campaign, no grants or injected raids. Run sequentially:
 * node --import ./scripts/game-loader.mjs scripts/campaign-seasonal-reloads.mjs 123456 3
 * Args: seed, Rapid years (default 3), optional preset (island/river-valley/desert). Opt-in HW_REPLAY_FAILURE_PATH writes only
 * a failed synthetic checkpoint for debugging, never a player's campaign. */
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {Game} from '../src/game/sim.ts';
import {enableWildCraft} from '../src/game/wildCraft.ts';
import {applyEngineCommand} from '../src/game/engineDispatch.ts';
import {coreStartOptions,defaultStartOptions,newWorldArgs} from '../src/game/startOptions.ts';
import {mulberry32} from '../src/game/rng.ts';
import {encodeGame,decodeGame,validateGameSnapshotForWrite} from '../src/game/persistence.ts';
import {readyFoodStock} from '../src/game/pantry.ts';
import {serializeStoredSave,parseStoredSave} from '../src/game/storageCodec.ts';
import {digest,jsonCopy} from './save-roundtrip-helpers.mjs';

const seed=Number(process.argv[2]??123456), years=Number(process.argv[3]??3),preset=process.argv[4]??'island';
assert.ok(['island','river-valley','desert'].includes(preset),'explicit test terrain preset');
assert.ok(Number.isSafeInteger(seed)&&Number.isSafeInteger(years)&&years>=1&&years<=50);
Math.random=mulberry32(seed);
let g=new Game();
g.reset(seed,21,{...newWorldArgs(coreStartOptions({...defaultStartOptions(),difficulty:'normal',yearLength:600,preset})).request,geologyVersion:1,forestEcologyVersion:1,mountainVersion:1});
g.enterIsland();enableWildCraft(g);
assert.ok(applyEngineCommand(g,{kind:'set-full-autonomy',enabled:true}).accepted);
assert.ok(applyEngineCommand(g,{kind:'speed',speed:512,resume:true}).accepted);
const start=performance.now(),end=600*years,initialNextId=g.state.nextId;
let next=0,checks=0,phaseMin={ready:Infinity,water:Infinity},elapsedStepMs=0,stepCount=0;
const keyState=s=>jsonCopy({
 time:s.time,speed:s.speed,yearLength:s.yearLength,autoWorkEnabled:s.autoWorkEnabled,fullAutonomy:s.fullAutonomy,
 stocks:s.tribes.map(t=>[t.id,t.food,t.foodLots,t.items,t.wood,t.stone,t.survival,t.seeds]),
 loads:s.units.map(u=>[u.id,u.carry,u.carryType,u.carryFood,u.itemCargo,u.tradeReservation,u.tradeCargoPending,u.waterWork]),
 fleece:[...s.wildlife,...(s.livestock??[])].filter(a=>a.species==='sheep').map(a=>[a.id,a.fleece]),
 fauna:s.fauna,tradeNeeds:s.tradeNeeds,production:s.production,campaignHistory:s.campaignHistory,villageLosses:s.villageLosses
});
function sample(){
 const s=g.state,t=g.tribe(0),ready=readyFoodStock(t).units,water=t.survival?.waterLiters??0;
 phaseMin.ready=Math.min(phaseMin.ready,ready);phaseMin.water=Math.min(phaseMin.water,water);
}
function checkpoint(){
 const s=g.state,t=g.tribe(0),raw=jsonCopy(encodeGame(g));
 try{
  validateGameSnapshotForWrite(raw);
  const stored=serializeStoredSave(raw),parsed=parseStoredSave(stored);
  assert.deepEqual(parsed,raw,'lossless stored checkpoint codec');
  const loaded=decodeGame(parsed);
  assert.deepEqual(digest(loaded),digest(g),'saved world, people, buildings and positions');
  assert.deepEqual(keyState(loaded.state),keyState(s),'time settings, stocks, physical cargo, fleece, fauna');
  assert.equal(loaded.state.paused,true);
  validateGameSnapshotForWrite(jsonCopy(encodeGame(loaded)));
  const people=s.units.filter(u=>u.team===0&&u.hp>0&&u.type!=='leader');
  console.log(JSON.stringify({seed,preset,checkpoint:++checks,time:s.time,people:people.length,food:t.food,ready:readyFoodStock(t).units,water:t.survival?.waterLiters,minReady:phaseMin.ready,minWater:phaseMin.water,buildings:s.buildings.filter(b=>b.team===0&&b.hp>0&&g.finished(b)).length,raidWave:s.raidWave,losses:s.villageLosses?.map(l=>[l.at,l.cause,l.count]),waterDelivered:t.survival?.waterDeliveredLiters,waterShortageSeconds:t.survival?.waterShortageSeconds,foodProduced:s.production?.metrics.edibleFoodProduced??0,wildSheep:s.wildlife.filter(c=>c.species==='sheep'&&c.hp>0).length,newWildSheep:s.wildlife.filter(c=>c.species==='sheep'&&c.hp>0&&c.id>=initialNextId&&c.beh?.dam!==undefined).length,ended:s.ended}));
  g=loaded;
  assert.ok(applyEngineCommand(g,{kind:'pause',paused:false}).accepted);
  phaseMin={ready:Infinity,water:Infinity};
 }catch(e){
  if(process.env.HW_REPLAY_FAILURE_PATH)writeFileSync(process.env.HW_REPLAY_FAILURE_PATH,JSON.stringify(raw),{flag:'wx'});
  console.error('checkpoint failed',JSON.stringify({seed,time:s.time,checks,reason:e.message.slice(0,1600)}));
  throw e;
 }
}
sample();checkpoint();next=150;
while(g.state.time<end&&!g.state.ended){
 const before=g.state.time,at=performance.now();g.step(1/30);elapsedStepMs+=performance.now()-at;stepCount++;
 assert.deepEqual(g.simulationErrors,[]);
 assert.ok(g.state.time>before||g.state.ended,'unexpected pause at '+before+' '+g.state.banner);
 sample();
 if(g.state.time>=next){checkpoint();while(next<=g.state.time)next+=150;}
}
if(g.state.time<end)checkpoint();
console.log(JSON.stringify({seed,preset,years,checks,time:g.state.time,people:g.popNow(0),elapsedSeconds:(performance.now()-start)/1000,simulationSecondsPerHostSecond:g.state.time/(elapsedStepMs/1000),stepCount,stepMsMean:elapsedStepMs/stepCount}));
assert.ok(!g.state.ended&&g.popNow(0)>0,'village did not survive');
assert.ok(g.state.time>=end);
