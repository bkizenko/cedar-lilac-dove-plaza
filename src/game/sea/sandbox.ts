/** Two fleets on open water, for the battle sandbox. Real hulls with real crews; after `startSeaBattle` they fight by the rules of the real game. */
import type {Game} from '../sim';
import type {Unit} from '../types';
import {shipHands,type ShipKind} from './kinds';
import {boatClass} from '../boatClasses';
import {planTemplate} from '../ships/sections';
import {weaponDamage} from '../weaponGrades';
import {UNITS} from '../constants';
import {ensureNaval} from '../navalPorts';
import {syncRiverboats,type Riverboat} from '../boats';
export type Fleet={team:number;/** ship plans, one for each ship: longCanoe, longship, warGalley, cog, gunShip … */ships:readonly string[];/** share of each crew with bows, 0 to 1 */archers?:number;/** middle of the line */at:{x:number;z:number};/** the way the bows point, radians */facing:number};
export const SEA_SHIPS=['longCanoe','longship','warGalley','cog','oceanShip','gunShip'] as const;
/** Places both fleets and mans them. Water must be there already. */
export function setupSeaBattle(g:Game,fleets:readonly [Fleet,Fleet]):{mine:Unit[];theirs:Unit[];ships:[Riverboat[],Riverboat[]]}{
 ensureNaval(g);const made=fleets.map(f=>{const ships:Riverboat[]=[],crew:Unit[]=[];f.ships.forEach((plan,i)=>{const t=planTemplate(plan);if(!t)return;const spec=boatClass({planId:plan}),k=i-(f.ships.length-1)/2,x=f.at.x+Math.cos(f.facing)*k*20,z=f.at.z-Math.sin(f.facing)*k*20,id=g.id();
  const b:Riverboat={id,team:f.team,dock:id,x,z,y:g.waterAt(x,z)+.16,facing:f.facing,hp:spec.maxHp,capacity:spec.seats,hullClass:t.baseHull,planId:plan};(g.state.boats??=[]).push(b);ships.push(b);const age=g.tribe(f.team).age;
  for(let n=0;n<spec.seats;n++){const kind=n/spec.seats<(f.archers??.35)?'archer':'spearman',u=g.spawnUnit(kind,x,z,f.team);u.militia=true;u.dmg=weaponDamage(kind,age);u.range=UNITS[kind].range;u.boat={id,phase:'aboard'};u.x=x;u.z=z;u.y=b.y;u.haulage='canoe';u.order='hold';if(n===spec.seats-1)b.captain=u.id;crew.push(u);}});return{ships,crew};});
 return{mine:made[0].crew,theirs:made[1].crew,ships:[made[0].ships,made[1].ships]};
}
/** The enemy comes on, each ship after the nearest of ours. Ours wait for orders, and fight whoever comes near. */
export function startSeaBattle(g:Game,theirs:readonly Riverboat[],ours:readonly Riverboat[]){for(const b of theirs){const t=[...ours].filter(o=>o.hp>0).sort((p,q)=>Math.hypot(p.x-b.x,p.z-b.z)-Math.hypot(q.x-b.x,q.z-b.z))[0];if(t)b.war={v:1,kind:'hunt',target:t.id,until:g.state.time+900,own:true};}}
/** A fleet in a line abreast, room between the ships by their size, each with the crew of its time. */
export function launchFleet(g:Game,team:number,kinds:readonly ShipKind[],at:{x:number;z:number},facing:number,raise:(hand:ReturnType<typeof shipHands>[number])=>Unit):Unit[]{
 ensureNaval(g);const out:Unit[]=[],wide=kinds.map(k=>boatClass({planId:k}).beam*1.5+9),all=wide.reduce((a,b)=>a+b,0),row=Math.ceil(kinds.length/(all>150?2:1));
 kinds.forEach((plan,i)=>{const r=Math.floor(i/row),mates=wide.slice(r*row,(r+1)*row),k=mates.slice(0,i%row).reduce((a,b)=>a+b,0)+wide[i]/2-mates.reduce((a,b)=>a+b,0)/2;
  const spec=boatClass({planId:plan}),x=at.x+Math.cos(facing)*k-Math.sin(facing)*r*32,z=at.z-Math.sin(facing)*k-Math.cos(facing)*r*32,id=g.id();
  const b:Riverboat={id,team,dock:id,x,z,y:g.waterAt(x,z)+.16,facing,hp:spec.maxHp,capacity:spec.seats,hullClass:planTemplate(plan)!.baseHull,planId:plan};(g.state.boats??=[]).push(b);
  for(const hand of shipHands(plan)){const u=raise(hand);u.boat={id,phase:'aboard'};u.haulage='canoe';u.order='hold';u.x=u.tx=x;u.z=u.tz=z;u.y=b.y;u.facing=facing;b.captain=u.id;out.push(u);}});
 syncRiverboats(g);return out;
}
