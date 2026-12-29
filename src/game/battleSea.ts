/** The battle page at sea: two fleets on open water, by the rules ships have in a village game (sea/war.ts). Ships are troops like any other: so many of a kind for each side. */
import type {Game} from './sim';
import type {Unit} from './types';
import type {Riverboat} from './boats';
import {boatCrew,commandRiverboat,syncRiverboats} from './boats';
import {boatClass} from './boatClasses';
import {planTemplate} from './ships/sections';
import {SEA_SHIPS,setupSeaBattle,startSeaBattle} from './sea/sandbox';
import {tickSeaWar} from './sea/war';
import {tickNaval} from './navalFleet';
export const SHIP_KINDS=SEA_SHIPS;
export type ShipKind=typeof SHIP_KINDS[number];
export const isShipKind=(k:unknown):k is ShipKind=>typeof k==='string'&&(SHIP_KINDS as readonly string[]).includes(k);
export const mostShips=12;
const AGE:Record<ShipKind,number>={longCanoe:0,longship:2,warGalley:3,cog:4,oceanShip:5,gunShip:5,ironclad:6,destroyer:7,battleship:7,submarine:7,carrier:7,beamFrigate:10,railCruiser:10,deepHunter:10};
export const ageOfShip=(k:ShipKind)=>AGE[k];
export const shipName=(k:ShipKind)=>planTemplate(k)!.name;
export const shipSays=(k:ShipKind)=>planTemplate(k)!.note;
export const crewOf=(k:ShipKind)=>boatClass({planId:k}).seats;
/** The ship this one sails in, as a kind of troop. */
export function shipKindOf(g:Game,u:Unit):ShipKind|undefined{const p=u.boat&&g.state.boats?.find(b=>b.id===u.boat!.id)?.planId;return isShipKind(p)?p:undefined;}
/** Fleets in line, side by side, bows toward each other. */
export function bringFleets(g:Game,kinds:readonly [readonly ShipKind[],readonly ShipKind[]],at:readonly [{x:number;z:number},{x:number;z:number}],teams:readonly [number,number],skill:readonly [number,number]):[Unit[],Unit[]]{
 g.state.boats=[];for(const t of teams){const it=(g.tribe(t).items??={}) as Record<string,number>;it.gunpowder=it.shell=it.battery=1e5;}
 const face=(i:0|1)=>Math.atan2(at[1-i].x-at[i].x,at[1-i].z-at[i].z),fleet=(i:0|1)=>({team:teams[i],ships:kinds[i].slice(0,mostShips),at:at[i],facing:face(i)});
 const r=setupSeaBattle(g,[fleet(0),fleet(1)]);
 // two lines when there are many; as close as their oars and yards allow, so that one sees the fleet as a fleet
 const wide=Math.max(17,...r.ships.flat().map(b=>boatClass(b).length*.8+6));
 r.ships.forEach((l,i)=>{const f=face(i as 0|1),row=l.length>6?Math.ceil(l.length/2):l.length;l.forEach((b,n)=>{const k=n%row-(Math.min(row,l.length)-1)/2,back=Math.floor(n/row)*42;b.x=at[i].x+Math.cos(f)*k*wide-Math.sin(f)*back;b.z=at[i].z-Math.sin(f)*k*wide-Math.cos(f)*back;for(const u of g.state.units)if(u.boat?.id===b.id){u.x=u.tx=b.x;u.z=u.tz=b.z;}});});
 for(const [i,l] of [r.mine,r.theirs].entries())for(const u of l){u.combatXP=skill[i]?6*Math.min(5,skill[i])**2:0;u.stationOnArrival=true;}
 syncRiverboats(g,0);return[r.mine,r.theirs];
}
const afloat=(g:Game,team:number):Riverboat[]=>(g.state.boats??[]).filter(b=>b.team===team&&b.hp>0);
/** Tell the other fleet what to do. */
export function fleetOrders(g:Game,team:number,to:'attack'|'hold'|'still'){for(const b of afloat(g,team))delete b.war;if(to==='attack')startSeaBattle(g,afloat(g,team),afloat(g,0));else if(to==='hold')for(const b of afloat(g,team))b.war={v:1,kind:'hold',x:b.x,z:b.z,until:1e9,own:true};}
const looked=new WeakMap<Game,number>(),sent=new WeakSet<Riverboat>();
/** Nobody leaves the field by sailing on and on. */
const REACH=190;
/** One tick of the sea, after the people have had theirs. No enemy ship lies idle: whoever has lost her mark takes the next. */
export function tickFleets(g:Game,dt:number,team:number,attack:boolean){
 if(!g.state.boats?.length)return;syncRiverboats(g,dt);tickSeaWar(g);tickNaval(g,dt);const now=g.state.time,last=looked.get(g)??-9;if(now>=last&&now-last<2)return;looked.set(g,now);
 g.state.boats=g.state.boats.filter(b=>b.hp>0);const mine=afloat(g,0).filter(b=>boatCrew(g,b.id).length),theirs=afloat(g,team).filter(b=>boatCrew(g,b.id).length);
 for(const b of [...mine,...theirs]){const cap=g.state.units.find(u=>u.id===b.captain);if(cap&&Math.hypot(b.x,b.z)>REACH&&cap.order==='move'&&Math.hypot(cap.tx,cap.tz)>REACH){const k=REACH*.8/Math.hypot(cap.tx,cap.tz);commandRiverboat(g,b.id,cap.tx*k,cap.tz*k,true);}}
 // a ship of ours that was sent to attack goes on to the next, until she gets another order
 for(const b of mine){if(b.war?.kind==='hunt')sent.add(b);else if(b.war)sent.delete(b);const cap=g.state.units.find(u=>u.id===b.captain);if((!b.war||b.war.kind==='hunt'&&!theirs.some(o=>o.id===b.war!.target))&&sent.has(b)&&theirs.length&&cap?.order!=='move')startSeaBattle(g,[b],theirs);}
 if(!mine.length||!attack)return;
 for(const b of afloat(g,team))if(!b.war||b.war.kind==='home'||b.war.kind==='hunt'&&!mine.some(o=>o.id===b.war!.target))startSeaBattle(g,[b],mine);
}
/** In the water, or on a ship that is no longer theirs. */
export const lostAtSea=(g:Game,u:Unit)=>!!g.fieldSea&&(!u.boat||!g.state.boats?.some(b=>b.id===u.boat!.id&&b.hp>0));
