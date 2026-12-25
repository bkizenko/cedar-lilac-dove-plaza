import type {Game} from './sim';
import type {Unit} from './types';
import {contactYieldingTo} from './encounters';
import {isSocietyPeaceMessengerFor} from './rivalActivity';
import {peacefulTraderFor} from './traderInteraction';

const attacking=(e:Unit)=>e.order==='attack'||e.order==='attackmove';

// A camp guard puts down the spear and clears homeCamp while fetching water.
export function unarmedCampCarrier(e:Unit){
 return e.team===3&&!!e.campSupport&&e.type==='worker'&&!e.militia&&!attacking(e);
}
// An explicit repel order can still intercept a passive scout.
export function passiveRaidScout(e:Unit){
 return e.team===3&&e.seaRaid?.plan?.intent==='scout'&&!attacking(e);
}
// Use the same safe conduct at the alarm and at the weapon store. A visitor
// who turns on the receiving village loses that protection immediately.
export function peacefulVisit(g:Game,e:Unit,team:number){
 if(attacking(e)&&e.target?.team===team&&e.target.hp>0)return false;
 return unarmedCampCarrier(e)||e.envoy?.kind==='peace'&&e.envoy.team===team||
  contactYieldingTo(g,e,team)||isSocietyPeaceMessengerFor(g,e,team)||peacefulTraderFor(g,e,team);
}
