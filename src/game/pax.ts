/** Order and disorder. While everybody is small and nobody rules, the land is wild: more robber bands, quicker quarrels. When one power grows far stronger than all the others, its peace lies over the land:
 * bands thin out, and the small think twice before they fight each other. The peace is only as good as the power: let it crumble and the wild times come back. The same for every people. */
import type {Game} from './sim';
import type {Unit} from './types';
import {combatLevel} from './warfare';
import {dominations} from './domination';
import {yearSecondsOf} from './calendarPacing';
import {registerTickHook} from './extensions';
import {registerInvasionModifier} from './invasionModifiers';
export const PAX={every:12,/** share of all armed strength at which the peace begins, and at which it is whole */from:.4,whole:.7,/** and so many times the next strongest */over:1.7,/** peoples needed before anybody can keep the peace among them */least:3,
 /** what it takes off the wish to attack somebody else, and what the wild times add */quiet:.7,wild:.18,/** bands: a wild land breeds more, a quiet one fewer */wildBands:1.6,quietBands:.3,/** a people smaller or weaker than this keeps nobody's peace; and a peace takes so many years to settle or to fade */people:18,strong:14,years:.6,/** a new peace is announced from here, and mourned below that */told:.35,gone:.1} as const;
const R=PAX;
export type Pax={at:number;/** who keeps it */holder:number|null;/** 0 to 1 */depth:number;/** 0 to 1: how young and ungoverned the land is */wild:number};
const paxes=new WeakMap<Game,Pax&{said:number|null}>();
const strength=(u:Unit,age:number)=>(1+.25*combatLevel(u))*(1+.35*age);
function measure(g:Game):Pax{
 const s=new Map<number,number>(),over=new Map<number,number>(),alive=g.state.tribes.filter(t=>t.alive&&t.id!==3);
 for(const d of dominations(g))if(d.phase==='active')over.set(d.subject,d.overlord);
 const top=(t:number)=>{let k=t;for(let i=0;i<6&&over.has(k);i++)k=over.get(k)!;return k;};
 for(const u of g.state.units)if(u.hp>0&&!u.prisoner&&u.team!==3&&(u.militia||!['worker','leader'].includes(u.type))){const k=top(u.team);s.set(k,(s.get(k)??0)+strength(u,g.tribe(u.team)?.age??0));}
 for(const t of alive){const k=top(t.id);s.set(k,(s.get(k)??0)+g.popNow(t.id)*.12*(1+.35*t.age));}
 const l=[...s].sort((a,b)=>b[1]-a[1]),all=l.reduce((n,[,v])=>n+v,0),share=all>0?(l[0]?.[1]??0)/all:0;
 const depth=alive.length>=R.least&&g.popNow(l[0]?.[0]??0)>=R.people&&(l[0]?.[1]??0)>=R.strong&&l.length>1&&l[0][1]>=l[1][1]*R.over?Math.max(0,Math.min(1,(share-R.from)/(R.whole-R.from))):0;
 const old=alive.reduce((n,t)=>n+t.age,0)/Math.max(1,alive.length);
 return{at:g.state.time,holder:depth>0?l[0][0]:null,depth,wild:Math.max(0,1-old/2.5)*(1-depth)};
}
export function paxOf(g:Game):Pax{let p=paxes.get(g);if(!p||g.state.time<p.at||g.state.time-p.at>=R.every){const now=measure(g);if(p&&g.state.time>=p.at){const k=Math.min(1,(g.state.time-p.at)/(yearSecondsOf(g.state)*R.years)),same=now.holder===p.holder||now.holder===null,was=same?p.depth:0;if(now.holder===null&&p.depth>0)now.holder=p.holder;now.depth=was+Math.max(-k,Math.min(k,now.depth-was));if(now.depth<=0)now.holder=null;}else now.depth*=.5;p={...now,said:p&&g.state.time>=p.at?p.said:null};paxes.set(g,p);}return p;}
/** How many bands this land breeds, beside an ordinary one. */
export const unrest=(g:Game)=>{const p=paxOf(g);return (1+(R.wildBands-1)*p.wild)*(1-(1-R.quietBands)*p.depth);};
registerInvasionModifier((g,from,to)=>{const p=paxOf(g);return p.holder!==null&&from!==p.holder?-R.quiet*p.depth*(to===p.holder?.5:1):R.wild*p.wild;});
registerTickHook('pax',g=>{
 if(g.fieldOnly)return;const p=paxOf(g) as Pax&{said:number|null};
 if(p.said===null&&p.holder!==null&&p.depth>=R.told){p.said=p.holder;g.banner(p.holder===0?'Our peace lies over the land. The robbers go elsewhere':`The peace of ${g.tribe(p.holder).name}: roads are safer while they are strong`,7);}
 else if(p.said!==null&&(p.holder!==p.said||p.depth<R.gone)){g.banner(p.said===0?'Our peace is broken. Wild times are back':`The peace of ${g.tribe(p.said)?.name??'the great power'} is over. Wild times are back`,7);p.said=null;}
});
