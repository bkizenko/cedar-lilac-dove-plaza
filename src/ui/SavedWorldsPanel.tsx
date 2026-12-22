import {useState} from 'react';
import type {Engine} from '../game/engine';
import {savedWorlds} from '../game/savedWorlds';

export function SavedWorldsPanel({engine,onLoaded,allowSave=true}:{engine:Engine|null;onLoaded?:()=>void;allowSave?:boolean}){
 const [name,setName]=useState(''),[busy,setBusy]=useState(false),[status,setStatus]=useState('');
 const [,setRevision]=useState(0);
 let worlds:ReturnType<typeof savedWorlds>=[],error='';try{worlds=savedWorlds();}catch(e){error=e instanceof Error?e.message:'Cannot read saved worlds.';}
 return <details className="px-2 py-2" aria-busy={busy}><summary className="cursor-pointer">Saved worlds {worlds.length?('· '+worlds.length):''}</summary>
 {allowSave&&<div className="flex gap-2 flex-wrap py-2"><input aria-label="World name" value={name} placeholder="World name (optional)" maxLength={80} onChange={e=>setName(e.target.value)}/><button disabled={!engine?.commandReady||busy} onClick={async()=>{if(!engine)return;setBusy(true);try{setStatus(await engine.archiveCurrentWorld(name));setRevision(x=>x+1);setName('');}finally{setBusy(false);}}}>Save this world</button></div>}
 {worlds.map(w=><div key={w.id} className="flex items-center justify-between gap-2 py-2"><div><b>{w.name}</b><small className="block">{new Date(w.savedAt).toLocaleString()} · {w.source==='lab'?'Lab':'Campaign'}</small></div><button disabled={!engine?.commandReady||busy||!!engine.game.testMode} onClick={async()=>{if(!engine)return;setBusy(true);try{const outcome=await engine.loadArchivedWorld(w.id);setStatus(outcome.message);setRevision(x=>x+1);if(outcome.applied)onLoaded?.();}finally{setBusy(false);}}}>Load</button></div>)}
 {!worlds.length&&!error&&<small>New games preserve your previous world here.</small>}
 {(error||status||busy)&&<p role="status">{error|| (busy?'Saving or loading…':status)}</p>}
 </details>;
}
