import {every,stopEvery} from '@/game/restClock';
import {useEffect,useState,type CSSProperties} from 'react';
import {Medal} from 'lucide-react';
import {DockSlot,useDockClose} from '../hearth/HandleDock';
import {Screen} from '../hearth/screens';
import {Carved} from '../hearth/carved';
import type {Engine} from '../../game/engine';
import {ACHIEVEMENT_FACTS,type AchievementFact} from '../../game/achievementFacts';
import {AGE_NAMES} from '../../game/ladder/industry';
import {GameTooltip} from '../GameTooltip';
import {loadUnlocked} from '../achievementStore';
import {deedSign} from './deedIcon';
import './achievements.css';
const profile=()=>{try{return loadUnlocked(window.localStorage);}catch{return new Set<string>();}};
const DEEDS=ACHIEVEMENT_FACTS.filter(a=>a.kind==='deed'),SHAMES=ACHIEVEMENT_FACTS.filter(a=>a.kind==='shame');
export type DeedState={here:ReadonlySet<string>;/** key -> year in this village */years:Record<string,number>;/** earned in any game */past:ReadonlySet<string>};
function One({a,s}:{a:AchievementFact;s:DeedState}){
 const mine=s.here.has(a.key),done=mine||s.past.has(a.key),veiled=a.hidden&&!done,yr=s.years[a.key],when=mine?(yr?`Year ${yr}`:'Earned'):done?'In an earlier game':'';
 return <GameTooltip title={veiled?'A hidden deed':a.title} description={veiled?'Nobody has told you of it yet.':[a.text,when].filter(Boolean).join(' ')}><div className={'deed'+(done?' is-done':'')+(a.kind==='shame'?' is-shame':'')} data-key={a.key} tabIndex={0} aria-label={veiled?'A hidden deed':`${a.title}. ${a.text} ${when||'Not yet'}`}>
  <span className={'deed-medal'+(done?' is-done':'')}><Carved name={veiled?'lock':deedSign(a.key)} size={34}/></span><b>{veiled?'Hidden':a.title}</b></div></GameTooltip>;
}
/** Every deed by age, earned ones in metal, the share done on top. What a people should not be proud of stands last and is never counted. */
export function DeedPage({s}:{s:DeedState}){
 const done=(a:AchievementFact)=>s.here.has(a.key)||s.past.has(a.key),got=DEEDS.filter(done).length,share=got/DEEDS.length;
 return <div className="deeds">
  <div className="deeds-sum"><span className="deeds-ring" style={{'--share':share.toFixed(3)} as CSSProperties}><b>{Math.floor(share*100)}%</b></span><p>{got} of {DEEDS.length} deeds, in all your games</p></div>
  {AGE_NAMES.map((n,age)=>{const list=DEEDS.filter(a=>a.age===age);return list.length?<section key={n} aria-label={n}><h3>{n}<small>{list.filter(done).length}/{list.length}</small></h3><div className="deeds-row">{list.map(a=><One key={a.key} a={a} s={s}/>)}</div></section>:null;})}
  {SHAMES.some(done)&&<section aria-label="Remembered"><h3>Remembered</h3><div className="deeds-row">{SHAMES.filter(done).map(a=><One key={a.key} a={a} s={s}/>)}</div></section>}
 </div>;
}
function Body({engine}:{engine:Engine}){
 const [now,setNow]=useState<{unlocked:string[];earned:Record<string,number>}>({unlocked:[],earned:{}}),[past,setPast]=useState<ReadonlySet<string>>(()=>profile());
 useEffect(()=>{
  let alive=true;
  const poll=async()=>{try{const r=await engine.readModel({kind:'achievements'});if(alive&&r.model.kind==='achievements')setNow({unlocked:r.model.unlocked,earned:r.model.earned??{}});}catch{/* not ready */}if(alive)setPast(profile());};
  void poll();const id=every(()=>void poll(),2000);return()=>{alive=false;stopEvery(id);};
 },[engine]);
 return <DeedPage s={{here:new Set([...now.unlocked,...Object.keys(now.earned)]),years:now.earned,past}}/>;
}
function DeedScreen({engine}:{engine:Engine}){const close=useDockClose();return <Screen title="Deeds" icon={<Medal size={32}/>} onClose={()=>close?.('deeds')} wide><Body engine={engine}/></Screen>;}
/** Reached from the Realm menu, no button of its own. */
export function AchievementsCard({engine}:{engine:Engine|null}){
 if(!engine)return null;
 return <DockSlot id="deeds" order={8} label="Deeds" icon={<Medal size={24}/>} ariaLabel="Show achievements" title="Achievements" modal><DeedScreen engine={engine}/></DockSlot>;
}
