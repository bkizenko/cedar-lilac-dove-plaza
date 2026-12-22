import {useMemo,useState,useEffect} from 'react';
import {Wheat,Shield,Coins,Handshake} from 'lucide-react';
import {ADVISORS,advisorMode,advisorReport,type AdvisorMode} from '../../game/advisors';
import type {Engine} from '../../game/engine';
const icons={food:Wheat,military:Shield,economy:Coins,diplomacy:Handshake};
export function AdvisorControls({engine}:{engine:Engine}){
 const [tick,setTick]=useState(0),[open,setOpen]=useState(false);
 useEffect(()=>{if(!open)return;const timer=setInterval(()=>setTick(n=>n+1),2500);return()=>clearInterval(timer);},[open]);
 const report=useMemo(()=>open?advisorReport(engine.game):null,[engine,open,tick]);
 return <details className="hw-card" onToggle={e=>setOpen(e.currentTarget.open)}><summary><b>Advisors</b></summary>{report&&ADVISORS.map(id=>{const Icon=icons[id],mode=advisorMode(engine.game,id);return <div key={id} style={{borderTop:'1px solid #ffffff20',padding:'8px 0'}}>
 <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:8}}><b style={{display:'flex',gap:6,alignItems:'center',textTransform:'capitalize'}}><Icon size={19}/>{id}</b><select aria-label={id+' advisor'} value={mode} onChange={async e=>{await engine.dispatch({kind:'advisor-mode',advisor:id,mode:e.target.value as AdvisorMode});setTick(n=>n+1);engine.pushHud();}}><option value="off">Off</option><option value="advise">Advise</option><option value="auto">Auto</option></select></div>
 {mode!=='off'&&<><small>{report[id].line}</small><small style={{display:'block',opacity:.8}}>{report[id].detail}</small></>}
 </div>;})}</details>;
}
