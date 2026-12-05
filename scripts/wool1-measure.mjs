// WOOL1 measurement: load a save (argv[2]), step to argv[3] with Auto work on, print village cold/garment tiers and the sheep chain. env RSEED, SAMPLE, NO_WOOL=1 (baseline). argv[4]=save file.
import {Game} from '../src/game/sim.ts';
import {decodeGame,encodeGame} from '../src/game/persistence.ts';
import {answerEncounter} from '../src/game/encounters.ts';
import {woolRuntime,WOOL4_RULES,WOOL5_RULES} from '../src/game/autoWool.ts';
import {calendar} from '../src/game/settlement.ts';
import fs from 'node:fs';
if(process.env.NO_WOOL)woolRuntime.on=false;if(process.env.NO_PROTECT)woolRuntime.protect=false;if(process.env.NO_WORK)woolRuntime.work=false;
if(process.env.WOOL4_OFF){WOOL4_RULES.shops=false;WOOL4_RULES.parallel=false;}
if(process.env.WOOL5_OFF){WOOL5_RULES.fibre=false;WOOL5_RULES.herd=false;WOOL5_RULES.craft=false;}
const endT=Number(process.argv[3]||4000);
let s=Number(process.env.RSEED||2);Math.random=()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};
let g;if(process.argv[2]==='new'){const {enableWildCraft}=await import('../src/game/wildCraft.ts');const {DEFAULT_START_OPTIONS,newWorldArgs}=await import('../src/game/startOptions.ts');g=new Game();const {request}=newWorldArgs({...DEFAULT_START_OPTIONS,preset:'random',fullHearthwild:true});g.reset(Number(process.env.SEED||178642132),21,{...request,geologyVersion:1,forestEcologyVersion:1,mountainVersion:1});g.enterIsland();enableWildCraft(g);g.checkVictory=()=>{};g.setAutoWork(true);}
else{g=decodeGame(JSON.parse(fs.readFileSync(process.argv[2],'utf8')));g.state.paused=false;g.checkVictory=()=>{};g.setAutoWork(true);}
let minFood=Infinity;const STEP=Number(process.env.SAMPLE||200);let next=Math.ceil(g.state.time/STEP)*STEP;const t0=Date.now();
while(g.state.time<endT&&!g.state.ended){if(g.state.encounter)answerEncounter(g,'greet');g.step(.34);minFood=Math.min(minFood,g.tribe(0).food);
 if(g.state.time>=next){next+=STEP;const f=g.state.units.filter(u=>u.team===0&&u.hp>0&&!u.prisoner),it=g.tribe(0).items||{},cal=calendar(g);
  const cold=f.filter(u=>(u.coldSeconds||0)>0).length,tiers={};for(const u of f)if(u.garment)tiers[u.garment.item.slice(0,4)]=(tiers[u.garment.item.slice(0,4)]||0)+1;
  const pen=g.state.buildings.find(b=>b.team===0&&b.type==='pen'),sh=(g.state.livestock||[]).filter(a=>a.species==='sheep'&&a.hp>0);
  console.log(`t${Math.round(g.state.time)} Y${cal.year+1}p${cal.phase} pop${f.length} food${Math.round(g.tribe(0).food)} fmin${Math.round(minFood)} cold${cold} tiers${JSON.stringify(tiers)} pen${pen?(g.finished(pen)?'F':'b'):'-'} sheep${sh.length} fl${sh.reduce((a,x)=>a+(x.fleece?.units||0),0).toFixed(1)} raw${it.rawWool||0} cl${it.cleanWool||0} felt${it.felt||0} cord${it.cordage||0} fib${it.plantFibre||0} wc${it.woolCoat||0} stone${Math.round(g.tribe(0).stone||0)} stoneJob${f.filter(u=>u.job==="stone").length} fw${g.state.buildings.filter(b=>b.type==='fibreWorkshop').length} wall${Math.round((Date.now()-t0)/1000)}s`);minFood=Infinity;}}
if(process.argv[4]){fs.writeFileSync(process.argv[4],JSON.stringify(encodeGame(g)));console.log('saved',process.argv[4]);}
