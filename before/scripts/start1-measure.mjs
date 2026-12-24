// START1: early-start survival probe (real new game, Auto on/off). usage: RSEED=n AUTO=1 node --import ./scripts/game-loader.mjs scripts/start1-measure.mjs <worldSeed> <endT>
import {Game} from '../src/game/sim.ts';
import {enableWildCraft} from '../src/game/wildCraft.ts';
import {answerEncounter} from '../src/game/encounters.ts';
import {DEFAULT_START_OPTIONS,newWorldArgs} from '../src/game/startOptions.ts';
import {isDependent} from '../src/game/settlement.ts';
const seed=Number(process.argv[2]||178642132),endT=Number(process.argv[3]||1000),AUTO=process.env.AUTO!=='0';
let s=Number(process.env.RSEED||12345);Math.random=()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};
const g=new Game();const {request}=newWorldArgs({...DEFAULT_START_OPTIONS,preset:'random',fullHearthwild:true});
g.reset(seed,21,{...request,geologyVersion:1,forestEcologyVersion:1,mountainVersion:1});g.enterIsland();enableWildCraft(g);g.checkVictory=()=>{};const AUTOAT=Number(process.env.AUTOAT||0);if(AUTO&&AUTOAT<=0)g.setAutoWork(true);let autoOn=AUTO&&AUTOAT<=0;
const V=process.env.V,t0=Date.now();let dumped=false,next=100,holdSec=0,holdRun={},holdMax=0,holdWho='',nextS=5,idleSec=0,minFood=1e9,minAt=0,idleMax=0,starve=0;
while(g.state.time<endT&&!g.state.ended){if(g.state.encounter)answerEncounter(g,'greet');g.step(.34);
 if(AUTO&&!autoOn&&g.state.time>=AUTOAT){autoOn=true;g.setAutoWork(true);}
 if(g.state.time>=nextS){nextS+=5;const f=g.state.units.filter(u=>u.team===0&&u.hp>0&&!isDependent(g,u));const idle=f.filter(u=>!u.job&&u.order==='idle'&&!u.workReason?.startsWith('Cook')).length;idleSec+=idle*5;idleMax=Math.max(idleMax,idle);for(const u of f){const k=u.id;if(u.sitePreparationId!==undefined&&u.order==='hold'){holdSec+=5;holdRun[k]=(holdRun[k]||0)+5;if(holdRun[k]>holdMax){holdMax=holdRun[k];holdWho=Math.round(g.state.time)+':'+(u.workReason||'');}}else holdRun[k]=0;}const fd=g.tribe(0).food;if(!dumped&&g.state.time>250&&fd<60){dumped=true;console.log('LOWFOOD t',Math.round(g.state.time),'food',Math.round(fd),'water',Math.round(g.tribe(0).survival?.waterLiters??0),JSON.stringify(g.state.units.filter(u=>u.team===0&&u.hp>0).map(u=>[u.id,u.type,u.order,u.job,u.jobLock?1:0,(u.workReason||'').slice(0,50),u.sitePreparationId,u.buildOrder,u.scout?1:0,u.expedition?1:0,u.carry,Math.round(u.hp)])));}if(g.state.time>150&&fd<minFood){minFood=fd;minAt=g.state.time;}}
 if(g.state.time>=next){next+=100;const f=g.state.units.filter(u=>u.team===0&&u.hp>0);const jobs={},nj={};for(const u of f){if(isDependent(g,u))continue;jobs[u.job||'none']=(jobs[u.job||'none']||0)+1;if(!u.job){const k=(u.order+':'+(u.workReason||'')).slice(0,50);nj[k]=(nj[k]||0)+1;}}
  const t=g.tribe(0);
  if(V||g.state.time%300<100)console.log(`t${Math.round(g.state.time)} pop${f.length} food${Math.round(t.food)} water${Math.round(t.survival?.waterLiters??0)} wood${Math.round(t.wood)} jobs${JSON.stringify(jobs)} nojob${JSON.stringify(nj)} bld${g.state.buildings.filter(b=>b.team===0&&b.hp>0).map(b=>b.type[0]+(g.finished(b)?'':'*')).join('')}`);}}
const f=g.state.units.filter(u=>u.team===0&&u.hp>0);
console.log('END',JSON.stringify({seed,rseed:process.env.RSEED,ended:g.state.ended,t:Math.round(g.state.time),pop:f.length,food:Math.round(g.tribe(0).food),minFood:Math.round(minFood),minAt:Math.round(minAt),idleSec,idleMax,holdSec,holdMax,holdWho,wall:Math.round((Date.now()-t0)/1000)}));
