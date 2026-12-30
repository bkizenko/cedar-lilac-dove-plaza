/** What lies in whose ground. A people works a tin lode, a brine spring or an alum bed because one of its towns stands within a day's reach of it on the real map, not by luck of the draw.
 *  So geography makes some peoples miners, some salt sellers and some dyers, and founding a town beside a deposit, or taking one, changes what a people can sell. */
import type {Game} from '../sim';
import type {ResourceNode} from '../types';

export const GROUND={/** metres a day's walk to a working */reach:170,every:120} as const;
/** With rails, and then lorries, a people works what lies farther off: the oil of most worlds is two or three hundred metres from any town, and nobody ever pumped it. */
export const reachOf=(age:number)=>age>=7?320:age>=6?230:GROUND.reach;
const seen=new WeakMap<object,Map<string,{at:number;halls:number;n:ResourceNode|undefined}>>();
/** Does this world have such deposits on its map at all? Old worlds do not. */
const mapped=(g:Game,kind:string)=>(g.state.lodes??[]).some(l=>l.kind===kind);
export function deposit(g:Game,team:number,kind:string):ResourceNode|undefined{
 let m=seen.get(g.state);if(!m)seen.set(g.state,m=new Map());const halls=g.state.buildings.filter(b=>b.team===team&&b.type==='townhall'&&b.hp>0),key=team+kind,old=m.get(key);
 if(old&&old.halls===halls.length&&g.state.time-old.at<GROUND.every&&(!old.n||old.n.amount>=1))return old.n;
 let n:ResourceNode|undefined,bd:number=reachOf(g.tribe(team)?.age??0);for(const h of halls)for(const l of g.state.lodes??[])if(l.kind===kind&&l.amount>=1){const d=Math.hypot(l.x-h.x,l.z-h.z);if(d<bd&&g.workBoard.connected(g,h.x,h.z,l.x,l.z)){bd=d;n=l;}}
 m.set(key,{at:g.state.time,halls:halls.length,n});return n;
}
/** Holds it by the map; by the old draw only where the map has none of the kind. */
export function groundHolds(g:Game,team:number,kind:string,draw:()=>boolean):boolean{return mapped(g,kind)?!!deposit(g,team,kind):draw();}
/** What is dug is gone from the ground. */
export function drawGround(g:Game,team:number,kind:string|undefined,n:number){if(!kind)return;const l=deposit(g,team,kind);if(l)l.amount=Math.max(0,l.amount-n);}

