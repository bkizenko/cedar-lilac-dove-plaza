// CLOTH2 measurement (clothing columns; env SAMPLE=step). Based on AUTO5 measurement (slices: argv[4]=load file, argv[5]=save file): real new game (new-game-form flags), Auto work on. usage: node --import ./scripts/game-loader.mjs scripts/auto5-measure.mjs <seed> <endT> [startSaveless] 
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
const seed=Number(process.argv[2]||178642132),endT=Number(process.argv[3]||2000);
const real=Math.random;let s=Number(process.env.RSEED||12345);Math.random=()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};
let g;const loadFile=process.argv[4]&&process.argv[4]!=='-'?process.argv[4]:null,saveFile=process.argv[5];
if(loadFile){g=decodeGame(JSON.parse(fs.readFileSync(loadFile,'utf8')));g.state.paused=false;g.checkVictory=()=>{};g.setAutoWork(true);}
else{g=new Game();const {request}=newWorldArgs({...DEFAULT_START_OPTIONS,preset:'random',fullHearthwild:true});g.reset(seed,21,{...request,geologyVersion:1,forestEcologyVersion:1,mountainVersion:1});g.enterIsland();enableWildCraft(g);g.checkVictory=()=>{};g.setAutoWork(true);}
console.log('flow',g.state.worldOptions?.flowFieldVersion,JSON.stringify(g.world.options||null).slice(0,200));
const t0=Date.now();const STEP=Number(process.env.SAMPLE||100);let next=Math.ceil(g.state.time/STEP)*STEP;
while(g.state.time<endT&&!g.state.ended){if(g.state.encounter)answerEncounter(g,'greet');g.step(.34);
 if(g.state.time>=next){next+=STEP;const f=g.state.units.filter(u=>u.team===0&&u.hp>0&&!u.prisoner);const adults=f.filter(u=>!isDependent(g,u));const t=g.tribe(0),it=t.items||{};
  const cold=f.filter(u=>(u.coldSeconds||0)>0).length,bare=f.filter(u=>!u.garment||u.garment.condition<=.05).length,mil=f.filter(u=>u.militia),milBare=mil.filter(u=>!u.garment||u.garment.condition<=.05).length;
  const sp=(g.state.production?.projects||[]).filter(p=>p.team===0&&p.recipe==='sewHideClothes'&&!['complete','lost'].includes(p.phase)).length;
  const m=g.state.production?.metrics;const cal=calendar(g);
  console.log(`t${Math.round(g.state.time)} Y${cal.year+1}${cal.name[0]}${cal.name[1]} pop${f.length}/${g.popCap(0)} ad${adults.length} cold${cold} bare${bare} mil${mil.length}/${milBare} hide${it.rawHide||0} cleanH${it.cleanHide||0} skin${it.skinClothes||0} tailors${g.state.buildings.filter(b=>b.team===0&&b.type==='tailor'&&b.hp>0&&g.finished(b)).length} sewing${sp} made${m?.produced?.skinClothes||0} spoilH${Math.round(m?.spoiled?.rawHide||0)} food${Math.round(t.food)} w${Math.round(t.wood)} res${Math.round(reserveSeconds(g,0))} wall${Math.round((Date.now()-t0)/1000)}`);}}
if(saveFile){fs.writeFileSync(saveFile,JSON.stringify(encodeGame(g)));console.log('saved',saveFile,'t',Math.round(g.state.time));}
