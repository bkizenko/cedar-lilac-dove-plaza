// FAM4 probe: why does the Auto field planner stop laying fields in spring? usage: node ... fam4-probe.mjs save from to
import fs from 'node:fs';import {decodeGame} from '../src/game/persistence.ts';
import {answerEncounter} from '../src/game/encounters.ts';
import {calendar,sowingStillPays,foodDemand,farmHarvestEstimate} from '../src/game/settlement.ts';
import {foodOutlook,liveFields,fieldYieldShort} from '../src/game/foodPlan.ts';
import {cultivationIssue} from '../src/game/cultivation.ts';
import {findRivalFarmSpot} from '../src/game/rivalFarming.ts';
let __clk=0;performance.now=()=>(__clk+=.002);let s=777;Math.random=()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};
const g=decodeGame(JSON.parse(fs.readFileSync(process.argv[2],'utf8')));g.state.paused=false;g.checkVictory=()=>{};g.setAutoWork(true);
const to=Number(process.argv[3]);let next=g.state.time;
while(g.state.time<to&&!g.state.ended){if(g.state.encounter)answerEncounter(g,'greet');__clk+=16;g.step(.34);
 if(g.state.time>=next){next+=30;const o=foodOutlook(g,0);const hall=g.state.buildings.find(b=>b.team===0&&b.type==='townhall')??g.state.buildings.find(b=>b.team===0&&b.type==='hearth'&&g.finished(b));
  const spot=hall?findRivalFarmSpot(g,0,hall.x,hall.z):null;
  const farms=g.state.buildings.filter(b=>b.team===0&&b.type==='farm'&&b.hp>0);
  console.log(`t${Math.round(g.state.time)} ph${calendar(g).phase} pays${sowingStillPays(g)} cult${cultivationIssue(g,0)} seeds${o.seeds} farms${farms.length} fin${farms.filter(b=>g.finished(b)).length} live${liveFields(g,0).length} short${fieldYieldShort(g)} spot${!!spot}`);}}
