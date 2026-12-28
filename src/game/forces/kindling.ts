/** SETTING FIRE TO A HOUSE. A torch does not do it at a touch: it is held under the eaves until the thatch or the boards catch. Many hands do it sooner, damp takes longer, and whoever leaves
 *  too early leaves a scorched spot that goes out. The same for the player, for soldiers, raiders and every people. */
import type {Game} from '../sim';
import type {Building,Unit} from '../types';
import {ensureFireState,flammability,igniteBuilding,isBurning,takesTorch,type FireCause} from './fire';
import {FORCES} from './rules';
export const KINDLING={/** seconds of one person's work on the driest thatch */seconds:11,/** each further pair of hands counts this much of the one before */more:.85,/** seconds it smoulders after the last hand has gone, then it goes out in */smoulder:6,out:12,/** times as long when it is all but too wet */damp:2} as const;
export type Kindling={bid:number;x:number;z:number;/** 0..1, alight at 1 */at:number;hands:number;last:number;team:number};
const K=KINDLING,all=new WeakMap<Game,Map<number,Kindling&{who:Map<number,number>;moved:number}>>();
const bookOf=(g:Game)=>{let m=all.get(g);if(!m)all.set(g,m=new Map());return m;};
/** Why it will not burn, if it will not. */
export function willNotBurn(g:Game,b:Building):string|null{
 ensureFireState(g.state);if(isBurning(g,b.id))return 'It is burning already';if(!takesTorch(b)||!g.finished(b))return 'This will not take fire';if((g.state.forces?.wet??0)>=FORCES.fireGrid.torchWetFrom)return 'Too wet to burn';return null;
}
/** Seconds one person needs for this house as the weather is. */
export const kindleSeconds=(g:Game,b:Building)=>K.seconds/Math.max(.35,Math.min(1,flammability(b)))*(1+(K.damp-1)*Math.min(1,(g.state.forces?.wet??0)/FORCES.fireGrid.torchWetFrom));
/** `who` holds fire to it for `dt` more seconds. True once it burns. */
export function kindle(g:Game,who:number,b:Building,dt:number,cause:FireCause='raid'):boolean{
 if(isBurning(g,b.id))return true;if(willNotBurn(g,b))return false;const m=bookOf(g),now=g.state.time;let k=m.get(b.id);cool(g);k=m.get(b.id);
 if(!k)m.set(b.id,k={bid:b.id,x:b.x,z:b.z,at:0,hands:0,last:now,team:b.team,who:new Map(),moved:now});
 k.who.set(who,now);for(const [id,t] of k.who)if(now-t>2.5||t>now)k.who.delete(id);k.hands=k.who.size;k.last=now;
 // two do nearly twice the work, eight not eight times: they stand in each other's way
 const n=k.hands,share=(1-K.more**n)/(1-K.more)/n;k.at+=dt*share/kindleSeconds(g,b);
 if(k.at<1)return false;m.delete(b.id);return !!igniteBuilding(g,b,cause);
}
/** What nobody tends smoulders for a while and goes out. */
function cool(g:Game){const m=all.get(g),now=g.state.time;if(m)for(const [id,k] of m){const idle=now-k.last;if(idle<0||idle>K.smoulder+K.out*Math.max(.1,k.at))m.delete(id);}}
export function kindlings(g:Game):readonly Kindling[]{const m=all.get(g);if(!m?.size)return [];cool(g);return [...m.values()];}
export const kindlingOf=(g:Game,id:number)=>{const m=all.get(g);if(!m?.size)return undefined;cool(g);return m.get(id);};
/** What a person is seen doing while at it (scene/human/work.ts gives them the torch). */
export const KINDLE_WORDS='Setting the roof alight';
/** One blow of a fighter against a house is so many seconds with the torch; from afar only a burning arrow now and then helps. */
export function kindleBlow(g:Game,u:Unit,b:Building):boolean{
 const near=Math.hypot(u.x-b.x,u.z-b.z)<Math.max(b.w,b.d)/2+5,t=Math.max(.8,Math.min(2.5,u.rof||1))*(near?1:.3);if(near)u.workReason=KINDLE_WORDS;return kindle(g,u.id,b,t);
}
