/** A camp on this map keeps the bargains its band has made, and prefers whoever it was paid to visit. */
import type {Game} from '../sim';
import type {Building} from '../types';
import {bandOfCamp,jobOf,paidOff} from './state';
export function campMayRaid(g:Game,camp:Building,team:number):boolean{
 const b=bandOfCamp(g,camp.id);if(!b)return true;if(b.raid?.offer&&!b.raid.offer.done)return false;const job=jobOf(g,b);
 return job?.against===team||!(paidOff(g,b,team)&&b.chief.faith>.3);
}
