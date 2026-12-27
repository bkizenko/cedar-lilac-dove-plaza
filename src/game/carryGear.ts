/** What people carry with. A people that has carried enough on foot finds out for itself how to weave a carrying basket and, once it works metal, how to lash a pack frame.
 *  Everyone makes their own by the fire at night, out of the people's own withies and cord, and a worn one is made again. One rule for every people. */
import type {Game} from './sim';
import type {ResKind,Tribe,Unit} from './types';
import {isDependent} from './settlement';
import {lifeEvent} from './communities';
import {foundBasket} from './fibre';
import {registerStateSanitizer,registerTickHook} from './extensions';

export const CARRY_GEAR={/** loads brought home on foot before a people has the knack */basketLoads:60,frameLoads:300,frameAge:1,/** a frame against bare arms and shoulders, any goods */frame:1.35,/** loads a frame lasts */frameLasts:90,
 basketWood:1,frameWood:3,every:8,atOnce:3,/** metres from a store of their own */near:26} as const;
type Bearer=Unit&{packFrame?:{condition:number}};
type Carriers=Tribe&{footLoads?:number};
const onFoot=(u:Unit)=>u.type==='worker'&&!u.militia&&!u.haulage&&!u.boat;
export const hasFrame=(u:Unit)=>((u as Bearer).packFrame?.condition??0)>0&&onFoot(u);
export const frameMultiplier=(u:Unit,_kind?:ResKind)=>hasFrame(u)?CARRY_GEAR.frame:1;
export const knowsBaskets=(t:Tribe)=>((t as Carriers).footLoads??0)>=CARRY_GEAR.basketLoads;
export const knowsFrames=(t:Tribe)=>((t as Carriers).footLoads??0)>=CARRY_GEAR.frameLoads&&t.age>=CARRY_GEAR.frameAge;
/** One load set down at a store. */
export function noteFootLoad(g:Game,u:Unit){
 if(u.carry<=0||!onFoot(u)||u.team===3)return;const t=g.tribe(u.team) as Carriers,b=knowsBaskets(t),f=knowsFrames(t);t.footLoads=Math.min(1e6,(t.footLoads??0)+1);
 const w=(u as Bearer).packFrame;if(w&&(w.condition-=1/CARRY_GEAR.frameLasts)<=1e-6)delete (u as Bearer).packFrame;
 if(!b&&knowsBaskets(t))lifeEvent(g,u.team,'People have learned to weave carrying baskets',u.x,u.z);
 if(!f&&knowsFrames(t))lifeEvent(g,u.team,'People lash poles into pack frames and carry more',u.x,u.z);
}
const clock=new WeakMap<object,number>();
export function makeCarryGear(g:Game){
 for(const t of g.state.tribes){
  if(t.id===3||!t.alive||!knowsBaskets(t))continue;const frames=knowsFrames(t);let made=0;
  const homes=[g.campOf(t.id),...g.state.buildings.filter(b=>b.team===t.id&&b.hp>0&&['townhall','cornerstone','hearth'].includes(b.type)&&g.finished(b))];
  for(const u of g.state.units as Bearer[]){
   if(made>=CARRY_GEAR.atOnce)break;if(u.team!==t.id||u.hp<=0||!onFoot(u)||u.prisoner||u.emergency||isDependent(g,u)||u.packFrame||u.basket&&!frames)continue;
   if(!g.isNight()&&!['idle','hold'].includes(u.order)||!homes.some(h=>Math.hypot(h.x-u.x,h.z-u.z)<CARRY_GEAR.near))continue;
   const wood=frames?CARRY_GEAR.frameWood:CARRY_GEAR.basketWood,cord=(t.items?.cordage??0)>=8;if(t.wood<wood+12)break;
   t.wood-=wood;if(cord)t.items!.cordage!--;made++;if(frames)u.packFrame={condition:1};else foundBasket(g,u);
  }
 }
}
registerTickHook('carryGear',g=>{const due=clock.get(g.state)??0;if(g.state.time<due&&due-g.state.time<=CARRY_GEAR.every)return;clock.set(g.state,g.state.time+CARRY_GEAR.every);makeCarryGear(g);});
registerStateSanitizer('carryGear',(s:object)=>{const g=s as Game['state'];for(const u of (g.units??[]) as Bearer[])if(u.packFrame!==undefined&&!(Number.isFinite(u.packFrame?.condition)&&u.packFrame.condition>0&&u.packFrame.condition<=1))delete u.packFrame;for(const t of (g.tribes??[]) as Carriers[])if(t.footLoads!==undefined&&!(Number.isFinite(t.footLoads)&&t.footLoads>=0))delete t.footLoads;});
