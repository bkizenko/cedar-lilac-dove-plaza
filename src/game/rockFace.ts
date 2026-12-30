/** How many people a rock face has room for, and what crowding does to them. One rule for hand orders, Auto and every rival.
 *  A loose outcrop takes a few, one a quarry has opened up takes more, and a mountain seam more the deeper it is cut, because each bench is a new face.
 *  Nobody is turned away until the face is full, but past half full they wait for each other: more stone in all, less for each. */
import type {Game} from './sim';
import type {Building,ResourceNode} from './types';
import {QUARRY_R} from './constants';
export const ROCK_FACE=Object.freeze({loose:2,/** rock per further place on an outcrop */rockPerPlace:9,outcropMost:5,/** benches, ramps and cleared ground of a finished quarry */opened:2,seam:4,/** stone dug for each further place at the seam */dugPerPlace:60,seamMost:14,/** pace of each at a full face */fullPace:.7});
export const IRON_FACE_FULL="All iron mining places are taken · choose another seam or wait";
const R=ROCK_FACE,ROCK=new Set(['stone','copper','iron']);
type Rock=ResourceNode|Building;
export const isRockFace=(n:object|null|undefined):n is Rock=>!!n&&('kind' in n&&ROCK.has((n as ResourceNode).kind)||'type' in n&&(n as Building).type==='quarry');
export function facePlaces(g:Game,n:Rock,team=0):number{
 if('type' in n){const d=n.excavation;return d&&d.remaining<=0?0:Math.min(R.seamMost,R.seam+Math.floor((d?.dug??0)/R.dugPerPlace));}
 const open=g.state.buildings.some(b=>b.type==='quarry'&&b.team===team&&b.hp>0&&g.finished(b)&&Math.hypot(b.x-n.x,b.z-n.z)<=QUARRY_R);
 const size=Math.min(R.outcropMost,R.loose+Math.floor(Math.max(0,(n.maxAmt??n.amount)-14)/R.rockPerPlace))+(open?R.opened:0);
 return Math.min(size,Math.max(R.loose,Math.ceil(n.amount/2))); // a nearly spent rock has little face left
}
const counts=new WeakMap<Game,{at:number;state:unknown;units:number;by:Map<number,number>}>();
/** People at work on this rock now. */
export function faceCrew(g:Game,n:Rock):number{
 let c=counts.get(g);if(!c||c.at!==g.state.time||c.state!==g.state||c.units!==g.state.units.length){const by=new Map<number,number>();for(const u of g.state.units)if(u.hp>0&&u.order==='gather'&&u.node&&isRockFace(u.node))by.set(u.node.id,(by.get(u.node.id)??0)+1);counts.set(g,c={at:g.state.time,state:g.state,units:g.state.units.length,by});}
 return c.by.get(n.id)??0;
}
/** Pace of each person when `crew` work a face with room for `places`: full up to half, then slowly less. */
export function crowdPace(crew:number,places:number):number{const half=places/2;return crew<=Math.max(1,half)?1:Math.max(R.fullPace,1-(1-R.fullPace)*(crew-half)/Math.max(1,places-half));}
export const facePace=(g:Game,n:unknown,team=0):number=>isRockFace(n as object)?crowdPace(faceCrew(g,n as Rock),Math.max(1,facePlaces(g,n as Rock,team))):1;
