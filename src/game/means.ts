/** A people that runs itself builds what its hands and larder can bear. Seven people do not raise a barracks, a kiln and two wells before their first summer,
 *  nor sixteen a palisade round everything while the food runs out. The first needs (fire, roof, fields, food works, a hall, one store) are always open.
 *  Asked wherever a self-run people lays out a site; a person at the keyboard is never held back. */
import type {Game} from './sim';
import type {BldType} from './types';
import {isRivalTeam} from './factions';
import {sharedAuto} from './autoScope';
import {isDependent,reserveSeconds} from './settlement';
import {buildingCost} from './construction';
import {isAgeBuilding} from './ages/table';

export const MEANS={/** extras for each grown person */each:.4,/** and for each age reached */age:1.5,/** no extras below this many seconds of food */larder:420,/** and no works of the engine ages below this many */works:130,/** walls: people, food and sections for each grown person */walls:{people:14,larder:600,each:1.2},
 /** above this many grown people only the larder counts */town:36,hearth:12} as const;
const NEEDS=new Set<BldType>(['hut','house','farm','townhall','dryrack','smokehouse','dock','threshingFloor','grindingStone','oven','bridge','cornerstone','stakePit','graves','fishpond' as BldType]);
const WORKS=new Set<BldType>(['powerStation','machineShop','ironworks','brickworks','telegraphOffice']);
const ONE=new Set<BldType>(['warehouse','well','pen','lumber','workshop','tailor']);
const WALLS=new Set<BldType>(['palisade','stonewall','gate','watchtower','trench']);
export function beyondMeans(g:Game,team:number,type:BldType):boolean{
 if(!isRivalTeam(team)||!sharedAuto(g,team)||NEEDS.has(type))return false;
 let adults=0;for(const u of g.state.units)if(u.team===team&&u.hp>0&&!u.prisoner&&u.type!=='leader'&&!isDependent(g,u))adults++;
 let same=0,walls=0,extras=0;for(const b of g.state.buildings){if(b.team!==team||b.hp<=0)continue;if(b.type===type)same++;if(WALLS.has(b.type))walls++;else if(!NEEDS.has(b.type)&&b.type!=='hearth'&&b.type!=='cairn'&&b.type!=='grove')extras++;}
 if(type==='hearth')return same>=1+Math.floor(adults/MEANS.hearth);
 const larder=reserveSeconds(g,team);
 if(WALLS.has(type))return adults<MEANS.walls.people||larder<MEANS.walls.larder||walls>=adults*MEANS.walls.each;
 if(ONE.has(type)&&!same&&larder>=120)return extras>=2+adults*MEANS.each+g.tribe(team).age*MEANS.age;
 // power, machines and what follows them have a planner of their own (ages/runtime.ts) that counts places and food: only real want stops them here
 if(g.tribe(team).age>=6&&(isAgeBuilding(type)||WORKS.has(type)))return larder<MEANS.works;
 if(larder<MEANS.larder)return true;
 const wood=buildingCost(type,g,team).wood||0;if(type==='grove'||type==='cairn'||!wood)return same>=1+adults/8;
 return adults<MEANS.town&&extras>=adults*MEANS.each+g.tribe(team).age*MEANS.age;
}
