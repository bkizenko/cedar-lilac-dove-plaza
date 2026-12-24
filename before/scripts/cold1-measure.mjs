// COLD2 adds: raw meat, hunters, hands beyond 90 m of a hearth, minimum food seen (env SAMPLE=step), and prints a winter summary at the end. COLD1 measurement (cold columns: cold people, mean warmth, cold deaths, fuel, hearths). Based on CLOTH2 measurement (clothing columns; env SAMPLE=step). Based on AUTO5 measurement (slices: argv[4]=load file, argv[5]=save file): real new game (new-game-form flags), Auto work on. usage: node --import ./scripts/game-loader.mjs scripts/auto5-measure.mjs <seed> <endT> [startSaveless] 
import {Game} from '../src/game/sim.ts';
import {enableWildCraft} from '../src/game/wildCraft.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import fs from 'node:fs';
import {growthFoodNeed} from '../src/game/pantry.ts';
import {answerEncounter} from '../src/game/encounters.ts';
import {DEFAULT_START_OPTIONS,newWorldArgs} from '../src/game/startOptions.ts';
import {reserveSeconds,isDependent} from '../src/game/settlement.ts';
import {methodTrialIssue} from '../src/game/methods/trial.ts';
import {barracksRaisable} from '../src/game/autoDefence.ts';
import {methodRecord} from '../src/game/methods/state.ts';
import {calendar} from '../src/game/settlement.ts';
import {clothingWarmth} from '../src/game/production.ts';
import {ambientTemperature,localAirTemperature} from '../src/game/survivalNeeds.ts';
const seed=Number(process.argv[2]||178642132),endT=Number(process.argv[3]||2000);
const real=Math.random;let s=Number(process.env.RSEED||12345);Math.random=()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};
let g;const loadFile=process.argv[4]&&process.argv[4]!=='-'?process.argv[4]:null,saveFile=process.argv[5];
if(loadFile){g=decodeGame(JSON.parse(fs.readFileSync(loadFile,'utf8')));g.state.paused=false;g.checkVictory=()=>{};g.setAutoWork(true);}
else{g=new Game();const {request}=newWorldArgs({...DEFAULT_START_OPTIONS,preset:'random',fullHearthwild:true});g.reset(seed,21,{...request,geologyVersion:1,forestEcologyVersion:1,mountainVersion:1});g.enterIsland();enableWildCraft(g);g.checkVictory=()=>{};g.setAutoWork(true);}
console.log('flow',g.state.worldOptions?.flowFieldVersion,JSON.stringify(g.world.options||null).slice(0,200));
let minFood=Infinity;const seenDead=new Set();let coldDeaths=0,deaths=0,coldNow=new Map();const t0=Date.now();const STEP=Number(process.env.SAMPLE||100);let next=Math.ceil(g.state.time/STEP)*STEP;
while(g.state.time<endT&&!g.state.ended){if(g.state.encounter)answerEncounter(g,'greet');for(const u of g.state.units)if(u.team===0&&u.hp>0&&(u.coldSeconds||0)>0)coldNow.set(u.id,u.coldSeconds);const alive=new Set(g.state.units.filter(u=>u.team===0&&u.hp>0).map(u=>u.id));g.step(.34);for(const [id,c] of [...coldNow]){if(!alive.has(id)){coldNow.delete(id);continue;}const u=g.state.units.find(x=>x.id===id);if(!u||u.hp<=0){if(!seenDead.has(id)){seenDead.add(id);deaths++;if(c>180)coldDeaths++;}coldNow.delete(id);}}
 if(g.state.time>=next){next+=STEP;const f=g.state.units.filter(u=>u.team===0&&u.hp>0&&!u.prisoner);const adults=f.filter(u=>!isDependent(g,u));const t=g.tribe(0),it=t.items||{};
  const cold=f.filter(u=>(u.coldSeconds||0)>0).length,bare=f.filter(u=>!u.garment||u.garment.condition<=.05).length,mil=f.filter(u=>u.militia),milBare=mil.filter(u=>!u.garment||u.garment.condition<=.05).length;
  const sp=(g.state.production?.projects||[]).filter(p=>p.team===0&&p.recipe==='sewHideClothes'&&!['complete','lost'].includes(p.phase)).length;
  const m=g.state.production?.metrics;const wm=f.reduce((a,u)=>a+clothingWarmth(u),0)/Math.max(1,f.length),amb=ambientTemperature(g),eff=f.map(u=>localAirTemperature(g,u.x,u.z,amb)+clothingWarmth(u)),hearths=g.state.buildings.filter(b=>b.team===0&&b.type==='hearth'&&g.finished(b)).length,burned=Math.round(t.survival?.fuelBurnedWood||0),coldMean=f.length?f.reduce((a,u)=>a+(u.coldSeconds||0),0)/f.length:0;const cal=calendar(g);const hunters=f.filter(u=>u.order==='gather'&&u.node&&u.node.species).length,hs=g.state.buildings.filter(b=>b.team===0&&b.type==='hearth'&&g.finished(b)),far=f.filter(u=>!hs.some(b=>Math.hypot(b.x-u.x,b.z-u.z)<=90)).length;minFood=Math.min(minFood,t.food);
  if(process.env.DIAG&&cold){const home=g.campOf(0);const rows=f.filter(u=>(u.coldSeconds||0)>0).slice(0,8).map(u=>`#${u.id}:${u.order}/${(u.workReason||'').slice(0,28)} d${Math.round(Math.hypot(u.x-home.x,u.z-home.z))} cs${Math.round(u.coldSeconds)} g${u.garment?u.garment.item[0]+(u.garment.condition).toFixed(1):'-'} hp${Math.round(u.hp)}`);console.log('  COLD',rows.join(' | '));}
  console.log(`t${Math.round(g.state.time)} Y${cal.year+1}${cal.name[0]}${cal.name[1]} pop${f.length}/${g.popCap(0)} ad${adults.length} cold${cold} bare${bare} mil${mil.length}/${milBare} hide${it.rawHide||0} cleanH${it.cleanHide||0} skin${it.skinClothes||0} tailors${g.state.buildings.filter(b=>b.team===0&&b.type==='tailor'&&b.hp>0&&g.finished(b)).length} sewing${sp} made${m?.produced?.skinClothes||0} spoilH${Math.round(m?.spoiled?.rawHide||0)} amb${amb} warm${wm.toFixed(1)} cs${coldMean.toFixed(0)} cdead${coldDeaths}/${deaths} hth${hearths} burn${burned} lea${it.leather||0} hc${it.hideCoat||0} lc${it.leatherClothes||0} wc${it.woolCoat||0} food${Math.round(t.food)} rawM${Math.round(it.rawMeat||0)} hunt${hunters} far${far} w${Math.round(t.wood)} res${Math.round(reserveSeconds(g,0))} wall${Math.round((Date.now()-t0)/1000)}`);}}
if(saveFile){fs.writeFileSync(saveFile,JSON.stringify(encodeGame(g)));console.log('saved',saveFile,'t',Math.round(g.state.time));}
