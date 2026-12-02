// BIRTH1 measurement: real new game, Auto work on, log pop/birth gates every 100 s. usage: node --import ./scripts/game-loader.mjs scripts/birth1-measure.mjs <seed> <endT> [policy]
import {Game} from '../src/game/sim.ts';
import {answerEncounter} from '../src/game/encounters.ts';
import {FULL_HEARTHWILD_FLAGS} from '../src/game/startOptions.ts';
import {reserveSeconds,isDependent} from '../src/game/settlement.ts';
import {growthFoodNeed} from '../src/game/pantry.ts';
const seed=Number(process.argv[2]||-1640543864),endT=Number(process.argv[3]||4000);
const real=Math.random;let s=12345;Math.random=()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};
const g=new Game();g.reset(seed,21,{difficulty:'normal',...FULL_HEARTHWILD_FLAGS,...JSON.parse(process.argv[5]||'{}')});g.enterIsland();g.checkVictory=()=>{};g.setAutoWork(true);
if(process.argv[4])g.setGrowthPolicy(process.argv[4]);
const fails={};const orig=g.attemptBirth.bind(g);
g.attemptBirth=(tr)=>{if(tr.id===0){const r=reserveSeconds(g,0),pop=g.popNow(0),cap=g.popCap(0);let why='ok';
 if(pop+g.queued(0)>=cap)why='housing';else if(r<480)why='reserve';else if(tr.food<growthFoodNeed(g,0))why='foodNeed';else{const f=g.state.units.filter(u=>u.team===0&&u.hp>0&&!u.prisoner);if(f.filter(u=>isDependent(g,u)).length>=Math.ceil(f.filter(u=>!isDependent(g,u)).length/2))why='children';}
 const ok=orig(tr);fails[why]=(fails[why]||0)+1;return ok;}return orig(tr);};
const t0=Date.now();let next=0;
while(g.state.time<endT&&!g.state.ended){if(g.state.encounter)answerEncounter(g,'greet');g.step(.34);
 if(g.state.time>=next){next+=200;const f=g.state.units.filter(u=>u.team===0&&u.hp>0);const ad=f.filter(u=>!isDependent(g,u)).length;
  console.log(`t${Math.round(g.state.time)} pop${f.length} ad${ad} cap${g.popCap(0)} food${Math.round(g.tribe(0).food)} res${Math.round(reserveSeconds(g,0))} need${growthFoodNeed(g,0)} rivals[${g.state.tribes.filter(t=>t.alive&&t.id!==0&&t.id!==3).map(t=>g.popNow(t.id)).join(',')}] wall${Math.round((Date.now()-t0)/1000)}`);}}
console.log(JSON.stringify(fails));
