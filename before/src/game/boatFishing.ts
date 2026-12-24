import {catchFish,forageRoll,isOpenWater} from './wildForage';
import {vesselOf,stowCapacity} from './navalPorts';
import {FOOD_PER_PERSON_SECOND} from './settlement';
import {hasTaskCommitment} from './workCommitments';
import type {Game} from './sim';
import type {Unit} from './types';
import type {Riverboat} from './boats';

/** Fishing from a boat. People aboard any hull (moored at a shore, rowing a trade or exploration voyage, a commissioned
 * warship) fish over the side when the boat lies idle or when anyone aboard is hungry. Rowers at the helm of a moving
 * boat do not fish; everyone else aboard can. The catch uses the same rule as exploration parties and dock fishers
 * (wildForage.catchFish): a surveyed fish ground within reach is a finite stock, open water gives a small seeded catch.
 * It is eaten first by whoever aboard is hungry, then stowed in a warship's rations, then kept as carried fish by a free
 * crew member (brought home and unloaded like any catch when they land). Sea exploration parties fish from their boat
 * inside explorationParties (same catchFish helper). */
export const BOAT_FISHING_RULES={periodSeconds:20,carryCap:8} as const;
const timers=new WeakMap<Riverboat,number>();
const crewOf=(g:Game,b:Riverboat)=>g.state.units.filter(u=>u.boat?.id===b.id&&u.boat.phase==='aboard'&&u.hp>0&&(!u.prisoner||u.prisoner.phase==='released'));
/** Who aboard can fish right now: not the helm while the boat is under way. */
export function boatFishers(g:Game,b:Riverboat){
 const crew=crewOf(g,b),helm=crew.find(u=>u.id===b.captain),moving=!!helm&&helm.order==='move';
 return crew.filter(u=>!(moving&&u===helm));
}
/** Why this boat's crew is (or is not) fishing; null means they can fish now. */
export function boatFishingIssue(g:Game,b:Riverboat){
 if(b.hp<=0)return 'The hull is lost';
 if(!isOpenWater(g,b.x,b.z))return 'Not on open water';
 const crew=crewOf(g,b);if(!crew.length)return 'Nobody aboard';
 const helm=crew.find(u=>u.id===b.captain),idle=!helm||helm.order!=='move',hungry=crew.some(u=>(u.hunger||0)>0);
 if(!idle&&!hungry)return 'Under way and nobody is hungry';
 if(!boatFishers(g,b).length)return 'Everyone aboard is rowing';
 return null;
}
function freeCarrier(u:Unit){return !u.coastalVoyageId&&!u.societyMissionId&&u.tradeNeedsId===undefined&&!hasTaskCommitment(u,'boat')&&(u.carry===0||u.carryType==='food'&&u.carryFood==='fish'&&!u.carryFoodLots);}
/** Land one boat's catch. Returns the food units caught (0 when nothing bit). */
export function fishFromBoat(g:Game,b:Riverboat,slot:number){
 if(boatFishingIssue(g,b))return 0;
 const fishers=boatFishers(g,b),crew=crewOf(g,b);
 const v=vesselOf(g,b.id),carrier=fishers.find(freeCarrier);
 const hungerRoom=crew.reduce((n,u)=>n+Math.max(0,u.hunger||0)*FOOD_PER_PERSON_SECOND,0);
 const stowRoom=v&&v.team===b.team?Math.max(0,stowCapacity(g,b.id).food-v.stores.food):0;
 const room=Math.min(BOAT_FISHING_RULES.carryCap,hungerRoom+stowRoom+(carrier?Math.max(0,BOAT_FISHING_RULES.carryCap-carrier.carry):0));
 if(room<=1e-9)return 0; // nobody hungry, nowhere to keep fish: leave the stock alone
 let left=catchFish(g,b,room,fishers.length,forageRoll(g,0xb0a7,b.id,slot));
 const caught=left;if(caught<=0)return 0;
 // Eat: each food unit covers 1/FOOD_PER_PERSON_SECOND seconds of hunger.
 for(const u of crew){if(left<=0)break;const h=u.hunger||0;if(h<=0)continue;const eat=Math.min(left,h*FOOD_PER_PERSON_SECOND);u.hunger=Math.max(0,h-eat/FOOD_PER_PERSON_SECOND);left-=eat;}

 if(left>0&&v&&v.team===b.team){const room=Math.max(0,stowCapacity(g,b.id).food-v.stores.food),n=Math.min(room,left);if(n>0){v.stores.food+=n;if(v.stores.foodLots)v.stores.foodLots.fish=(v.stores.foodLots.fish??0)+n;left-=n;}}
 if(left>0){const u=carrier;if(u){const n=Math.min(left,BOAT_FISHING_RULES.carryCap-u.carry);if(n>0){u.carry+=n;u.carryType='food';u.carryFood='fish';left-=n;}}}
 if(b.team===0&&caught>0){const helm=crew.find(u=>u.id===b.captain);if(helm&&helm.order!=='move')helm.workReason='Fishing from the boat';}
 return caught;
}
export function tickBoatFishing(g:Game,dt:number){
 if(!(dt>0))return;
 for(const b of g.state.boats??[]){
  if(b.hp<=0)continue;
  if(boatFishingIssue(g,b)){timers.delete(b);continue;}
  const t=(timers.get(b)??0)+dt;
  if(t<BOAT_FISHING_RULES.periodSeconds){timers.set(b,t);continue;}
  timers.set(b,t-BOAT_FISHING_RULES.periodSeconds);
  fishFromBoat(g,b,Math.floor(g.state.time/BOAT_FISHING_RULES.periodSeconds));
 }
}
