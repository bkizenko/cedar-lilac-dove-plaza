import {yearSecondsOf} from './calendarPacing';
import type {GameState,Unit} from './types';
export const lossLabels={thirst:'Thirst',cold:'Cold',hunger:'Starvation',combat:'Combat',unrest:'Civil clashes',age:'Old age',wildlife:'Wild animals',illness:'Illness',other:'Unconfirmed'};
const labels=lossLabels;
export type FatalCause=keyof typeof labels;
export type VillageLoss={at:number;cause:FatalCause;count:number};
const fatal=new WeakMap<Unit,FatalCause>();
export function markFatal(u:Unit,cause:FatalCause){
 if(u.team===0&&u.hp<=0&&!fatal.has(u))fatal.set(u,cause);
}
export function recordLoss(s:GameState,u:Unit){
 const cause=fatal.get(u)??'other',rows=s.villageLosses??=[];
 const previous=rows.find(r=>r.cause===cause&&r.at===s.time);
 if(previous)previous.count++;
 else rows.push({cause,count:1,at:s.time});
 if(rows.length>128)rows.splice(0,rows.length-128);
 return cause;
}
export function collapseSummary(s:GameState){
 const recent=(s.villageLosses??[]).filter(r=>r.at>=s.time-300&&r.at<=s.time);
 if(!recent.length)return 'No residents remain. No deaths were recorded in the last five game minutes.';
 const totals=new Map<FatalCause,number>();
 for(const r of recent)totals.set(r.cause,(totals.get(r.cause)??0)+r.count);
 const counts=[...totals].sort((a,b)=>b[1]-a[1]).map(([cause,n])=>labels[cause]+' '+n).join(' · ');
 const advice=totals.has('thirst')?' A nearby stream only supplies drinking water once carriers deliver it. Use Water → Collect water.':'';
 return 'No residents remain. Recent deaths — '+counts+'.'+advice;
}
export function validLosses(v:unknown){
 return v===undefined||Array.isArray(v)&&v.length<=128&&v.every(r=>r&&Number.isFinite(r.at)&&r.at>=0&&Number.isSafeInteger(r.count)&&r.count>0&&typeof r.cause==='string'&&Object.hasOwn(labels,r.cause));
}

/** Realm-wide fatalities only. Births, departures and transfers are not deaths.
 * Keep the period rolling across the New Year so winter losses remain visible. */
export function populationLossTip(s:Pick<GameState,'time'|'yearLength'|'villageLosses'>){
 const year=yearSecondsOf(s),rows=s.villageLosses;
 if(!rows?.length)return '';
 const counts=new Map<FatalCause,number>();
 for(const r of rows)if(r.at>s.time-year&&r.at<=s.time)counts.set(r.cause,(counts.get(r.cause)??0)+r.count);
 if(!counts.size)return '';
 const limited=rows.length>=128&&rows[0].at>s.time-year;
 const breakdown=[...counts].sort((a,b)=>b[1]-a[1]).map(([cause,n])=>labels[cause]+' '+n).join(' · ');
 return ' Realm deaths over the past year'+(limited?' (recent records only)':'')+' — '+breakdown+'.';
}
