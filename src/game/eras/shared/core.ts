/** The one clock, the one card and the one command of the Classical and Medieval systems. Each people is looked at on its own beat. */
import type {Game} from '../../sim';
import type {Building,Unit} from '../../types';
import {registerStateSanitizer,registerTickHook} from '../../extensions';
import {lifeEvent} from '../../communities';
import {yearSecondsOf} from '../../calendarPacing';
import {sanitizeWays} from './state';
export {registerEraPart,type EraCard,type EraPart} from './registry';
import {parts,type EraCard} from './registry';
export const ERA_EVERY=20;
/** Everything one people does about these systems in one look. */
export function reviewEras(g:Game,team:number,seconds=ERA_EVERY){const t=g.tribe(team);if(!t?.alive||team===3||g.state.ended)return;const years=seconds/yearSecondsOf(g.state);for(const p of parts)p.review?.(g,team,years);}
registerTickHook('eras:ways',(g,dt)=>{for(const t of g.state.tribes){if(!t.alive||t.id===3)continue;const at=g.state.time+t.id*3.7;if(Math.floor(at/ERA_EVERY)!==Math.floor((at-dt)/ERA_EVERY))reviewEras(g,t.id);}});
registerStateSanitizer('eras:ways',s=>sanitizeWays(s));
export const eraCards=(g:Game,b:Building):EraCard[]=>g.finished(b)?parts.flatMap(p=>p.card?.(g,b)??[]):[];
/** The player's word, or a rival's. Returns what to tell them; a refusal is a reason. */
export function eraChoice(g:Game,team:number,buildingId:number,choice:string):{accepted:boolean;reason:string}{
 const b=g.state.buildings.find(b=>b.id===buildingId&&b.team===team&&b.hp>0&&g.finished(b));if(!b)return{accepted:false,reason:'That building is gone'};
 const p=parts.find(p=>choice.startsWith(p.id+':')),offer=p?.card?.(g,b)?.choices?.find(c=>c.id===choice);
 if(!p?.choose||!offer)return{accepted:false,reason:'That cannot be done here'};if(offer.issue)return{accepted:false,reason:offer.issue};
 const r=p.choose(g,team,b,choice.slice(p.id.length+1));return r===null?{accepted:false,reason:'That cannot be done now'}:{accepted:true,reason:r};
}
export function eraMood(g:Game,team:number):{calm:number;why:string[]}{let calm=0;const why:string[]=[];for(const p of parts){const m=p.mood?.(g,team);if(m&&m.calm){calm+=m.calm;why.push(m.why);}}return{calm:Math.max(-30,calm),why};}

/* ---------------- small shared readers ---------------- */
/** Does this people decide for itself: a rival, or the player's village with Auto on? */
export const onItsOwn=(g:Game,team:number)=>team>0||g.state.autoWorkEnabled===true;
export const people=(g:Game,team:number)=>g.state.units.filter(u=>u.team===team&&u.hp>0&&!u.prisoner);
export const has=(g:Game,team:number,type:string)=>g.state.buildings.some(b=>b.team===team&&b.type===type&&b.hp>0&&g.finished(b));
export const halls=(g:Game,team:number)=>g.state.buildings.filter(b=>b.team===team&&b.type==='townhall'&&b.hp>0&&g.finished(b));
export const capital=(g:Game,team:number)=>{const id=team===0?g.state.settlements?.capital:undefined,l=halls(g,team);return l.find(b=>b.id===id)??l[0];};
export const near=(a:{x:number;z:number},b:{x:number;z:number},r:number)=>Math.abs(a.x-b.x)<=r&&Math.abs(a.z-b.z)<=r&&Math.hypot(a.x-b.x,a.z-b.z)<=r;
export const isSoldier=(u:Unit)=>u.hp>0&&!u.prisoner&&!u.reserve&&u.type!=='leader'&&(!!u.militia||u.type!=='worker');
export const townName=(g:Game,b:Building)=>g.state.communities?.find(c=>c.hall===b.id)?.name??(b.team===0?'the village':g.tribe(b.team).name);
export const tell=(g:Game,team:number,text:string,at?:{x:number;z:number})=>lifeEvent(g,team,text,at?.x,at?.z);
/** An even draw in 0..1 that is always the same for the same moment and person. */
export function draw(...n:number[]):number{let h=2166136261;for(const v of n){h^=Math.floor(v)|0;h=Math.imul(h,16777619);h^=h>>>13;h=Math.imul(h,1274126177);h^=h>>>16;}return(h>>>0)/4294967296;}
