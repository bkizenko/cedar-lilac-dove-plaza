// FAM2 probe: long real-new-game Auto run; per-interval planted/food/pop table + what idle-field workers do. usage: RSEED=n node --import ./scripts/game-loader.mjs scripts/fam2-measure.mjs <world> <endT> [every]
import {Game} from '../src/game/sim.ts';
import {enableWildCraft} from '../src/game/wildCraft.ts';
import {answerEncounter} from '../src/game/encounters.ts';
import {DEFAULT_START_OPTIONS,newWorldArgs} from '../src/game/startOptions.ts';
import {isDependent,calendar} from '../src/game/settlement.ts';
import {foodGuardActive} from '../src/game/foodGuard.ts';
const seed=Number(process.argv[2]||178642132),endT=Number(process.argv[3]||8000),every=Number(process.argv[4]||300);
let s=Number(process.env.RSEED||12345);Math.random=()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};
const g=new Game();const {request}=newWorldArgs({...DEFAULT_START_OPTIONS,preset:'random',fullHearthwild:true});
g.reset(seed,21,{...request,geologyVersion:1,forestEcologyVersion:1,mountainVersion:1});g.enterIsland();enableWildCraft(g);g.checkVictory=()=>{};
let autoOn=false,next=every,t0=Date.now(),zero=0;
console.log('flowFieldVersion',g.state.worldOptions?.flowFieldVersion);
while(g.state.time<endT&&!g.state.ended){if(g.state.encounter)answerEncounter(g,'greet');g.step(.34);
 if(!autoOn&&g.state.time>=30){autoOn=true;g.setAutoWork(true);}
 if(g.tribe(0).food<=0)zero+=.34;
 if(g.state.time>=next){next+=every;const t=g.tribe(0),c=calendar(g);
  const mine=g.state.units.filter(u=>u.team===0&&u.hp>0);
  const fields=g.state.buildings.filter(b=>b.team===0&&b.type==='farm'&&b.hp>0&&g.finished(b));
  const cur=fields.filter(b=>b.crop?.year===c.year),pl=cur.filter(b=>(b.crop.planted||0)>0).length;
  const onField=mine.filter(u=>u.order==='gather'&&u.node&&fields.includes(u.node)).length;
  const forage=mine.filter(u=>u.order==='gather'&&u.job==='food'&&!(u.node&&fields.includes(u.node))).length;
  const reasons={};for(const u of mine)if(!isDependent(g,u)){const r=(u.workReason||u.order).slice(0,28);reasons[r]=(reasons[r]||0)+1;}
  const top=Object.entries(reasons).sort((a,b)=>b[1]-a[1]).slice(0,4).map(e=>e.join('=')).join('|');
  console.log(`t${Math.round(g.state.time)} y${c.year} ph${c.phase} pop${mine.length} food${Math.round(t.food)} seeds${Math.round(t.seeds||0)} fields${fields.length} planted${pl}/${cur.length} onField${onField} forage${forage} guard${foodGuardActive(g)?1:0} zero${Math.round(zero)} | ${top}`);
 }}
console.log('END',JSON.stringify({seed,rseed:process.env.RSEED,ended:g.state.ended,t:Math.round(g.state.time),zero:Math.round(zero),wall:Math.round((Date.now()-t0)/1000)}));
