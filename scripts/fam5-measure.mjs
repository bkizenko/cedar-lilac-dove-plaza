// FAM5 probe: min stored food and pop per 300 s window from a save. usage: RSEED=n node --import ./scripts/game-loader.mjs scripts/fam5-measure.mjs <save> <endT> [outSave] [window]
import fs from 'node:fs';import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {answerEncounter} from '../src/game/encounters.ts';
import {reserveSeconds} from '../src/game/settlement.ts';
import {FAM5_SAFEGUARDS} from '../src/game/foodSafeguards.ts';
for(const k of (process.env.FAM5_OFF||'').split(','))if(k)FAM5_SAFEGUARDS[k]=false; // baseline: FAM5_OFF=births,backfill,collapse
let __clk=0;performance.now=()=>(__clk+=.002);
const [,,file,endArg,saveFile,winArg]=process.argv,endT=Number(endArg),win=Number(winArg||300);
let s=Number(process.env.RSEED||12345);Math.random=()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};
const g=decodeGame(JSON.parse(fs.readFileSync(file,'utf8')));g.state.paused=false;g.checkVictory=()=>{};g.setAutoWork(true);s=(s+Math.floor(g.state.time))>>>0;
const pop=()=>g.state.units.filter(u=>u.team===0&&u.hp>0).length;
let wEnd=(Math.floor(g.state.time/win)+1)*win,minF=1e9,minR=1e9,zero=0,minPop=1e9,t0=Date.now();
console.log('t_end minFood minReserve zeroS pop(min) pop(end) food(end)');
while(g.state.time<endT&&!g.state.ended){if(g.state.encounter)answerEncounter(g,'greet');__clk+=16;g.step(.34);
 const t=g.tribe(0);minF=Math.min(minF,t.food);minR=Math.min(minR,reserveSeconds(g,0));if(t.food<=0)zero+=.34;minPop=Math.min(minPop,pop());
 if(g.state.time>=wEnd){console.log(`${Math.round(g.state.time)} ${Math.round(minF)} ${Math.round(minR)} ${Math.round(zero)} ${minPop} ${pop()} ${Math.round(t.food)}`);wEnd+=win;minF=1e9;minR=1e9;zero=0;minPop=1e9;}}
console.log('END',JSON.stringify({t:Math.round(g.state.time),ended:g.state.ended,pop:pop(),wall:Math.round((Date.now()-t0)/1000)}));
if(saveFile&&saveFile!=='-'){fs.writeFileSync(saveFile,JSON.stringify(encodeGame(g)));console.log('saved',saveFile);}
