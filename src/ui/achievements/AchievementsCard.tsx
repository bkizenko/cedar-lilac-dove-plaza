import {useEffect,useState} from 'react';
import {Medal} from 'lucide-react';
import {DockSlot} from '../hearth/HandleDock';
import type {Engine} from '../../game/engine';
import {ACHIEVEMENT_FACTS,type AchievementGroup} from '../../game/achievementFacts';
import {loadUnlocked} from '../achievementStore';
import './achievements.css';
const GROUPS:AchievementGroup[]=['Hearth','Land and craft','Buildings','People and trade','Ages','Shame'];
const profile=()=>{try{return loadUnlocked(window.localStorage);}catch{return new Set<string>();}};
/** Deeds: the achievements panel. Reachable from the Realm menu (a handle in the Realm group, no new top-level button). Lists every achievement
 * with what earns it; earned ones show the year (this village) or "earlier game" (profile). Hidden ones stay "?" until earned. Shame is shown
 * plainly and earns nothing. Reads the owner read model so it works over the worker boundary. */
function Body({engine}:{engine:Engine}){
 const [now,setNow]=useState<{unlocked:string[];earned:Record<string,number>}>({unlocked:[],earned:{}});
 const [past,setPast]=useState<ReadonlySet<string>>(()=>profile());
 useEffect(()=>{
  let alive=true;
  const poll=async()=>{try{const r=await engine.readModel({kind:'achievements'});if(alive&&r.model.kind==='achievements')setNow({unlocked:r.model.unlocked,earned:r.model.earned??{}});}catch{/* not ready */}setPast(profile());};
  void poll();const id=globalThis.setInterval(()=>void poll(),2000);return()=>{alive=false;globalThis.clearInterval(id);};
 },[engine]);
 const here=new Set(now.unlocked),total=ACHIEVEMENT_FACTS.filter(a=>a.kind==='deed').length;
 const got=ACHIEVEMENT_FACTS.filter(a=>a.kind==='deed'&&(here.has(a.key)||past.has(a.key))).length;
 return <div className="hw-deeds">
  <small>{got} of {total} deeds earned across all your games</small>
  {GROUPS.map(g=>{const list=ACHIEVEMENT_FACTS.filter(a=>a.group===g);if(!list.length)return null;
   return <section key={g} aria-label={g}><h4>{g}</h4>
    {list.map(a=>{const mine=here.has(a.key),earlier=!mine&&past.has(a.key),done=mine||earlier,veiled=a.hidden&&!done,yr=now.earned[a.key];
     return <div key={a.key} className={'hw-deed'+(done?' is-done':'')+(a.kind==='shame'?' is-shame':'')} data-key={a.key}>
      <b>{veiled?'?':a.title}</b><span className="hw-deed-state">{mine?(yr?`Year ${yr}`:'Earned'):earlier?'Earlier game':'Not yet'}</span>
      <p>{veiled?'A hidden deed.':a.text}</p></div>;})}
   </section>;})}
 </div>;
}
export function AchievementsCard({engine}:{engine:Engine|null}){
 if(!engine)return null;
 return <DockSlot id="deeds" order={8} label="Deeds" icon={<Medal size={24}/>} ariaLabel="Show achievements" title="Achievements"><Body engine={engine}/></DockSlot>;
}
