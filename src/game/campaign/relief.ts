/** Relief for a town under siege: its people's other towns and its allies gather a host of their own, march together and fall on the besiegers, if together with the town they have a chance.
 *  The ones and twos an ally sends at once (alliances.ts) still come first. The player's other towns do it by themselves only while his council rules. Saved as state.reliefs. */
import type {Game} from '../sim';
import type {Building,GameState,Unit} from '../types';
import {registerStateSanitizer,registerTickHook} from '../extensions';
import {fighter,isLeaving,orderAssault,strength,withdrawFighters} from '../battle';
import {isDependent} from '../settlement';
import {hasTaskCommitment} from '../workCommitments';
import {commandsInField,governsItself} from '../warLead';
import {alliesOf} from '../alliances';
import {declareSocietyHostility} from '../societyRelations';
import {openAccount} from './account';
import {haltPlace,heartOfHost,leaveHost,ofHost,sendAll,stagesOf} from './host';
export type Relief={id:number;team:number;/** the campaign it comes against */against:number;hallId:number;ids:number[];first:number;stage:'gather'|'march'|'fight';at:number;leg:number;x:number;z:number};
export const RELIEF={look:15,least:5,/** share of the armed who may leave their own town */share:.67,/** relief and garrison together, against the besiegers */chance:.8,far:110,gather:60,together:20,wait:28,strike:46,/** gives up at this share of its people */broken:.45,again:240,most:12} as const;
const R=RELIEF,dist=(a:{x:number;z:number},b:{x:number;z:number})=>Math.hypot(a.x-b.x,a.z-b.z),sum=(l:readonly Unit[])=>l.reduce((n,u)=>n+strength(u),0);
type S=GameState&{reliefs?:Relief[]};const st=(g:Game)=>g.state as S;
const looked=new WeakMap<Game,number>(),rested=new WeakMap<Game,Map<string,number>>();
const free=(g:Game,u:Unit)=>fighter(u)&&u.type!=='leader'&&!isLeaving(u)&&!isDependent(g,u)&&!u.boat&&u.hp>=u.maxHp*.6&&u.host===undefined&&!u.standingGuard&&u.escortId===undefined&&!u.societyMissionId&&!u.emergency&&!u.playerTactical&&!u.conflictIntent&&u.carry===0&&!hasTaskCommitment(u);
export function musterRelief(g:Game,team:number,c:{id:number;team:number;armyIds:number[]},hall:Building):Relief|null{
 const homes=g.state.buildings.filter(b=>b.team===team&&b.type==='townhall'&&b.hp>0&&b.id!==hall.id&&g.finished(b)),foes=g.state.units.filter(u=>c.armyIds.includes(u.id)&&u.hp>0&&u.team===c.team&&!isLeaving(u));if(!homes.length||!foes.length)return null;
 const near=(h:Building)=>g.state.units.filter(u=>u.team===team&&free(g,u)&&dist(u,h)<=75&&dist(u,hall)>R.far&&homes.every(o=>dist(o,u)>=dist(h,u)-.1)),aid=homes.map(h=>({h,l:near(h)})).sort((a,b)=>sum(b.l)*(1-dist(b.h,hall)/2500)-sum(a.l)*(1-dist(a.h,hall)/2500))[0];
 const men=[...aid.l].sort((a,b)=>strength(b)-strength(a)||a.id-b.id).slice(0,Math.floor(aid.l.length*R.share));if(men.length<R.least||!g.workBoard.connected(g,men[0].x,men[0].z,foes[0].x,foes[0].z))return null;
 const garrison=g.state.units.filter(u=>u.team===hall.team&&fighter(u)&&!isLeaving(u)&&dist(u,hall)<=60);if(sum(men)+sum(garrison)<R.chance*sum(foes))return null;
 const h=aid.h,to=heartOfHost(foes),d=dist(to,h)||1,x=h.x+(to.x-h.x)/d*26,z=h.z+(to.z-h.z)/d*26,p=g.nearestWalk(men[0],x,z)??h;
 const r:Relief={id:g.id(),team,against:c.id,hallId:hall.id,ids:men.map(u=>u.id),first:men.length,stage:'gather',at:g.state.time,leg:0,x:p.x,z:p.z};for(const u of men){g.interruptMission(u);u.host=r.id;u.jobLock=true;}
 (st(g).reliefs??=[]).push(r);if(!g.isFoe(team,c.team)){declareSocietyHostility(g,team,c.team);if(team===0||c.team===0)g.makeHostile(team||c.team);}openAccount(g,team,c.team);
 if(team===0||hall.team===0||c.team===0||g.visibleAt(hall.x,hall.z))g.banner(team===hall.team?`${men.length} fighters set out to relieve ${team===0?'our town':`a town of ${g.tribe(team).name}`}.`:`${g.tribe(team).name} sends ${men.length} fighters to relieve ${hall.team===0?'us':g.tribe(hall.team).name}.`,8);
 return r;
}
function disband(g:Game,r:Relief){const l=st(g).reliefs!;st(g).reliefs=l.filter(x=>x!==r);const men=g.state.units.filter(u=>u.host===r.id);for(const u of men)leaveHost(u);withdrawFighters(g,men.filter(u=>u.hp>0&&!isLeaving(u)&&!u.prisoner),'order');let m=rested.get(g);if(!m)rested.set(g,m=new Map());m.set(r.team+':'+r.hallId,g.state.time);}
function lead(g:Game,r:Relief){
 const now=g.state.time,ids=new Set(r.ids),men=g.state.units.filter(u=>ids.has(u.id)&&u.host===r.id&&u.hp>u.maxHp*.2&&!isLeaving(u)&&!u.prisoner),c=g.state.rivalInvasion?.campaigns.find(c=>c.id===r.against&&(c.phase==='siege'||c.phase==='marching'));
 if(!c||men.length<Math.max(2,r.first*R.broken)){disband(g,r);return;}const foes=ofHost(g,c).filter(u=>!isLeaving(u));if(!foes.length){disband(g,r);return;}
 const heart=heartOfHost(men),them=heartOfHost(foes),up=(p:{x:number;z:number})=>men.filter(u=>dist(u,p)<=R.together).length/men.length,since=now-r.at;
 if(r.stage!=='fight'&&dist(heart,them)<=R.strike){r.stage='fight';r.at=now;orderAssault(g,men,them);return;}
 if(r.stage==='gather'){sendAll(g,men,r,'move','Gathering to relieve the town',them);if(up(r)>=.8||since>R.gather&&up(r)>=.4||since>R.gather*2){r.stage='march';r.at=now;r.leg=0;}return;}
 if(r.stage==='march'){
  // besiegers who are over the wall stand behind it: then the way leads to the wall, where the help comes from
  const hall=g.state.buildings.find(b=>b.id===r.hallId&&b.hp>0),open=g.workBoard.connected(g,r.x,r.z,them.x,them.z),out=open?undefined:foes.filter(u=>g.workBoard.connected(g,r.x,r.z,u.x,u.z)),goal=open?them:out!.length>=3?heartOfHost(out!):hall?haltPlace(g,hall,r):them;
  const pts=stagesOf(g,r.id,r,goal),leg=Math.min(r.leg,pts.length-1),p=pts[leg];if(up(p)>=.7||since>R.wait&&up(p)>=.35||since>R.wait*3){r.leg=Math.min(pts.length-1,leg+1);r.at=now;}sendAll(g,men,pts[r.leg]??p,'attackmove','Marching to relieve the town',pts[r.leg+1]??(dist(goal,them)>4?them:hall??them));return;
 }
 if(Math.floor(now)%4===0){const idle=men.filter(u=>!(u.order==='attack'&&u.target&&u.target.hp>0)&&u.order!=='attackmove');if(idle.length)orderAssault(g,idle,them);}
}
registerTickHook('war:relief',g=>{
 const now=g.state.time,w=Math.floor(now),was=looked.get(g);if(was===w)return;looked.set(g,w);for(const r of [...(st(g).reliefs??[])])lead(g,r);if(w%R.look!==0)return;
 for(const c of g.state.rivalInvasion?.campaigns??[]){if(c.phase!=='siege')continue;const hall=g.state.buildings.find(b=>b.id===c.hallId&&b.hp>0&&b.team===c.target);if(!hall)continue;
  for(const t of [c.target,...alliesOf(g,c.target)]){if((st(g).reliefs?.length??0)>=R.most)return;if(t===c.team||!(t===0?governsItself(g.state,0):commandsInField(g.state,t))||st(g).reliefs?.some(r=>r.team===t&&r.hallId===hall.id)||now-(rested.get(g)?.get(t+':'+hall.id)??-1e9)<R.again)continue;musterRelief(g,t,c,hall);}
 }
});
registerStateSanitizer('war:relief',s=>{const x=s as S,n=s.tribes?.length??0,f=(v:unknown)=>typeof v==='number'&&Number.isFinite(v);if(x.reliefs===undefined)return;
 x.reliefs=Array.isArray(x.reliefs)?x.reliefs.filter(r=>!!r&&f(r.id)&&Number.isInteger(r.team)&&r.team>=0&&r.team<n&&f(r.against)&&f(r.hallId)&&Array.isArray(r.ids)&&r.ids.length<=96&&r.ids.every(f)&&f(r.first)&&['gather','march','fight'].includes(r.stage)&&f(r.at)&&f(r.leg)&&f(r.x)&&f(r.z)).slice(0,R.most):[];});
