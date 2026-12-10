// AUTO4 (BT7-1..5): Auto work with Full Hearthwild on the BT7 seed. Real new-game path (reset + enterIsland), Auto on at t0, step 0.34.
// Age 0 cannot raise the 8.2 m barracks roof (6 m post and thatch): Auto defence practises toward timber frame (palisade, trial) instead of asking for a site that never comes,
// the armed guard does not flip, raw tubers/pulses earn hearths, a full wood store earns a storehouse and sends nobody to the trees, and stale pregnancy flags are cleared.
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {autoScope} from '../src/game/autoScope.ts';autoScope.startsNewBuildings=true; // these tests cover the legacy Auto growth planner (Boris 12-09: the live default no longer starts new buildings)
import {answerEncounter} from '../src/game/encounters.ts';
import {FULL_HEARTHWILD_FLAGS} from '../src/game/startOptions.ts';
import {autoGrowthWants,diversifyFields,overflowing} from '../src/game/autoGrowth.ts';
import {autoDefenceBuildWants,barracksRaisable} from '../src/game/autoDefence.ts';
import {resourceCap} from '../src/game/storageCaps.ts';
import {beginPregnancy} from '../src/game/healthRisk.ts';
import {methodWorking} from '../src/game/methods/state.ts';
const SEED=1760383591,HORIZON=Number(process.env.HW_AUTO4_T||3000),VERBOSE=!!process.env.HW_AUTO4_V; // 3000 s fits the 15-minute lock (world generation alone is ~150 s); HW_AUTO4_T=5400 is the full BT7 horizon (run it unlocked-in-chunks or on its own)
function seeded(fn){const real=Math.random;let s=12345;Math.random=()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};try{return fn();}finally{Math.random=real;}}
const mine=g=>g.state.units.filter(u=>u.team===0&&u.hp>0);
const count=(g,type)=>g.state.buildings.filter(b=>b.team===0&&b.type===type&&b.hp>0).length;
const adults=g=>mine(g).filter(u=>u.type!=='leader'&&u.maturesAt===undefined);
test('BT7 seed, Full Hearthwild, Auto on at t0: defence exists, guard holds, pop grows, no long famine (to t=HORIZON, default 3000)',{timeout:1800000},()=>seeded(()=>{
 const g=new Game();g.reset(SEED,21,{preset:'continents',size:1560,difficulty:'normal',yearLength:1800,...FULL_HEARTHWILD_FLAGS});g.enterIsland();g.checkVictory=()=>{};g.setAutoWork(true);
 assert.equal(g.state.growthPolicy,'welcome');assert.equal(g.state.laborPolicy,'balanced');
 let zero=0,zeroMax=0,popAt1800=0,maxRaw=0,hearthsAtRaw=0,armedPeak=0,armedDrops=0,lastArmed=0,nextSample=0,sawBarracksUnraisable=false,staleSeen=0;
 while(g.state.time<HORIZON&&!g.state.ended){
  if(g.state.encounter)answerEncounter(g,'greet');g.step(.34);
  const t=g.tribe(0);if(t.food<=0)zero+=.34;else{zeroMax=Math.max(zeroMax,zero);zero=0;}
  if(g.state.time>=nextSample){nextSample+=30;
   if(g.state.time>=1800&&!popAt1800)popAt1800=mine(g).length;
   const lots=t.foodLots||{},raw=(lots.fish||0)+(lots.grain||0)+(lots.pulses||0)+(lots.tubers||0);
   if(raw>maxRaw){maxRaw=raw;hearthsAtRaw=count(g,'hearth');}
   if(!barracksRaisable(g,0))sawBarracksUnraisable=true;
   const armed=mine(g).filter(u=>u.militia).length;armedPeak=Math.max(armedPeak,armed);
   if(armedPeak>=4&&armed<=lastArmed-3)armedDrops++; // hysteresis: the guard is not stood down and re-armed
   lastArmed=armed;
   if(VERBOSE&&Math.floor(g.state.time/600)!==Math.floor((g.state.time-30)/600))console.log(Math.round(g.state.time),'pop',mine(g).length,'/',g.popCap(0),'food',Math.round(t.food),'wood',Math.round(t.wood),'hearth',count(g,'hearth'),'farm',count(g,'farm'),'wh',count(g,'warehouse'),'rax',count(g,'barracks'),'pal',count(g,'palisade'),'armed',armed,'lookout',methodWorking(g,0,'build.lookout'),'raw',Math.round(raw),'zeroMax',Math.round(zeroMax));
   staleSeen=Math.max(staleSeen,mine(g).filter(u=>u.pregnantUntil!==undefined&&u.pregnantUntil<g.state.time-900).length);
  }
 }
 assert.ok(!g.state.ended,'the village lives');
 assert.ok(zeroMax<=300,'food never 0 for more than 300 s: '+Math.round(zeroMax));
 assert.ok(mine(g).length>=(HORIZON>=5000?20:15)&&mine(g).length>popAt1800,`population keeps growing: ${popAt1800} at 1800, ${mine(g).length} at horizon`);
 const armedNow=mine(g).filter(u=>u.militia).length;
 assert.ok(count(g,'barracks')>=1||armedNow>=4||(adults(g).length<8),`barracks or an armed guard: rax ${count(g,'barracks')}, armed ${armedNow}, adults ${adults(g).length}, unraisable ${sawBarracksUnraisable}`);
 if(sawBarracksUnraisable&&adults(g).length>=8&&g.state.time>=1500)assert.ok(count(g,'palisade')>=1||methodWorking(g,0,'build.lookout')||count(g,'barracks')>=1,'Auto practised toward timber frame (a palisade) or already works it');
 assert.ok(armedDrops<=1,'the armed guard did not flip down and up: drops '+armedDrops);
 if(maxRaw>=120)assert.ok(hearthsAtRaw>=2||count(g,'hearth')>=2,`raw backlog ${Math.round(maxRaw)} earned a second hearth: ${count(g,'hearth')}`);
 assert.ok(staleSeen===0,'no stale pregnantUntil older than 900 s: '+staleSeen);
}));
test('overflow earns a storehouse, fields diversify, stale pregnancy is cleared (small world)',{timeout:900000},()=>seeded(()=>{
 const g=new Game();g.reset(4242,21,{size:1040,layout:'pangaea',difficulty:'normal',...FULL_HEARTHWILD_FLAGS});g.enterIsland();g.checkVictory=()=>{};g.setAutoWork(true);
 // Full Hearthwild at age 0: the barracks roof (8.2 m) is beyond a 6 m post and thatch span, so it is raised as an aisled hall (interior posts), never refused;
 // a forces-only world without aisledVersion keeps the earlier refusal
 assert.equal(g.tribe(0).age,0);assert.equal(barracksRaisable(g,0),true,'8.2 m barracks is raised aisled at age 0');
 const noAisle=new Game();noAisle.reset(4242,21,{size:1040,layout:'pangaea',forcesVersion:1});noAisle.enterIsland();assert.equal(barracksRaisable(noAisle,0),false,'forces without aisledVersion: 8.2 m barracks refused at age 0');
 const legacy=new Game();legacy.reset(4242,21,{size:1040,layout:'pangaea'});legacy.enterIsland();assert.equal(barracksRaisable(legacy,0),true,'no forces layer: no span rule');
 for(let i=0;i<600;i++)g.step(.34);
 const t=g.tribe(0);t.wood=resourceCap(g,0,'wood')*2;assert.equal(overflowing(g,0),true);
 const has=g.state.buildings.filter(b=>b.team===0&&b.type==='warehouse'&&b.hp>0).length;
 if(!g.state.buildings.some(b=>b.team===0&&!g.finished(b)&&b.hp>0)&&has<1+Math.ceil(g.popNow(0)/4)+2)assert.ok(autoGrowthWants(g,0).includes('warehouse'),'wood overflow asks for a storehouse');
 // diversify: three unsown fields, two crops known
 t.cultivated=['tubers','grain'];
 const fs=[];for(let i=0;i<3;i++){const f={id:9000+i,team:0,type:'farm',x:0,z:0,w:8,d:8,hp:100,build:1,cropType:'tubers',crop:{year:0,planted:0,tended:0,remaining:0,ripened:false,kind:'tubers'}};fs.push(f);g.state.buildings.push(f);}
 diversifyFields(g,0);const kinds=fs.map(f=>f.cropType);assert.ok(kinds.includes('grain')&&kinds.includes('tubers'),'fields take different crops: '+kinds);
 for(const f of fs)g.state.buildings.splice(g.state.buildings.indexOf(f),1);
 // stale pregnantUntil
 const w=mine(g).find(u=>u.type==='worker');w.pregnantUntil=g.state.time-500;beginPregnancy(g,0,200);assert.ok(w.pregnantUntil===undefined||w.pregnantUntil>g.state.time,'an expired term is cleared');
}));
