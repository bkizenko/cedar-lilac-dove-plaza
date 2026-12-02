// BF4: Auto work grows the village. BF3's soak showed passive Auto work plateauing at 10-13 people with one field and no new housing, because
// Auto work only did labour: it never placed a hut. This planner is the player's counterpart of the rival housing/storage rules (sim.ts rival
// development): a society with Auto work on keeps a few spare beds ahead of its people, a storehouse ahead of a full larder, and fields in
// proportion to its mouths. It spends only a real surplus (food reserve above the famine line, wood on hand beyond the cost) and never while two
// sites are already open, so building does not pull hands off food work. Every society is addressed by team id; today only team 0 has an
// Auto work switch, so only team 0 is run. Optional state: none (reads buildings and stores; placements are ordinary buildings).
import type {Game} from './sim';
import type {BldType} from './types';
import {BUILDINGS} from './constants';
import {buildingCost} from './construction';
import {reserveSeconds} from './settlement';
import {preferredRivalHome} from './housing';

export const AUTO_GROWTH_RULES={reviewSeconds:20,spareBeds:3,minReserve:450,maxOpenSites:2,warehouseFill:.75,woodSlack:12,peoplePerSecuredField:6} as const;
const reviews=new WeakMap<Game['state'],number>();
const R=AUTO_GROWTH_RULES;

/** What one society's Auto work wants next, or null. Pure read. */
export function autoGrowthWant(g:Game,team:number):BldType|null{
 const t=g.tribe(team);if(!t?.alive)return null;
 const hall=g.state.buildings.find(b=>b.team===team&&b.type==='townhall'&&b.hp>0&&g.finished(b));if(!hall)return null;
 if(reserveSeconds(g,team)<R.minReserve)return null;
 const open=g.state.buildings.filter(b=>b.team===team&&b.hp>0&&!g.finished(b)&&b.type!=='farm').length;if(open>=R.maxOpenSites)return null;
 const pop=g.popNow(team),cap=g.popCap(team);
 const homeType=team===0?(preferredRivalHome(g,team) as BldType):'hut' as BldType;
 if(cap-pop<=R.spareBeds&&!g.state.buildings.some(b=>b.team===team&&b.hp>0&&!g.finished(b)&&(b.type==='hut'||b.type==='house')))return homeType;
 const planned=g.stockCap(team)+g.state.buildings.filter(b=>b.team===team&&b.type==='warehouse'&&b.hp>0&&!g.finished(b)).length*200;
 if((t.food||0)>=planned*R.warehouseFill&&!g.state.buildings.some(b=>b.team===team&&b.type==='warehouse'&&b.hp>0&&!g.finished(b)))return 'warehouse';
 return null;
}
/** Once per review: place the one building Auto work wants, if the stores cover it with a margin. */
export function planAutoGrowth(g:Game,team=0){
 if(team===0&&g.state.autoWorkEnabled===false||g.state.ended||!g.tribe(team)?.alive)return false;
 if((reviews.get(g.state)??-Infinity)>g.state.time)return false;reviews.set(g.state,g.state.time+R.reviewSeconds);
 const type=autoGrowthWant(g,team);if(!type||!BUILDINGS[type])return false;
 const cost=buildingCost(type,g,team);if(!g.canAfford(team,cost))return false;
 if((g.tribe(team).wood||0)<(cost.wood||0)+R.woodSlack)return false;
 const hall=g.state.buildings.find(b=>b.team===team&&b.type==='townhall'&&b.hp>0&&g.finished(b));if(!hall)return false;
 const spot=g.findOpenSpot(hall.x,hall.z,type,team);if(!spot)return false;
 const before=g.state.buildings.length;
 if(!g.placeBuilding(type,spot.x,spot.z,team)||g.state.buildings.length===before)return false;
 if(team===0)g.banner(type==='warehouse'?'Auto work laid out a storehouse: the larder is nearly full':'Auto work laid out new housing: the village is out of spare beds',4);
 return true;
}
