import type {Game} from './sim';
import type {Building,Unit} from './types';
import {isRunning} from './running';
import {unitCombatRole} from './combatDoctrine';
import {wornArmor} from './armor';
import {toolArm} from './toolWeapons';
import {hasShield} from './arms/shields';

/** When a fight should be heard. How it sounds is decided elsewhere (names agreed on issue #4). Only what the player can see is sounded. */
export type FightDetail={weapon?:string;target?:string;team?:number;heavy?:boolean;/** for the eye: who was struck, from where, and whether metal met metal */id?:number;from?:{x:number;z:number};metal?:boolean};
/** Used where the listener does not know the new names yet. */
export const OLD_NAMES:Record<string,string>={'fight:hit':'hit','fight:block':'hit','fight:arrow':'hit','fight:fall':'death','fight:roar':'horn','fight:bow':'bow'};
const last=new WeakMap<Game,Map<string,number>>();
/** At most one of a kind in this many seconds. */
function due(g:Game,key:string,gap:number){const m=last.get(g)??new Map<string,number>();last.set(g,m);const t=m.get(key),now=g.state.time;if(t!==undefined&&now>=t&&now-t<gap)return false;m.set(key,now);return true;}
export function cue(g:Game,name:string,at:{x:number;z:number},detail?:FightDetail){if(g.visibleAt(at.x,at.z))g.onSfx(name,{x:at.x,z:at.z},detail);}
const armOf=(u:Unit|Building)=>{
 if(u.kind!=='unit')return 'arrow';if(u.range>=8)return unitCombatRole(u)==='archer'||unitCombatRole(u)==='skirmisher'?'arrow':'gun';
 if(u.type==='worker'&&!(u.militia&&u.range>1.8)){const k=toolArm(u)?.kind;return !k||k==='hands'?'fist':/axe/.test(k)?'axe':/knife/.test(k)?'knife':'tool';}
 return unitCombatRole(u)==='blade'||unitCombatRole(u)==='mounted'?'sword':u.type==='warden'?'axe':'spear';
};
const EDGED=new Set(['sword','spear','axe']);
export function blowCue(g:Game,by:Unit|Building|undefined,t:Unit|Building,frontal:boolean){
 if(!g.visibleAt(t.x,t.z))return;const weapon=by?armOf(by):'club',heavy=by?.kind==='unit'&&unitCombatRole(by)==='mounted';
 if(t.kind!=='unit'){cue(g,'fight:hit',t,{weapon,target:/stone|keep|castle/.test(t.type)?'stone':'wood',heavy});return;}
 const blocked=(t:Unit)=>frontal&&!t.rout&&(hasShield(t)||(t.id+Math.floor(g.state.time*3))%3===0),team=t.team,seen={id:t.id,...(by?{from:{x:by.x,z:by.z}}:{}),...(blocked(t)&&EDGED.has(weapon)&&(g.tribe(t.team)?.age??0)>=3&&(!hasShield(t)||t.id%3===0)?{metal:true}:{})};
 if(weapon==='arrow'){cue(g,'fight:arrow',t,{weapon,target:hasShield(t)&&frontal?'shield':wornArmor(g,t)?'hide':'flesh',team,...seen});return;}
 const stopped=blocked(t);
 cue(g,stopped?'fight:block':'fight:hit',t,{weapon,target:stopped?hasShield(t)?'shield':'wood':wornArmor(g,t)?'hide':'flesh',team,heavy,...seen});
}
export const swingCue=(g:Game,u:Unit)=>{if(u.range>=8){if(armOf(u)==='arrow')cue(g,'fight:bow',u);}else if(due(g,'swing'+u.team,.12))cue(g,'fight:swing',u,{weapon:armOf(u),team:u.team});};
export const downCue=(g:Game,u:Unit,dead:boolean)=>cue(g,dead?'fight:fall':'fight:hurt',u,{team:u.team,id:u.id});
/** Somebody's nerve goes, and the feet with it. */
export const runCue=(g:Game,u:Unit)=>{if(due(g,'bolt'+u.team,.35))cue(g,'fight:run',u,{team:u.team});};
export const cryCue=(g:Game,u:Unit)=>{if(due(g,'cry'+u.team,.9))cue(g,'fight:cry',u,{team:u.team});};
/** Feet and hooves of whoever runs, twice a second for each side. */
export function tickFightCues(g:Game){
 if(!due(g,'feet',.5))return;
 // Two bodies that fight shout without end, and roar as they meet.
 {let n=0,x=0,z=0;const on:Unit[]=[];for(const u of g.state.units)if(u.hp>0&&!u.rout&&!u.floored&&u.range<8&&u.target?.kind==='unit'&&Math.hypot(u.target.x-u.x,u.target.z-u.z)<4){n++;x+=u.x;z+=u.z;on.push(u);}
  if(n>=6){const at={x:x/n,z:z/n},r=Math.abs(Math.sin(g.state.time*12.9898))%1;if(due(g,'din',n>30?2.4:4))cue(g,'fight:roar',at,{team:0,heavy:n>40});for(let k=0;k<Math.min(5,1+Math.floor(n/12));k++){const u=on[Math.floor((r+k*.618)*on.length)%on.length];cue(g,'fight:cry',u,{team:u.team,heavy:(r*7+k)%1>.5});}}
 }
 if(due(g,'down',5)){const l=g.state.units.filter(u=>u.floored?.hurt&&u.hp>0),u=l[Math.floor(g.state.time*7)%(l.length||1)];if(u)cue(g,'fight:hurt',u,{team:u.team});}
 const sums=new Map<string,{n:number;x:number;z:number;team:number;horse:boolean}>();
 for(const u of g.state.units){
  if(u.hp<=0||!isRunning(u)||Math.hypot(u.vx,u.vz)<1)continue;const horse=unitCombatRole(u)==='mounted',k=u.team+(horse?'h':'f'),s=sums.get(k)??{n:0,x:0,z:0,team:u.team,horse};s.n++;s.x+=u.x;s.z+=u.z;sums.set(k,s);
 }
 for(const s of sums.values())if(s.n>=(s.horse?1:3))cue(g,s.horse?'fight:horse':'fight:run',{x:s.x/s.n,z:s.z/s.n},{team:s.team,heavy:s.n>12});
}
