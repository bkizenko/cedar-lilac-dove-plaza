/** CRIME AND THE LAW. Hunger, crowds, a wide gap between people, bitterness and opium make thieves and killers of a few; watchmen, a moot hall and full stomachs prevent most of it. What happens to those who are caught is
 *  the people's own choice: they pay the wronged back, they are punished in the body, or they are shut in. Each has its price. The same for the player and every other people.
 *  Sources: docs/research/crime-and-money.md. */
import type {Game} from '../../sim';
import type {Unit} from '../../types';
import {registerStateSanitizer,registerTickHook} from '../../extensions';
import {yearSecondsOf} from '../../calendarPacing';
import {isDependent,reserveSeconds} from '../../settlement';
import {rulerOf,unrestOf} from '../../rulersRuntime';
import {markFatal} from '../../losses';
import {igniteBuilding} from '../../forces/fire';
import {ensureWays,waysOf,type JusticeRecord} from '../shared/state';
import {capital,draw,has,isSoldier,onItsOwn,people,registerEraPart,tell} from '../shared/core';
import {habitOf} from './tastes';
export type Law=JusticeRecord['law'];
export const CRIME={/** crimes a year for each hundred people who live quietly */base:1.2,least:14,most:30,/** what each cause adds, at its worst */hunger:5,crowd:1.6,bitter:3,gap:1.2,opium:2,/** share caught with no watch, and with a good one */caught:[.3,.85],/** one watchman for so many people is a good watch */watch:14,
 /** how much each law frightens */fear:{pay:.1,body:.42,prison:.3} as Readonly<Record<Law,number>>,/** years inside */years:{theft:1,fire:3,killing:6},cells:8,/** walks out reformed, by late ages */reform:7,loss:.06,take:14,mercy:45} as const;
const C=CRIME,free=(u:Unit)=>u.hp>0&&u.type==='worker'&&!u.prisoner&&!u.boat&&!u.trade&&!u.expedition&&!u.enslavedFrom;
export const justice=(g:Game,team:number)=>waysOf(g,team)?.justice;
export const lawOf=(g:Game,team:number):Law=>justice(g,team)?.law??'pay';
const jail=(g:Game,team:number)=>g.state.buildings.find(b=>b.team===team&&b.type==='prison'&&b.hp>0&&g.finished(b));
export const heldIn=(g:Game,team:number)=>justice(g,team)?.held??[];
/** 0..1: how well the streets are kept. */
export function watch(g:Game,team:number){const n=g.state.units.filter(u=>u.team===team&&isSoldier(u)).length;return Math.min(1,n*C.watch/Math.max(1,g.popNow(team)))*.75+(has(g,team,'mootHall')?.25:0);}
/** Crimes a year for this people as it lives now, and the chief cause. */
export function crimeRate(g:Game,team:number):{year:number;why:string}{
 const n=g.popNow(team);if(n<C.least)return{year:0,why:''};const food=reserveSeconds(g,team),causes:[number,string][]=[[C.hunger*Math.max(0,1-food/240),'hunger'],[C.crowd*Math.min(1,Math.max(0,n-30)/150),'crowded streets'],[C.bitter*Math.max(0,((unrestOf(g,team)?.value??0)-30)/70),'bitterness'],[C.gap*Math.min(1,g.tribe(team).age/6)*Math.min(1,n/80),'a few who have much and many who have little'],[C.opium*habitOf(g,team,'opium'),'opium']];
 const worst=causes.reduce((a,b)=>b[0]>a[0]?b:a),k=C.base*.3+causes.reduce((s,c)=>s+c[0],0);return{year:Math.min(C.most,n/100*k*C.base*(1-.6*watch(g,team))*(1-C.fear[lawOf(g,team)])*(has(g,team,'prison')&&lawOf(g,team)==='prison'?.85:1)),why:worst[0]>.25?worst[1]:'greed'};
}
type Deed='theft'|'fire'|'killing';
/** One deed by one real person against another, and what comes of it. */
export function commit(g:Game,team:number,deed:Deed,by:Unit,roll:(n:number)=>number):{caught:boolean}{
 const t=g.tribe(team),J=ensureWays(g,team).justice??=fresh(),who=by.name||'Somebody';J.crimes=Math.min(9999,J.crimes+1);J.recent=Math.min(99,J.recent+1);let text='';
 if(deed==='theft'){const items=(t.items??{}) as Record<string,number>,good=['gold','silver','coins','cloth','tea','spices'].find(k=>(items[k]??0)>=2);if(good){items[good]-=Math.min(3,Math.floor(items[good]));text=`stole ${good}`;}else if(t.wood>=20){t.wood-=Math.min(C.take,t.wood);text='stole timber';}else text='stole a neighbour’s tools';}
 else if(deed==='fire'){const b=g.state.buildings.filter(b=>b.team===team&&b.hp>0&&g.finished(b)&&['hut','house','warehouse','workshop'].includes(b.type))[Math.floor(roll(5)*7)];if(b&&igniteBuilding(g,b,'raid'))text='set fire to a house';else{t.wood=Math.max(0,t.wood-C.take);text='burned a woodpile';}}
 else{const prey=people(g,team).filter(u=>u!==by&&u.type==='worker'&&!isDependent(g,u)&&!u.boat).sort((a,b)=>Math.hypot(a.x-by.x,a.z-by.z)-Math.hypot(b.x-by.x,b.z-by.z))[0];if(!prey)return{caught:false};prey.hp=0;markFatal(prey,'combat');text=`killed ${prey.name||'a neighbour'}`;}
 const w=watch(g,team),caught=roll(6)<C.caught[0]+(C.caught[1]-C.caught[0])*w;
 if(!caught){tell(g,team,`Somebody ${text}. Nobody knows who`,by);if(team===0&&deed!=='theft')g.banner(`Somebody ${text}. Nobody knows who`,5);return{caught};}
 J.caught=Math.min(9999,J.caught+1);const law=lawOf(g,team),b=jail(g,team);let end='and must pay it back';
 if(law==='body'&&deed!=='theft'){by.hp=0;markFatal(by,'other');end='and was put to death';}
 else if(law==='body'){by.hp=Math.max(1,by.hp*.5);end='and was flogged';}
 else if(law==='prison'&&b&&J.held.length<C.cells*(1+Math.floor(g.popNow(team)/150))){g.interruptMission(by);J.held.push({id:by.id,until:g.state.time+C.years[deed]*yearSecondsOf(g.state),deed});end='and is in prison';}
 else if(deed==='killing'){J.feud=Math.min(20,(J.feud??0)+6);end='and pays blood money. The dead one’s kin will not forget';}
 tell(g,team,`${who} ${text}, ${end}`,by);if(team===0&&deed!=='theft')g.banner(`${who} ${text}, ${end}`,6);return{caught};
}
const fresh=():JusticeRecord=>({law:'pay',crimes:0,caught:0,recent:0,held:[]});
registerEraPart({id:'justice',
 review(g,team,years){
  if(g.state.worldOptions?.flowFieldVersion!==1&&!justice(g,team)||g.state.away)return;const n=g.popNow(team);if(n<C.least)return;const J=ensureWays(g,team).justice??=fresh(),now=Math.floor(g.state.time),s=g.state.seed|0;
  J.recent=Math.max(0,J.recent-J.recent*years*.9);if(J.feud)J.feud=Math.max(0,J.feud-years*4);
  if(onItsOwn(g,team)&&!J.chosen){const mercy=rulerOf(g,team)?.ruler?.traits.mercy??50,age=g.tribe(team).age;J.law=has(g,team,'prison')&&(age>=6||mercy>=C.mercy)?'prison':age>=2&&mercy<C.mercy?'body':'pay';}
  const rate=crimeRate(g,team).year*years;if(draw(s,team,now,71)>=1-Math.exp(-rate))return;const l=people(g,team).filter(u=>free(u)&&!isDependent(g,u)&&!J.held.some(h=>h.id===u.id));if(l.length<6)return;
  const by=l[Math.floor(draw(s,team,now,72)*l.length)],k=draw(s,team,now,73),angry=(unrestOf(g,team)?.value??0)/100;commit(g,team,k<.05+angry*.05?'killing':k<.1+angry*.14&&g.state.fires?'fire':'theft',by,i=>draw(s,team,now,73+i,by.id));
 },
 mood(g,team){const J=justice(g,team);if(!J)return null;const per=J.recent/Math.max(20,g.popNow(team))*100,law=J.law,afraid=-Math.min(8,Math.round(per*1.4)),feud=-Math.round(Math.min(8,J.feud??0)/2),rule=law==='body'?-(g.tribe(team).age>=5?5:1):law==='prison'&&jail(g,team)?1:0,calm=afraid+feud+rule;
  return calm?{calm,why:(J.feud??0)>=4?'Families take revenge for their dead':afraid<rule?'People are afraid of thieves':law==='body'?'Floggings and hangings in the square':calm>0?'The law is fair':'People are afraid of thieves'}:null;},
 card(g,b){
  if(b.type!=='prison'&&b.type!=='townhall')return null;const J=justice(g,b.team);if(!J)return null;const r=crimeRate(g,b.team),j=jail(g,b.team);
  const lines=[`About ${r.year<1?'one crime in '+(r.year>.05?Math.round(1/r.year):20)+' years':Math.round(r.year)+' crimes a year'}, mostly from ${r.why||'greed'}.`,`${J.crimes} so far, ${J.caught} caught. ${watch(g,b.team)<.35?'Too few watchmen.':'The streets are watched.'}`,...(J.held.length?[`In prison: ${J.held.map(h=>g.state.units.find(u=>u.id===h.id)?.name).filter(Boolean).slice(0,6).join(', ')}.`]:[])];
  return{title:'Law',lines,choices:[{id:'justice:pay',label:'They pay it back',on:J.law==='pay'},{id:'justice:body',label:'Flog and hang',on:J.law==='body'},{id:'justice:prison',label:'Prison',on:J.law==='prison',issue:j?null:'Build a prison first'}]};
 },
 choose(g,team,_b,k){if(k!=='pay'&&k!=='body'&&k!=='prison')return null;const J=ensureWays(g,team).justice??=fresh();J.law=k;J.chosen=true;if(k!=='prison')letOut(g,team,()=>true);return k==='pay'?'Thieves pay back what they took. Killers pay blood money, and kin may still take revenge.':k==='body'?'Thieves are flogged and killers hanged. Fewer dare, and fewer love you.':'Thieves and killers are shut in, fed and guarded.';}
});
function letOut(g:Game,team:number,who:(h:JusticeRecord['held'][number])=>boolean){const J=justice(g,team);if(!J)return;for(const h of J.held.filter(who)){const u=g.state.units.find(u=>u.id===h.id);if(u&&u.team===team&&u.hp>0){u.jobLock=false;u.order='idle';u.workReason='Free again';}}J.held=J.held.filter(h=>!who(h));}
/** Those inside stay inside: no work, no orders. When the prison falls they are gone. */
export function tickPrisons(g:Game){
 for(const t of g.state.tribes){const J=waysOf(g,t.id)?.justice;if(!J?.held.length)continue;const b=jail(g,t.id);if(!b||!t.alive){letOut(g,t.id,()=>true);continue;}
  letOut(g,t.id,h=>h.until<=g.state.time||!g.state.units.some(u=>u.id===h.id&&u.hp>0&&u.team===t.id&&!u.prisoner));
  J.held.forEach((h,i)=>{const u=g.state.units.find(u=>u.id===h.id);if(!u)return;const a=i*.9,x=b.x+Math.cos(a)*(b.w/2+1.4),z=b.z+Math.sin(a)*(b.d/2+1.4),d=Math.hypot(u.x-x,u.z-z);u.jobLock=true;u.target=null;u.node=null;u.militia=false;u.selected=false;u.workReason='In prison';
   if(d>3.5){if(u.order!=='move'||Math.hypot(u.tx-x,u.tz-z)>3){const p=g.nearestWalk(u,x,z)??{x,z};u.order='move';u.tx=p.x;u.tz=p.z;u.stationOnArrival=true;g.invalidateRoute(u);}}else if(u.order!=='hold')u.order='hold';});
 }
}
registerTickHook('justice:prisons',tickPrisons);
registerStateSanitizer('justice:held',s=>{for(const w of Object.values((s as {ways?:{teams?:Record<string,{justice?:JusticeRecord}>}}).ways?.teams??{}))if(w?.justice)w.justice.held=w.justice.held.filter(h=>s.units.some(u=>u.id===h.id));});
export const wantsPrison=(g:Game,team:number)=>g.popNow(team)>=30&&crimeRate(g,team).year>=1.2&&(justice(g,team)?.law!=='body'||g.tribe(team).age>=6);
export const inPrison=(g:Game,u:Unit)=>heldIn(g,u.team).some(h=>h.id===u.id);
