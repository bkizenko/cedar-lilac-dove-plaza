/** Two fleets on open water, for the battle sandbox. Real hulls with real crews; after `startSeaBattle` they fight by the rules of the real game. */
import {gunOfAge,takeGun} from '../arms/firearms';
import type {Game} from '../sim';
import type {Unit} from '../types';
import {boatClass} from '../boatClasses';
import {planTemplate} from '../ships/sections';
import {weaponDamage} from '../weaponGrades';
import {UNITS} from '../constants';
import {ensureNaval} from '../navalPorts';
import type {Riverboat} from '../boats';
export type Fleet={team:number;/** ship plans, one for each ship: longCanoe, longship, warGalley, cog, gunShip … */ships:readonly string[];/** share of each crew with bows, 0 to 1 */archers?:number;/** middle of the line */at:{x:number;z:number};/** the way the bows point, radians */facing:number};
export const SEA_SHIPS=['longCanoe','longship','warGalley','cog','oceanShip','gunShip','ironclad','destroyer','battleship','submarine','carrier','beamFrigate','railCruiser','deepHunter'] as const;
/** The age whose people first put each ship to sea; her crew in the battle page carries the arms of that age. */
export const SHIP_AGE:Readonly<Record<string,number>>={longCanoe:0,longship:2,warGalley:3,cog:4,oceanShip:5,gunShip:5,ironclad:6,destroyer:7,battleship:7,submarine:7,carrier:7,beamFrigate:10,railCruiser:10,deepHunter:10};
/** Places both fleets and mans them. Water must be there already. */
export function setupSeaBattle(g:Game,fleets:readonly [Fleet,Fleet]):{mine:Unit[];theirs:Unit[];ships:[Riverboat[],Riverboat[]]}{
 ensureNaval(g);const made=fleets.map(f=>{const ships:Riverboat[]=[],crew:Unit[]=[];f.ships.forEach((plan,i)=>{const t=planTemplate(plan);if(!t)return;const spec=boatClass({planId:plan}),k=i-(f.ships.length-1)/2,x=f.at.x+Math.cos(f.facing)*k*20,z=f.at.z-Math.sin(f.facing)*k*20,id=g.id();
  const b:Riverboat={id,team:f.team,dock:id,x,z,y:g.waterAt(x,z)+.16,facing:f.facing,hp:spec.maxHp,capacity:spec.seats,hullClass:t.baseHull,planId:plan};(g.state.boats??=[]).push(b);ships.push(b);const age=Math.min(g.tribe(f.team).age,SHIP_AGE[plan]??99);
  for(let n=0;n<spec.seats;n++){const shot=age>=7||n/spec.seats<(f.archers??.35),/* pikes and spears go to sea until there are cutlasses and rifles */kind=shot?'archer':age>=5?'swordsman':'spearman',u=g.spawnUnit(kind,x,z,f.team);u.militia=true;u.garment={item:'lightClothes',condition:1} as Unit['garment'];u.dmg=weaponDamage(kind,age);u.range=UNITS[kind].range;/* whoever would draw a bow has the gun of the age */if(shot&&age>=5){u.type=age>=7?'rifleman':'arquebusier';takeGun(u,gunOfAge(u.type,age,1+n%6),age);}u.boat={id,phase:'aboard'};u.x=x;u.z=z;u.y=b.y;u.haulage='canoe';u.order='hold';if(n===spec.seats-1)b.captain=u.id;crew.push(u);}});return{ships,crew};});
 return{mine:made[0].crew,theirs:made[1].crew,ships:[made[0].ships,made[1].ships]};
}
/** The enemy comes on, each ship after the nearest of ours. Ours wait for orders, and fight whoever comes near. */
export function startSeaBattle(g:Game,theirs:readonly Riverboat[],ours:readonly Riverboat[]){for(const b of theirs){const t=[...ours].filter(o=>o.hp>0).sort((p,q)=>Math.hypot(p.x-b.x,p.z-b.z)-Math.hypot(q.x-b.x,q.z-b.z))[0];if(t)b.war={v:1,kind:'hunt',target:t.id,until:g.state.time+900,own:true};}}
