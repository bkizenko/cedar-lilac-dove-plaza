import {useMemo,useState} from 'react';
import {Check,ChevronLeft,ChevronRight,Eye,HelpCircle,Lightbulb,Sprout,TriangleAlert,Users} from 'lucide-react';
import type {Engine} from '@/game/engine';
import type {CropKind} from '@/game/types';
import {HAND_WORDS,leadsReport,type Lead,type Need} from '@/game/methods/leads';
import {cropLine,cropName,plotsOf,plotWord,seedStory} from '@/game/foragers/plots';
import {GameTooltip} from '../GameTooltip';
import {bldIcon} from '../hearth/icons';
import {portrait} from '../hearth/carved';
import {cx} from '../hearth/kit';
import {GoodArt,LeadArt} from './art';
import './discovery.css';
/** What can be done now stands first. */
const RANK:Record<Lead['stage'],number>={trying:0,ready:1,idea:2,work:2,lost:3,known:4};
type Send=(c:Parameters<Engine['dispatch']>[0])=>void;
const cap=(s:string)=>s[0].toUpperCase()+s.slice(1);
/** Stuff and work, as pictures with a count; a tick when there is enough. */
function NeedArt({n}:{n:Need}){const ok=n.have>=n.need;return <GameTooltip title={n.label} description={`${n.have} of ${n.need}`}><span className={cx('dc-need',ok&&'is-ok')} role="img" aria-label={`${n.label}: ${n.have} of ${n.need}`}>{n.kind==='building'?portrait(n.key,34)??bldIcon(n.key,30):n.kind==='people'?<Users size={28}/>:n.kind==='work'?<Lightbulb size={26}/>:<GoodArt k={n.key} size={32}/>}<b>{ok?<Check size={16}/>:`${n.have}/${n.need}`}</b></span></GameTooltip>;}
const BY={left:'Still to find out',skill:'A practised hand knows this',seen:'We saw how others do it',shown:'We were shown',found:'Found out the hard way'} as const;
function Snags({lead}:{lead:Lead}){return <div className="dc-snags" role="img" aria-label={`${lead.snags.filter(s=>s.by!=='left').length} of ${lead.snags.length} snags known`}>{lead.snags.map((s,i)=><GameTooltip key={i} title={s.by==='found'?cap(s.text):BY[s.by]} description={s.by==='found'?BY.found:undefined}><span className={cx('dc-snag','is-'+s.by)}>{s.by==='left'?<HelpCircle size={20}/>:<Check size={20}/>}</span></GameTooltip>)}</div>;}
function LeadCard({lead,send,look}:{lead:Lead;send:Send;look:(p:{x:number;z:number})=>void}){
 const [who,setWho]=useState(0),hand=lead.hands[lead.stage==='trying'?0:Math.min(who,lead.hands.length-1)],work=lead.stage==='work',list=work?lead.needs:lead.goods,free=lead.hands.length>1&&lead.stage!=='trying';
 const pick=(by:number)=>{const n=(who+by+lead.hands.length)%lead.hands.length;setWho(n);};
 return <article className={cx('dc-lead','is-'+lead.stage,lead.asked&&'is-asked')} aria-label={lead.name}>
  <header><span className="hw-medal dc-art"><LeadArt art={lead.art} size={36}/></span><div><h3>{lead.name}</h3><p className="dc-cause">{lead.cause}</p></div></header>
  <p className="dc-gives">{lead.gives}</p>
  {lead.fault&&lead.stage!=='trying'&&<p className="dc-fault">Last time: {lead.fault}</p>}
  {lead.stage==='trying'?<div className="dc-grow"><b>{hand?.name??'Somebody'} is at it</b><span className="dc-bar" role="progressbar" aria-label="The try" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round((lead.doing??0)*100)}><i style={{width:`${Math.max(4,(lead.doing??.5)*100)}%`}}/></span></div>
  :<div className="dc-row">{list.map((n,i)=><NeedArt key={n.key+i} n={n}/>)}{!work&&<Snags lead={lead}/>}</div>}
  <footer>
   {hand&&lead.stage!=='trying'&&<span className="dc-hand">{free&&<button type="button" className="hw-btn-s" aria-label="Somebody else" onClick={()=>pick(-1)}><ChevronLeft size={18}/></button>}<span><b>{hand.name}</b><small title={HAND_WORDS[hand.level]}>{HAND_WORDS[hand.level]}{hand.busy?' · busy':''}</small></span>{free&&<button type="button" className="hw-btn-s" aria-label="Somebody else" onClick={()=>pick(1)}><ChevronRight size={18}/></button>}</span>}
   <span className="dc-do">
   {lead.stage==='trying'?<button type="button" className="hw-btn-wide" onClick={()=>look(lead.where)}><Eye size={20}/>Look</button>
   :lead.stage==='ready'?<button type="button" className="hw-primary" disabled={!!lead.issue} title={lead.issue??undefined} onClick={()=>send({kind:'try-method',method:lead.id,unitId:hand?.id})}>Try it</button>
   :<button type="button" className={cx('hw-btn-wide',lead.asked&&'is-on')} aria-pressed={lead.asked} title={lead.asked?'The village is at it. Click to stop':'Put spare hands to it'} onClick={()=>{if(!lead.asked&&hand&&who>0)send({kind:'wonder-method',method:lead.id,unitId:hand.id});send({kind:'wonder-method',method:lead.id});}}><Lightbulb size={20}/>{lead.asked?'Working on it':'Find out'}</button>}</span>
  </footer>
 </article>;
}
function Plants({engine}:{engine:Engine}){
 const g=engine.game;if(!g.state.foragers)return null;
 const go=(k:CropKind)=>{const h=g.campOf(0),p=plotsOf(g,0).find(p=>p.kind===k&&!p.dead),n=g.state.forage.filter(n=>n.cropCandidate===k&&g.exploredAt(n.x,n.z)).sort((a,b)=>Math.hypot(a.x-h.x,a.z-h.z)-Math.hypot(b.x-h.x,b.z-h.z))[0],at=p??n;if(!at)return;g.clearSelect();if(p)g.selectedPlotId=p.id;else g.selectedResource=n;engine.focusMinimap(at.x,at.z);engine.pushHud();};
 return <div className="dc-plants" role="group" aria-label="Food plants">{(['grain','pulses','tubers'] as const).map(k=>{const p=plotsOf(g,0).filter(p=>p.kind===k&&!p.dead).sort((a,b)=>Number(!!a.spill)-Number(!!b.spill))[0],known=g.tribe(0).cultivated?.includes(k),seen=!!p||g.state.forage.some(n=>n.cropCandidate===k&&g.exploredAt(n.x,n.z)),line=cropLine(g,0,k);
  if(!seen&&!known&&!line)return null;return <GameTooltip key={k} title={cap(cropName(g,0,k))} description={seedStory(g,k)||undefined}><button type="button" className={cx('dc-plantchip',known&&'is-known')} onClick={()=>go(k)}>{known?<Check size={20}/>:<Sprout size={20}/>}<span><b>{cap(cropName(g,0,k))}</b><small>{known?'We grow it':p&&!p.spill?plotWord(p):p?'By our heap':line?.idea?'Worth a try':'Wild'}</small></span></button></GameTooltip>;})}</div>;
}
/** One page for everything new: what set people wondering, who can try it, what it takes, and what we can do. */
export function DiscoveryPanel({engine}:{engine:Engine}){
 const g=engine.game,[said,setSaid]=useState(''),[rev,setRev]=useState(0),[all,setAll]=useState(false);
 const r=useMemo(()=>leadsReport(g,0),[g,g.state,Math.floor(g.state.time*2),rev]);
 const send:Send=c=>void engine.dispatch(c,undefined,{notice:false}).then(a=>{setSaid(a.reason);setRev(n=>n+1);engine.pushHud();}).catch(()=>setSaid('That did not reach the village'));
 const look=(p:{x:number;z:number})=>{engine.focusMinimap(p.x,p.z);engine.pushHud();},known=all?r.known:r.known.slice(0,10);
 return <section className="dc-page" aria-label="New ways">
  <div className="dc-head"><h3>What could we find out?</h3><div className="dc-spare" role="group" aria-label="Hands spared for trying things"><Users size={20}/>{(['None','A few','Many'] as const).map((w,i)=><button key={w} type="button" aria-pressed={r.setting===i} className={cx('hw-ctl-s',r.setting===i&&'is-on')} title={['Everybody stays at their work','A few hands when there is food to spare','Twice the hands; they are missing elsewhere'][i]} onClick={()=>send({kind:'spare-hands',spare:i as 0|1|2})}>{w}</button>)}</div></div>
  <Plants engine={engine}/>
  {r.leads.length>0&&r.spare<=0&&<p className="dc-note"><TriangleAlert size={18}/>{r.setting===0?'Nobody is spared for it':'First more food in store, then hands can be spared'}</p>}
  {said&&<p role="status" className="hw-feedback">{said}</p>}
  <div className="dc-leads">{[...r.leads].sort((a,b)=>RANK[a.stage]-RANK[b.stage]).map(l=><LeadCard key={l.id} lead={l} send={send} look={look}/>)}</div>
  {!r.leads.length&&<p className="hw-empty">Nothing yet. New ways come from work, from strangers and from accidents.</p>}
  {r.known.length>0&&<><h3>What we know</h3><ul className="dc-known">{known.map(k=><li key={k.id}><GameTooltip title={k.name} description={`${k.gives}. Learnt ${k.how}.`}><span className={cx(k.holders<=1&&'is-thin')} tabIndex={0}><LeadArt art={k.art} size={26}/><b>{k.name}</b><small>{k.holders<=1?k.holders?'Only one knows it':'Nobody left':`${k.holders} know it`}</small></span></GameTooltip></li>)}</ul>{r.known.length>known.length&&<button type="button" className="hw-ctl-s" onClick={()=>setAll(true)}>All {r.known.length}</button>}</>}
 </section>;
}
