// AUTO5 measurement (slices: argv[4]=load file, argv[5]=save file): real new game (new-game-form flags), Auto work on. usage: node --import ./scripts/game-loader.mjs scripts/auto5-measure.mjs <seed> <endT> [startSaveless] 
import {Game} from '../src/game/sim.ts';
import {enableWildCraft} from '../src/game/wildCraft.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import fs from 'node:fs';
import crypto from 'node:crypto';
const hashOf=g=>crypto.createHash('sha1').update(JSON.stringify(encodeGame(g))).digest('hex').slice(0,12);
const hashAt=new Set((process.env.HASH_AT||'').split(',').filter(Boolean).map(Number));
import {growthFoodNeed} from '../src/game/pantry.ts';
import {answerEncounter} from '../src/game/encounters.ts';
import {DEFAULT_START_OPTIONS,newWorldArgs} from '../src/game/startOptions.ts';
import {reserveSeconds,isDependent} from '../src/game/settlement.ts';
import {methodTrialIssue} from '../src/game/methods/trial.ts';
import {barracksRaisable} from '../src/game/autoDefence.ts';
import {methodRecord} from '../src/game/methods/state.ts';
// PERF1: deterministic clock (several time-sliced systems read performance.now); each step = 16 ms, each read = 2 us
let __clk=0;performance.now=()=>(__clk+=.002);
const seed=Number(process.argv[2]||178642132),endT=Number(process.argv[3]||2000);
const real=Math.random;let s=12345;Math.random=()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};
let g;const loadFile=process.argv[4]&&process.argv[4]!=='-'?process.argv[4]:null,saveFile=process.argv[5];
if(loadFile){g=decodeGame(JSON.parse(fs.readFileSync(loadFile,'utf8')));g.state.paused=false;g.checkVictory=()=>{};g.setAutoWork(true);}
else{g=new Game();const {request}=newWorldArgs({...DEFAULT_START_OPTIONS,preset:'random',fullHearthwild:true});g.reset(seed,21,{...request,geologyVersion:1,forestEcologyVersion:1,mountainVersion:1});g.enterIsland();enableWildCraft(g);g.checkVictory=()=>{};g.setAutoWork(true);}
console.log('flow',g.state.worldOptions?.flowFieldVersion,JSON.stringify(g.world.options||null).slice(0,200));
const t0=Date.now();let next=Math.ceil(g.state.time/200)*200;
while(g.state.time<endT&&!g.state.ended){if(g.state.encounter)answerEncounter(g,'greet');__clk+=16;g.step(.34);if(hashAt.size&&hashAt.has(Math.round(g.state.time/.34)*0+Math.floor(g.state.time/1000)*1000)&&!globalThis.__h?.[Math.floor(g.state.time/1000)]&&g.state.time>=Math.floor(g.state.time/1000)*1000){(globalThis.__h??={})[Math.floor(g.state.time/1000)]=1;console.log('HASH t',g.state.time.toFixed(2),hashOf(g));}
 if(g.state.time>=next){next+=200;const f=g.state.units.filter(u=>u.team===0&&u.hp>0);const jobs={};for(const u of f)if(!isDependent(g,u))jobs[u.job||'none']=(jobs[u.job||'none']||0)+1;
  const t=g.tribe(0),B=g.state.buildings.filter(b=>b.team===0&&b.hp>0);const cnt={};for(const b of B)cnt[b.type]=(cnt[b.type]||0)+1;
  const noEnt=f.filter(u=>u.workReason==='No reachable workplace entrance').length;
  const nj={};for(const u of f)if(!isDependent(g,u)&&!u.job)nj[(u.order+':'+(u.workReason||'')).slice(0,60)]=(nj[(u.order+':'+(u.workReason||'')).slice(0,60)]||0)+1;const cold=f.filter(u=>(u.coldSeconds||0)>0).length;
  const m=methodRecord(g,0,'build.lookout');
  console.log(`t${Math.round(g.state.time)} pop${f.length}/${g.popCap(0)} food${Math.round(t.food)} w${Math.round(t.wood)} s${Math.round(t.stone)} res${Math.round(reserveSeconds(g,0))} jobs${JSON.stringify(jobs)} dep${f.filter(u=>isDependent(g,u)).length} need${growthFoodNeed(g,0)} noEnt${noEnt} cold${cold} nojob${JSON.stringify(nj)} bld${JSON.stringify(cnt)} look${m?m.stage+':'+m.insight.toFixed(2)+':'+m.trials:'-'} raisable${barracksRaisable(g,0)} issue[${methodTrialIssue(g,0,'build.lookout')}] wall${Math.round((Date.now()-t0)/1000)}`);}}
if(saveFile){fs.writeFileSync(saveFile,JSON.stringify(encodeGame(g)));console.log('saved',saveFile,'t',Math.round(g.state.time));}
