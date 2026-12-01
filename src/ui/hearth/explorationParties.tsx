import {useState} from 'react';
import {WindReadout} from '../WindReadout';
import type {Engine} from '@/game/engine';
import {dispatchExploration,explorationCandidates,explorationIssue,explorationPackLimit,explorationParties,explorationStatus,recallExploration,EXPLORATION_RULES} from '@/game/explorationParties';
/** Pick named residents and supplies, send a land or water party out, and watch it forage, camp and report. */
export function ExplorationParties({engine}:{engine:Engine}){
 const g=engine.game,[open,setOpen]=useState(false),[mode,setMode]=useState<'land'|'sea'>('land'),[crew,setCrew]=useState(3),[food,setFood]=useState(60),[msg,setMsg]=useState('');
 const [picked,setPicked]=useState<number[]|null>(null);
 const out=explorationParties(g),cand=explorationCandidates(g).filter(c=>!c.issue);
 if(!open)return <button className="hud-panel pointer-events-auto absolute right-4 bottom-60 z-30 rounded-xl px-3 py-2 min-h-11" onClick={()=>setOpen(true)}>Explorers{out.length?` · ${out.length} out`:''}</button>;
 const ids=(picked??cand.slice(0,crew).map(c=>c.id)).filter(id=>cand.some(c=>c.id===id)).slice(0,EXPLORATION_RULES.maxCrew);
 const order={mode,members:ids,provisions:Math.min(food,explorationPackLimit(Math.max(1,ids.length)))},issue=explorationIssue(g,order);
 const toggle=(id:number)=>setPicked(ids.includes(id)?ids.filter(i=>i!==id):[...ids,id]);
 return <div className="hud-panel pointer-events-auto absolute right-4 bottom-60 z-30 max-w-xs rounded-xl p-3 text-sm">
  <p>Exploration party</p>
  <label>By <select value={mode} onChange={e=>setMode(e.target.value as 'land'|'sea')}><option value="land">land</option><option value="sea">boat</option></select></label>
  {mode==='sea'&&<p className="text-xs text-parchment-dim"><WindReadout engine={engine}/> Sails run with the wind and beat slowly against it; oars are steady but tire the crew.</p>}
  <div className="max-h-28 overflow-auto">{cand.map(c=><label key={c.id} className="block min-h-8"><input type="checkbox" checked={ids.includes(c.id)} onChange={()=>toggle(c.id)}/> {c.name}</label>)}</div>
  <label>Food <input type="number" min={1} max={explorationPackLimit(Math.max(1,ids.length))} value={food} onChange={e=>{setFood(Math.max(1,+e.target.value||1));setCrew(ids.length);}} className="w-16"/></label>
  <button className="m-1 min-h-11 border rounded px-2" disabled={!!issue} title={issue||'They stay out, live off the land and come back when supplies or health run low'} onClick={()=>{setMsg(dispatchExploration(g,order).reason);setPicked(null);engine.pushHud();}}>Send out</button>
  {issue&&<p className="text-xs text-parchment-dim">{issue}</p>}
  {msg&&<p role="status">{msg}</p>}
  {out.map(p=><div key={p.id} className="border-t mt-1 pt-1"><p>{explorationStatus(g,p)}</p>
   {p.journal.slice(-3).map((t,i)=><p key={i} className="text-xs">{t}</p>)}
   {p.phase==='out'&&<button className="min-h-11 border rounded px-2" onClick={()=>{recallExploration(g,p.id);engine.pushHud();}}>Recall</button>}</div>)}
  <button className="min-h-11 px-2" onClick={()=>setOpen(false)}>Close</button>
 </div>;
}
