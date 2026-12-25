/** Two fleets on open water, for the battle sandbox. Real hulls with real crews; after `startSeaBattle` they fight by the rules of the real game. */
import type {Game} from '../sim';
import type {Unit} from '../types';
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
/** The fighting ships of each age, in the order they join a fleet. */
const FLEETS:readonly (readonly string[])[]=[['longCanoe'],['longCanoe'],['longship','longship','longCanoe'],['warGalley','bridgeGalley','engineGalley'],['castleCog','longship','castleCog'],['gunShip','castleCog','gunShip']];
/** These people go aboard as many ships as they fill, in a line abreast. Archers and spears are spread over all of them. */
export function manFleet(g:Game,team:number,units:readonly Unit[],age:number,at:{x:number;z:number},facing:number):Riverboat[]{
 ensureNaval(g);const line=FLEETS[Math.min(FLEETS.length-1,Math.max(0,age))],plans:string[]=[];let room=0;while(room<units.length&&plans.length<12){const p=line[plans.length%line.length];plans.push(p);room+=boatClass({planId:p}).seats;}
 const ships=plans.map((plan,i)=>{const spec=boatClass({planId:plan}),k=i-(plans.length-1)/2,x=at.x+Math.cos(facing)*k*20,z=at.z-Math.sin(facing)*k*20,id=g.id();
  const b:Riverboat={id,team,dock:id,x,z,y:g.waterAt(x,z)+.16,facing,hp:spec.maxHp,capacity:spec.seats,hullClass:planTemplate(plan)!.baseHull,planId:plan};(g.state.boats??=[]).push(b);return b;});
 const left=ships.map(b=>b.capacity);let k=0;
 for(const u of [...units].sort((a,b)=>b.range-a.range)){let n=0;while(left[k%ships.length]<=0&&n++<ships.length)k++;const i=k++%ships.length,b=ships[i];if(left[i]--<=0)continue;
  u.boat={id:b.id,phase:'aboard'};u.haulage='canoe';u.order='hold';u.x=b.x;u.z=b.z;u.y=b.y;u.tx=b.x;u.tz=b.z;u.facing=facing;b.captain=u.id;} // the last one aboard takes the helm: a spear, not a bow
 syncRiverboats(g); // everybody to a place on deck
 return ships;
}
