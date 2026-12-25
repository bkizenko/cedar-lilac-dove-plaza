import {every,stopEvery} from '@/game/restClock';
import {useEffect,useState} from 'react';
import {Wheat,Shield,Coins,Handshake,ChevronDown,Eye,Play,Pause} from 'lucide-react';
import {ADVISORS,advisorMode,advisorReport,type AdvisorMode} from '../../game/advisors';
import type {Engine} from '../../game/engine';
import './councilAdvisors.css';
const icons={food:Wheat,military:Shield,economy:Coins,diplomacy:Handshake};
const modes=[{id:'off',label:'Off',icon:Pause},{id:'advise',label:'Advise',icon:Eye},{id:'auto',label:'Auto',icon:Play}] as const;
/** Each seat is an existing authoritative utility advisor, not a pretend NPC.
 * Report the single highest-priority live action; show the detail on demand. */
export function AdvisorControls({engine}:{engine:Engine}){
 const [,setTick]=useState(0),[expanded,setExpanded]=useState<string|null>(null),[busy,setBusy]=useState<string|null>(null),[failure,setFailure]=useState('');
 useEffect(()=>{const timer=every(()=>setTick(n=>n+1),2500);return()=>stopEvery(timer);},[engine]);
 const report=advisorReport(engine.game);
 return <section className="hw-advisor-seats" aria-label="Council advisors">{ADVISORS.map(id=>{const Icon=icons[id],mode=advisorMode(engine.game,id),open=expanded===id;return <article className={'hw-advisor-seat advisor-'+id} key={id} data-mode={mode}>
  <button type="button" className="hw-advisor-face" aria-expanded={open} onClick={()=>setExpanded(open?null:id)}><span className="hw-advisor-emblem"><Icon size={46} strokeWidth={1.5}/></span><span className="hw-advisor-name">{id}</span><ChevronDown size={19} className={open?'is-open':''}/></button>
  {mode!=='off'&&<p className="hw-advisor-state">{report[id].line}</p>}
  <div className="hw-advisor-modes" role="group" aria-label={id+' advisor mode'}>{modes.map(({id:value,label,icon:ModeIcon})=><button key={value} type="button" aria-pressed={mode===value} disabled={busy!==null} onClick={async()=>{setBusy(id);setFailure('');try{const r=await engine.dispatch({kind:'advisor-mode',advisor:id,mode:value as AdvisorMode});if(!r.accepted)setFailure(r.reason);engine.pushHud();setTick(n=>n+1);}catch{setFailure('Could not change advisor.');}finally{setBusy(null);}}}><ModeIcon size={14}/>{label}</button>)}</div>
  {open&&mode!=='off'&&<small className="hw-advisor-detail">{report[id].detail}</small>}
 </article>;})}{failure&&<p role="status" className="hw-advisor-error">{failure}</p>}</section>;
}
