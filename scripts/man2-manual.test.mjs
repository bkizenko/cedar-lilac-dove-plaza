// MAN2 (BT9-1..6): a headless real-new-game MANUAL first-timer bot (Auto off, Full Hearthwild). It only does what the HUD tips say:
// select everyone and press Food, press Collect water when the thirsty chip shows, place a hut / warehouse / hearth / field when the tip asks,
// press Test seeds, send builders. It must not go thirsty, must finish its first buildings quickly and must keep growing.
// Env: HW_MAN2_T (horizon, default 2 game years of 600 s), HW_MAN2_Y (year length), HW_MAN2_SEED, HW_MAN2_V=1 for a progress log.
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {answerEncounter} from '../src/game/encounters.ts';
import {FULL_HEARTHWILD_FLAGS} from '../src/game/startOptions.ts';
import {CROPS,trialSamples,seekCropSamples} from '../src/game/cultivation.ts';
import {growthLimit} from '../src/game/growthTip.ts';
import {foodPlanHint} from '../src/game/foodPlan.ts';
import {secondCropHint} from '../src/game/cultivation.ts';
import {runKnowledgeAction} from '../src/game/knowledge.ts';
import {planStatus} from '../src/game/construction.ts';
import {materialShortages as materialShortagesDump} from '../src/game/idleRescue.ts';
import {reserveSeconds as reserveSecondsD} from '../src/game/settlement.ts';
import {calendar,isDependent} from '../src/game/settlement.ts';
import {findRivalFarmSpot} from '../src/game/rivalFarming.ts';
import {beginWaterCollections,SURVIVAL_RULES} from '../src/game/survivalNeeds.ts';
function seeded(fn){const real=Math.random;let s=4242;Math.random=()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};try{return fn();}finally{Math.random=real;}}
const mine=g=>g.state.units.filter(u=>u.team===0&&u.hp>0);
const bl=(g,type)=>g.state.buildings.filter(b=>b.team===0&&b.type===type&&b.hp>0);
test('MANUAL first-timer bot, real new game, Auto off: water never runs dry, first buildings finish, the village grows',{timeout:3000000},()=>seeded(()=>{
 const YEAR=Number(process.env.HW_MAN2_Y||600),HORIZON=Number(process.env.HW_MAN2_T||YEAR*2),V=process.env.HW_MAN2_V;
 const g=new Game();g.reset(Number(process.env.HW_MAN2_SEED||-1533393147),21,{preset:'random',size:1560,difficulty:'normal',yearLength:YEAR,geologyVersion:1,forestEcologyVersion:1,mountainVersion:1,...FULL_HEARTHWILD_FLAGS});g.enterIsland();g.checkVictory=()=>{};
 // the same request Engine.configureNewWorld sends (geology/forest/mountain flags): without them the world options, and so flowFieldVersion, are dropped
 assert.equal(g.state.worldOptions?.flowFieldVersion,1,'shared routes world');
 assert.equal(g.state.autoWorkEnabled,false);
 let nextBot=5,waterZero=0,waterZeroMax=0,maxThirsty=0,lastWater=-1e9,lastSeek=-1e9,hutDone=-1,whDone=-1,qSeen=-1,qDone=-1,popAt={},started=false;const log=[];
 const place=type=>{const camp=g.campOf(0);const spot=type==='farm'?findRivalFarmSpot(g,0,camp.x,camp.z):g.findOpenSpot(camp.x,camp.z,type,0);if(!spot)return false;const n=g.state.buildings.length;if(!g.placeBuilding(type,spot.x,spot.z,0)||g.state.buildings.length===n)return false;log.push([Math.round(g.state.time),type]);return true;};
 const adultsOf=()=>mine(g).filter(u=>u.type==='worker'&&!isDependent(g,u));
 function bot(){
  const t=g.tribe(0),pop=g.popNow(0),cap=g.popCap(0),cal=calendar(g),hint=foodPlanHint(g)+' '+secondCropHint(g,0);
  if(!started){started=true;g.clearSelect();for(const u of mine(g))u.selected=true;g.assignJob('food');g.clearSelect();}
  if(g.state.time>=39&&!bl(g,'hut').length)place('hut');
  if(g.state.time>=130&&!bl(g,'warehouse').length)place('warehouse');
  // Test seeds (Ages > Knowledge) for any crop with enough samples; Find crop samples when the tip says so
  if(t.cropTrial&&!mine(g).some(u=>u.studyCrop)){const r=runKnowledgeAction(g,'trial:'+t.cropTrial.kind);if(r.accepted)log.push([Math.round(g.state.time),'resume trial']);}
  if(!t.cropTrial)for(const k of CROPS)if(!t.cultivated?.includes(k)&&(t.cropSamples?.[k]||0)>=trialSamples(g,0)){const r=runKnowledgeAction(g,'trial:'+k);if(r.accepted)log.push([Math.round(g.state.time),'trial '+k]);break;}
  if(!t.cropTrial&&/Find and gather crop seeds|bring home 8 wild/.test(hint)&&g.state.time-lastSeek>200){lastSeek=g.state.time;seekCropSamples(g);}
  const fs=bl(g,'farm'),want=Math.min(8,Math.ceil(adultsOf().length/4));
  if(t.cultivated?.length&&(t.seeds||0)>=4&&cal.phase<=1&&fs.length<want&&fs.filter(b=>!g.finished(b)).length<2)place('farm');
  const pending=g.state.buildings.filter(b=>b.team===0&&b.hp>0&&!g.finished(b)&&b.type!=='farm').length;
  if(pending<2){
   if(/storehouse/.test(hint)&&bl(g,'warehouse').length<1&&place('warehouse'))return;
   const hs=bl(g,'hearth');
   if((!hs.length||/Build another hearth|Cooking is the limit/.test(hint+g.state.banner))&&hs.every(b=>g.finished(b))&&hs.length<6&&place('hearth'))return;
   if(cap-pop<=2&&place('hut'))return;
  }
  // idle adults: press Food (the tip); a quarter on logs
  const waiting=adultsOf().filter(u=>!u.jobLock&&(u.order==='hold'||u.order==='idle'));
  waiting.forEach((u,i)=>{g.clearSelect();u.selected=true;g.assignJob(i%4===3?'wood':'food');u.selected=false;});
  // Collect water when the thirsty chip / low-water tip shows: ONE press every 90 s (a first-timer does not know how many carriers)
  const thirsty=mine(g).filter(u=>(u.thirstSeconds??0)>=SURVIVAL_RULES.thirstGraceSeconds).length;
  if(((t.survival?.waterLiters??99)<20||thirsty)&&g.state.time-lastWater>90){lastWater=g.state.time;beginWaterCollections(g);}
  for(const b of g.state.buildings)if(b.team===0&&b.hp>0&&!g.finished(b)&&b.type!=='farm'&&!g.state.units.some(u=>u.buildOrder===b.id)){const free=adultsOf().filter(u=>!u.buildOrder&&u.carry===0&&!u.waterWork&&!u.studyCrop).slice(0,3);if(free.length)try{g.orderConstruction?.(b,free);}catch{}}
 }
 let step=0;
 while(g.state.time<HORIZON&&!g.state.ended){
  if(g.state.encounter)answerEncounter(g,'greet');
  g.step(.34);
  if(g.state.time>=nextBot){nextBot+=20;bot();}
  const w=g.tribe(0).survival?.waterLiters??1;if(w<=0)waterZero+=.34;else{waterZeroMax=Math.max(waterZeroMax,waterZero);waterZero=0;}
  if(hutDone<0&&bl(g,'hut').some(b=>g.finished(b)))hutDone=g.state.time;
  if(qSeen<0&&bl(g,'quarry').length)qSeen=Math.round(g.state.time);if(qDone<0&&bl(g,'quarry').some(b=>g.finished(b)))qDone=Math.round(g.state.time);
  if(whDone<0&&bl(g,'warehouse').some(b=>g.finished(b)))whDone=g.state.time;
  if(++step%294===0){const th=mine(g).filter(u=>(u.thirstSeconds??0)>=SURVIVAL_RULES.thirstGraceSeconds).length;maxThirsty=Math.max(maxThirsty,th);
   if(Math.floor(g.state.time/300)!==Math.floor((g.state.time-100)/300))popAt[Math.round(g.state.time/300)*300]=mine(g).length;}
  if(V&&Math.floor(g.state.time/200)!==Math.floor((g.state.time-.34)/200))console.log(Math.round(g.state.time),'pop',mine(g).length,'/',g.popCap(0),'food',Math.round(g.tribe(0).food),'water',Math.round(g.tribe(0).survival?.waterLiters??0),'limit',growthLimit(g,0).kind,'res',Math.round(reserveSecondsD(g,0)),'thirsty',mine(g).filter(u=>(u.thirstSeconds??0)>=180).length,'wood',Math.round(g.tribe(0).wood),'stone',Math.round(g.tribe(0).stone),'hut',hutDone,'wh',whDone,'q',qSeen,qDone,'bld',g.state.buildings.filter(b=>b.team===0&&b.hp>0).map(b=>b.type[0]+(g.finished(b)?'':'*')).join(''),'crops',(g.tribe(0).cultivated||[]).join('+'),'fields',bl(g,'farm').map(f=>f.cropType).join(','));
 }
 waterZeroMax=Math.max(waterZeroMax,waterZero);
 const t=g.tribe(0);
 if(process.env.HW_MAN2_DUMP){const sh=materialShortagesDump(g);console.log('DUMP',JSON.stringify(sh),'trial',JSON.stringify(t.cropTrial),JSON.stringify(t.cropSamples),t.cultivated,'seeds',t.seeds,'stone',t.stone,'wood',t.wood,'reserve',reserveSecondsD(g,0),'studiers',mine(g).filter(u=>u.studyCrop).length,'bld',g.state.buildings.filter(b=>b.team===0).map(b=>[b.type,b.build,planStatus(g,b)]),'units',mine(g).map(u=>[u.order,u.job,u.jobLock,u.workReason,u.buildOrder,u.waterWork?.phase]));}
 if(V)console.log(JSON.stringify({log:log.slice(0,80),hutDone,whDone,waterZeroMax:Math.round(waterZeroMax),maxThirsty,pop:mine(g).length,popAt,cultivated:t.cultivated,fieldKinds:bl(g,'farm').map(f=>f.cropType),errors:g.simulationErrors.slice(0,3)}));
 assert.ok(!g.state.ended,'the village lives');
 assert.deepEqual(g.simulationErrors,[]);
 assert.ok(waterZeroMax<=120,'water never at 0 for more than 120 s: '+Math.round(waterZeroMax));
 assert.ok(maxThirsty<=Math.ceil(mine(g).length/4),'thirst never spreads: max thirsty '+maxThirsty);
 assert.ok(hutDone>0&&hutDone<=600,'the first hut was finished by t600: '+hutDone);
 if(HORIZON>=1800)assert.ok(whDone>0&&whDone<=1800,'MAN4: the first warehouse was finished by t1800 (stone reachable for a manual player): '+whDone);
 assert.ok(mine(g).length>=10,'the village grew: '+mine(g).length);
}));
test('MAN2: the start screen shared-routes flag survives world generation (it was dropped for every mapgen world, so STAB2 flow-gated fixes never ran in real new games)',()=>{
 const g=new Game();g.reset(777,21,{preset:'random',size:1560,difficulty:'normal',geologyVersion:1,forestEcologyVersion:1,mountainVersion:1,...FULL_HEARTHWILD_FLAGS});
 assert.equal(g.state.worldOptions?.flowFieldVersion,1);
 const d=new Game();d.reset(777,21,{preset:'random',size:1560,difficulty:'normal',geologyVersion:1,forestEcologyVersion:1,mountainVersion:1});
 assert.equal(d.state.worldOptions?.flowFieldVersion,undefined,'a default request still has no flow flag');
});
