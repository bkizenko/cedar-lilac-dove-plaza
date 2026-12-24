// COOK1: per-N-second table of raw vs ready food, cooks and hearths from a save. usage: node --import ./scripts/game-loader.mjs scripts/cook1-table.mjs <save> <endT> [step=300] [outSave]
import {Game} from '../src/game/sim.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {answerEncounter} from '../src/game/encounters.ts';
import {reserveSeconds} from '../src/game/settlement.ts';
import {foodInventory} from '../src/game/pantry.ts';
import fs from 'node:fs';
let __clk=0;performance.now=()=>(__clk+=.002);
let s=12345;Math.random=()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};
const [,,loadFile,endTArg,stepArg,saveFile]=process.argv,endT=Number(endTArg),every=Number(stepArg||300);
const g=decodeGame(JSON.parse(fs.readFileSync(loadFile,'utf8')));g.state.paused=false;g.checkVictory=()=>{};g.setAutoWork(true);
export function row(g){
 const t=g.tribe(0),l=foodInventory(t),raw=Math.round((l.fish||0)+(l.grain||0)+(l.tubers||0)+(l.pulses||0)+(t.items?.rawMeat||0));
 const hs=g.state.buildings.filter(b=>b.team===0&&b.type==='hearth'&&b.hp>0&&g.finished(b)).length;
 const proj=(g.state.production?.projects||[]).filter(p=>p.team===0&&p.actorId!==null&&!['complete','lost','paused','stored'].includes(p.phase));
 const cooks=proj.filter(p=>/cook|grind|smoke|bake|dry/i.test(p.recipe)).length;
 const jobs={};for(const u of g.state.units)if(u.team===0&&u.hp>0&&u.type==='worker'){const k=u.job||'none';jobs[k]=(jobs[k]||0)+1;}
 const other=g.state.buildings.filter(b=>b.team===0&&b.hp>0&&g.finished(b)&&['threshingFloor','grindingStone','oven','smokehouse','dryrack','warehouse'].includes(b.type)).reduce((m,b)=>(m[b.type]=(m[b.type]||0)+1,m),{});
 return `t${g.state.time.toFixed(0)} pop${g.popNow(0)} food${Math.round(t.food)} raw${raw} res${Math.round(reserveSeconds(g,0))}s cooks${cooks} hearths${hs} jobs${JSON.stringify(jobs)} ${JSON.stringify(other)} wood${Math.round(t.wood)}`;
}
console.log(row(g));let next=g.state.time+every;const w0=Date.now();
while(g.state.time<endT&&!g.state.ended){if(g.state.encounter)answerEncounter(g,'greet');__clk+=16;g.step(.34);if(g.state.time>=next){next+=every;console.log(row(g),`wall${((Date.now()-w0)/1000).toFixed(0)}`);}}
if(saveFile)fs.writeFileSync(saveFile,JSON.stringify(encodeGame(g)));
