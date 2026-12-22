import type {GameState,Unit} from './types';
const labels={thirst:'Thirst',cold:'Cold',hunger:'Starvation',combat:'Combat',unrest:'Civil clashes',age:'Old age',illness:'Illness',other:'Unconfirmed'};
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
