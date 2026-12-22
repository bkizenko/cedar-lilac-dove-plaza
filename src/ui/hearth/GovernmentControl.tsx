import {AdvisorControls} from './AdvisorControls';
import {SendSettlers} from '../settlements/SendSettlers';
import {useState} from 'react';
import type {EngineDispatchCommand} from '@/game/engineDispatch';
import {focusModeOf,type FocusMode} from '@/game/focusModes';
import {expansionHint} from '@/game/settlements/expansion';
import {settlementProgress} from '@/game/settlements/view';
import './governmentControl.css';
import {Landmark} from 'lucide-react';
import type {Engine} from '@/game/engine';
import {councilActivity} from '@/game/councilControl';

export function GovernmentControl({engine}:{engine:Engine}){
 const [busy,setBusy]=useState(false);
 const [feedback,setFeedback]=useState('');
 const g=engine.game,s=g.state,full=!!s.fullAutonomy,mode=focusModeOf(g);
 const survey=s.settlements?.parties?.find(p=>p.survey);
 const progress=settlementProgress(g).find(r=>r.key!=='approved-'+survey?.id);
 const change=async(command:EngineDispatchCommand)=>{
  if(busy)return;
  setBusy(true);
  try{
   const r=await engine.dispatch(command,{selectedUnitIds:[]},{notice:false});
   setFeedback(r.accepted?'':r.reason);
  }catch{setFeedback('Could not change control. Try again once the village has loaded.');}
  finally{setBusy(false);}
 };
 return <section className="hw-card" aria-label="Village government">
  <div className="hw-card-head"><Landmark size={24}/><h3>{full?'Council in charge':'Full autonomy'}</h3>
   <button type="button" className="hw-primary" aria-pressed={full} disabled={busy} onClick={()=>void change({kind:'set-full-autonomy',enabled:!full})}>{full?'Take back control':'Enable full autonomy'}</button>
  </div>
  <p>{full?councilActivity(engine.game):'The council can build, staff, trade and defend. Your orders come first.'}</p>
  <div className="hw-government-policies">
   <label>Town focus
    <select value={mode} disabled={busy} onChange={e=>void change({kind:'town-focus',mode:e.target.value as FocusMode})}>
     <option value="none">Normal</option>
     {s.settlements&&<option value="expansion">Expansion · New towns</option>}
     <option value="craft">Craft equipment</option>
     <option value="war">War footing</option>
    </select>
   </label>
   <label>Arriving settlers
    <select value={s.growthPolicy??'welcome'} disabled={busy} onChange={e=>void change({kind:'growth-policy',policy:e.target.value as NonNullable<typeof s.growthPolicy>})}>
     <option value="stable">Pause arrivals</option>
     <option value="welcome">Welcome settlers</option>
     <option value="eager">Enthusiastically welcome settlers</option>
     <option value="open">Actively invite settlers</option>
    </select>
   </label>
  </div>
  <AdvisorControls engine={engine}/>
  <SendSettlers engine={engine}/>
  {!survey&&mode==='expansion'&&<p className="hw-sub">At 80% capacity, families can found a self-governing town. They scout, gather and build. Keep four minutes of food in reserve.</p>}
  {progress?<p role="status"><strong>{progress.label}</strong> · {progress.detail}</p>:!survey&&mode==='expansion'&&<p role="status">{expansionHint(g)}</p>}
  {s.settlements?.parties?.some(p=>!p.approved)&&<p>Settlement requests in Realm → Halls</p>}
  {feedback&&<p role="status">{feedback}</p>}
 </section>;
}
