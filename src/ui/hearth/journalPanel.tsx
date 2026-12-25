import {every,stopEvery} from '@/game/restClock';
import {FieldChronicle} from './MomentCard';
import {harvestNote} from '../firstHarvest';
import {useEffect,useState} from 'react';
import type {Engine} from '@/game/engine';
import {journalView,previewAnswer,partyCandidates,sendParty,recallParty,type JournalView,type LeadRow} from '@/game/quests/index';

/** Journal tab of the Journeys panel (map dock): the places and people found by exploring, rumours, parties out, and what came of each.
 *  Pick a lead, an answer, and named people; the odds and the one weakest cause show before anything is paid (design rule 7).
 *  Renders a plain note when the game keeps no quest records. */
const read=(engine:Engine):JournalView|null=>{try{return journalView(engine.game);}catch{return null;}};
export function journalSummary(engine:Engine|null):{on:boolean;leads:number;out:number}{
 try{const v=engine?.game?journalView(engine.game):null;return v?{on:true,leads:v.leads.filter(l=>l.status==='open').length,out:v.parties.length}:{on:!!engine?.game?.state.explorationFinds?.length||!!engine?.game?.state.achievements||!!(engine?.game&&harvestNote(engine.game)),leads:0,out:0};}catch{return{on:false,leads:0,out:0};}
}
const pct=(n:number)=>`${Math.round(n*100)}%`;
function Lead({engine,lead,onChange}:{engine:Engine;lead:LeadRow;onChange:()=>void}){
 const g=engine.game,[approach,setApproach]=useState<string>(''),[picked,setPicked]=useState<number[]>([]),[msg,setMsg]=useState('');
 const a=lead.approaches.find(x=>x.id===approach),cand=partyCandidates(g),free=cand.filter(c=>!c.issue);
 const choose=(id:string)=>{setApproach(id);const row=lead.approaches.find(x=>x.id===id);if(!row)return;
  const n=Math.max(row.min,row.armed),pool=[...free].sort((p,q)=>(row.armed?+q.armed-+p.armed:0)||q.courage-p.courage||p.id-q.id);setPicked(pool.slice(0,n).map(c=>c.id));};
 const toggle=(id:number)=>setPicked(p=>p.includes(id)?p.filter(x=>x!==id):[...p,id]);
 const ids=picked.filter(id=>free.some(c=>c.id===id)),pv=a?previewAnswer(g,lead.id,a.id,ids):null,fp=!!engine.firstPerson?.active;
 return <div className="hw-jr-item" role="group" aria-label={lead.title}>
  <p><b>{lead.title}</b>{lead.giver?` · ${lead.giver}`:''}</p>
  <p className="hw-jr-dim">{lead.where.meters} m {lead.where.compass}</p>
  <p>{lead.clue}</p>
  {lead.status==='party'?<p className="hw-jr-dim">A party is out on this.</p>:<>
   <div className="hw-jr-row">{!fp&&<button type="button" className="hw-ctl-s" onClick={()=>{engine.focusMinimap(lead.where.x,lead.where.z);engine.pushHud();}}>Look there</button>}
    {lead.approaches.map(x=><button key={x.id} type="button" className={'hw-ctl-s'+(approach===x.id?' is-on':'')} aria-pressed={approach===x.id} title={`${x.note} Needs: ${x.needs.join(', ')}`} onClick={()=>choose(x.id)}>{x.label}</button>)}</div>
   {a&&<>
    <p className="hw-jr-dim">{a.note} Needs: {a.needs.join(', ')}.</p>
    <div className="hw-jr-summary"><b>Crew · {ids.length}</b><span>Need {a.min}{a.armed?` · ${a.armed} armed`:''}</span></div>
    <div className="hw-jr-list" role="group" aria-label="Who goes">{cand.map(c=><label key={c.id} title={c.issue??undefined}><input type="checkbox" disabled={!!c.issue} checked={ids.includes(c.id)} onChange={()=>toggle(c.id)}/><span>{c.name}<small>{c.armed?'Armed · ':''}Nerve {c.courage}{c.issue?` · ${c.issue}`:''}</small></span></label>)}</div>
    {pv&&<p role="status"><b>{pv.word} odds</b> · good {pct(pv.odds.good)}, fair {pct(pv.odds.fair)}, bad {pct(pv.odds.bad)}. {pv.risk}{pv.weakest?` ${pv.weakest}`:''}</p>}
    {pv?.issue&&<p className="hw-jr-warn">{pv.issue}</p>}
    <div className="hw-jr-row"><button type="button" className="hw-ctl-s hw-jr-send" disabled={!!pv?.issue||!ids.length} title={pv?.issue??'They walk there, do it, and come home. Goods leave the stores now.'} onClick={()=>{const r=sendParty(g,lead.id,a.id,ids);setMsg(r.reason);if(r.ok){setApproach('');setPicked([]);}onChange();}}>Send them</button></div>
   </>}
   {msg&&<p role="status">{msg}</p>}</>}
 </div>;
}
export function JournalPanel({engine}:{engine:Engine}){
 const [view,setView]=useState<JournalView|null>(()=>read(engine));
 useEffect(()=>{const id=every(()=>setView(read(engine)),1000);setView(read(engine));return()=>stopEvery(id);},[engine]);
 if(!view)return <div className="hw-jr-form" role="tabpanel" aria-label="Journal"><FieldChronicle engine={engine}/></div>;
 const refresh=()=>{setView(read(engine));engine.pushHud();};
 const empty=!view.leads.length&&!view.rumours.length&&!view.parties.length&&!view.history.length;
 return <div className="hw-jr-form" role="tabpanel" aria-label="Journal">
  {empty&&!engine.game.state.explorationFinds?.length&&!harvestNote(engine.game)&&<p className="hw-jr-dim">Send explorers or meet neighbours to uncover leads.</p>}
  {view.parties.map(p=><div key={p.id} className="hw-jr-item"><p><b>{p.title}</b> · {p.members.join(', ')}</p>
   <p className="hw-jr-dim">{p.phase==='out'?`Walking there${p.arrived?` (${p.arrived} arrived)`:''}`:'At the place, doing it'}: {p.approach}</p>
   {p.phase==='out'&&<div className="hw-jr-row"><button type="button" className="hw-ctl-s" onClick={()=>{recallParty(engine.game,p.id);refresh();}}>Call them back</button></div>}</div>)}
  {view.leads.map(l=><Lead key={l.id} engine={engine} lead={l} onChange={refresh}/>)}
  <FieldChronicle engine={engine}/>
  {view.rumours.map(r=><p key={r.id} className="hw-jr-dim">Rumour: {r.text} About {r.metres} m {r.compass}. Explore that way to find it.</p>)}
  {view.history.length>0&&<div className="hw-jr-item"><p><b>Settled</b> · {view.stats.solved} answered, {view.stats.failed} gone wrong, {view.stats.copied} crafts copied</p>
   {view.history.map(h=><p key={h.id} className="hw-jr-dim">{h.title} ({h.by||'the matter ended'}): {h.outcome}</p>)}</div>}
 </div>;
}
