/** DEEP MINES. The iron and copper that lie open to the day are soon dug out. A people with steam engines sinks shafts under the old pits and lifts what lies below, slowly at first and
 *  faster with electric winding: a worked-out pit gives ore again, never more at once than it once held. One rule for every people; without engines nearby the pit stays empty.
 *  Sources: the depth of mines grew with steam pumps and winding engines (Science Museum Group, Encyclopaedia Britannica). Amounts are game units. */
import type {Game} from './sim';
import type {ResourceNode} from './types';
import {registerTickHook} from './extensions';
export const DEEP_MINES={/** loads a pit gives back in a thousand seconds, by age of the people that works it */perThousand:{6:12,7:24,8:32,9:38,10:44} as Readonly<Record<number,number>>,/** how far from a town */reach:380,look:10} as const;
const part=new WeakMap<ResourceNode,number>(),at=new WeakMap<Game['state'],number>();
/** The pace at which this pit is deepened: that of the most advanced people with engines and a town in reach. */
export function shaftPace(g:Game,n:{x:number;z:number}):number{
 let best=0;for(const b of g.state.buildings){if(b.type!=='townhall'||b.hp<=0||b.team===3||Math.hypot(b.x-n.x,b.z-n.z)>DEEP_MINES.reach||!g.finished(b))continue;const t=g.tribe(b.team);if(!t?.alive||t.age<6||!((t.items?.steamEngine??0)>=1||t.age>=7&&(t.items?.dynamo??0)>=1||g.state.buildings.some(q=>q.team===t.id&&q.type==='powerStation'&&q.hp>0&&g.finished(q))))continue;best=Math.max(best,DEEP_MINES.perThousand[Math.min(10,t.age)]??0);}
 return best/1000;
}
export function deepen(g:Game,dt:number){
 for(const list of [g.state.iron,g.state.copper])for(const n of list){const most=n.maxAmt||0;if(most<=0||n.amount>=most)continue;const pace=shaftPace(g,n);if(!pace)continue;
  const p=(part.get(n)??0)+pace*dt,whole=Math.floor(p);part.set(n,p-whole);if(whole)n.amount=Math.min(most,Math.max(0,n.amount)+whole);}
}
registerTickHook('deep-mines',(g:Game)=>{
 if(g.state.away||g.fieldOnly||!g.state.tribes.some(t=>t.alive&&t.age>=6))return;const now=g.state.time,last=at.get(g.state);if(last!==undefined&&now>=last&&now-last<DEEP_MINES.look)return;at.set(g.state,now);if(last===undefined||now<last)return;deepen(g,Math.min(30,now-last));
});
/** Power saws in the woods, once there are small engines to drive them. */
export const SAWS:Readonly<Record<number,number>>={7:.8,8:.6,9:.5,10:.45};
export const sawPace=(g:Game,team:number):number=>{const t=g.tribe(team);return t&&t.age>=7&&((t.items?.engineSet??0)>=1||(t.items?.tractor??0)>=1)?SAWS[Math.min(10,t.age)]??1:1;};
/** Drills, crushers and a winding engine at the face: how much of the time a load of stone or ore still takes. */
export const DRILLS:Readonly<Record<number,number>>={6:.65,7:.5,8:.42,9:.38,10:.35};
const drills=new WeakMap<Game['state'],{at:number;by:Map<number,number>}>();
export function drillPace(g:Game,team:number):number{
 const t=g.tribe(team);if(!t||t.age<6)return 1;let c=drills.get(g.state);if(!c||g.state.time-c.at>5||g.state.time<c.at)drills.set(g.state,c={at:g.state.time,by:new Map()});let f=c.by.get(team);
 if(f===undefined){f=(t.items?.steamEngine??0)>=1||t.age>=7&&g.state.buildings.some(b=>b.team===team&&b.hp>0&&b.type==='powerStation'&&g.finished(b))?DRILLS[Math.min(10,t.age)]??1:1;c.by.set(team,f);}return f;
}
