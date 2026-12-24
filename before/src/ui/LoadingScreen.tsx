import {useEffect,useState,useSyncExternalStore} from 'react';
import {loadProgress,STAGE_LABEL,type LoadSnapshot} from '@/game/loadProgress';
import {LOADING_TIPS,TIP_SECONDS} from '@/game/loadingTips';
import './loadingScreen.css';
/** Hearthwild loading screen. Shows from the moment a load starts until the first frame is drawn (loadProgress.finish()).
 * `pending` keeps it up before any load has been reported (page first paint), so there is no flash of empty canvas.
 * It never blocks: it renders nothing once a load is done or when nothing is loading, and gives up by itself after `giveUpSeconds`. */
const idle:LoadSnapshot=loadProgress.get();
export function LoadingScreen({pending=false,snapshot,giveUpSeconds=60}:{pending?:boolean;snapshot?:LoadSnapshot;giveUpSeconds?:number}){
 const live=useSyncExternalStore(loadProgress.subscribe,loadProgress.get,()=>idle);
 const s=snapshot??live;
 const [tip,setTip]=useState(0),[gaveUp,setGaveUp]=useState(false);
 const showing=s.phase==='loading'||(pending&&s.phase==='idle');
 useEffect(()=>{if(!showing)return;const t=window.setInterval(()=>setTip(n=>(n+1)%LOADING_TIPS.length),TIP_SECONDS*1000);return()=>window.clearInterval(t);},[showing]);
 useEffect(()=>{if(!showing)return;setGaveUp(false);const t=window.setTimeout(()=>setGaveUp(true),giveUpSeconds*1000);return()=>window.clearTimeout(t);},[showing,giveUpSeconds]);
 if(!showing||gaveUp)return null;
 const pct=Math.round(s.progress*100),label=s.label||'Preparing the valley';
 return <div className="hw-loading" role="status" aria-live="polite" aria-busy="true" aria-label="Loading Hearthwild" data-stage={s.stage??'start'}>
  <p className="hw-loading-kicker">A home on open ground</p>
  <h1 className="hw-loading-title">Hearthwild</h1>
  {s.note&&<p className="hw-loading-note">{s.note}</p>}
  <div className="hw-loading-bar" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}><i style={{width:pct+'%'}}/></div>
  <p className="hw-loading-stage">{label}…</p>
  <ol className="hw-loading-steps" aria-label="Loading steps">{s.plan.map(k=><li key={k} className={k===s.stage?'is-now':s.stage&&s.plan.indexOf(k)<s.plan.indexOf(s.stage)?'is-done':''}>{STAGE_LABEL[k]}</li>)}</ol>
  <p className="hw-loading-tip" key={tip}>{LOADING_TIPS[tip%LOADING_TIPS.length]}</p>
 </div>;
}
