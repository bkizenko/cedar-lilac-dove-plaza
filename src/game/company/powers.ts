import type {Game} from '../sim';
import type {Unit} from '../types';
import {commandersState,type Commander} from '../commanders';
import {isRouted} from '../battleState';
import {eachNear} from '../strike';
import {fighter,nearestEnemy,nerveOf,orderAssault,rallyNow} from '../battle';
import {tellPace} from '../looseBody';
import {cryCue,cue} from '../fightCues';
/** What a leader can do with his voice, now and then. The player presses it; other leaders judge for themselves. */
export type Power='rally'|'charge'|'hold';
export const POWERS:readonly Power[]=['rally','charge','hold'];
export const POWER_RULES={/** seconds until it can be called again */wait:{rally:50,charge:40,hold:40} as Record<Power,number>,/** how far the voice carries */voice:38,heart:.3,/** how long it lasts */rush:12,stand:22} as const;
const R=POWER_RULES,dist=(a:{x:number;z:number},b:{x:number;z:number})=>Math.hypot(a.x-b.x,a.z-b.z);
const steady=(u:Unit,by:number)=>{const n=Math.min(1,Math.max(.05,nerveOf(u)+by));if(n>=1)delete u.nerve;else u.nerve=Math.round(n*1e4)/1e4;};
export const companyMen=(g:Game,c:Commander)=>{const ids=new Set([c.unitId,...c.memberIds]);return g.state.units.filter(u=>ids.has(u.id)&&fighter(u));};
/** 0 when it can be called, 1 just after. */
export const waitShare=(g:Game,c:Commander,p:Power)=>Math.max(0,Math.min(1,((c.ready?.[p]??0)-g.state.time)/R.wait[p]));
export function callPower(g:Game,id:number,p:Power):{accepted:boolean;reason:string}{
 const c=commandersState(g)?.roster.find(c=>c.id===id),lead=c&&g.state.units.find(u=>u.id===c.unitId);
 if(!c||!lead||lead.hp<=0||c.status!=='serving'||c.kind!=='army')return{accepted:false,reason:'Nobody to call it'};
 if(isRouted(lead))return{accepted:false,reason:'The leader is running'};
 if(waitShare(g,c,p)>0)return{accepted:false,reason:'Not yet'};
 const now=g.state.time,men=companyMen(g,c),up=men.filter(u=>!isRouted(u));let n=0;
 if(p==='rally'){eachNear(g,lead.x,lead.z,R.voice,u=>{if(u.team!==c.team||!fighter(u))return;if(isRouted(u)){if(u.hp>=u.maxHp*.15){rallyNow(g,u);n++;}}else if(nerveOf(u)<1){steady(u,R.heart);n++;}});if(!n)return{accepted:false,reason:'Nobody near has lost heart'};}
 else if(p==='charge'){
  const foe=nearestEnemy(g,up);if(!foe)return{accepted:false,reason:'No enemy in sight'};
  delete c.packed;c.rush=now+R.rush;orderAssault(g,up,{x:foe.x,z:foe.z});tellPace(g,up,true);n=up.length;}
 else{delete c.packed;c.stand=now+R.stand;for(const u of up){steady(u,.15);if(c.team===0||u.order==='attackmove'){g.interruptMission(u);u.target=null;u.attackDestination=null;u.order='hold';u.tx=u.x;u.tz=u.z;u.stationOnArrival=true;u.workReason='Standing firm';g.invalidateRoute(u);}}n=up.length;}
 (c.ready??={})[p]=now+R.wait[p];cue(g,p==='charge'?'fight:roar':'fight:cry',lead,{team:c.team,heavy:true});for(const u of up.slice(0,6))cryCue(g,u);
 return{accepted:true,reason:`${n}`};
}
/** Leaders of the other peoples, and of raiders, call when they see the need. */
export function judgePowers(g:Game,c:Commander){
 const lead=g.state.units.find(u=>u.id===c.unitId);if(!lead||isRouted(lead))return;const men=companyMen(g,c);if(men.length<4)return;
 const ran=men.filter(u=>isRouted(u)&&dist(u,lead)<R.voice).length;if(ran>=3&&ran*6>=men.length&&waitShare(g,c,'rally')===0){callPower(g,c.id,'rally');return;}
 const going=men.filter(u=>u.order==='attack'||u.order==='attackmove').length;if(!going)return;
 let near=Infinity,foes=0;eachNear(g,lead.x,lead.z,40,(u,d)=>{if(u.team!==c.team&&fighter(u)&&!isRouted(u)&&g.isFoe(c.team,u.team)){foes++;near=Math.min(near,d);}});if(!foes)return;
 const mood=men.reduce((n,u)=>n+(isRouted(u)?0:nerveOf(u)),0)/men.length;
 if(near>9&&near<24&&going*2>men.length&&waitShare(g,c,'charge')===0)callPower(g,c.id,'charge');
 else if(near<8&&mood<.62&&waitShare(g,c,'hold')===0){c.stand=g.state.time+R.stand;(c.ready??={}).hold=g.state.time+R.wait.hold;for(const u of men)if(!isRouted(u))steady(u,.15);cue(g,'fight:cry',lead,{team:c.team});}
}
/** He is down. Those who followed him waver, those who faced him take heart, and everybody hears it. */
export function leaderFalls(g:Game,c:Commander){
 const at=c.lastSeen;if(!at)return;const mine=new Set(c.orphans??[]);
 eachNear(g,at.x,at.z,R.voice,u=>{if(!fighter(u))return;if(mine.has(u.id))steady(u,-.22);else if(u.team!==c.team&&g.isFoe(u.team,c.team))steady(u,.15);});
 cue(g,'fight:fall',at,{team:c.team,heavy:true});cue(g,'fight:roar',at,{team:c.team===0?1:0,heavy:true});
 if(c.team===0)g.banner(`${c.name} has fallen`,4);else if(g.visibleAt(at.x,at.z)&&g.isFoe(0,c.team))g.banner('Their commander has fallen',4);
}
