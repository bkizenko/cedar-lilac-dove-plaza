/** What a village on Auto does with plenty: timber becomes sleds and handcarts, and a growing people opens more quarries instead of living on one worked-out outcrop.
 *  Every people alike. */
import {mayLeave} from './autoWorth';
import type {Game} from './sim';
import {perPeople,sharedAuto} from './autoScope';
import {knownTo} from './autoKnown';
import {mindReserved} from './mind/runtime';
import type {Building} from './types';
import {HAULAGE,beginHaulageWork,haulageRequirement} from './haulage';
import {autoQuarryCrew,isDependent,placeAutoQuarry,reserveSeconds,STONE_SUPPLY_RULES} from './settlement';
import {availableToPlanner} from './workCommitments';
import {quarryAvailable} from './mining';
import {QUARRY_R,BUILDINGS} from './constants';
import {buildingEraIssue} from './methodGates';
import {buildingCost} from './construction';
import {labourFloors} from './autoLabour';
export const AUTO_WORKS={every:14,/** one in this many grown people has something to carry with */carriers:4,atOnce:3,woodLeft:90,stoneLeft:6,get food(){return STONE_SUPPLY_RULES.foodSeconds;},/** people one working quarry serves */perQuarry:70,perShop:60,quarryReach:170,quarryGap:26} as const;
const next=perPeople();
export function tickAutoWorks(g:Game,team=0):void{
 const s=g.state;if((team===0?!s.autoWorkEnabled||s.founding:!sharedAuto(g,team))||s.ended||!next.due(s,team,AUTO_WORKS.every))return;
 const t=g.tribe(team);if(!t?.alive||!mayLeave(g,team,AUTO_WORKS.food,2,60))return;
 g.quietly(()=>moreQuarries(g,team));
 const grown=s.units.filter(u=>u.team===team&&u.hp>0&&u.type==='worker'&&!u.militia&&!u.prisoner&&!isDependent(g,u)),want=Math.floor(grown.length/AUTO_WORKS.carriers);
 let room=Math.max(AUTO_WORKS.atOnce,Math.floor(grown.length/60))-grown.filter(u=>u.haulageWork&&!u.haulageWork.paused).length;
 for(const kind of ['cart','sled'] as const){
  if(room<=0||haulageRequirement(g,kind,team))continue;const spec=HAULAGE[kind];
  let have=grown.filter(u=>u.haulageWork?.kind===kind||(kind==='cart'?u.haulage==='cart':!!u.haulage)).length;
  const hands=grown.filter(u=>availableToPlanner(u)&&!u.haulageWork&&!u.farmToolWork&&!u.productionProjectId&&(!u.haulage||kind==='cart'&&u.haulage==='sled')).sort((a,b)=>Number(b.job==='wood'||b.job==='stone')-Number(a.job==='wood'||a.job==='stone')||a.id-b.id);
  for(const u of hands){if(room<=0||have>=want||(t.wood||0)-spec.wood<AUTO_WORKS.woodLeft||(t.stone||0)-spec.stone<AUTO_WORKS.stoneLeft)break;if(g.quietly(()=>beginHaulageWork(g,kind,team,undefined,u.id))){room--;have++;}}
 }
 if(room>0&&(t.wood||0)>300)g.quietly(()=>moreBenches(g,grown.length,team));
}
/** Three benches cannot equip a city: a crafting shelter for about every sixty people, in the biggest town still without its share. */
function moreBenches(g:Game,grown:number,team=0):boolean{
 const s=g.state,own=s.buildings.filter(b=>b.team===team&&b.hp>0),shops=own.filter(b=>b.type==='workshop');
 if(shops.some(b=>!g.finished(b))||shops.length>=Math.max(1,Math.ceil(grown/AUTO_WORKS.perShop))||buildingEraIssue(g,'workshop',team)||!g.canAfford(team,buildingCost('workshop',g,team)))return false;
 const halls=own.filter(b=>b.type==='townhall'&&g.finished(b)),near=(b:Building)=>halls.reduce((a,h)=>Math.hypot(h.x-b.x,h.z-b.z)<Math.hypot(a.x-b.x,a.z-b.z)?h:a);if(!halls.length)return false;
 const need=halls.map(h=>({h,n:s.units.filter(u=>u.team===team&&u.hp>0&&u.homeHall===h.id).length/(1+shops.filter(b=>near(b)===h).length)})).sort((a,b)=>b.n-a.n);
 for(const{h}of need.slice(0,3)){const p=g.findOpenSpot(h.x,h.z,'workshop',team);if(p&&Math.hypot(p.x-h.x,p.z-h.z)<70&&g.placeBuilding('workshop',p.x,p.z,team))return true;}
 return false;
}
function moreQuarries(g:Game,team=0):boolean{
 const s=g.state,t=g.tribe(team);if((t.stone||0)>=labourFloors(g,undefined,team).stone||buildingEraIssue(g,'quarry',team)||!g.canAfford(team,buildingCost('quarry',g,team)))return false;
 const all=s.buildings.filter(b=>b.team===team&&b.hp>0&&b.type==='quarry');if(all.some(b=>!g.finished(b)))return false;
 // a few loose stones are picked up by hand; a quarry is dug where there is enough to work for years, in rock or in the hillside
 const lying=(b:{x:number;z:number})=>s.stones.reduce((n,r)=>n+(r.amount>0&&Math.hypot(r.x-b.x,r.z-b.z)<QUARRY_R?r.amount:0),0),rock=(b:{x:number;z:number})=>lying(b)>=15,working=all.filter(b=>rock(b)||quarryAvailable(g,b)).length;
 if(working>=Math.max(1,Math.ceil(g.popNow(team)/AUTO_WORKS.perQuarry)))return false;
 const stand=s.buildings.filter(b=>b.team===team&&b.hp>0&&(b.type==='townhall'||b.type==='hearth')&&g.finished(b)),halls=stand.some(b=>b.type==='townhall')?stand.filter(b=>b.type==='townhall'):stand.slice(0,1);if(!halls.length)return false; // a camp without a hall digs too
 const crew=autoQuarryCrew(g,team);if(!crew.length)return false;
 const known=knownTo(g,team),far=(p:{x:number;z:number})=>Math.min(...halls.map((h:Building)=>Math.hypot(h.x-p.x,h.z-p.z)));
 const sites=s.stones.filter(n=>n.amount>0&&known(n.x,n.z)&&far(n)<=AUTO_WORKS.quarryReach&&!all.some(b=>Math.hypot(b.x-n.x,b.z-n.z)<AUTO_WORKS.quarryGap)).sort((a,b)=>far(a)-far(b)),rich=sites.filter(n=>lying(n)>=60).slice(0,6);
 const dig=(at:readonly {x:number;z:number}[])=>{for(const n of at){const p=g.findOpenSpot(n.x,n.z,'quarry',team);if(p&&Math.hypot(p.x-n.x,p.z-n.z)<QUARRY_R&&placeAutoQuarry(g,p.x,p.z,crew,team))return true;}return false;};
 if(dig(rich))return true;
 // no rich outcrop in reach: cut into a hillside
 const d=BUILDINGS.quarry;for(const h of halls)for(let r=40;r<=AUTO_WORKS.quarryReach;r+=22)for(let i=0;i<10;i++){const x=h.x+Math.cos(i*.628)*r,z=h.z+Math.sin(i*.628)*r;
  if(!known(x,z)||all.some(b=>Math.hypot(b.x-x,b.z-z)<AUTO_WORKS.quarryGap)||g.placementIssue('quarry',x,z,team)||g.state.mind&&mindReserved(g,team,x,z,'quarry')||!quarryAvailable(g,{...g.makeBld('quarry',x,z,team),w:d.w,d:d.d})||!g.workBoard.connected(g,h.x+h.w/2+2,h.z,x+d.w/2+1,z))continue;
  if(placeAutoQuarry(g,x,z,crew,team))return true;}
 return dig(sites.slice(0,6));
}
