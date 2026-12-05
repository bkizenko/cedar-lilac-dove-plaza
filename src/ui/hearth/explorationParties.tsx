import {useState} from 'react';
import {WindReadout} from '../WindReadout';
import type {Engine} from '@/game/engine';
import type {Game} from '@/game/sim';
import {PartyTongueWarning} from '../languages/Warnings';
import {recallExplorer} from '@/game/journeys';
import {explorationAlerts,dispatchExploration,explorationCandidates,explorationIssue,explorationPackLimit,explorationParties,explorationStatus,recallExploration,EXPLORATION_RULES} from '@/game/explorationParties';
/** What the Journeys tab shows for explorers without opening it: how many parties are out, and the standing recall warning (kept until the player recalls or the danger passes). */
export function explorersSummary(g:Game):{out:number;alert:string|null}{
 const out=explorationParties(g).length,alerts=explorationAlerts(g);
 return {out,alert:alerts.length?`Recall advised: ${alerts[0].text}${alerts.length>1?` (+${alerts.length-1})`:''}`:null};
}
/** Explorers tab of the Journeys panel (map dock): pick named residents and supplies, send a land or water party out, and watch it forage, camp and report. */
export function ExplorersPanel({engine}:{engine:Engine}){
 const g=engine.game,[mode,setMode]=useState<'land'|'sea'>('land'),[crew,setCrew]=useState(3),[food,setFood]=useState(60),[msg,setMsg]=useState('');
 const [picked,setPicked]=useState<number[]|null>(null);
 const out=explorationParties(g),cand=explorationCandidates(g).filter(c=>!c.issue),alerts=explorationAlerts(g);
 const recallUnit=(id:number)=>{const u=g.state.units.find(u=>u.id===id);if(u)recallExplorer(g,u);engine.pushHud();};
 const ids=(picked??cand.slice(0,crew).map(c=>c.id)).filter(id=>cand.some(c=>c.id===id)).slice(0,EXPLORATION_RULES.maxCrew);
 const order={mode,members:ids,provisions:Math.min(food,explorationPackLimit(Math.max(1,ids.length)))},issue=explorationIssue(g,order);
 const toggle=(id:number)=>setPicked(ids.includes(id)?ids.filter(i=>i!==id):[...ids,id]);
 return <div data-meet-floor className="hw-jr-form" role="tabpanel" aria-label="Explorers">
  <div className="hw-jr-row"><label>By <select value={mode} onChange={e=>setMode(e.target.value as 'land'|'sea')}><option value="land">land</option><option value="sea">boat</option></select></label>
   <label>Food <input type="number" min={1} max={explorationPackLimit(Math.max(1,ids.length))} value={food} onChange={e=>{setFood(Math.max(1,+e.target.value||1));setCrew(ids.length);}}/></label></div>
  {mode==='sea'&&<p className="hw-jr-dim"><WindReadout engine={engine}/> Sails run with the wind and beat slowly against it; oars are steady but tire the crew.</p>}
  <div className="hw-jr-list" role="group" aria-label="Who goes">{cand.map(c=><label key={c.id}><input type="checkbox" checked={ids.includes(c.id)} onChange={()=>toggle(c.id)}/> {c.name}</label>)}</div>
  <div className="hw-jr-row"><button type="button" className="hw-ctl-s" disabled={!!issue} title={issue||'They stay out and live off the land until you recall them; you are warned when food, water or health run low'} onClick={()=>{setMsg(dispatchExploration(g,order).reason);setPicked(null);engine.pushHud();}}>Send out</button></div>
  {!issue&&<PartyTongueWarning engine={engine} members={ids}/>}
  {issue&&<p className="hw-jr-dim">{issue}</p>}
  {msg&&<p role="status">{msg}</p>}
  {out.map(p=><div key={p.id} className="hw-jr-item"><p>{explorationStatus(g,p)}</p>
   {p.phase==='out'&&p.alert&&<p role="alert" className="hw-jr-warn">Recall advised: {p.alert}. They stay out until you decide.</p>}
   {p.journal.slice(-3).map((t,i)=><p key={i} className="hw-jr-dim">{t}</p>)}
   {p.phase==='out'&&<div className="hw-jr-row"><button type="button" className={`hw-ctl-s${p.alert?' t-warn':''}`} onClick={()=>{recallExploration(g,p.id);engine.pushHud();}}>Recall</button></div>}</div>)}
  {alerts.filter(a=>a.kind==='unit').map(a=><div key={`u${a.id}`} className="hw-jr-item"><p role="alert" className="hw-jr-warn">Recall advised · {a.text}</p>
   <div className="hw-jr-row"><button type="button" className="hw-ctl-s t-warn" onClick={()=>recallUnit(a.id)}>Recall</button></div></div>)}
 </div>;
}
