import type {ReactNode} from 'react';
import {Scroll,Landmark,ChevronRight,X,Check,Users,Wheat,TreePine,Mountain,Flag,TriangleAlert,Handshake,Compass,Scale,Flame,GraduationCap,Hammer,Heart} from 'lucide-react';
import type {CivicModel,CivicLine} from '@/game/societyCivicRuntime';
import {NEGOTIATION,NEGOTIATION_WARNING,INSTITUTION_RULES,type InstitutionKind} from '@/game/societyCivic';
import {GameTooltip} from '../GameTooltip';
import {cx} from './parts';

/** Terse civic read-out: one fact per chip, the reason on hover. Open proposals to our own society carry Accept/Decline (answer-proposal command). */
const pct=(v:number)=>Math.round(v*100);
export const nice=(s:string)=>{const t=s.replace(/([a-z])([A-Z])/g,'$1 $2').replace(/[-_]/g,' ').toLowerCase();return t.charAt(0).toUpperCase()+t.slice(1);};
const first=(s:string)=>s.charAt(0).toUpperCase()+s.slice(1);
const STAGE_LABEL:Record<string,string>={quiet:'Quiet',murmurs:'Murmurs',demands:'Demands',talks:'Talks',rupture:'Rupture'};
const INST_ICON:Record<string,(p:any)=>ReactNode>={council:p=><Scale {...p}/>,ritual:p=><Flame {...p}/>,learning:p=><GraduationCap {...p}/>,administration:p=><Hammer {...p}/>};
const CHAIN_LABEL:Record<string,string>={surplus:'Food to spare',access:'More neighbours',exposure:'Known to others',decisions:'Neighbours act'};
const CHAIN_TIP:Record<string,string>={surplus:'Enough food put by to send people out',access:'More homes, neighbours or trade routes',exposure:'Others have seen where you trade',decisions:'Neighbours make plans of their own'};
const TRAITS:Record<string,string>={kinship:'Kin',craft:'Craft',faith:'Faith',hospitality:'Welcome',martial:'Martial'};
const WARD:Record<string,string>={open:'Open',accepted:'Accepted',declined:'Declined',kept:'Kept',broken:'Broken'};
const upkeep=(kind:string,level:number)=>{const y=INSTITUTION_RULES[kind as InstitutionKind]?.yearly;return y?{food:y.food*level,wood:y.wood*level,stone:y.stone*level}:{food:0,wood:0,stone:0};};

function Chip({icon,children,tip,tone,sub}:{icon?:ReactNode;children:ReactNode;tip?:string;tone?:'bad'|'good'|'warn';sub?:boolean}){
 const el=<span className={cx('hw-chip',tone&&'t-'+tone,sub&&'hw-chip-soft')} tabIndex={tip?0:undefined}>{icon}{children}</span>;
 return tip?<GameTooltip title={tip}>{el}</GameTooltip>:el;
}
function Row({label,icon,children}:{label:string;icon:ReactNode;children:ReactNode}){return <div className="hw-chips"><span className="hw-row-label">{icon}{label}</span>{children}</div>;}

function Politics({line}:{line:CivicLine}){
 const p=line.politics,i=NEGOTIATION.indexOf(p.stage);
 return <Row label="Rule" icon={<Landmark size={18}/>}>
  <Chip tip={`Government: ${nice(p.level)}`} icon={<Landmark size={16}/>}>{nice(p.level)}</Chip>
  <span className="hw-steps" role="list" aria-label="Negotiation steps">{NEGOTIATION.map((s,k)=><GameTooltip key={s} title={`${STAGE_LABEL[s]}: ${NEGOTIATION_WARNING[s]}`}><span role="listitem" tabIndex={0} className={cx('hw-chip','hw-step',k<i&&'is-past',k===i&&'is-now',k===i&&i>=2&&'t-bad',k===i+1&&i>=1&&'t-warn')} aria-current={k===i?'step':undefined}>{STAGE_LABEL[s]}</span></GameTooltip>)}</span>
  {p.factions>0&&<Chip sub icon={<Users size={16}/>} tip="Groups that want something changed">{p.factions} {p.factions===1?'group wants':'groups want'} change</Chip>}
  {p.why.length>0&&<p className="hw-sub hw-civic-why">Why: {p.why.join(', ')}</p>}
 </Row>;
}
function Institutions({line}:{line:CivicLine}){
 if(!line.institutions.length)return null;
 return <Row label="Institutions" icon={<Scale size={18}/>}>{line.institutions.map(i=>{
  const I=INST_ICON[i.kind]??(p=><Scale {...p}/>),u=upkeep(i.kind,i.level);
  return <Chip key={i.kind} tone={i.lapsed?'bad':undefined} icon={I({size:16})} tip={`${nice(i.kind)} ${i.level}${i.lapsed?' · lapsed':''}: ${i.note}`}>{nice(i.kind)}{i.level>1?` ${i.level}`:''}
   {u.food>0&&<small><Wheat size={13}/>{u.food}</small>}{u.wood>0&&<small><TreePine size={13}/>{u.wood}</small>}{u.stone>0&&<small><Mountain size={13}/>{u.stone}</small>}{i.lapsed&&<small>lapsed</small>}</Chip>;})}</Row>;
}
function Identity({line}:{line:CivicLine}){
 const id=line.identity,top=Object.entries(id.traits).sort((a,b)=>b[1]-a[1]).slice(0,3);
 return <Row label="People" icon={<Users size={18}/>}>
  <Chip icon={<Heart size={16}/>} tip="How much of the old ways is still kept" tone={id.continuity<.4?'bad':id.continuity>.7?'good':undefined}>Old ways {pct(id.continuity)}%</Chip>
  <Chip icon={<Flag size={16}/>} tip="How proud they are of their own people">Pride {pct(id.pride)}%</Chip>
  <Chip icon={<Users size={16}/>} tip="Born here, and joined from elsewhere">{id.native} born here{id.adopted?`, ${id.adopted} joined`:''}</Chip>
  {top.map(([k,v])=><Chip key={k} sub tip={`${TRAITS[k]??k}: ${pct(v)}%`}>{TRAITS[k]??nice(k)} {pct(v)}</Chip>)}
  {id.last&&<Chip sub icon={<Scroll size={16}/>} tip="The last thing that changed them">{first(id.last)}</Chip>}
 </Row>;
}
/** The same promise made and broken year after year is one line with a count; one that waits for an answer always stands alone. */
const sameOnce=(list:CivicLine['proposals'])=>{const out:{p:CivicLine['proposals'][number];n:number}[]=[];for(const p of list){const o=p.ask?undefined:out.find(o=>!o.p.ask&&o.p.title===p.title&&o.p.status===p.status);if(o)o.n++;else out.push({p,n:1});}return out;};
export type AnswerProposal=(proposalId:number,accept:boolean)=>void;
function Proposals({line,onAnswer}:{line:CivicLine;onAnswer?:AnswerProposal}){
 if(!line.proposals.length)return null;
 return <Row label="Proposals" icon={<Scroll size={18}/>}>{sameOnce(line.proposals).map(({p,n},i)=><span key={i} className="hw-proposal">{p.ask&&onAnswer&&<><button type="button" className="hw-btn-wide" aria-label={`Accept: ${p.title}`} onClick={()=>onAnswer(p.id,true)}><Check size={16}/>Accept</button><button type="button" className="hw-btn-wide" aria-label={`Decline: ${p.title}`} onClick={()=>onAnswer(p.id,false)}><X size={16}/>Decline</button></>}<Chip tone={p.status==='broken'||p.status==='declined'?'bad':p.status==='kept'||p.status==='accepted'?'good':undefined} tip={`${p.title}${p.inherited?' (from the last ruler)':''}`} icon={p.kind==='agreement'?<Handshake size={16}/>:<Scroll size={16}/>}>{first(p.title)}<small>{WARD[p.status]??p.status}{n>1?` ${n} times`:''}</small></Chip></span>)}</Row>;
}
function Outposts({line}:{line:CivicLine}){
 if(!line.outposts.length)return null;
 return <Row label="Outposts" icon={<Compass size={18}/>}>{line.outposts.map(o=>{const g=o.grievance;return <Chip key={o.hall} tone={g>=.6?'bad':g>=.3?'warn':undefined} tip={`Hall ${o.hall}: ${o.distance} m away, decides ${pct(o.localDecisionShare)}% locally, keeps ${o.localFloorFood} food${o.lastRequest?`, last request ${o.lastRequest.obeyed?'obeyed':'refused'}`:''}`} icon={<Compass size={16}/>}>{o.distance}m<small>{pct(o.localDecisionShare)}%</small><small>{pct(g)}% sore</small></Chip>;})}</Row>;
}
export function CivicLineCard({line,title,onAnswer}:{line:CivicLine;title?:string;onAnswer?:AnswerProposal}){
 return <section className="hw-card hw-civic"><div className="hw-card-head"><h3>{title??line.name}</h3></div>
  <Identity line={line}/><Politics line={line}/><Institutions line={line}/><Proposals line={line} onAnswer={onAnswer}/><Outposts line={line}/>
 </section>;
}
export function ChapterCard({chapter}:{chapter:NonNullable<CivicModel['chapter']>}){
 return <section className="hw-card"><div className="hw-card-head"><h3>This chapter</h3>{chapter.complete&&<Chip tone="good" icon={<Check size={16}/>}>Complete</Chip>}</div>
  <div className="hw-chips hw-chain">{chapter.links.map((l,k)=><span key={l.id} className="hw-chain-link">{k>0&&<ChevronRight size={16} aria-hidden/>}<Chip tone={l.met?'good':l.id===chapter.broken?'bad':undefined} icon={l.met?<Check size={16}/>:<X size={16}/>} tip={`${CHAIN_TIP[l.id]}: ${l.evidence}`}>{CHAIN_LABEL[l.id]??nice(l.id)}</Chip></span>)}</div>
  {chapter.broken&&<div className="hw-chips"><span className="hw-row-label"><TriangleAlert size={18}/>Next</span><Chip tone="bad" tip={chapter.links.find(l=>l.id===chapter.broken)?.evidence}>{CHAIN_LABEL[chapter.broken]}</Chip></div>}
 </section>;
}
export function CivicPanel({civic,onAnswer}:{civic:CivicModel;onAnswer?:AnswerProposal}){
 if(!civic.enabled)return <p className="hw-empty">Nothing recorded yet.</p>;
 const lines=civic.prehistory?.lines??[];
 return <div className="hw-grid-2">
  {civic.own&&<CivicLineCard line={civic.own} title="Our people" onAnswer={onAnswer}/>}
  {civic.chapter&&<ChapterCard chapter={civic.chapter}/>}
  {lines.length>0&&<section className="hw-card"><div className="hw-card-head"><h3>Before the game</h3></div><ul className="hw-plain hw-before">{lines.map((l,i)=><li key={i}>{l}</li>)}</ul></section>}
  {civic.societies.map(s=><CivicLineCard key={s.team} line={s}/>)}
 </div>;
}
