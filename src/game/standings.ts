/** Standings: every society the player knows, ranked on things that can be measured (people, stores, land held, techniques, wonders), so
 * "foremost people in the world" (principle 6) is visible. Read-only; one rule for every society (player, rival tribes, civs, breakaway
 * halls). A society is listed once the player has met it or seen its buildings; numbers for others are rounded ("about"), and societies
 * not yet met are only counted. Rivals' aims are what the player's people could tell from buildings they have seen (mind/runtime apparentAim). */
import type {Game} from './sim';
import {informationOwner} from './informationCustody';
import {influenceRadius} from './territory';
import {apparentAim} from './mind/runtime';
import {AGE_NAMES} from './ladder/industry';
export const STANDING_MEASURES=['people','stores','land','techniques','wonders'] as const;
export type StandingMeasure=typeof STANDING_MEASURES[number];
export const MEASURE_LABEL:Record<StandingMeasure,string>={people:'People',stores:'Stores',land:'Land held',techniques:'Techniques',wonders:'Wonders'};
export type StandingRow={team:number;name:string;kind:string;age:string;you:boolean;/** 1-based overall rank */rank:number;/** share of the best on each measure, averaged: 0..1 */score:number;
 values:Record<StandingMeasure,number>;/** measures on which this society is first among those listed */leads:StandingMeasure[];aim?:string;deeds:number};
export type StandingsModel={enabled:boolean;rows:StandingRow[];unmet:number;/** one plain sentence on where the player stands */line:string;widestGap?:{measure:StandingMeasure;leader:string}};
const CELL=8,KIND:Record<string,string>={native:'People',breakaway:'Breakaway hall',successor:'Successor people',outland:'Newcomers'};
const approx=(n:number)=>n<10?Math.round(n):Math.round(n/5)*5;
function land(g:Game,team:number):number{
 const cells=new Set<number>();
 for(const b of g.state.buildings){if(b.team!==team||b.hp<=0||!g.finished(b))continue;
  const r=influenceRadius(b.type),x0=Math.floor((b.x-r)/CELL),x1=Math.floor((b.x+r)/CELL),z0=Math.floor((b.z-r)/CELL),z1=Math.floor((b.z+r)/CELL);
  for(let x=x0;x<=x1;x++)for(let z=z0;z<=z1;z++){const dx=(x+.5)*CELL-b.x,dz=(z+.5)*CELL-b.z;if(dx*dx+dz*dz<=r*r)cells.add(x*100003+z);}}
 return Math.round(cells.size*CELL*CELL/10000*10)/10; // hectares
}
function measures(g:Game,team:number):Record<StandingMeasure,number>{
 const t=g.tribe(team);let stores=(t.food||0)+(t.wood||0)+(t.stone||0)+(t.copper||0)+(t.iron||0);
 for(const v of Object.values(t.items??{}))stores+=typeof v==='number'&&v>0?v:0;
 let techniques=0;for(const p of Object.values(t.productionPractice??{}))if(p&&p.batches>0&&p.usefulOutputs>0)techniques++;
 const wonders=(g.state.wonders??[]).filter(r=>r.team===team&&r.fallen===undefined&&!r.project).length;
 return{people:g.popNow(team),stores:Math.round(stores),land:land(g,team),techniques,wonders};
}
const seenBy0=(g:Game,team:number)=>!!g.state.contacts?.includes(team)||(g.state.structureReports||[]).some(p=>p.active&&p.site.team===team&&p.site.hp>0&&informationOwner(p,p.observer)===0);
export function standingsModel(g:Game):StandingsModel{
 const alive=(g.state.tribes||[]).filter(t=>t&&t.id!==3&&t.alive!==false);
 const listed=alive.filter(t=>t.id===0||seenBy0(g,t.id)),unmet=alive.length-listed.length;
 if(!listed.some(t=>t.id===0))return{enabled:false,rows:[],unmet:0,line:''};
 const raw=listed.map(t=>({t,v:measures(g,t.id)}));
 const best=Object.fromEntries(STANDING_MEASURES.map(m=>[m,Math.max(0,...raw.map(r=>r.v[m]))])) as Record<StandingMeasure,number>;
 const scored=raw.map(r=>({...r,score:STANDING_MEASURES.reduce((n,m)=>n+(best[m]>0?r.v[m]/best[m]:0),0)/STANDING_MEASURES.length}));
 scored.sort((a,b)=>b.score-a.score||a.t.id-b.t.id);
 const rows:StandingRow[]=scored.map((r,i)=>{
  const id=r.t.id,you=id===0,rec=g.state.civs?.records.find(c=>c.team===id);
  const values=you?r.v:Object.fromEntries(STANDING_MEASURES.map(m=>[m,m==='land'?Math.round(r.v.land):approx(r.v[m])])) as Record<StandingMeasure,number>;
  const leads=STANDING_MEASURES.filter(m=>best[m]>0&&r.v[m]>=best[m]);
  const aim=you?undefined:apparentAim(g,0,id)?.aim;
  const deeds=Object.keys(g.state.achievements?.teams[String(id)]??{}).filter(k=>k!=='LAST_OF_ITS_KIND').length;
  return{team:id,name:r.t.name,kind:you?'Your people':rec?KIND[rec.origin]??'People':'People',age:AGE_NAMES[Math.max(0,Math.min(AGE_NAMES.length-1,Math.floor(r.t.age||0)))],you,rank:i+1,score:Math.round(r.score*100)/100,values,leads,...(aim?{aim}:{}),deeds};
 });
 const me=rows.find(r=>r.you)!,n=rows.length;
 let widest:StandingsModel['widestGap'];let gap=0;
 for(const m of STANDING_MEASURES){const top=raw.reduce((a,b)=>b.v[m]>a.v[m]?b:a);if(top.t.id===0||best[m]<=0)continue;const d=(best[m]-raw.find(r=>r.t.id===0)!.v[m])/best[m];if(d>gap){gap=d;widest={measure:m,leader:top.t.name};}}
 const ord=(k:number)=>k===1?'first':k===2?'second':k===3?'third':`${k}th`;
 const line=n===1?'No other people is known yet. Meet your neighbours to see where you stand.':me.rank===1?`Your people are foremost of the ${n} known, leading on ${me.leads.length?me.leads.map(m=>MEASURE_LABEL[m].toLowerCase()).join(', '):'no single measure'}.`:`Your people stand ${ord(me.rank)} of ${n} known${widest?`; furthest behind on ${MEASURE_LABEL[widest.measure].toLowerCase()} (${widest.leader} leads)`:''}.`;
 return{enabled:true,rows,unmet,line,...(widest?{widestGap:widest}:{})};
}
