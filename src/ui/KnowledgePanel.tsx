import {ClothingCard} from './ClothingCard';
import {knowledgeDateLabel,KNOWLEDGE_STATE_LABELS,KNOWLEDGE_SOURCE_LABELS} from '../game/knowledgeEvidence';
import {useMemo,useState} from 'react';
import {BookOpen,ChevronDown,ChevronRight,FlaskConical,Wheat,Hammer,Ship,House,Leaf,Shield} from 'lucide-react';
import type {Engine} from '../game/engine';
import {knowledgeReport,runKnowledgeAction,type KnowledgeStage,type KnowledgeTopic,type KnowledgeAction,type KnowledgeActionResult} from '../game/knowledge';
import {HerdGuide,herdGuideRows} from './HerdGuide';
import {GameTooltip} from './GameTooltip';
import {useLifecycleAction} from './useLifecycleAction';
const STAGE_LABELS:Record<KnowledgeStage,string>={need:'Unexplored',observation:'Observed',experiment:'In progress',proven:'Established',adoption:'In use'};
export function primaryKnowledgeAction(topic:KnowledgeTopic){
 const available=topic.actions.filter(action=>!action.blockedReason);
 // With samples already observed, the seed trial is the next step. Exploration
 // remains available in Details rather than displacing the practical action.
 return (topic.stage!=='need'&&available.find(action=>action.id.startsWith('trial:')))||(['proven','adoption'].includes(topic.stage)&&topic.id.startsWith('crop:')&&available.find(action=>action.id==='place:farm'))||available[0]||topic.actions[0];
}
function topicIcon(topic:KnowledgeTopic){return topic.id.startsWith('crop:')?Wheat:/boat|transport|haul/i.test(topic.id)?Ship:/house|housing|shelter/i.test(topic.id)?House:/copper|iron|tool|craft/i.test(topic.id)?Hammer:/fibre|plant|pasture/i.test(topic.id)?Leaf:/war|defen/i.test(topic.id)?Shield:topic.stage==='experiment'?FlaskConical:BookOpen;}
/** Last line of defence: split any raw camelCase building/crop id that reaches a label. */
export const humaniseIds=(text:string)=>text.replace(/\b([a-z]+)((?:[A-Z][a-z]+)+)\b/g,(_m,a:string,b:string)=>`${a} ${b.replace(/([A-Z])/g,' $1').trim().toLowerCase()}`);
function shortAction(label:string){return humaniseIds(label).replace(/^Try /,'Make ').replace(/^Choose (?:a )?/,'Place ').replace(/ site$/,'');}
export function KnowledgeTopicRow({topic,onAction}:{topic:KnowledgeTopic;onAction:(id:string)=>void}){
 const [details,setDetails]=useState(false),primary=primaryKnowledgeAction(topic),progress=topic.progress,Icon=topicIcon(topic);
 const button=(action:KnowledgeAction)=> <GameTooltip key={action.id} title={action.label} description={action.blockedReason||undefined}><button type="button" className="min-h-11 max-w-[10.5rem] shrink-0 rounded-md border border-bronze/40 px-2 py-1.5 text-left text-xs leading-tight break-words disabled:opacity-50" disabled={!!action.blockedReason} onClick={()=>onAction(action.id)}>{shortAction(action.label)}</button></GameTooltip>;
 return <article className="border-b border-parchment/10 py-1.5" aria-label={topic.title}>
  <div className="flex items-center gap-2">
   <Icon size={18} className="shrink-0 text-bronze" aria-hidden="true"/>
   <div className="min-w-0 flex-1"><h4 className="text-sm font-medium">{topic.title}</h4>
    <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-parchment-dim"><span>{topic.knowledgeState?KNOWLEDGE_STATE_LABELS[topic.knowledgeState]:STAGE_LABELS[topic.stage]}</span>{topic.provenance?.length? <span className="truncate" title={[...new Set(topic.provenance.map(p=>KNOWLEDGE_SOURCE_LABELS[p.kind]))].join(' · ')}>{[...new Set(topic.provenance.map(p=>KNOWLEDGE_SOURCE_LABELS[p.kind]))].slice(0,2).join(' · ')}</span>:null}{progress&&<span className="inline-flex items-center gap-1.5 whitespace-nowrap"><progress className="h-1.5 w-20" aria-label={`${topic.title} — ${progress.unit}`} max={progress.required} value={Math.min(progress.required,Math.max(0,progress.completed))}/><span>{Math.round(Math.min(100,Math.max(0,progress.completed/Math.max(1,progress.required)*100)))}%</span></span>}</div>
   </div>
   {primary&&button(primary)}
   <button type="button" className="rounded p-1 text-parchment-dim" aria-label={`Details: ${topic.title}`} aria-expanded={details} onClick={()=>setDetails(value=>!value)}>{details?<ChevronDown size={16}/>:<ChevronRight size={16}/>}</button>
  </div>
  {details&&<div className="mt-2 space-y-2 border-l border-parchment/15 pl-3 text-xs text-parchment-dim">
   <p>{topic.need}</p>{!!topic.provenance?.length&&<ul aria-label="Learning sources" className="space-y-1">{topic.provenance.map((source,index)=><li key={`${source.kind}:${source.method||''}:${source.sourceTeam??''}:${index}`}><span className="text-parchment">{source.sourceName&&['traded','taught','demonstrated','captured','recorded','observed'].includes(source.kind)?`${KNOWLEDGE_SOURCE_LABELS[source.kind]} from ${source.sourceName}`:KNOWLEDGE_SOURCE_LABELS[source.kind]}</span> · {source.summary}{source.at!==undefined?` · ${knowledgeDateLabel(source.at)}`:''}</li>)}</ul>}<dl className="space-y-1">{[['Evidence',topic.observation],['Practice',topic.experiment],['Results',topic.result],['Use',topic.adoption]].map(([label,value])=><div key={label}><dt className="font-medium text-parchment">{label}</dt><dd>{value}</dd></div>)}</dl>
   {progress&&<p>{progress.completed.toFixed(1)} / {progress.required} {progress.unit}</p>}
   {primary?.blockedReason&&<p>{primary.blockedReason}</p>}
   {topic.actions.some(action=>action.id!==primary?.id)&&<div className="flex flex-wrap gap-2">{topic.actions.filter(action=>action.id!==primary?.id).map(button)}</div>}
   {topic.limitation&&<p>{topic.limitation}</p>}
  </div>}
 </article>;
}
/** Knowledge is visible evidence and actual work, never a passive science queue. */
export function KnowledgePanel({engine,expanded=false,onChooseSite,advanceTo,without}:{engine:Engine;/** topics that have a page of their own */without?:RegExp;expanded?:boolean;onChooseSite?:()=>void;advanceTo?:{index:number;name:string}}){
 const [open,setOpen]=useState(false),[feedback,setFeedback]=useState(''),[revision,setRevision]=useState(0),[search,setSearch]=useState(''),[filter,setFilter]=useState<'all'|'active'|'age'>('all');
 const g=engine.game,show=expanded||open,lifecycle=useLifecycleAction(engine);
 const report=useMemo(()=>show?knowledgeReport(g):null,[g,g.state,Math.floor(g.state.time),show,revision]);
 const act=(id:string)=>{const epoch=engine.dispatchEpoch;void lifecycle.run(async():Promise<KnowledgeActionResult>=>{if(id.startsWith('records:buy:'))return engine.dispatch({kind:'method-record-purchase',recordId:Number(id.split(':')[2])});if(id.startsWith('records:cancel-purchase:'))return engine.dispatch({kind:'cancel-method-record-purchase',unitId:Number(id.split(':')[2])});return runKnowledgeAction(g,id);},result=>{if(epoch!==engine.dispatchEpoch)return;if(result.accepted&&result.placement){if(g.state.placing!==result.placement)engine.setPlacing(result.placement);onChooseSite?.();}setFeedback(result.reason);setRevision(n=>n+1);g.banner(result.reason,5);engine.pushHud();});};
 const countsForAge=(topic:KnowledgeTopic)=>!!advanceTo&&topic.id.startsWith('method:')&&topic.metrics.eraHint===advanceTo.index;
 const canFilter=advanceTo&&report?.topics.some(countsForAge);
 const current=filter==='age'&&!canFilter?'all':filter;
 const topics=report?.topics.filter(topic=>!without?.test(topic.id)&&(current==='all'||(current==='active'?topic.stage==='experiment':countsForAge(topic)))&&`${topic.title} ${topic.id}`.toLowerCase().includes(search.trim().toLowerCase()))||[];
 const showClothing=current==='all'&&(!search.trim()||/cloth|outfit|warm|coat|tunic|fibre|fiber|wool|hide|leather|garment/i.test(search));
 const content=report&&<fieldset disabled={lifecycle.busy} className="space-y-2 border-0 py-2 text-parchment">
  <label className="block"><span className="sr-only">Find a skill</span><input type="search" value={search} onChange={event=>setSearch(event.target.value)} placeholder="Find a skill…" className="w-full rounded-md border border-parchment/20 bg-ink-soft px-3 py-2 text-sm"/></label>
  <div className="flex flex-wrap items-center gap-2 text-xs">
   <button type="button" className="rounded px-2 py-1 aria-pressed:bg-parchment/10" aria-pressed={current==='all'} onClick={()=>setFilter('all')}>All skills</button>
   {canFilter&&<button type="button" className="rounded px-2 py-1 aria-pressed:bg-parchment/10" aria-pressed={current==='age'} onClick={()=>setFilter('age')}>Counts for {advanceTo.name}</button>}
   <button type="button" className="rounded px-2 py-1 aria-pressed:bg-parchment/10" aria-pressed={current==='active'} onClick={()=>setFilter('active')}>In progress · {report.topics.filter(topic=>!without?.test(topic.id)&&topic.stage==='experiment').length}</button>
  </div>
  {current==='all'&&<HerdGuide game={g} search={search}/>}
  {showClothing&&<ClothingCard engine={engine} withWardrobeAction/>}
  <div>{topics.map(topic=><KnowledgeTopicRow key={topic.id} topic={topic} onAction={act}/>)}</div>
  {!topics.length&&!showClothing&&(current!=='all'||!herdGuideRows(g,search).length)&&<p className="text-xs text-parchment-dim">No matching skills.</p>}
  {g.state.paused&&<p className="text-xs text-parchment-dim">Paused · resume to continue work.</p>}
  {(lifecycle.error||feedback)&&<p role="status" aria-live="polite" className="text-xs">{lifecycle.error||feedback}</p>}
 </fieldset>;
 if(expanded)return <section aria-label="Knowledge through practice"><h3 className="mt-3 flex items-center gap-2 text-sm"><BookOpen className="size-4"/>Learning through practice</h3>{content}</section>;
 return <details className="hud-panel max-w-full" aria-label="Knowledge through practice" onToggle={event=>setOpen(event.currentTarget.open)}><summary className="flex min-h-11 cursor-pointer items-center gap-2 px-3 py-2 text-xs"><BookOpen className="size-4"/><span>Knowledge</span><ChevronDown className="ml-auto size-3" aria-hidden="true"/></summary>{content}</details>;
}
