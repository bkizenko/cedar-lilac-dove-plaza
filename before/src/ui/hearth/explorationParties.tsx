import {playerSeaVoyages} from '@/game/playerSeaVoyages';
import {useState} from 'react';
import {WindReadout} from '../WindReadout';
import type {Engine} from '@/game/engine';
import type {Game} from '@/game/sim';
import {PartyTongueWarning} from '../languages/Warnings';
import {explorationAlerts,autoExplorationMembers,explorationCandidates,explorationIssue,explorationPackLimit,explorationParties,explorationStatus,EXPLORATION_RULES} from '@/game/explorationParties';
/** What the Journeys tab shows for explorers without opening it: how many parties are out, and the standing recall warning (kept until the player recalls or the danger passes). */
export function explorersSummary(g:Game):{out:number;alert:string|null}{
 const out=playerSeaVoyages(g).length+explorationParties(g).length+g.state.units.filter(u=>u.team===0&&u.hp>0&&u.expedition&&!u.expedition.returning&&u.order==='explore').length,alerts=explorationAlerts(g);
 return {out,alert:alerts.length?`Recall advised: ${alerts[0].text}${alerts.length>1?` (+${alerts.length-1})`:''}`:null};
}
/** Explorers tab of the Journeys panel (map dock): pick named residents and supplies, send a land or water party out, and watch it forage, camp and report. */
export function ExplorersPanel({engine}:{engine:Engine}){
 const g=engine.game,[mode,setMode]=useState<'land'|'sea'>('land'),[gear,setGear]=useState(''),[food,setFood]=useState<number|''>(60),[msg,setMsg]=useState('');
 const [picked,setPicked]=useState<number[]|null>(null);
 const [advanced,setAdvanced]=useState(false);
 const hallId=engine.activeSettlementHall??undefined;
 const out=explorationParties(g),cand=explorationCandidates(g,hallId).filter(c=>!c.issue),alerts=explorationAlerts(g);
 const recall=async(command:{kind:'recall-explorer';unitId:number}|{kind:'recall-exploration';partyId:number;sea?:boolean})=>{
   const result=await engine.dispatch(command);
   setMsg(result.reason);
 };
 const maxCrew=mode==='sea'?5:EXPLORATION_RULES.maxCrew;
 const ids=(picked??autoExplorationMembers(g,{mode,hallId,crew:3})).filter(id=>cand.some(c=>c.id===id)).slice(0,maxCrew);
 const capacity=explorationPackLimit(Math.max(1,ids.length)),packed=food===''?'':Math.min(food,capacity,Math.floor(g.tribe(0).food));
 const arms=(['spears','bows','blades'] as const).flatMap(weapon=>Array.from({length:Math.min(ids.length,g.tribe(0)[weapon]||0)},(_,i)=>({weapon,weapons:i+1,key:weapon+(i+1)})));
 const selected=mode==='sea'?undefined:arms.find(a=>a.key===gear);
 const order={mode,members:picked===null?[]:ids,hallId,crew:ids.length||3,provisions:Number(packed),...(selected?{weapon:selected.weapon,weapons:selected.weapons}:{})};
 const issue=picked!==null&&ids.length<2?'Choose at least 2 adults.':mode==='land'&&gear&&!selected?'Choose available equipment for this crew.':explorationIssue(g,order);
 const toggle=(id:number)=>{setMsg('');setPicked(ids.includes(id)?ids.filter(i=>i!==id):[...ids,id]);};
 return <div data-meet-floor className="hw-jr-form" role="tabpanel" aria-label="Explorers">
  <div className="hw-jr-row"><button type="button" className={'hw-ctl-s'+(mode==='land'?' t-on':'')} onClick={()=>setMode('land')}>Land</button><button type="button" className={'hw-ctl-s'+(mode==='sea'?' t-on':'')} onClick={()=>setMode('sea')}>Boat</button><button type="button" className="hw-ctl-s" onClick={()=>setAdvanced(!advanced)} aria-expanded={advanced}>Crew</button></div>
  {advanced&&<><div className="hw-jr-fields">

   <label>Food<input type="number" min={1} max={capacity} value={packed} onChange={e=>setFood(e.target.value===''?'':Math.min(capacity,Math.max(1,Math.floor(+e.target.value))))}/></label>
   {mode==='land'&&<label>Equipment<select value={gear} onChange={e=>setGear(e.target.value)}>
    <option value="">None</option>
    {gear&&!selected&&<option value={gear} disabled>Unavailable</option>}
    {arms.map(a=><option key={a.key} value={a.key}>{a.weapons} {a.weapons===1?a.weapon.slice(0,-1):a.weapon}</option>)}
   </select></label>}
  </div>
  <div className="hw-jr-summary"><b>Crew · {ids.length}/{maxCrew}</b><span>Food limit {capacity}</span></div>
  <div className="hw-jr-list hw-jr-crew" role="group" aria-label="Who goes">
   {cand.map(c=><label key={c.id} title={c.name}><input type="checkbox" checked={ids.includes(c.id)} disabled={!ids.includes(c.id)&&ids.length>=maxCrew} onChange={()=>toggle(c.id)}/><span>{c.name}</span></label>)}
   {!cand.length&&<p className="hw-jr-dim">No available adults.</p>}
  </div>
  </>}
  <button type="button" className="hw-ctl-s hw-jr-send" disabled={!!issue} title={issue||'Explorers forage and camp until recalled. They gather food, camp and build rafts as needed.'} onClick={async()=>{const r=await engine.dispatch({kind:'dispatch-exploration',order});setMsg(r.reason);if(r.accepted){setPicked(null);setGear('');}engine.pushHud();}}>Explore{ids.length?` · ${ids.length} ${ids.length===1?'person':'people'}`:''}</button>
  {advanced&&mode==='sea'&&<div className="hw-jr-dim"><WindReadout engine={engine} compact/> Sails follow the wind. Rowing tires the crew.</div>}
  {advanced&&!issue&&<PartyTongueWarning engine={engine} members={ids}/>}
  {issue&&<p role="status" className="hw-jr-warn">{out.length||playerSeaVoyages(g).length?'Next crew · ':''}{issue}</p>}
  {msg&&<p role="status">{msg}</p>}
  {playerSeaVoyages(g).map(p=><div key={p.id} className="hw-jr-item"><p>{p.landOrder?'Land':'Boat'} · {p.members.length} crew · {Math.round(p.food)} food</p><p className="hw-jr-dim">{p.status}</p>{p.siteProposal&&!p.colonyApproved&&<><p title={p.siteProposal.reason}>New town site</p><div className="hw-jr-row"><button type="button" className="hw-ctl-s" onClick={async()=>{const r=await engine.dispatch({kind:'explorer-colony',partyId:p.id,accept:true,sea:true});setMsg(r.reason);}}>Found town</button><button type="button" className="hw-ctl-s" onClick={()=>{void engine.dispatch({kind:'explorer-colony',partyId:p.id,accept:false,sea:true});}}>Keep scouting</button></div></>}{p.phase!=='returning'&&<button type="button" className="hw-ctl-s" onClick={()=>{void recall({kind:'recall-exploration',partyId:p.id,sea:true});}}>Recall</button>}</div>)}
  {out.map(p=><div key={p.id} className="hw-jr-item"><p>{explorationStatus(g,p)}</p>
   {p.phase==='out'&&p.siteProposal&&!p.colonyApproved&&<><p title={p.siteProposal.reason}>New town site · {p.siteProposal.reason}</p><div className="hw-jr-row"><button type="button" className="hw-ctl-s" onClick={async()=>{const r=await engine.dispatch({kind:'explorer-colony',partyId:p.id,accept:true});setMsg(r.reason);}}>Found town</button><button type="button" className="hw-ctl-s" onClick={()=>{void engine.dispatch({kind:'explorer-colony',partyId:p.id,accept:false});}}>Keep scouting</button></div></>}
   {p.phase==='out'&&p.colonyApproved&&<p>Founding town</p>}
   {p.phase==='out'&&p.alert&&<p role="alert" className="hw-jr-warn">{p.alert}</p>}
   {advanced&&p.journal.slice(-1).map((t,i)=><p key={i} className="hw-jr-dim">{t}</p>)}
   {p.phase==='out'&&<div className="hw-jr-row"><button type="button" className={`hw-ctl-s${p.alert?' t-warn':''}`} onClick={()=>{void recall({kind:'recall-exploration',partyId:p.id});}}>Recall</button></div>}</div>)}
  {g.state.units.filter(u=>u.team===0&&u.hp>0&&u.expedition&&!u.expedition.returning&&u.order==='explore').map(u=>{const a=alerts.find(a=>a.kind==='unit'&&a.id===u.id);return <div key={u.id} className="hw-jr-item"><p>{u.name||'Explorer'} · {Math.round(u.expedition!.food)} food</p>{a&&<p className="hw-jr-warn">{a.text}</p>}<button type="button" className="hw-ctl-s" onClick={()=>void recall({kind:'recall-explorer',unitId:u.id})}>Recall</button></div>;})}
 </div>;
}
