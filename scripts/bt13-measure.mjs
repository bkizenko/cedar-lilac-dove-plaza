// BT13-1 probe: long real-new-game Auto run; dumps stuck farm sites and food-crisis state. usage: RSEED=n node --import ./scripts/game-loader.mjs scripts/bt13-measure.mjs <world> <endT> [dumpEvery]
import {Game} from '../src/game/sim.ts';
import {enableWildCraft} from '../src/game/wildCraft.ts';
import {answerEncounter} from '../src/game/encounters.ts';
import {DEFAULT_START_OPTIONS,newWorldArgs} from '../src/game/startOptions.ts';
import {isDependent,calendar} from '../src/game/settlement.ts';
import {planStatus} from '../src/game/construction.ts';
import {foodOutlook} from '../src/game/foodPlan.ts';
const seed=Number(process.argv[2]||178642132),endT=Number(process.argv[3]||7000),every=Number(process.argv[4]||300);
let s=Number(process.env.RSEED||12345);Math.random=()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};
const g=new Game();const {request}=newWorldArgs({...DEFAULT_START_OPTIONS,preset:'random',fullHearthwild:true});
g.reset(seed,21,{...request,geologyVersion:1,forestEcologyVersion:1,mountainVersion:1});g.enterIsland();enableWildCraft(g);g.checkVictory=()=>{};
const origWarn=console.warn;let autoOn=false,next=every,minFood=1e9,t0=Date.now();
const TF=Number(process.env.TRACE_FROM||0),TT=Number(process.env.TRACE_TO||0),TS=Number(process.env.TRACE_STEP||15);let nextTr=0;
function trace(){const h=hall();for(const b of g.state.buildings.filter(b=>b.team===0&&b.type==='farm'&&b.hp>0&&!g.finished(b))){const st=b.sitePreparation;const rem=st?[...g.state.trees,...g.state.stones,...g.state.forage].filter(n=>st.resources.some(r=>r.id===n.id)&&n.amount>0).map(n=>n.id+':'+n.kind+':'+n.amount.toFixed(1)+'/'+n.maxAmt):[];console.log('TR t'+Math.round(g.state.time),'farm',b.id,'rem',rem.join(','));for(const u of g.state.units)if(u.hp>0&&u.team===0&&(u.sitePreparationId===b.id||rem.length&&u.node&&String(u.node.id)===rem[0].split(':')[0]))console.log('   u',u.id,u.order,'carry',u.carry,'d_site',Math.round(Math.hypot(u.x-b.x,u.z-b.z)),'d_hall',h?Math.round(Math.hypot(u.x-h.x,u.z-h.z)):-1,(u.workReason||'').slice(0,50),'cap',u.stuckT?.toFixed?.(0));}}
const hall=()=>g.state.buildings.find(b=>b.team===0&&b.type==='townhall')??g.state.buildings.find(b=>b.team===0&&b.type==='hearth');
while(g.state.time<endT&&!g.state.ended){if(g.state.encounter)answerEncounter(g,'greet');g.step(.34);
 if(!autoOn&&g.state.time>=30){autoOn=true;g.setAutoWork(true);}
 if(TF&&g.state.time>=TF&&g.state.time<=TT&&g.state.time>=nextTr){nextTr+=TS;trace();}
 if(g.state.time>=next){next+=every;const t=g.tribe(0),c=calendar(g),h=hall();
  const mine=g.state.units.filter(u=>u.team===0&&u.hp>0);const jobs={};for(const u of mine)if(!isDependent(g,u))jobs[u.job||'none']=(jobs[u.job||'none']||0)+1;
  const farms=g.state.buildings.filter(b=>b.team===0&&b.type==='farm'&&b.hp>0);
  const fin=farms.filter(b=>g.finished(b)),unf=farms.filter(b=>!g.finished(b));
  const o=foodOutlook(g,0);
  console.log(`t${Math.round(g.state.time)} y${c.year} ph${c.phase} pop${mine.length} food${Math.round(t.food)} jobs${JSON.stringify(jobs)} farms${fin.length}+${unf.length}unf outlook${JSON.stringify(o)}`);
  for(const b of unf){const d=h?Math.round(Math.hypot(b.x-h.x,b.z-h.z)):-1;const near=mine.filter(u=>u.buildOrder!==undefined||u.node===b||u.sitePreparationId===b.id).map(u=>[u.id,u.order,u.buildOrder,u.sitePreparationId,(u.workReason||'').slice(0,40)]);
   console.log('  UNF farm',b.id,'d',d,'build',b.build.toFixed(2),'plan',JSON.stringify(b.plannedCost),'paused',b.planPaused,'sitePrep',b.sitePreparation?JSON.stringify(b.sitePreparation).slice(0,120):'-','status',planStatus(g,b),'near',JSON.stringify(near));}
  if(process.env.FARMS)for(const b of fin)console.log('  FARM',b.id,'crop',JSON.stringify(b.crop),'area',b.w,b.d,'fert',b.fertility,'avail',g.workBoard?'':'');
 }}
const f=g.state.units.filter(u=>u.team===0&&u.hp>0);
console.log('END',JSON.stringify({seed,rseed:process.env.RSEED,ended:g.state.ended,t:Math.round(g.state.time),pop:f.length,food:Math.round(g.tribe(0).food),wall:Math.round((Date.now()-t0)/1000)}));
