// START1 (BT12-1): in a real browser new game (seed 178642132, Auto ON, Full Hearthwild) the whole village starved to defeat by t~896: a clearing site took 4 of 5 people (a 5th waited as its builder)
// while the larder fell. This runs real-new-game early starts (the same request Engine.configureNewWorld sends: geology/forest/mountain flags + Full Hearthwild, so flowFieldVersion===1) with a seeded Math.random,
// Auto switched on a little after the start as the HUD button does, and asserts nobody starves and no one waits on a clearing for minutes. Env: HW_START1_T (horizon, default 1200), HW_START1_V=1 for a log.
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {enableWildCraft} from '../src/game/wildCraft.ts';
import {answerEncounter} from '../src/game/encounters.ts';
import {DEFAULT_START_OPTIONS,newWorldArgs} from '../src/game/startOptions.ts';
import {isDependent} from '../src/game/settlement.ts';
import {preparationCrewCap,SITE_PREPARATION_RULES} from '../src/game/sitePreparation.ts';
const HORIZON=Number(process.env.HW_START1_T||1200),V=process.env.HW_START1_V;
function seeded(seed,fn){const real=Math.random;let s=seed;Math.random=()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};try{return fn();}finally{Math.random=real;}}
function newGame(world){const g=new Game();const {request}=newWorldArgs({...DEFAULT_START_OPTIONS,preset:'random',fullHearthwild:true});g.reset(world,21,{...request,geologyVersion:1,forestEcologyVersion:1,mountainVersion:1});g.enterIsland();enableWildCraft(g);g.checkVictory=()=>{};return g;}
test('START1: the real new-game request keeps the shared-routes flag, and the clearing crew is capped by head count and food',()=>seeded(1,()=>{
 const g=newGame(178642132);assert.equal(g.state.worldOptions?.flowFieldVersion,1);
 const adults=g.state.units.filter(u=>u.team===0&&u.hp>0&&u.type==='worker'&&!isDependent(g,u)).length;
 assert.ok(adults>=4);
 const cap=preparationCrewCap(g,0);assert.ok(cap>=1&&cap<=Math.floor(adults*.4)+0,'at most 40% of the adults: '+cap+' of '+adults);
 const t=g.tribe(0);t.food=2;assert.equal(preparationCrewCap(g,0),0,'a nearly empty larder sends nobody to clear a site');
 const d=new Game();d.reset(5,21,{preset:'random',size:1560,difficulty:'normal'});assert.equal(preparationCrewCap(d,0),SITE_PREPARATION_RULES.maximumWorkers,'default worlds keep the fixed maximum');
}));
const RUNS=[[178642132,2,30],[178642132,3,0],[42,33,45]];
for(const [world,rseed,autoAt] of RUNS)test(`START1: early start survives (world ${world}, RSEED ${rseed}, Auto on at t${autoAt})`,{timeout:1200000},()=>seeded(rseed,()=>{
 const g=newGame(world);let autoOn=false,minFood=1e9,holdRun=new Map(),holdMax=0,minPop=99,next=100;
 while(g.state.time<HORIZON&&!g.state.ended){
  if(g.state.encounter)answerEncounter(g,'greet');
  g.step(.34);
  if(!autoOn&&g.state.time>=autoAt){autoOn=true;g.setAutoWork(true);}
  if(g.state.time>=next){next+=5;
   const mine=g.state.units.filter(u=>u.team===0&&u.hp>0);minPop=Math.min(minPop,mine.length);if(g.state.time>150)minFood=Math.min(minFood,g.tribe(0).food);
   const seen=new Set();for(const u of mine){if(u.sitePreparationId!==undefined&&u.order==='hold'){seen.add(u.id);const r=(holdRun.get(u.id)||0)+5;holdRun.set(u.id,r);holdMax=Math.max(holdMax,r);}}
   for(const id of [...holdRun.keys()])if(!seen.has(id))holdRun.delete(id);
   if(V&&g.state.time%300<5)console.log(Math.round(g.state.time),'pop',mine.length,'food',Math.round(g.tribe(0).food),'holdMax',holdMax);}
 }
 assert.ok(!g.state.ended,'the village lives to t'+HORIZON);
 assert.deepEqual(g.simulationErrors,[]);
 assert.ok(minPop>=5,'nobody died: min population '+minPop);
 assert.ok(minFood>=15,'the larder never fell to starvation level: min food '+Math.round(minFood));
 assert.ok(holdMax<=120,'nobody waits on a clearing source for minutes: '+holdMax+' s');
}));
