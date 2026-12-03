// AUTO6 (BT9-7 follow-up, winter cold): nobody wore clothes in an Auto village. The first residents' worn skin clothes wore to nothing by year 2 and nobody born or arrived since had any, so in
// winter 17-31 of 37 were cold while 200-470 logs sat in the stores and 26-33 raw hides spoiled there: the fire only warms people within 48 m of home or 8 m of a lit hearth, and a hunter,
// forager or miner beyond that has only his own garment. Sewing and wearing were player-only commands. With Auto work on, in a shared-routes world, this planner (1) lets Auto growth lay out a
// tailor when residents are unclothed and hides are in the stores (autoClothingWanted), (2) starts the ordinary 'sewHideClothes' production at it for one batch at a time while hides and a free
// pair of hands allow, and (3) puts a finished garment on an unclothed resident who is standing at the stores (the real equipClothing command). Everything spends real hides and real work.
import type {Game} from './sim';
import type {Unit} from './types';
import {beginProduction,productionIssue,equipClothing} from './production';
import {clothingSeasonAt} from './clothingNeed';
import {ambientTemperature} from './survivalNeeds';
import {isDependent,reserveSeconds,calendar} from './settlement';
import {supplyDrops,supplyApproach,supplyReached} from './campAnchor';
import type {GarmentKind} from './textiles';

export const AUTO_CLOTHING_RULES={reviewSeconds:6,sewEvery:20,hidesPerSet:2,/** a sewing batch holds one pair of hands for about two minutes: only while the larder is comfortable (the housing gate is 240 s, births 480 s; 480 never opened in winter, ready reserve sat at 260-430) */minReserve:300,minUnclothed:2,maxEquipPerReview:3,candidates:6} as const;
const R=AUTO_CLOTHING_RULES;
/** Warmest first; light clothes are for heat and are never put on by this planner. */
const WARM_KINDS:readonly GarmentKind[]=['woolCoat','hideCoat','leatherClothes','skinClothes'];
const clocks=new WeakMap<Game['state'],{review:number;sew:number}>();
const on=(g:Game)=>g.state.autoWorkEnabled===true&&g.state.worldOptions?.flowFieldVersion===1&&g.state.survivalVersion===1&&!!g.tribe(0)?.alive;
/** Autumn and winter, or any day cold enough to count as a cold season: hides are only worth sewing (and a tailor worth 8 logs) when the cold is near. */
const coldSeason=(g:Game)=>calendar(g).phase>=2||clothingSeasonAt(ambientTemperature(g))==='cold';
const bare=(u:Unit)=>!u.garment||u.garment.condition<=0;
const people=(g:Game)=>g.state.units.filter(u=>u.team===0&&u.hp>0&&!u.prisoner&&(u.type==='worker'||u.militia)&&u.type!=='leader');
const rawHides=(g:Game)=>g.tribe(0).items?.rawHide||0;
const readyGarments=(g:Game)=>WARM_KINDS.reduce((n,k)=>n+(g.tribe(0).items?.[k]||0),0);
const atStores=(g:Game,u:Unit)=>supplyDrops(g,0).some(d=>{const p=supplyApproach(g,u,d);return !!p&&supplyReached(g,u,d,p);});
/** How many residents still need a warm garment that no finished one in the stores covers. Pure read. */
export const unclothed=(g:Game)=>Math.max(0,people(g).filter(bare).length-readyGarments(g));
/** Auto growth asks for a tailor when at least two residents are bare and the stores hold hides for one set. Pure read. */
export function autoClothingWanted(g:Game):boolean{
 return on(g)&&unclothed(g)>=R.minUnclothed&&rawHides(g)>=R.hidesPerSet&&reserveSeconds(g,0)>=R.minReserve&&coldSeason(g);
}
function sew(g:Game){
 const need=unclothed(g);if(need<=0||rawHides(g)<R.hidesPerSet||reserveSeconds(g,0)<R.minReserve||!coldSeason(g))return;
 const tailor=g.state.buildings.find(b=>b.team===0&&b.type==='tailor'&&b.hp>0&&g.finished(b));if(!tailor)return;
 if((g.state.production?.projects||[]).some(p=>p.team===0&&p.recipe==='sewHideClothes'&&!['complete','lost'].includes(p.phase)))return;
 const pool=g.state.units.filter(u=>u.team===0&&u.hp>0&&u.type==='worker'&&!u.militia&&!isDependent(g,u)&&['idle','hold','gather'].includes(u.order)&&u.carry===0)
  .sort((a,b)=>Math.hypot(a.x-tailor.x,a.z-tailor.z)-Math.hypot(b.x-tailor.x,b.z-tailor.z)).slice(0,R.candidates);
 for(const u of pool)if(!productionIssue(g,'sewHideClothes',tailor.id,u.id)&&beginProduction(g,'sewHideClothes',tailor.id,u.id))return;
}
function dress(g:Game){
 const kind=WARM_KINDS.find(k=>(g.tribe(0).items?.[k]||0)>0);if(!kind)return;
 let n=0;
 for(const u of people(g)){
  if(n>=R.maxEquipPerReview)break;
  if(!bare(u)||u.garmentRepair||!atStores(g,u))continue;
  const k=WARM_KINDS.find(k=>(g.tribe(0).items?.[k]||0)>0);if(!k)break;
  if(equipClothing(g,u.id,k))n++;
 }
}
/** Once per second from the main step; reviews every few seconds. Team 0, Auto work on, shared-routes worlds only. */
export function tickAutoClothing(g:Game){
 if(!on(g)||g.state.ended)return false;
 let c=clocks.get(g.state);if(!c){c={review:-Infinity,sew:-Infinity};clocks.set(g.state,c);}
 if(g.state.time<c.review)return false;c.review=g.state.time+R.reviewSeconds;
 dress(g);
 if(g.state.time>=c.sew){c.sew=g.state.time+R.sewEvery;sew(g);}
 return true;
}
