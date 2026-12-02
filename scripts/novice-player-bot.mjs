// A plausible unguided human for the rival balance harness: Auto work on, and once a minute a sensible novice's decisions made through the
// same public calls a person uses (place a hut, a field, a threshing floor, a store). It is not an optimiser and it cannot cheat: every
// building is paid from the real stores and built by the real villagers, seeds come from real crop trials, and it is distracted a quarter of
// the time, so it plays like someone who has the game open but is not studying it. The old baseline never placed anything.
//   const bot=makeNovicePlayerBot(game,{seed:1}); ... call bot.tick() every sim step; it acts at most once per `everySeconds`.
// Deterministic: its own seeded generator, no Math.random, no clock.
import {BUILDINGS} from '../src/game/constants.ts';
import {buildingCost} from '../src/game/construction.ts';
import {calendar,reserveSeconds} from '../src/game/settlement.ts';
import {beginCropTrial,CROPS} from '../src/game/cultivation.ts';
import {makeRng,hash32} from '../src/game/rulerCore.ts';
import {pendingDemand,demandPreview,answerInvasionDemand} from '../src/game/rivalInvasion.ts';

export const NOVICE_BOT_RULES={everySeconds:60,distractedShare:.25,fieldsPerPerson:1/3,spareBeds:2,warehouseFill:.8,maxPendingBuildings:2,buildOnlyAboveReserve:500,exploreStartMetres:110,exploreMetresPerMinute:6,maxExploreMetres:300,/** FOOD2: reads the First Needs raw-food hint ("cook, smoke or dry fish at a hearth") and builds a hearth for it; off by default so the rival-balance digests stay put */readsFoodHint:false};

export function makeNovicePlayerBot(g,{seed=1,rules={}}={}){
 const R={...NOVICE_BOT_RULES,...rules},rng=makeRng(hash32('novice-player-bot',seed));let next=30;const log=[];
 const mine=type=>g.state.buildings.filter(b=>b.team===0&&b.hp>0&&b.type===type);
 const place=type=>{
  const hall=g.state.buildings.find(b=>b.team===0&&b.type==='townhall'&&b.hp>0);if(!hall||!BUILDINGS[type])return false;
  if(!g.canAfford(0,buildingCost(type,g,0)))return false;
  const spot=g.findOpenSpot(hall.x,hall.z,type,0);if(!spot||!g.placeBuilding(type,spot.x,spot.z,0))return false;
  log.push({t:Math.round(g.state.time),type});return true;
 };
 // BF4: a person reads an ultimatum when it appears (a modal in the game) and pays when the stores cover it, otherwise refuses.
 function answerDemand(){const c=pendingDemand(g);if(!c)return;const p=demandPreview(g,c.team);if(!p)return;const r=answerInvasionDemand(g,c.team,p.canPay);if(r.accepted)log.push({t:Math.round(g.state.time),demand:p.canPay?'paid':'refused'});}
 function tick(){
  answerDemand();
  if(g.state.time<next)return false;next=g.state.time+R.everySeconds;
  // A person walks their surroundings as the game goes on: the explored ring around the hall widens by about 6 m a minute (from 110 m, to 300 m).
  // Auto work only uses ground the player has seen, so without this a village beside poor wild food starves with forage just out of sight.
  {const hall=g.state.buildings.find(b=>b.team===0&&b.type==='townhall'&&b.hp>0);if(hall)g.stampVision(hall.x,hall.z,Math.min(R.maxExploreMetres,R.exploreStartMetres+R.exploreMetresPerMinute*(g.state.time/60)),2);}
  // A person whose stores run thin switches the village to food work (before anything else, even a distracted minute) and goes back to
  // balanced work once they recover.
  const reserve=reserveSeconds(g,0);
  if(reserve<450&&g.state.laborPolicy!=='food')g.state.laborPolicy='food';
  else if(reserve>900&&g.state.laborPolicy==='food')g.state.laborPolicy='balanced';
  // FOOD2: a person who reads "N of the stored food is raw fish or grain that nobody can eat yet" builds somewhere to cook it, even on a busy minute.
  if(R.readsFoodHint){
   const lots=g.tribe(0).foodLots||{},raw=(lots.fish||0)+(lots.grain||0),hs=mine('hearth'),pop0=g.popNow(0);
   if(raw>=24&&reserve<450&&hs.every(b=>g.finished(b))&&(hs.length===0||raw>=60&&hs.length<Math.min(4,1+Math.floor(pop0/6)))&&place('hearth'))return true;
  }
  if(rng()<R.distractedShare)return false;
  const t=g.tribe(0),pop=g.popNow(0),cap=g.popCap(0),phase=calendar(g).phase;
  // Test seeds as soon as four samples are home (Auto work also does this; the call is a no-op when a trial is already running).
  if(!t.cropTrial)for(const k of CROPS)if(!t.cultivated?.includes(k)&&(t.cropSamples?.[k]||0)>=4){beginCropTrial(g,k,0,false);break;}
  const pending=g.state.buildings.filter(b=>b.team===0&&b.hp>0&&!g.finished(b)&&b.type!=='farm').length;
  const fields=mine('farm'),floors=mine('threshingFloor');
  // A hungry village gets fields before anything else; otherwise shelter, then a floor, then a store.
  if(t.cultivated?.length&&(t.seeds||0)>=4&&phase<=1&&fields.length<Math.ceil(pop*R.fieldsPerPerson)+1&&fields.filter(b=>!g.finished(b)).length<2&&place('farm'))return true;
  // Site clearing and building take the same few hands that find food: a careful novice does not start a hut, floor or store while the larder is thin.
  if(pending>=R.maxPendingBuildings||reserve<R.buildOnlyAboveReserve)return false;
  if(cap-pop<=R.spareBeds&&place('hut'))return true;
  if(!floors.length&&fields.filter(b=>g.finished(b)).length>=2&&place('threshingFloor'))return true;
  if(t.food>=g.stockCap(0)*R.warehouseFill&&place('warehouse'))return true;
  return false;
 }
 return {tick,log,rules:R,reserve:()=>reserveSeconds(g,0)};
}
