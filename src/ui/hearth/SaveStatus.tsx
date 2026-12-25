import {every,stopEvery} from '@/game/restClock';
import {UpdateReady} from './UpdateReady';
import {useEffect,useState} from 'react';
import {parseStoredSave} from '../../game/storageCodec';
import {labSaveKey} from '../../game/save';
import {SAVE_KEY} from '../../game/constants';
import {saveStorage,saveStorageStatus} from '../../game/saveStore';
import type {Engine} from '../../game/engine';
import {ageText,autosaveLine,slotInfo,type SaveSlotInfo,type SaveSlotKind} from '../saveStatus';
/** Menu > Game save trust: saved copies with age and generator version, plus plain autosave health. Reads storage headers only. */
const SLOTS:[SaveSlotKind,string][]=[['latest',SAVE_KEY],['backup',SAVE_KEY+':bak'],['protected',SAVE_KEY+':protected']];
export function readSlots(storage:Pick<Storage,'getItem'>,lab=false):SaveSlotInfo[]{
 const out:SaveSlotInfo[]=[];
 for(const [kind,key] of (lab?[['test-lab',labSaveKey()],['lab-auto',labSaveKey(true)]] as [SaveSlotKind,string][]:SLOTS)){try{const raw=storage.getItem(key);if(!raw)continue;const info=slotInfo(kind,parseStoredSave(raw));if(info)out.push(info);}catch{/* unreadable copy is simply not listed */}}
 return out;
}
export function SaveStatus({engine,refresh=0}:{engine:Engine|null;refresh?:number}){
 const [slots,setSlots]=useState<SaveSlotInfo[]>([]),[now,setNow]=useState(()=>Date.now());
 useEffect(()=>{try{setSlots(readSlots(saveStorage,!!engine?.game.testMode));}catch{setSlots([]);}setNow(Date.now());},[refresh,engine]);
 useEffect(()=>{const t=every(()=>{setNow(Date.now());try{setSlots(readSlots(saveStorage,!!engine?.game.testMode));}catch{/* keep last */}},20000);return()=>stopEvery(t);},[engine]);
 let auto:ReturnType<typeof autosaveLine>|null=null;
 try{if(engine){const r=engine.autosave.report();auto=autosaveLine({mode:r.mode,failure:r.lastFailure,failedCommits:r.counts.failed,nextAttemptMs:r.recovery.nextAttemptInMilliseconds,testMode:engine.game.testMode});}}catch{auto=null;}
 let storageNote:string|undefined;
 try{const st=saveStorageStatus();storageNote=st.failures.length?`Large-save storage problem: ${st.failures[st.failures.length-1].kind.replace(/-/g,' ')}. Your last good copy is kept; use Export village to keep a file.`:st.idbKeys.length?'Large village saves are kept in browser database storage.':undefined;}catch{storageNote=undefined;}
 return <>
  {engine&&<UpdateReady engine={engine}/>}
  <SaveStatusView slots={slots} now={now} auto={auto} storageNote={storageNote} lab={!!engine?.game.testMode}/>
 </>;
}
export function SaveStatusView({slots,now,auto,storageNote,lab=false}:{slots:SaveSlotInfo[];now:number;auto:ReturnType<typeof autosaveLine>|null;storageNote?:string;lab?:boolean}){
 return <div className="hw-save-status" aria-label="Save status">
  {auto&&<p role="status" className={`hw-save-line t-${auto.tone}`}><strong>{auto.text}</strong>{auto.detail&&<span>{auto.detail}</span>}</p>}
  {slots.length>0?<ul className="hw-save-slots">{slots.map(s=><li key={s.kind}><b>{s.label}</b><span>{ageText(s.savedAt,now)}</span>{s.year!==null&&<span data-save-year>Year {s.year}</span>}{s.people!==null&&<span data-save-people>{s.people} {s.people===1?'person':'people'}</span>}<span>Seed {s.seed??'?'}</span><span>Gen {s.generation??1}</span></li>)}</ul>:<p className="hw-save-empty">No saved copy yet. Press Save to keep this village.</p>}
  {storageNote&&<p className="hw-save-note" role="status">{storageNote}</p>}
  <p className="hw-save-note">{lab?'Load test run opens the saved Test Lab copy. The original village is separate.':'Load opens the newest readable copy below; Restore checkpoint first saves this village, then opens the Protected copy. Loading an older village never changes its terrain.'}</p>
 </div>;
}
