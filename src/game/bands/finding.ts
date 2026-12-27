/** Raiders do not know every village. From the sea they see what stands near the shore; further in, somebody has to find it, and has to come home to tell. */
import type {Game} from '../sim';
import type {Building} from '../types';
import {seaDistance} from '../waterWorks';
import {yearSecondsOf} from '../calendarPacing';
import {bandsOf,luck,type RaiderBand} from './state';

export const FINDING={/** metres from the sea at which roofs and smoke are seen from a boat */shore:90,/** metres round a camp on this map its people know */camp:240,/** word goes from band to band after this share of a year */talk:.5,/** chance in each half year that wanderers find one further in, just past the shore strip */chance:.5,fades:130,/** metres above the sea at which the way up is half as likely to be found */high:14} as const;
const F=FINDING,coast=new WeakMap<Building,number>();
export function fromSea(g:Game,b:Building):number{let d=coast.get(b);if(d===undefined)coast.set(b,d=seaDistance(g,b.x,b.z,F.shore+F.fades*3));return d;}
/** How likely wanderers are to come upon it in half a year. */
export function findable(g:Game,b:Building):number{const d=fromSea(g,b);if(d<=F.shore)return 1;const up=Math.max(0,g.height(b.x,b.z)-g.world.waterY);return F.chance*Math.exp(-(Math.min(d,F.shore+F.fades*3)-F.shore)/F.fades)/(1+Math.pow(up/F.high,2));}
export function knowsTown(g:Game,b:RaiderBand,hall:Building,from:{x:number;z:number}):boolean{
 if(b.known.some(k=>k.hall===hall.id)||b.jobs.some(j=>j.against===hall.team&&!j.done))return true; // been there, or led there by whoever pays them
 if(fromSea(g,hall)<=F.shore)return true;
 if(b.camp!==undefined&&Math.hypot(from.x-hall.x,from.z-hall.z)<=F.camp)return true;
 const year=yearSecondsOf(g.state);if(bandsOf(g).some(o=>o!==b&&o.known.some(k=>k.hall===hall.id&&g.state.time-k.at>year*F.talk)))return true;
 return luck(g,b.id,hall.id,Math.floor(g.state.time/(year/2)),71)<findable(g,hall);
}
