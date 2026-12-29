/** A bridge that is brought down breaks where it was hit; whoever stood on it goes down with it and has to swim. Drawn by scene/bridgeFallLayer.ts. */
import type {Game} from './sim';
import type {Building,Unit} from './types';
import {bridgeHeight,onBridge,type BridgeSpan} from './transport';
import {bridgeKindOf} from './bridgeSpans';
import {beginHullLossRecovery,falling} from './hullLossRecovery';
import {markFatal} from './losses';
export const BRIDGE_FALL={/** harm of the fall itself, of all a person has, and what timber coming down adds */fall:.16,timber:.3,/** a blow this near and this fresh tells where she breaks */blow:9,fresh:3,keep:8}as const;
export type BridgeFall={id:number;at:number;span:BridgeSpan;kind:ReturnType<typeof bridgeKindOf>;ya:number;yb:number;/** metres from end a where it breaks */breaks:number;seed:number};
const falls=new WeakMap<object,BridgeFall[]>();
export const bridgeFalls=(g:Game):readonly BridgeFall[]=>falls.get(g.state)??[];
/** Called when a finished bridge no longer stands. One that its owner took down piece by piece does not fall. */
export function dropBridge(g:Game,b:Building){
 const s=b.bridge;if(!s||b.hp>0)return;const dx=s.bx-s.ax,dz=s.bz-s.az,L=Math.hypot(dx,dz);if(!(L>1))return;const now=g.state.time,seed=(Math.imul(b.id,0x9e3779b1)^g.state.seed)>>>0;
 let breaks=L*(.38+(seed%100)/100*.24),near:number=BRIDGE_FALL.blow;for(const q of g.state.guns?.bursts??[]){if(now-q.at>BRIDGE_FALL.fresh||q.at>now)continue;const t=Math.max(0,Math.min(L,((q.x-s.ax)*dx+(q.z-s.az)*dz)/L)),d=Math.hypot(q.x-s.ax-dx*t/L,q.z-s.az-dz*t/L);if(d<near){near=d;breaks=t;}}
 breaks=Math.max(L*.12,Math.min(L*.88,breaks));const f:BridgeFall={id:b.id,at:now,span:{...s},kind:bridgeKindOf(s),ya:bridgeHeight(g,s,s.ax,s.az),yb:bridgeHeight(g,s,s.bx,s.bz),breaks,seed};
 const l=falls.get(g.state)??[];l.push(f);while(l.length>BRIDGE_FALL.keep)l.shift();falls.set(g.state,l);
 for(const u of g.state.units)if(u.hp>0&&!u.boat&&onBridge(s,u.x,u.z)&&Math.abs(u.y-bridgeHeight(g,s,u.x,u.z))<1.6)fallIn(g,u,b.id,Math.min(1.2,Math.abs(((u.x-s.ax)*dx+(u.z-s.az)*dz)/L-breaks)/L*1.25));
 if(g.visibleAt(b.x,b.z))g.onSfx('collapse',b);
}
function fallIn(g:Game,u:Unit,id:number,/** until the deck under them lets go */late:number){let h=Math.imul(u.id^id,0x2c1b3c6d)>>>0;h=((h^(h>>>13))>>>0)%1000/1000;u.hp-=u.maxHp*(BRIDGE_FALL.fall+(h<.35?BRIDGE_FALL.timber:0));if(u.hp<=0){u.hp=0;markFatal(u,'combat');return;}
 // over deep water they must swim; in a dry ditch they get up and climb out
 if(g.waterAt(u.x,u.z)-g.height(u.x,u.z)>.3){beginHullLossRecovery(g,u,id);falling.add(u);if(u.hullRecovery)u.hullRecovery.nextSearchAt=g.state.time+late;}}
