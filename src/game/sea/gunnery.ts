/** Engines and guns aboard: every shot is a thing in the air with a place it comes down. It holes the hull it meets, sweeps the deck, or throws up water. */
import type {Game} from '../sim';
import type {Unit} from '../types';
import type {Riverboat} from '../boats';
import {boatClass} from '../boatClasses';
import {planTemplate} from '../ships/sections';
import {designOfBoat} from '../navalFleet';
import {ensureGuns} from '../guns/state';
import {smokeAt} from '../arms/gunfire';
import {sailInSight} from './sight';
type P={x:number;z:number};
export type Battery={/** from a side only, or all round */side:boolean;/** barrels that bear at once */barrels:number;reach:number;/** where she likes to fight */stand:number;seconds:number;speed:number;hull:number;/** chance that one that strikes also hits somebody */men:number;hurt:number;/** gunpowder for a salvo */powder:number;/** chance to set her alight */fire:number;/** spread at full reach, metres */wild:number;burst:boolean;kind:'stone'|'ball'|'shell'};
const BATTERIES:Readonly<Record<string,Battery>>={
 'fighting.engines':{side:false,barrels:1,reach:48,stand:34,seconds:7,speed:26,hull:26,men:.7,hurt:44,powder:0,fire:.05,wild:3.2,burst:false,kind:'stone'},
 'fighting.lightGuns':{side:true,barrels:3,reach:58,stand:34,seconds:7,speed:62,hull:19,men:.28,hurt:46,powder:.5,fire:.012,wild:4.5,burst:false,kind:'ball'},
 'fighting.guns':{side:true,barrels:8,reach:72,stand:42,seconds:9,speed:62,hull:21,men:.3,hurt:50,powder:1,fire:.014,wild:4.8,burst:false,kind:'ball'},
 'fighting.deckGun':{side:false,barrels:1,reach:96,stand:64,seconds:3.2,speed:110,hull:42,men:.35,hurt:55,powder:.2,fire:.05,wild:5.5,burst:true,kind:'shell'},
 'fighting.turrets':{side:false,barrels:4,reach:120,stand:78,seconds:7.5,speed:110,hull:85,men:.4,hurt:70,powder:1,fire:.07,wild:7,burst:true,kind:'shell'},
};
const kept=new Map<string,Battery|null>();
export function batteryOf(b:{planId?:string}):Battery|null{const id=b.planId;if(!id)return null;let v=kept.get(id);if(v===undefined){v=null;for(const s of planTemplate(id)?.sections??[])if(BATTERIES[s])v=BATTERIES[s];kept.set(id,v);}return v;}
export type SeaShot={from:number;team:number;at:number;lands:number;x:number;y:number;z:number;tx:number;ty:number;tz:number;kind:Battery['kind'];foe:number;hit:boolean;b:Battery;by:number;fired?:true};
const air=new WeakMap<object,SeaShot[]>();
/** For the picture: what is flying now. */
export const shotsAtSea=(g:Game):readonly SeaShot[]=>air.get(g.state)??[];
const roll=(g:Game,k:number)=>{let h=(Math.imul(Math.floor(g.state.time*20)+k*131,0x9e3779b1)^g.state.seed)>>>0;h=Math.imul(h^(h>>>15),0x2c1b3c6d)>>>0;return((h^(h>>>13))>>>0)/4294967296;};
/** One salvo, barrel after barrel. */
export function salvo(g:Game,b:Riverboat,men:readonly Unit[],t:Riverboat){
 const w=batteryOf(b)!;let l=air.get(g.state);if(!l)air.set(g.state,l=[]);const c=boatClass(b),tc=boatClass(t),d=Math.hypot(t.x-b.x,t.z-b.z),aim=Math.atan2(t.x-b.x,t.z-b.z),s=Math.sin(b.facing),co=Math.cos(b.facing),side=Math.sin(aim-b.facing)>=0?1:-1;
 // practised crews shoot closer; a ship under way is a worse mark
 const skill=men.reduce((n,u)=>n+Math.min(1,(u.combatXP??0)/100),0)/Math.max(1,men.length),n=Math.max(1,Math.round(w.barrels*Math.min(1,men.length/Math.max(4,c.seats*.6))));
 for(let i=0;i<n;i++){const along=w.side?(i/(Math.max(1,n-1))-.5)*c.length*.6:(i%2?-.28:.28)*c.length*(n>1?1:.9),x=b.x+s*along+(w.side?co*side*c.beam*.45:Math.sin(aim)*1.2),z=b.z+co*along-(w.side?s*side*c.beam*.45:-Math.cos(aim)*1.2);
  const wild=w.wild*(1.25-.6*skill)*(d/w.reach),off=(roll(g,b.id+i*7)+roll(g,b.id+i*11+3)-1)*wild*1.6,far=(roll(g,b.id+i*13+5)+roll(g,b.id+i*17+9)-1)*wild*1.6,tx=t.x+Math.cos(aim)*off+Math.sin(aim)*far,tz=t.z-Math.sin(aim)*off+Math.cos(aim)*far;
  const rx=tx-t.x,rz=tz-t.z,fore=rx*Math.sin(t.facing)+rz*Math.cos(t.facing),aside=rx*Math.cos(t.facing)-rz*Math.sin(t.facing),hit=Math.abs(fore)<tc.length*.52&&Math.abs(aside)<tc.beam*.5+1.1,at=g.state.time+i*(w.side?.09:.25);
  l.push({from:b.id,team:b.team,at,lands:at+Math.max(.15,d/w.speed),x,y:b.y+(w.side?1.1:2.2),z,tx,ty:g.waterAt(t.x,t.z)+(hit?1:.1),tz,kind:w.kind,foe:t.id,hit,b:w,by:b.captain??men[0]?.id??0});}
 if(l.length>400)l.splice(0,l.length-400);
}
/** Every step: muzzles smoke, balls come down. Returns the hulls that were struck. */
export function flySeaShots(g:Game){
 const l=air.get(g.state);if(!l?.length)return;const now=g.state.time;let gone=false;
 for(const s of l){
  if(!s.fired&&now>=s.at){s.fired=true;const yaw=Math.atan2(s.tx-s.x,s.tz-s.z);if(s.kind!=='stone')smokeAt(g,s,yaw,s.b.side?1.5:1.9);const b=g.state.boats?.find(b=>b.id===s.from);if(b&&sailInSight(g,b))g.onSfx(s.kind==='stone'?'engine':'cannon',b);}
  if(now<s.lands)continue;gone=true;const t=g.state.boats?.find(b=>b.id===s.foe&&b.hp>0),bursts=ensureGuns(g).bursts,k=s.from*7+Math.round(s.x*13+s.tz*31);
  bursts.push({x:s.tx,y:s.ty,z:s.tz,at:now,r:s.hit&&t?s.b.burst?2.4:1:1.4,kind:s.hit&&t?s.b.burst?'shell':'earth':'splash'});while(bursts.length>60)bursts.shift();if(s.hit&&t&&sailInSight(g,t))g.onSfx(s.b.burst?'shellburst':'stonefall',{x:s.tx,z:s.tz});
  if(!t||!s.hit)continue;const armour=designOfBoat(g,t.id).armour;t.hp=Math.max(0,t.hp-s.b.hull*(.7+.6*roll(g,k))*(.35+.65*armour));
  if(roll(g,k+1)<s.b.fire&&!t.burning)t.burning=1;
  if(roll(g,k+2)<s.b.men){const on=g.state.units.filter(u=>u.boat?.id===t.id&&u.boat.phase==='aboard'&&u.hp>0),u=on[Math.floor(roll(g,k+3)*on.length)];if(u)g.applyCombatDamage(s.team,u,s.b.hurt*(.7+.6*roll(g,k+4)),s.by);}
 }
 if(gone){const live=l.filter(s=>now<s.lands);l.splice(0,l.length,...live);}
}
