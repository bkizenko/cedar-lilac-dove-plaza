/** The player's ships take orders like soldiers: pick them (a click, or a box round their crews), then click where they should go or whom to attack.
 *  Several ships keep a line abreast and do not all steer for one spot. */
import type {Game} from '../sim';
import type {Building,Unit} from '../types';
import {boardRiverboat,commandRiverboat,riverboatDestination,type Riverboat} from '../boats';
import {attackBoat,designOfBoat} from '../navalFleet';
import {tradeOfHull} from '../shipHold';
import {foes,goHome,waysOf} from './war';
import {sailInSight} from './sight';

type P={x:number;z:number};
export const SHIP_ORDERS={/** metres between two ships in line */spacing:13,/** soldiers sent aboard walk this far */board:120,/** land this near to a landing place means: put them ashore */ashore:22,/** guns lie this far off a town */batter:40,seconds:3600}as const;
const R=SHIP_ORDERS,dist=(a:P,b:P)=>Math.hypot(a.x-b.x,a.z-b.z);
/** The ships now under the player's hand: the one that was clicked and those whose people are picked. */
export function chosenShips(g:Game):Riverboat[]{
 const ids=new Set<number>();if(g.selectedBoat!==null)ids.add(g.selectedBoat);for(const u of g.state.units)if(u.selected&&u.team===0&&u.hp>0&&u.boat?.phase==='aboard')ids.add(u.boat.id);
 return ids.size?(g.state.boats??[]).filter(b=>ids.has(b.id)&&b.team===0&&b.hp>0):[];
}
export const shipPeople=(g:Game,ids:ReadonlySet<number>):Unit[]=>g.state.units.filter(u=>u.team===0&&u.hp>0&&u.boat?.phase==='aboard'&&ids.has(u.boat.id));
/** Where each ship of a group goes: side by side across the way they are heading, each keeping its own side so that courses do not cross. */
export function shipPlaces(ships:readonly Riverboat[],to:P):Map<number,P>{
 const out=new Map<number,P>();if(!ships.length)return out;if(ships.length===1){out.set(ships[0].id,{x:to.x,z:to.z});return out;}
 const cx=ships.reduce((n,b)=>n+b.x,0)/ships.length,cz=ships.reduce((n,b)=>n+b.z,0)/ships.length,d=Math.max(1,Math.hypot(to.x-cx,to.z-cz)),ax=(to.z-cz)/d,az=-(to.x-cx)/d,aside=(b:P)=>(b.x-cx)*ax+(b.z-cz)*az;
 [...ships].sort((a,b)=>aside(a)-aside(b)||a.id-b.id).forEach((b,i,l)=>{const k=(i-(l.length-1)/2)*R.spacing;out.set(b.id,{x:to.x+ax*k,z:to.z+az*k});});return out;
}
const fighters=(g:Game,b:Riverboat)=>g.state.units.some(u=>u.boat?.id===b.id&&u.boat.phase==='aboard'&&u.hp>0&&(u.militia||u.type!=='worker'));
const dry=(g:Game,p:P)=>g.height(p.x,p.z)>g.waterAt(p.x,p.z)+.3&&g.walkable(p.x,p.z);
/** Go there. With `fight`, take on any enemy met on the way and hold the place. Soldiers sent to dry land are put ashore. Returns how many ships obey. */
export function sailShips(g:Game,ships:readonly Riverboat[],to:P,fight=false):number{
 let n=0,idle=0;const places=shipPlaces(ships,to),land=!fight&&dry(g,to);
 for(const b of ships){if(b.captain===undefined){idle++;continue;}const p=places.get(b.id)!,at=riverboatDestination(g,b,p.x,p.z)??riverboatDestination(g,b,to.x,to.z),aim=at&&dist(at,p)<R.spacing*2?p:to;
  if(!commandRiverboat(g,b.id,aim.x,aim.z))continue;n++;
  if(fight&&at)b.war={v:1,kind:'hold',x:at.x,z:at.z,until:g.state.time+R.seconds,own:true};
  else if(land&&at&&dist(at,to)<=R.ashore&&fighters(g,b)&&!tradeOfHull(g,b.id))b.war={v:1,kind:'land',x:at.x,z:at.z,until:g.state.time+R.seconds,own:true};}
 if(!n&&idle)g.banner('Board residents before sailing',3);return n;
}
/** All of them after one enemy ship; each fights as she is built. */
export function shipsAttack(g:Game,ships:readonly Riverboat[],targetId:number):{accepted:boolean;reason:string}{
 let why='Choose your ships first',n=0;for(const b of ships){const r=attackBoat(g,b.id,targetId,0);if(r.accepted)n++;else why=r.reason;}
 return n?{accepted:true,reason:n>1?`${n} ships attack`:'Attacking'}:{accepted:false,reason:why};
}
/** Gun ships lie off a building and batter it. Others cannot hurt it from the water, and say so. */
export function shipsBatter(g:Game,ships:readonly Riverboat[],s:Building):{accepted:boolean;reason:string}{
 let n=0;for(const b of ships){if(b.captain===undefined||designOfBoat(g,b.id).missiles<2)continue;const d=Math.max(1,dist(b,s)),k=Math.min(1,R.batter/d),p=riverboatDestination(g,b,s.x+(b.x-s.x)*k,s.z+(b.z-s.z)*k);if(!p||dist(p,s)>56)continue;
  if(!commandRiverboat(g,b.id,p.x,p.z))continue;b.war={v:1,kind:'hold',x:p.x,z:p.z,until:g.state.time+R.seconds,own:true};n++;}
 if(n&&!g.isFoe(0,s.team)&&s.team!==3)g.makeHostile(s.team);
 return n?{accepted:true,reason:'Taking it under fire'}:{accepted:false,reason:'Only guns can hurt it from the water'};
}
/** Picked people go aboard one of our ships. */
export function sendAboard(g:Game,boatId:number):{accepted:boolean;reason:string}{
 const b=g.state.boats?.find(b=>b.id===boatId&&b.team===0&&b.hp>0),men=g.selectedUnits().filter(u=>!u.boat&&!u.prisoner);if(!b||!men.length)return{accepted:false,reason:'Choose people first'};
 for(const u of men)g.interruptMission(u);const n=boardRiverboat(g,boatId,men,0,false,R.board);return n?{accepted:true,reason:`${n} going aboard`}:{accepted:false,reason:'They cannot reach that ship'};
}
/** The Attack button: at what was named, else the nearest enemy ship in sight. */
export function shipsAssault(g:Game,ships:readonly Riverboat[],target?:Unit|Building|P):number{
 if(target&&'kind' in target&&target.kind==='building')return shipsBatter(g,ships,target).accepted?ships.length:0;
 if(target&&!('kind' in target))return sailShips(g,ships,target,true);
 const at=ships[0],named=target&&(target as Unit).boat?.id,foe=named!==undefined?g.state.boats?.find(b=>b.id===named):(g.state.boats??[]).filter(b=>b.hp>0&&b.captain!==undefined&&foes(g,0,b.team)&&(g.visibleAt(b.x,b.z)||sailInSight(g,b))).sort((a,b)=>dist(a,at)-dist(b,at))[0];
 return foe&&shipsAttack(g,ships,foe.id).accepted?ships.length:0;
}
/** Break off and make for our own harbour. */
export function shipsHome(g:Game,ships:readonly Riverboat[]):number{let n=0;for(const b of ships)if(b.captain!==undefined){goHome(g,b);n++;}return n;}
/** How they are to fight. Whoever has no enemy yet takes the nearest. Told twice, the captains do as they think best again. */
export function shipsWay(g:Game,ships:readonly Riverboat[],way:'ram'|'board'|'fire'){
 const able=ships.filter(b=>waysOf(g,b).includes(way)),off=able.length>0&&able.every(b=>b.way===way);for(const b of able)if(off)delete b.way;else b.way=way;
 if(!off)for(const b of able)if(b.war?.kind!=='hunt')shipsAssault(g,[b]);
}
/** A whole ship is picked with everybody on her. */
export function pickShips(g:Game,ids:readonly number[],add=false){if(!add)g.clearSelect();const want=new Set(ids);for(const u of g.state.units)if(u.team===0&&u.hp>0&&u.boat?.phase==='aboard'&&want.has(u.boat.id))u.selected=true;}
