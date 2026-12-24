// FAM6 probe: per-window pop, food, reserve, fields, estimated yield vs a year's eating, crop mix. usage: RSEED=n node --import ./scripts/game-loader.mjs scripts/fam6-measure.mjs <save> <endT> [outSave] [window]
import fs from 'node:fs';import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {answerEncounter} from '../src/game/encounters.ts';
import {reserveSeconds,foodDemand,farmHarvestEstimate,calendar} from '../src/game/settlement.ts';
import {yearSecondsOf} from '../src/game/calendarPacing.ts';
import {readyNourishment} from '../src/game/pantry.ts';
import {FAM6_RULES} from '../src/game/foodSafeguards.ts';
if(process.env.FAM6_OFF)for(const k of process.env.FAM6_OFF.split(','))if(k)FAM6_RULES[k]=false;
import {WOOL2_RULES} from '../src/game/autoWool.ts';
if(process.env.WOOL2_OFF){WOOL2_RULES.stone=false;WOOL2_RULES.shearer=false;}
import {WOOL3_RULES,WOOL4_RULES,WOOL5_RULES} from '../src/game/autoWool.ts';
if(process.env.WOOL4_OFF){WOOL4_RULES.shops=false;WOOL4_RULES.parallel=false;}
if(process.env.WOOL5_OFF){WOOL5_RULES.fibre=false;WOOL5_RULES.herd=false;WOOL5_RULES.craft=false;}
if(process.env.WOOL3_OFF){WOOL3_RULES.speed=false;WOOL3_RULES.societies=false;}
import {FAM9_RULES} from '../src/game/foodSafeguards.ts';
if(process.env.FAM9_OFF)FAM9_RULES.holdHearthsWhenUrgent=false;
import {FAM13_RULES} from '../src/game/foodSafeguards.ts';
if(process.env.FAM13_OFF)FAM13_RULES.releasePockets=false;
import {FAM15_RULES} from '../src/game/autoGrowth.ts';
if(process.env.FAM15_OFF)FAM15_RULES.satelliteStore=false;
import {FAM16_RULES} from '../src/game/autoGrowth.ts';
if(process.env.FAM16_OFF){FAM16_RULES.payableStore=false;FAM16_RULES.stuckStore=false;}
import {AGE6_RULES} from '../src/game/ladder/age6.ts';
if(process.env.AGE6_NORIVALS)AGE6_RULES.rivals=false;
if(process.env.AGE6_AUTO)AGE6_RULES.auto=true;
if(process.env.AGE6_OFF){AGE6_RULES.flint=false;AGE6_RULES.auto=false;AGE6_RULES.rivals=false;}
import {liveFields} from '../src/game/foodPlan.ts';
let __clk=0;performance.now=()=>(__clk+=.002);
const [,,file,endArg,saveFile,winArg]=process.argv,endT=Number(endArg),win=Number(winArg||300);
let s=Number(process.env.RSEED||12345);Math.random=()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};
const g=decodeGame(JSON.parse(fs.readFileSync(file,'utf8')));g.state.paused=false;g.checkVictory=()=>{};g.setAutoWork(true);s=(s+Math.floor(g.state.time))>>>0;
const pop=()=>g.state.units.filter(u=>u.team===0&&u.hp>0).length;
let wEnd=(Math.floor(g.state.time/win)+1)*win,minF=1e9,minR=1e9,zero=0,t0=Date.now();
console.log('t yr ph pop food minF minR zeroS | fields fin live unfin | estYield yearNeed ratio | ready raw | recv eaten spoiled | crops');const tot=()=>{const T=g.state.simulationEvents?.totals||{};return [T['food_received:0:food']||0,T['food_consumed:0:food']||0,T['food_spoiled:0:food']||0];};let prev=tot();
const seenP=new Set(),madeR={};let flintMax=0;
while(g.state.time<endT&&!g.state.ended){if(g.state.encounter)answerEncounter(g,'greet');__clk+=16;g.step(.34);
 for(const p of g.state.production?.projects||[]){if(!seenP.has(p.id)){seenP.add(p.id);madeR[p.recipe]=(madeR[p.recipe]||0)+1;}}flintMax=Math.max(flintMax,g.tribe(0).items?.flint||0);
 const t=g.tribe(0);minF=Math.min(minF,t.food);minR=Math.min(minR,reserveSeconds(g,0));if(t.food<=0)zero+=.34;
 if(g.state.time>=wEnd){const Y=yearSecondsOf(g.state),farms=g.state.buildings.filter(b=>b.team===0&&b.type==='farm'&&b.hp>0),fin=farms.filter(b=>g.finished(b));
  const est=fin.reduce((n,b)=>n+farmHarvestEstimate(g,b,1,1),0),need=foodDemand(g,0,0)*Y;const mix={};for(const b of fin){const k=b.crop?.kind||b.cropType||'grain';mix[k]=(mix[k]||0)+1;}
  console.log(`${Math.round(g.state.time)} y${Math.floor(g.state.time/Y)} ph${calendar(g).phase} ${pop()} ${Math.round(t.food)} ${Math.round(minF)} ${Math.round(minR)} ${Math.round(zero)} | ${farms.length} ${fin.length} ${liveFields(g,0).length} ${farms.length-fin.length} | ${est} ${Math.round(need)} ${(est/need).toFixed(2)} | ${Math.round(readyNourishment(t,0))} ${Math.round(t.food-readyNourishment(t,0))} | ${(()=>{const n=tot(),d=n.map((v,i)=>Math.round(v-prev[i])).join(' ');prev=n;return d;})()} | ${JSON.stringify(mix)}`);wEnd+=win;minF=1e9;minR=1e9;zero=0;}}
const T_=g.state.simulationEvents?.totals||{};
console.log('END',JSON.stringify({t:Math.round(g.state.time),pop:pop(),zeroS:Math.round(zero),minF:Math.round(minF),flint:g.tribe(0).items?.flint||0,flintMax,flintItems:{axe:g.tribe(0).items?.flintAxe||0,pick:g.tribe(0).items?.flintPick||0},started:madeR,woodGot:Math.round(T_['cargo_delivered:0:wood']||0),stoneGot:Math.round(T_['cargo_delivered:0:stone']||0),wall:Math.round((Date.now()-t0)/1000)}));
if(saveFile&&saveFile!=='-'){fs.writeFileSync(saveFile,JSON.stringify(encodeGame(g)));console.log('saved',saveFile);}
