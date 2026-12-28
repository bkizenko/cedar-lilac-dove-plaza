/** Harm that falls out of the sky or bursts from within, by the same rules for everyone: walls break, fires start, people nearby are hurt, and some ground stays poisoned. */
import {markBurst} from '../guns/flight';
import type {Game} from '../sim';
import type {Building} from '../types';
import {collapseStructure} from '../forces/buildings';
import {igniteBuilding} from '../forces/fire';
import {fireHooks} from '../forces/fireRegistry';
import {markFatal} from '../losses';
import {declareSocietyHostility,nudgeSocietyRelation} from '../societyRelations';
import {registerFarmYieldModifier,registerTickHook} from '../extensions';
import {FUTURE_CAPS,futureState,itemsOf,put} from './future';

export const STRIKES={/** what bursts when it burns, how far, and how hard */store:{arsenal:{r:34,power:260},refinery:{r:24,power:180},rocketBase:{r:26,power:200}} as Readonly<Record<string,{r:number;power:number}>>,
 personShare:.55,falloutHarm:.1,falloutYield:.25,look:20,/** seconds a townsman stays ill from it */ill:160} as const;
/** Break a building by so much. At nothing left it falls, by the one collapse rule. */
export function wreck(g:Game,b:Building,harm:number,cause:string,burn=false):boolean{
 if(b.hp<=0)return false;b.hp-=harm;if(b.hp<=0){b.hp=0;collapseStructure(g,b,cause,.2);if(STRIKES.store[b.type])burstStore(g,b);return true;}
 if(burn)igniteBuilding(g,b,'raid',true);return false;
}
/** Everything within r of a point is hit, less at the rim. Returns who died and what fell. */
export function burst(g:Game,x:number,z:number,r:number,power:number,cause:string,/** walls also lose this share of all they have: a blow that spares nothing, however strong it was built */whole=0):{dead:number;fallen:number}{
 let dead=0,fallen=0;markBurst(g,x,z,Math.min(24,r));
 for(const b of [...g.state.buildings]){if(b.hp<=0)continue;const d=Math.max(0,Math.hypot(b.x-x,b.z-z)-Math.max(b.w,b.d)/2);if(d<r&&wreck(g,b,(power+whole*b.maxHp)*(1-.7*d/r),cause,d<r*.6&&b.hp>0))fallen++;}
 for(const u of g.state.units){if(u.hp<=0)continue;const d=Math.hypot(u.x-x,u.z-z);if(d>=r)continue;u.hp-=power*STRIKES.personShare*(1-.6*d/r);if(u.hp<=0){u.hp=0;markFatal(u,'combat');dead++;}}
 return{dead,fallen};
}
/** What a rocket does to the ground it leaves: fire under it, stones and dust thrown wide. The pad and what rockets need beside it are built for it; homes are not. */
export const LIFT={reach:60,/** share of its strength a building loses right at the pad */walls:.55,body:45,stands:new Set(['spaceport','rocketBase','road','cornerstone'])} as const;
export function liftOff(g:Game,pad:Building,size=1):{hurt:number;fallen:number}{
 const r=LIFT.reach*size,rim=Math.max(pad.w,pad.d)/2;let hurt=0,fallen=0;markBurst(g,pad.x,pad.z,14*size);
 for(const b of [...g.state.buildings]){if(b.hp<=0||b.id===pad.id||LIFT.stands.has(b.type))continue;const d=Math.max(0,Math.hypot(b.x-pad.x,b.z-pad.z)-rim-Math.max(b.w,b.d)/2);if(d>=r)continue;hurt++;if(wreck(g,b,b.maxHp*LIFT.walls*(1-d/r),'shaken down by a rocket'))fallen++;}
 for(const u of g.state.units){if(u.hp<=0||u.shelterId)continue;const d=Math.max(0,Math.hypot(u.x-pad.x,u.z-pad.z)-rim);if(d>=r*.6)continue;u.hp-=LIFT.body*(1-d/(r*.6));if(u.hp<=0){u.hp=0;markFatal(u,'combat');}hurt++;}
 if(pad.team===0&&hurt>0)g.banner(fallen?`The launch threw stones over ${hurt} homes and people. ${fallen} buildings fell`:`The launch threw stones over ${hurt} buildings and people close by`,7);
 return{hurt,fallen};
}
/** A store of shells or fuel that burns or falls goes up, with what it held. */
const going=new WeakSet<Building>();
export function burstStore(g:Game,b:Building){
 const s=STRIKES.store[b.type];if(!s||going.has(b))return;going.add(b);const it=itemsOf(g,b.team),goods=b.type==='arsenal'?['shell','gunpowder']:b.type==='refinery'?['motorFuel','crudeOil']:['rocket'];
 let had=0;for(const k of goods){const n=Math.floor((it[k]??0)*.6);it[k]=(it[k]??0)-n;had+=n*(k==='rocket'?12:1);}
 if(had<4)return;burst(g,b.x,b.z,s.r,s.power*Math.min(1,had/20),'the store beside it blew up');
 if(b.team===0)g.banner(`The ${b.type==='arsenal'?'arsenal':b.type==='refinery'?'refinery':'rocket base'} blew up and took its neighbours with it`,7);
}
fireHooks.ended.push((g,burn,outcome,b)=>{if(outcome==='ruin'&&b&&STRIKES.store[b.type])burstStore(g,b);});
/** One people has struck another: it is war, and it is remembered. */
export function struck(g:Game,by:number,at:number,weight=.18){declareSocietyHostility(g,by,at);nudgeSocietyRelation(g,at,by,{grievance:weight,trust:-1});}

/* ---------- poisoned ground ---------- */
export function poison(g:Game,x:number,z:number,r:number,seconds:number){put(futureState(g.state).fallout,{x,z,r,until:g.state.time+seconds},FUTURE_CAPS.fallout);}
export const poisoned=(g:Game,x:number,z:number)=>(g.state.future?.fallout??[]).some(f=>f.until>g.state.time&&Math.hypot(f.x-x,f.z-z)<f.r);
registerFarmYieldModifier('future:fallout',(g,b)=>poisoned(g,b.x,b.z)?STRIKES.falloutYield:1);
const at=new WeakMap<Game,number>();
registerTickHook('future:fallout',g=>{
 const f=g.state.future;if(!f?.fallout.length)return;const now=g.state.time;if(now-(at.get(g)??-99)<STRIKES.look&&now>=(at.get(g)??0))return;at.set(g,now);
 f.fallout=f.fallout.filter(p=>p.until>now);if(!f.fallout.length)return;
 for(const u of g.state.units)if(u.hp>0&&poisoned(g,u.x,u.z)){u.hp-=u.maxHp*STRIKES.falloutHarm;u.sickUntil=Math.max(u.sickUntil??0,now+STRIKES.ill);if(u.hp<=0){u.hp=0;markFatal(u,'illness');}}
});
