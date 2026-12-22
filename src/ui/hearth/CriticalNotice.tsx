import {useEffect,useRef,useState} from 'react';
import {Swords,Wheat,Droplets,Snowflake,Home,MapPin,Bell,X} from 'lucide-react';
import type {Engine} from '@/game/engine';
import type {Alert,AlertKind} from './glanceModel';
import {alertAction} from './glance';
import {placeNames} from '../../game/settlements/placeNames';
import {scopeHalls} from './settlementScope';
import {raidSighting,advanceCriticalNotice,dismissCriticalNotice,initialCriticalNotice} from './criticalNoticeModel';
import {useEscapeClose} from './escapeStack';
import './criticalNotice.css';
const config={raiders:{icon:Swords,title:'Raiders in sight',label:'Sound the horn',tab:'work'},starving:{icon:Wheat,title:'People are starving',label:'Food',tab:'food'},thirsty:{icon:Droplets,title:'Drinking water',label:'Collect water',tab:'work'},freezing:{icon:Snowflake,title:'People are freezing',label:'Clothing and warmth',tab:'clothing'},exposed:{icon:Home,title:'People need shelter',label:'Village',tab:'work'}} as const;
/** Only a new genuinely critical incident interrupts the world view; warnings
 * stay on the normal HUD. Actual actors, count and location come from the game. */
export function CriticalNotice({engine,alerts,blocked,onVillage,onVisible}:{engine:Engine;alerts:readonly Alert[];blocked:boolean;onVillage:(tab:string)=>void;onVisible:(open:boolean)=>void}){
 const [state,setState]=useState(()=>initialCriticalNotice(alerts)),[idle,setIdle]=useState(true),[presented,setPresented]=useState<AlertKind|null>(null);
 const alertKey=alerts.map(a=>a.kind+':'+a.severity).join(','),timer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined),primary=useRef<HTMLButtonElement>(null);
 useEffect(()=>{setState(old=>advanceCriticalNotice(old,alerts,performance.now()));},[alertKey]);
 useEffect(()=>{const activity=()=>{setIdle(false);clearTimeout(timer.current);timer.current=setTimeout(()=>setIdle(true),750);};window.addEventListener('pointerdown',activity,true);window.addEventListener('keydown',activity,true);return()=>{window.removeEventListener('pointerdown',activity,true);window.removeEventListener('keydown',activity,true);clearTimeout(timer.current);};},[]);
 useEffect(()=>{if(presented&&!state.queue.includes(presented)){setPresented(null);return;}if(!presented&&!blocked&&idle&&state.queue[0])setPresented(state.queue[0]);},[state,presented,idle,blocked]);
 const a=alerts.find(a=>a.kind===presented&&a.severity==='critical'),view=a&&config[a.kind as keyof typeof config],open=!!a&&!!view&&!blocked;
 const close=()=>{if(!presented)return;setState(s=>dismissCriticalNotice(s,presented,performance.now()));setPresented(null);};
 useEscapeClose(close,open);
 useEffect(()=>{onVisible(open);if(open)primary.current?.focus();return()=>onVisible(false);},[open,onVisible]);
 if(!open||!a||!view)return null;
 const Icon=view.icon;
 const halls=a.kind==='raiders'&&a.at?scopeHalls(engine.game):[];
 const line=a.kind==='raiders'?raidSighting(a.count,a.at,halls,placeNames(engine.game,halls)):a.count;
 return <div className="hw-critical-back" role="presentation"><section className="hw-critical-sheet" data-critical-kind={a.kind} role="alertdialog" aria-modal="true" aria-label={a.title??view.title}>
  <button className="hw-critical-dismiss" type="button" onClick={close} aria-label="Dismiss"><X size={28}/></button>
  <span className="hw-critical-emblem"><Icon size={104} strokeWidth={1.25}/></span>
  <h1>{a.title??view.title}</h1><div className="hw-critical-count">{line}</div>
  <div className="hw-critical-actions"><button ref={primary} className="hw-primary" type="button" onClick={()=>{close();if(a.kind==='raiders'){if(a.at)alertAction(a,engine);void engine.dispatch({kind:'defense-horn',empire:true});}else onVillage(view.tab);}}>{a.kind==='raiders'?<Bell size={24}/>:<Icon size={24}/>} {view.label}</button>
   {a.at&&<button className="hw-btn-wide" type="button" onClick={()=>{close();alertAction(a,engine);}}><MapPin size={23}/>Look there</button>}</div>
 </section></div>;
}
