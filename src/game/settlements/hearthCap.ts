import {buildingHousingPlaces} from '../buildingFabric';
import {civicStanding,type CivicStanding} from './civicLife';
import {foodInventory} from '../pantry';
import {placeNames} from './placeNames';
/**
 * Hearth capacity per hall (DESIGN-languages-civs-settlements.md section 6.3, decision D6 default (a)). Only under state.settlements.
 *
 * A hall's residents (homeHall) are capped by its hearth capacity: the housing inside the hall's territory (every finished building of the
 * society belongs to its nearest finished hall; the camp's support belongs to the capital) up to the ceiling from capacity.ts hearthCeiling,
 * which starts at 24 and rises with improvements in the territory and with the government's governor seats. Births and migrants are assigned
 * to the hall with the most room (birthHall, called from sim.ts attemptBirth and landSeaFolk). At the ceiling the hall is Crowded and growth
 * there stops; when every hall is crowded growth stops altogether, and households volunteer to found a new hearth (volunteers.ts).
 */
import type {Game} from '../sim';
import type {BldType,Building} from '../types';
import {BUILDINGS} from '../constants';
import {CAMP_RULES} from '../campAnchor';
import {governanceOf,govDef} from '../governance';
import {registerCrowdingProvider} from './crowdingHook';
import {hearthCeiling,isCrowded} from './capacity';

export const HEARTH_HOOK_RULES={improvements:['warehouse','well','cistern','greatCistern','market','temple','aqueduct','dock'] as string[]} as const;
export type HallHearth={hall:number;name:string;x:number;z:number;capital:boolean;residents:number;housing:number;improvements:number;ceiling:number;capacity:number;crowded:boolean;room:number;civic:CivicStanding};
const dist=(a:{x:number;z:number},b:{x:number;z:number})=>Math.hypot(a.x-b.x,a.z-b.z);
const hallsOf=(g:Game,team:number)=>g.state.buildings.filter(b=>b.team===team&&b.type==='townhall'&&b.hp>0&&g.finished(b));
/** The hall whose territory holds a point: the nearest finished hall (ties to the lower id). */
export function territoryHall<T extends {x:number;z:number;id:number}>(halls:readonly T[],p:{x:number;z:number}):T|undefined{
 let best:T|undefined,bd=Infinity;for(const h of halls){const d=dist(h,p);if(d<bd||(d===bd&&best&&h.id<best.id)){best=h;bd=d;}}return best;
}
const capitalId=(g:Game,halls:readonly Building[])=>{const c=g.state.settlements?.capital??-1;return halls.some(h=>h.id===c)?c:halls.slice().sort((a,b)=>a.id-b.id)[0]?.id??-1;};
/** One row per finished hall of the team, in id order. Pure read. */
export function hearthLedger(g:Game,team=0):HallHearth[]{
 const halls=hallsOf(g,team).sort((a,b)=>a.id-b.id);if(!halls.length)return[];
 const names=team===0?placeNames(g,halls):undefined;
 const cap=capitalId(g,halls),housing=new Map<number,number>(),impr=new Map<number,number>(),res=new Map<number,number>(),localBuildings=new Map<number,Building[]>(),localPeople=new Map<number,Game['state']['units']>();
 for(const b of g.state.buildings){
  if(b.team!==team||b.hp<=0||!g.finished(b))continue;const pop=buildingHousingPlaces(b),imp=HEARTH_HOOK_RULES.improvements.includes(b.type);
  if(!pop&&!imp)continue;
  const h=b.type==='townhall'?b:territoryHall(halls,b);if(!h)continue;
  if(imp){const list=localBuildings.get(h.id)??[];list.push(b);localBuildings.set(h.id,list);}
  if(pop)housing.set(h.id,(housing.get(h.id)??0)+pop);if(imp)impr.set(h.id,(impr.get(h.id)??0)+1);
 }
 if((g.state.worldgenVersion??1)>=CAMP_RULES.unbuiltGeneration)housing.set(cap,(housing.get(cap)??0)+CAMP_RULES.peopleSupported);
 for(const u of g.state.units)if(u.team===team&&u.hp>0&&!u.prisoner&&u.homeHall!==undefined){res.set(u.homeHall,(res.get(u.homeHall)??0)+1);const list=localPeople.get(u.homeHall)??[];list.push(u);localPeople.set(u.homeHall,list);}
 const gov=governanceOf(g,team),tier=govDef(gov.gov)?.governors??0;
 const stock=foodInventory(g.tribe(team)),beer=(stock.beer+stock.smallBeer)/Math.max(1,[...res.values()].reduce((a,b)=>a+b,0));
 return halls.map(h=>{
  const civic=civicStanding(localPeople.get(h.id)??[],localBuildings.get(h.id)??[],housing.get(h.id)??0,gov.policies.includes('festivals'),beer,team===0&&!!g.state.raidCampaign?.active);
  if(h.citySince!==undefined)civic.rank='City';
  const base=hearthCeiling(impr.get(h.id)??0,tier);
  const ceiling=civic.rank==='City'?Math.min(180,base+32+8*civic.institutions+6*tier):civic.rank==='Town'&&civic.institutions>=3?Math.max(40,base):base,capacity=housing.get(h.id)??0,residents=res.get(h.id)??0;
  const strain=Math.min(.35,Math.max(0,(residents-ceiling)/Math.max(1,ceiling)*.32));
  if(strain>0){civic.contentment=Math.max(0,civic.contentment-Math.round(strain*100));civic.cohesion=Math.max(0,civic.cohesion-strain);civic.reasons.push('Public institutions stretched thin');}
  return{hall:h.id,name:names?.get(h.id)??g.state.communities?.find(c=>c.hall===h.id)?.name??'A hall',x:h.x,z:h.z,capital:h.id===cap,residents,housing:housing.get(h.id)??0,
   improvements:impr.get(h.id)??0,civic,ceiling,capacity,crowded:isCrowded(residents,capacity),room:Math.max(0,capacity-residents)};
 });
}
export const hearthOf=(g:Game,hall:number,team=0)=>hearthLedger(g,team).find(h=>h.hall===hall);
/** "Crowded: 27 of 24", or "" when there is room. */
export const crowdedLabel=(h:HallHearth)=>h.crowded?`Crowded: ${h.residents} of ${h.capacity}`:'';
/**
 * Hook for births and arrivals. undefined: the feature is off or not the player (callers keep today's choice). A hall: put the newcomer
 * there (the most room; ties to the capital, then the lower id). null: every hall is crowded, so growth stops.
 */
export function birthHall(g:Game,team:number):Building|null|undefined{
 if(!g.state.settlements||team===3||team<0)return undefined;
 const rows=hearthLedger(g,team);if(!rows.length)return undefined;
 let best:HallHearth|undefined;for(const r of rows)if(r.room>0&&(!best||r.room>best.room||(r.room===best.room&&(r.capital&&!best.capital))))best=r;
 if(!best)return null;
 return g.state.buildings.find(b=>b.id===best!.hall)??null;
}
/** RP1: how crowded a rival's halls are, 0 (room everywhere) to 1 (every hall at its ceiling); 0 when settlements are off. Feeds the rival expansion push. */
export function hearthCrowding(g:Game,team:number):number{
 if(!g.state.settlements)return 0;const rows=hearthLedger(g,team);if(!rows.length)return 0;
 return rows.reduce((n,r)=>n+(r.crowded?1:Math.max(0,Math.min(1,(r.residents/Math.max(1,r.capacity)-.7)/.3))),0)/rows.length;
}
registerCrowdingProvider((g,team)=>hearthCrowding(g as Game,team));
/** House people elsewhere: each moves its homeHall to the hall with the most room (never the one it leaves). Refused when room is short. */
export function rehome(g:Game,unitIds:readonly number[],from?:number):{ok:boolean;reason:string;moved:number[]}{
 if(!g.state.settlements)return{ok:false,reason:'Settlement records are off in this game',moved:[]};
 const rows=hearthLedger(g,0).filter(r=>r.hall!==from),people=unitIds.map(id=>g.state.units.find(u=>u.id===id&&u.team===0&&u.hp>0)).filter(u=>!!u);
 const room=rows.reduce((n,r)=>n+r.room,0);if(room<people.length)return{ok:false,reason:`Only ${room} places free in your other halls for ${people.length} people`,moved:[]};
 const moved:number[]=[];
 for(const u of people){rows.sort((a,b)=>(b.room*.8+b.civic.contentment*.3)-(a.room*.8+a.civic.contentment*.3)||a.hall-b.hall);const r=rows[0];if(!r||r.room<=0)break;
  u.homeHall=r.hall;r.room--;r.residents++;moved.push(u.id);
  if(!u.job&&['idle','hold'].includes(u.order)){u.order='move';u.tx=r.x+4;u.tz=r.z+4;u.workReason='Moving to a hall with room';}}
 return{ok:true,reason:`${moved.length} housed in other halls`,moved};
}
