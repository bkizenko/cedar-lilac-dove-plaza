// FAM3 probe: Auto food-collapse probe. usage: RSEED=n node --import ./scripts/game-loader.mjs scripts/fam3-measure.mjs <seed> <endT> [every]
import fs from 'node:fs';import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {Game} from '../src/game/sim.ts';
import {enableWildCraft} from '../src/game/wildCraft.ts';
import {answerEncounter} from '../src/game/encounters.ts';
import {DEFAULT_START_OPTIONS,newWorldArgs} from '../src/game/startOptions.ts';
import {calendar,reserveSeconds,foodDemand,farmHarvestEstimate} from '../src/game/settlement.ts';
import {yearSecondsOf} from '../src/game/calendarPacing.ts';
let __clk=0;performance.now=()=>(__clk+=.002);
const loadFile=process.argv[5]&&process.argv[5]!=='-'?process.argv[5]:null,saveFile=process.argv[6];
const seed=Number(process.argv[2]||178642132),endT=Number(process.argv[3]||9500),every=Number(process.argv[4]||300);
let s=Number(process.env.RSEED||12345);Math.random=()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};
let g;if(loadFile){g=decodeGame(JSON.parse(fs.readFileSync(loadFile,'utf8')));g.state.paused=false;g.checkVictory=()=>{};g.setAutoWork(true);s=(s+Math.floor(g.state.time))>>>0;}
else{g=new Game();const {request}=newWorldArgs({...DEFAULT_START_OPTIONS,preset:'random',fullHearthwild:true});
g.reset(seed,21,{...request,geologyVersion:1,forestEcologyVersion:1,mountainVersion:1});g.enterIsland();enableWildCraft(g);g.checkVictory=()=>{};}
let autoOn=!!loadFile,next=Math.ceil(g.state.time/every)*every,zero=0,minFood=1e9,minPop=1e9,maxPop=0,t0=Date.now();
const ev=()=>g.state.simulationEvents?.totals||{};let prev={};
const pk=['food_spoiled:0:food','food_consumed:0:food','cargo_delivered:0:food'];
while(g.state.time<endT&&!g.state.ended){if(g.state.encounter)answerEncounter(g,'greet');__clk+=16;g.step(.34);
 if(!autoOn&&g.state.time>=30){autoOn=true;g.setAutoWork(true);}
 const t=g.tribe(0);if(t.food<=0)zero+=.34;if(g.state.time>600){minFood=Math.min(minFood,t.food);}
 if(g.state.time>=next){next+=every;const c=calendar(g),Y=yearSecondsOf(g.state);
  const mine=g.state.units.filter(u=>u.team===0&&u.hp>0);maxPop=Math.max(maxPop,mine.length);
  const fields=g.state.buildings.filter(b=>b.team===0&&b.type==='farm'&&b.hp>0&&g.finished(b));
  const cur=fields.filter(b=>b.crop?.year===c.year),pl=cur.filter(b=>(b.crop.planted||0)>0).length;
  const est=Math.round(fields.reduce((n,b)=>n+farmHarvestEstimate(g,b,1,1),0));
  const need=Math.round(foodDemand(g,0)*Y);const e=ev();const d=pk.map(k=>Math.round((e[k]||0)-(prev[k]||0)));prev={...e};
  const lots=Object.entries(t.foodLots||{}).filter(e=>e[1]>1).map(e=>e[0]+Math.round(e[1])).join(',');
  const stores=g.state.buildings.filter(b=>b.team===0&&b.hp>0&&g.finished(b)&&['warehouse','smokehouse','granary'].includes(b.type)).map(b=>b.type[0]).join('');
  const bc={};for(const b of g.state.buildings)if(b.team===0&&b.hp>0&&g.finished(b)&&['hearth','grindingStone','oven','watermill','windmill','threshingFloor','smokehouse','warehouse','well'].includes(b.type))bc[b.type]=(bc[b.type]||0)+1;
  const pr={};for(const p of g.state.production?.projects||[])if(p.team===0)pr[p.recipe+':'+p.phase]=(pr[p.recipe+':'+p.phase]||0)+1;
  const it=t.items||{};
  console.log(`b${JSON.stringify(bc)} w${Math.round(t.wood)} water${Math.round(t.survival?.waterLiters||0)} items${JSON.stringify({sh:Math.round(it.grainSheaves||0),rg:Math.round(it.roughGrain||0),fl:Math.round(it.flour||0)})} proj${JSON.stringify(pr)}`);
  console.log(`t${Math.round(g.state.time)} y${c.year}p${c.phase} pop${mine.length} food${Math.round(t.food)} res${Math.round(reserveSeconds(g,0))} seeds${Math.round(t.seeds||0)} fields${fields.length} pl${pl}/${cur.length} est${est} need${need} spoil${d[0]} eat${d[1]} deliv${d[2]} zero${Math.round(zero)} st:${stores} [${lots}]`);
 }}
console.log('END',JSON.stringify({seed,rseed:process.env.RSEED,t:Math.round(g.state.time),zero:Math.round(zero),minFood:Math.round(minFood),maxPop,wall:Math.round((Date.now()-t0)/1000)}));
if(saveFile){fs.writeFileSync(saveFile,JSON.stringify(encodeGame(g)));console.log('saved',saveFile,Math.round(g.state.time));}
