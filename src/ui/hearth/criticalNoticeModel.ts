import type {Alert,AlertKind} from './glanceModel';
const ORDER:readonly AlertKind[]=['raiders','starving','thirsty','freezing','exposed'];
export const CRITICAL_NOTICE_COOLDOWN_MS=45000;
export type CriticalNoticeState={active:AlertKind[];queue:AlertKind[];dismissed:Partial<Record<AlertKind,number>>};
const kinds=(alerts:readonly Alert[])=>ORDER.filter(k=>alerts.some(a=>a.kind===k&&a.severity==='critical'));
/** Already-visible incidents in a restored game belong in the normal alert
 * rail, not a sequence of full-screen announcements on every safe reload. */
export const initialCriticalNotice=(alerts:readonly Alert[]):CriticalNoticeState=>({active:kinds(alerts),queue:[],dismissed:{}});
export function advanceCriticalNotice(s:CriticalNoticeState,alerts:readonly Alert[],now:number):CriticalNoticeState{
 const active=kinds(alerts),queue=ORDER.filter(k=>active.includes(k)&&(s.queue.includes(k)||!s.active.includes(k)&&now>=(s.dismissed[k]??-Infinity)+CRITICAL_NOTICE_COOLDOWN_MS));
 return active.join(',')===s.active.join(',')&&queue.join(',')===s.queue.join(',')?s:{...s,active,queue};
}
export const dismissCriticalNotice=(s:CriticalNoticeState,kind:AlertKind,now:number):CriticalNoticeState=>({...s,queue:s.queue.filter(k=>k!==kind),dismissed:{...s.dismissed,[kind]:now}});

/** Only use the sighting already disclosed by the alert. Never inspect enemy state. */
export function raidSighting(count:number,point:{x:number;z:number}|undefined,halls:readonly {id:number;x:number;z:number}[],names:ReadonlyMap<number,string>){
 const group=count===1?'1 raider':count+' raiders';
 if(!point)return group;
 let best=Infinity,place='',id=Infinity;
 for(const hall of halls){
  const d=Math.hypot(point.x-hall.x,point.z-hall.z),name=names.get(hall.id);
  if(!name||!(d<best||d===best&&hall.id<id))continue;
  best=d;place=name;id=hall.id;
 }
 return place?group+' · '+Math.round(best)+' m from '+place:group;
}

/** The rail still shows every warning. Only widespread danger interrupts manual play. */
export function crisisAlerts(alerts:readonly Alert[],population:number,automatic:boolean){
 if(automatic||population<1)return [];
 return alerts.filter(a=>a.severity==='critical'&&(a.kind==='raiders'
   ? a.count>=Math.max(12,Math.ceil(population/3))
   : ['starving','thirsty','freezing'].includes(a.kind)&&a.count>=Math.ceil(population/2)));
}
