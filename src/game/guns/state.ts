import type {Game} from '../sim';
import type {GameState,Unit} from '../types';
import {registerStateSanitizer} from '../extensions';
import {GUNS,GUN_RULES,SHOTS,isGunKind,type GunKind,type ShotKind} from './rules';
export type P={x:number;z:number};
export type GunPhase='travel'|'setting'|'ready'|'wreck';
export type Gun={id:number;team:number;kind:GunKind;x:number;z:number;/** where the muzzle points */facing:number;hp:number;maxHp:number;crew:number[];phase:GunPhase;/** share of the setting up that is done */set:number;/** share of the loading that is done */load:number;
 shots:Partial<Record<ShotKind,number>>;/** where it is to go */want?:P&{facing?:number};/** what it is to hit; ground when neither is named */mark?:P&{unit?:number;building?:number;/** by hand: kept until it falls or is changed */given?:true};
 /** told not to shoot */quiet?:true;/** goes forward by itself when nothing is in reach */advance?:true;/** last laid on, and how many shots since */laid?:P&{n:number};firedAt?:number;fired:number;/** whose hands are on it now */taking?:{team:number;since:number};/** why it is silent */why?:string};
/** One thing in the air. */
export type Shot={id:number;gun:number;team:number;/** those it was meant for */foe:number;kind:ShotKind;by:GunKind;x:number;y:number;z:number;vx:number;vy:number;vz:number;/** share of its force left */force:number;hit:number[];at:number};
export type Burst={x:number;y:number;z:number;at:number;r:number;kind:'shell'|'earth'|'splash'};
export type Guns={list:Gun[];air:Shot[];bursts:Burst[];/** for the dice */n:number};
export const gunsOf=(g:Game):Guns|undefined=>g.state.guns;
export const ensureGuns=(g:Game):Guns=>g.state.guns??={list:[],air:[],bursts:[],n:1};
export const gunOf=(g:Game,u:Unit):Gun|undefined=>u.gunId===undefined?undefined:g.state.guns?.list.find(q=>q.id===u.gunId&&q.team===u.team&&q.phase!=='wreck');
export const alive=(q:Gun)=>q.phase!=='wreck'&&q.hp>0;
/** Even dice from the world's seed: the same fight again rolls the same. */
export function roll(g:Game):number{const s=ensureGuns(g);let h=(g.state.seed^Math.imul(++s.n,0x9e3779b1))>>>0;h=Math.imul(h^(h>>>15),0x2c1b3c6d)>>>0;h=Math.imul(h^(h>>>12),0x297a2d39)>>>0;return((h^(h>>>15))>>>0)/4294967296;}
/** Mostly near nothing, now and then far off. */
export const spread=(g:Game)=>Math.max(-2.6,Math.min(2.6,Math.sqrt(-2*Math.log(Math.max(1e-6,roll(g))))*Math.cos(2*Math.PI*roll(g))));
const fin=(n:unknown,a=-1e5,b=1e9):n is number=>typeof n==='number'&&Number.isFinite(n)&&n>=a&&n<=b,obj=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==='object'&&!Array.isArray(x);
const point=(x:unknown):x is P=>obj(x)&&fin(x.x,-1e5,1e5)&&fin(x.z,-1e5,1e5);
registerStateSanitizer('guns:schema',(s:GameState)=>{
 for(const u of s.units??[])delete u.floored; // a load finds everybody on their feet
 const raw=s.guns as unknown,units=new Map((s.units??[]).map(u=>[u.id,u]));
 if(obj(raw)&&Array.isArray(raw.list)){
  const list:Gun[]=[],ids=new Set<number>(),manned=new Set<number>();
  for(const q of raw.list as Gun[]){
   if(!obj(q)||!fin(q.id,1)||ids.has(q.id)||!fin(q.team,0,(s.tribes?.length??1)-1)||!isGunKind(q.kind)||!point(q)||!fin(q.hp,0,1e5)||list.length>=GUN_RULES.maxGuns)continue;ids.add(q.id);
   const shots:Gun['shots']={};if(obj(q.shots))for(const k of SHOTS)if(fin(q.shots[k],0,1e4)&&GUNS[q.kind].shots[k]!==undefined)shots[k]=Math.floor(q.shots[k]!);
   const crew=Array.isArray(q.crew)?q.crew.filter(id=>{const u=units.get(id);if(!u||u.team!==q.team||manned.has(id))return false;manned.add(id);return true;}).slice(0,GUNS[q.kind].crew):[];
   list.push({id:q.id,team:q.team,kind:q.kind,x:q.x,z:q.z,facing:fin(q.facing,-100,100)?q.facing:0,hp:Math.min(q.hp,GUNS[q.kind].hp),maxHp:GUNS[q.kind].hp,crew,phase:q.hp<=0?'wreck':['travel','setting','ready','wreck'].includes(q.phase)?q.phase:'travel',set:fin(q.set,0,1)?q.set:0,load:fin(q.load,0,1)?q.load:0,shots,fired:fin(q.fired,0)?Math.floor(q.fired):0,
    ...(point(q.want)?{want:{x:q.want.x,z:q.want.z,...(fin(q.want.facing,-100,100)?{facing:q.want.facing}:{})}}:{}),...(point(q.mark)?{mark:{x:q.mark.x,z:q.mark.z,...(fin(q.mark.unit,1)?{unit:q.mark.unit}:{}),...(fin(q.mark.building,1)?{building:q.mark.building}:{}),...(q.mark.given?{given:true as const}:{})}}:{}),...(q.quiet?{quiet:true as const}:{}),...(q.advance?{advance:true as const}:{})});
  }
  s.guns={list,air:[],bursts:[],n:fin(raw.n,1)?Math.floor(raw.n):1};if(!list.length)delete s.guns;
 }else if(raw!==undefined)delete s.guns;
 for(const u of s.units??[])if(u.gunId!==undefined&&!s.guns?.list.some(q=>q.id===u.gunId&&q.crew.includes(u.id)))delete u.gunId;
});
