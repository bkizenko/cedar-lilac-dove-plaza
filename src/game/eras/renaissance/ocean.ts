/** The sickness that rides the ocean trade. A crowded people that lives among its animals carries its own sickness and hardly feels it. Its ships bring it to peoples
 *  far away who never met it. Keep crews apart in a lazaret, stay away from the sea trade, or pay for it once and be seasoned after. */
import type {Game} from '../../sim';
import type {Province} from './land';
import {registerTickHook} from '../../extensions';
import {serviceOn} from '../../ages/serving';
import {modernState} from '../modern';
import {seasonedTo,startOutbreak} from '../sickness';
export type {Province};
export const OCEAN={/** people and beasts that breed a sickness */folk:30,beasts:6,/** metres between halls that count as another world */far:450,/** nobody here has met it before */spread:2.6,kills:.16,check:15} as const;
export const breedsSickness=(g:Game,team:number)=>g.popNow(team)>=OCEAN.folk&&(g.state.livestock??[]).filter(a=>a.team===team&&a.hp>0).length>=OCEAN.beasts;
/** A ship of `from` has traded in the harbour of `to`, or the other way round: both crews mixed. */
export function crewsMeet(g:Game,a:number,b:number){
 const A=g.campOf(a),B=g.campOf(b);if(Math.hypot(A.x-B.x,A.z-B.z)<OCEAN.far)return;
 for(const[from,to]of[[a,b],[b,a]]){const strain='sea:'+from;if(!breedsSickness(g,from)||breedsSickness(g,to)||seasonedTo(g,to,strain)||serviceOn(g,to,'holdShips'))continue;
  startOutbreak(g,to,{strain,name:`The ${g.tribe(from).name} fever`,spread:OCEAN.spread,kills:OCEAN.kills});}
}
const at=new WeakMap<Game,number>();
registerTickHook('modern:ocean',g=>{
 const w=Math.floor(g.state.time/OCEAN.check);if(at.get(g)===w)return;at.set(g,w);const list=g.state.tradeNeeds?.offers;if(!list?.length)return;
 let last=g.state.modern?.seaTrade??0;const news=list.filter(o=>o.water&&o.paid&&o.id>last);if(!news.length)return;
 for(const o of news.sort((a,b)=>a.id-b.id)){last=Math.max(last,o.id);crewsMeet(g,o.from,o.to);}modernState(g.state).seaTrade=last;
});
