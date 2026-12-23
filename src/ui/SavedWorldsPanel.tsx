import {useState} from 'react';
import type {Engine} from '../game/engine';
import {savedWorlds,reviewArchives,keepThree,type ArchiveRanking} from '../game/savedWorlds';

export function SavedWorldsPanel({engine,onLoaded,allowSave=true}:{engine:Engine|null;onLoaded?:()=>void;allowSave?:boolean}){
 const [name,setName]=useState(''),[busy,setBusy]=useState(false),[status,setStatus]=useState('');
 const [review,setReview]=useState<Awaited<ReturnType<typeof reviewArchives>>|null>(null);
 const [by,setBy]=useState<ArchiveRanking>('people');
 const run=async(action:()=>Promise<void>)=>{setBusy(true);setStatus('');try{await action();}catch(e){setStatus(e instanceof Error?e.message:'Could not finish. Review saved worlds.');}finally{setBusy(false);}};
 const [,setRevision]=useState(0);
 let worlds:ReturnType<typeof savedWorlds>=[],error='';try{worlds=savedWorlds();}catch(e){error=e instanceof Error?e.message:'Cannot read saved worlds.';}
 return <details className="px-2 py-2" aria-busy={busy}><summary className="cursor-pointer">Saved worlds {worlds.length?('· '+worlds.length):''}</summary>
 {!allowSave&&<label className="cursor-pointer block py-2">Import file<input className="sr-only" type="file" aria-label="Import village file" accept=".json,application/json" disabled={!engine||busy} onChange={e=>{
  const file=e.currentTarget.files?.[0];e.currentTarget.value='';
  if(engine&&file)void run(async()=>{const result=await engine.importVillage(file);setStatus(result.message);if(result.applied)onLoaded?.();});
 }}/></label>}
 {worlds.length>3&&<div className="py-2">
 <select aria-label="Rank worlds by" value={by} disabled={busy} onChange={e=>{setBy(e.target.value as ArchiveRanking);setReview(null);}}>
 <option value="people">Most residents</option><option value="bytes">Largest files</option><option value="recent">Most recent</option></select>
 <button disabled={busy} onClick={()=>run(async()=>setReview(await reviewArchives(by)))}>Review cleanup</button>
 {review&&<div><strong>Keep these three</strong>{review.rows.slice(0,3).map(w=><p key={w.id}>{w.name} · {w.people} residents · {Math.round(w.bytes/1024)} KB</p>)}
 <button disabled={busy} onClick={()=>run(async()=>{const n=await keepThree(review);setReview(null);setStatus(n+' old worlds deleted. Three kept.');})}>Delete the other {review.rows.length-3} worlds permanently</button>
 <button disabled={busy} onClick={()=>setReview(null)}>Cancel</button></div>}</div>}
 {allowSave&&<div className="flex gap-2 flex-wrap py-2"><input aria-label="World name" value={name} placeholder="World name (optional)" maxLength={80} onChange={e=>setName(e.target.value)}/><button disabled={!engine?.commandReady||busy} onClick={async()=>{if(!engine)return;setBusy(true);try{setStatus(await engine.archiveCurrentWorld(name));setRevision(x=>x+1);setName('');}finally{setBusy(false);}}}>Save this world</button></div>}
 {worlds.map(w=><div key={w.id} className="flex items-center justify-between gap-2 py-2"><div><b>{w.name}</b><small className="block">{new Date(w.savedAt).toLocaleString()} · {w.source==='lab'?'Lab':'Campaign'}{review&&' · '+review.rows.find(r=>r.id===w.id)?.people+' residents'}</small></div><button disabled={!engine?.commandReady||busy||!!engine.game.testMode} onClick={async()=>{if(!engine)return;setBusy(true);try{const outcome=await engine.loadArchivedWorld(w.id);setStatus(outcome.message);setRevision(x=>x+1);if(outcome.applied)onLoaded?.();}finally{setBusy(false);}}}>Load</button></div>)}
 {!worlds.length&&!error&&<small>New games preserve your previous world here.</small>}
 {(error||status||busy)&&<p role="status">{error|| (busy?'Saving or loading…':status)}</p>}
 </details>;
}
