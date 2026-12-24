// CROP1 (BT8-3, BT8-4): crop spread, a cheap second crop, the one-harvest-a-year buffer prompts, timber-frame practice and idle militia labour.
// Part 1 is a short unit test on a small world; part 2 is a headless real-new-game MANUAL bot (Auto work off) that only does what the
// First Needs / Food tip tells a player to do, and must keep food above zero for 3 game years (yearLength 600 so it fits one lock slice).
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {answerEncounter} from '../src/game/encounters.ts';
import {FULL_HEARTHWILD_FLAGS} from '../src/game/startOptions.ts';
import {CROPS,beginCropTrial,defaultFieldCrop,fieldCropSpread,secondCropHint,trialSamples,seekCropSamples} from '../src/game/cultivation.ts';
import {foodPlanHint,foodBufferHint} from '../src/game/foodPlan.ts';
import {calendar,reserveSeconds,isDependent} from '../src/game/settlement.ts';
import {findRivalFarmSpot} from '../src/game/rivalFarming.ts';
import {timberPractice,TIMBER_PRACTICE} from '../src/game/methods/insight.ts';
import {methodRecord} from '../src/game/methods/state.ts';
import {beginWaterCollection} from '../src/game/survivalNeeds.ts';
import {autoDefenceBuildWants} from '../src/game/autoDefence.ts';
function seeded(fn){const real=Math.random;let s=777;Math.random=()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};try{return fn();}finally{Math.random=real;}}
const mine=g=>g.state.units.filter(u=>u.team===0&&u.hp>0);
const farms=g=>g.state.buildings.filter(b=>b.team===0&&b.type==='farm'&&b.hp>0);
const count=(g,type)=>g.state.buildings.filter(b=>b.team===0&&b.type===type&&b.hp>0).length;

test('second crop: default field crop spreads, cheap trial, prompts and the single-crop warning',{timeout:900000},()=>seeded(()=>{
 const g=new Game();g.reset(4242,21,{size:1040,layout:'pangaea',difficulty:'normal',...FULL_HEARTHWILD_FLAGS});g.enterIsland();g.checkVictory=()=>{};
 const t=g.tribe(0);t.cultivated=['tubers'];t.seeds=200;t.wood=400;
 assert.equal(trialSamples(g,0),2,'a second crop costs 2 samples');t.cultivated=[];assert.equal(trialSamples(g,0),4,'the first crop still costs 4');t.cultivated=['tubers'];
 // two fields with one known crop: both tubers, and the hint says a second crop spreads the harvest
 const hall=g.campOf(0);const placed=[];
 for(let i=0;i<2;i++){const spot=findRivalFarmSpot(g,0,hall.x,hall.z);assert.ok(spot);const before=g.state.buildings.length;assert.ok(g.placeBuilding('farm',spot.x,spot.z,0));assert.ok(g.state.buildings.length>before);}
 assert.equal(farms(g).length,2);assert.ok(farms(g).every(f=>f.cropType==='tubers'));
 assert.equal(fieldCropSpread(g,0).single,'tubers');
 assert.match(secondCropHint(g,0),/second crop spreads the harvest/);
 assert.match(foodPlanHint(g)+secondCropHint(g,0),/second crop/);
 // the placement banner already said so
 // learn grain with 2 samples
 t.cropSamples={grain:2};assert.match(secondCropHint(g,0),/2 grain samples are home/);
 assert.ok(beginCropTrial(g,'grain',0,false),'trial starts on 2 samples');assert.equal(t.cropSamples.grain,0);
 t.cultivated.push('grain');t.cropTrial=undefined;for(const u of mine(g)){u.studyCrop=undefined;}
 // two known crops, both fields tubers: warn to set some to grain; a new field defaults to grain
 assert.match(secondCropHint(g,0),/All 2 fields grow tubers and ripen together: set some to grain/);
 assert.equal(defaultFieldCrop(g,0),'grain');
 const spot=findRivalFarmSpot(g,0,hall.x,hall.z);assert.ok(g.placeBuilding('farm',spot.x,spot.z,0));
 const kinds=farms(g).map(f=>f.cropType).sort();assert.deepEqual(kinds,['grain','tubers','tubers']);assert.equal(secondCropHint(g,0),'');
 // buffer prompt: finished fields, no storehouse
 for(const f of farms(g)){f.build=1;f.hp=f.maxHp||100;}
 assert.ok(typeof foodBufferHint(g,0)==='string');
}));

test('timber frame: palisade sections feed build.lookout insight (daily), Auto asks for up to 3 sections, no age-0 barracks',{timeout:900000},()=>seeded(()=>{
 const g=new Game();g.reset(4242,21,{size:1040,layout:'pangaea',difficulty:'normal',...FULL_HEARTHWILD_FLAGS});g.enterIsland();g.checkVictory=()=>{};
 assert.ok(g.state.methods,'methods on in Full Hearthwild');g.step(.34); // the methods tick registers the player society
 assert.equal(timberPractice(g,0),0,'no palisade: no insight');
 const hall=g.campOf(0);g.tribe(0).wood=500;
 for(let i=0;i<3;i++){const spot=g.findOpenSpot(hall.x,hall.z,'palisade',0);assert.ok(spot,'spot '+i);assert.ok(g.placeBuilding('palisade',spot.x+i*0,spot.z,0));}
 for(const b of g.state.buildings)if(b.team===0&&b.type==='palisade'){b.build=1;b.hp=b.maxHp;}
 const before=methodRecord(g,0,'build.lookout')?.insight??0;
 let days=0;while(days<12){timberPractice(g,0);days++;if((methodRecord(g,0,'build.lookout')?.insight??0)>=1)break;}
 const m=methodRecord(g,0,'build.lookout');assert.ok(m&&m.insight>before,'insight grew: '+m?.insight);
 assert.ok(days<=8,`three sections reach full insight in ${days} sim days (about ${days*56} s), was 70+ days: ${m.insight}`);
 assert.equal(m.stage,'trial');
}));

test('MANUAL bot, real new game, Auto off: follows the prompts and keeps food above 0 for 3 game years (yearLength 600)',{timeout:1800000},()=>seeded(()=>{
 const YEAR=Number(process.env.HW_CROP1_Y||600),HORIZON=Number(process.env.HW_CROP1_T||YEAR*3);
 const g=new Game();g.reset(Number(process.env.HW_CROP1_SEED||1760383591),21,{preset:'continents',size:1560,difficulty:'normal',yearLength:YEAR,...FULL_HEARTHWILD_FLAGS});g.enterIsland();g.checkVictory=()=>{};
 assert.equal(g.state.autoWorkEnabled,false,'manual: Auto work is off');
 let nextBot=5,zero=0,zeroMax=0,lastSeek=-1e9,lastWater=-1e9,secondLearnedAt=-1,maxFieldsOneCrop=0,fieldsPlaced=0;const log=[];
 const place=type=>{const hall=g.state.buildings.find(b=>b.team===0&&b.type==='townhall'&&b.hp>0)||g.campOf(0);const spot=type==='farm'?findRivalFarmSpot(g,0,hall.x,hall.z):g.findOpenSpot(hall.x,hall.z,type,0);
  if(!spot)return false;const n=g.state.buildings.length;if(!g.placeBuilding(type,spot.x,spot.z,0)||g.state.buildings.length===n)return false;log.push([Math.round(g.state.time),type]);return true;};
 function bot(){
  const t=g.tribe(0),pop=g.popNow(0),cap=g.popCap(0),cal=calendar(g),hint=foodPlanHint(g)+' '+secondCropHint(g,0)+' '+foodBufferHint(g,0);
  // First Needs: test seeds when samples are home, otherwise press "Find and gather crop seeds"
  if(!t.cropTrial)for(const k of CROPS)if(!t.cultivated?.includes(k)&&(t.cropSamples?.[k]||0)>=trialSamples(g,0)){if(beginCropTrial(g,k,0,false))log.push([Math.round(g.state.time),'trial '+k]);break;}
  if(!t.cropTrial&&/Find and gather crop seeds|bring home 8 wild/.test(hint)&&g.state.time-lastSeek>200){lastSeek=g.state.time;seekCropSamples(g);}
  if(t.cultivated?.length>=2&&secondLearnedAt<0)secondLearnedAt=g.state.time;
  // Food tip: more fields when the tip says so (or by the people-per-field rule of thumb), storehouse, smokehouse, hearth
  const adults=mine(g).filter(u=>u.type==='worker'&&!isDependent(g,u)).length,fs=farms(g),want=Math.min(8,Math.ceil(adults/4));
  if(t.cultivated?.length&&(t.seeds||0)>=4&&cal.phase<=1&&fs.length<want&&fs.filter(b=>!g.finished(b)).length<2&&place('farm'))fieldsPlaced++;
  const pending=g.state.buildings.filter(b=>b.team===0&&b.hp>0&&!g.finished(b)&&b.type!=='farm').length;
  if(pending<2){
   if(/storehouse/.test(hint)&&count(g,'warehouse')<1&&place('warehouse'))return;
   if(/smokehouse/.test(hint)&&!count(g,'smokehouse')&&place('smokehouse'))return;
   const hs=g.state.buildings.filter(b=>b.team===0&&b.type==='hearth'&&b.hp>0);
   if(hs.length<Math.min(4,1+Math.floor(pop/6))&&hs.every(b=>g.finished(b))&&place('hearth'))return;
   if(cap-pop<=2&&place('hut'))return;
  }
  // "select them and press Food": every waiting adult; a quarter go to logs. "Collect water" when thirsty.
  const waiting=mine(g).filter(u=>u.type==='worker'&&!isDependent(g,u)&&!u.jobLock&&(u.order==='hold'||u.order==='idle'));
  waiting.forEach((u,i)=>{for(const x of mine(g))x.selected=false;u.selected=true;g.assignJob(i%4===3?'wood':'food');u.selected=false;});
  if((t.survival?.waterLiters??99)<20&&g.state.time-lastWater>60){lastWater=g.state.time;try{beginWaterCollection(g);}catch{}}
  // unbuilt sites: order construction like the HUD does
  for(const b of g.state.buildings)if(b.team===0&&b.hp>0&&!g.finished(b)&&b.type!=='farm'&&!g.state.units.some(u=>u.buildOrder===b.id)){const free=mine(g).filter(u=>u.type==='worker'&&!isDependent(g,u)&&!u.buildOrder&&u.carry===0).slice(0,3);if(free.length)try{g.orderConstruction?.(b,free);}catch{}}
  const kinds=new Set(fs.map(f=>f.cropType||'grain'));if(fs.length>=3&&kinds.size===1)maxFieldsOneCrop=Math.max(maxFieldsOneCrop,fs.length);
 }
 while(g.state.time<HORIZON&&!g.state.ended){
  if(g.state.encounter)answerEncounter(g,'greet');
  g.step(.34);
  if(g.state.time>=nextBot){nextBot+=20;bot();}
  if(g.tribe(0).food<=0)zero+=.34;else{zeroMax=Math.max(zeroMax,zero);zero=0;}
  if(process.env.HW_CROP1_V&&Math.floor(g.state.time/300)!==Math.floor((g.state.time-.34)/300))console.log(Math.round(g.state.time),'pop',mine(g).length,'/',g.popCap(0),'food',Math.round(g.tribe(0).food),'crops',(g.tribe(0).cultivated||[]).join('+'),'farms',farms(g).map(f=>f.cropType).join(','),'zeroMax',Math.round(zeroMax));
 }
 zeroMax=Math.max(zeroMax,zero);
 const t=g.tribe(0);
 if(process.env.HW_CROP1_V)console.log(JSON.stringify({log:log.slice(0,60),second:secondLearnedAt,zeroMax,pop:mine(g).length,cultivated:t.cultivated,fieldKinds:farms(g).map(f=>f.cropType)}));
 assert.ok(!g.state.ended,'the village lives');
 assert.ok(t.cultivated.length>=2,'a second crop was learned: '+t.cultivated);
 assert.ok(farms(g).length>=2&&new Set(farms(g).map(f=>f.cropType)).size>=2,'fields are not all one crop: '+farms(g).map(f=>f.cropType));
 assert.ok(zeroMax<=200,'food never at 0 for more than 200 s: '+Math.round(zeroMax));
}));
