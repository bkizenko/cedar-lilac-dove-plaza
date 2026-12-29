import './journeys.css';
import {useEffect,useRef,useState} from 'react';
import {Map as MapIcon,Compass,Handshake,Home,Orbit,X} from 'lucide-react';
import type {Engine} from '@/game/engine';
import type {HudSnapshot} from '@/game/types';
import {cx,IconBtn} from './kit';
import {MinimapCard} from './parts';
import {focusSettlement} from './settlementScope';
import {useEscapeClose} from './escapeStack';
import {ExplorersPanel,explorersSummary} from './explorationParties';
import {ExpeditionsPanel,expeditionsSummary} from './tradeExpeditions';
import {JournalPanel,journalSummary} from './journalPanel';
import {UnderAttack} from '../FightOverlay';
import {VisitingTrader,waitingTrader} from '../VisitingTrader';

/** Home and our towns on other worlds, over the map: press one and you are there. Shown once there is somewhere to go. */
function Worlds({engine}:{engine:Engine}){
 const [going,setGoing]=useState<number|null|undefined>(undefined),list=engine.worlds();if(!list.length)return null;
 return <div className="hw-worlds" role="group" aria-label="Worlds">{list.map(w=><button key={w.id??'home'} type="button" aria-pressed={w.here} disabled={w.here||going!==undefined} title={w.here?`You are here`:`Go to ${w.name}`} onClick={()=>{setGoing(w.id);void engine.switchWorld(w.id).finally(()=>setGoing(undefined));}}>{w.id===null?<Home size={16}/>:<Orbit size={16}/>}<span>{going===w.id?'…':w.name}</span></button>)}</div>;
}
type Tab='map'|'journeys'|'trader';
type JourneyTab='explorers'|'expeditions'|'journal';
/** The map dock (bottom right). One strip of tabs, then ONE body under it: the minimap, or the Journeys panel (Explorers and Expeditions as its two tabs),
 *  or the visiting trader's card. Nothing is ever drawn over the minimap except its own corner controls (rule 12), and Explorers and Expeditions
 *  share one control (rule 13). Home (centre the view on the village) sits at the end of the strip. Escape returns to the map. */
export function MapDock({hud,engine,hallId=null,collapsed,setCollapsed,phoneMap,onPhoneMapClose,onNeighbours}:{hud:HudSnapshot;engine:Engine|null;hallId?:number|null;collapsed:boolean;setCollapsed:(v:boolean)=>void;phoneMap:boolean;onPhoneMapClose:()=>void;onNeighbours:()=>void}){
 const [tab,setTab]=useState<Tab>('map'),[jr,setJr]=useState<JourneyTab>('explorers');
 const openJourneys=useRef<HTMLButtonElement>(null);
 const dock=useRef<HTMLDivElement>(null);
 // The map can grow by a whole row when another hall is founded. Reserve
 // its actual position for alerts, including scaled controls and map keys.
 useEffect(()=>{
  const el=dock.current,root=el?.closest<HTMLElement>('.hw');
  const clock=root?.querySelector<HTMLElement>('.hw-top-right');
  if(!el||!root||!clock||typeof ResizeObserver==='undefined')return;
  let last=-1;
  const measure=()=>{
   const room=Math.max(0,Math.floor(el.getBoundingClientRect().top-clock.getBoundingClientRect().bottom));
   if(room===last)return;
   last=room;root.style.setProperty('--hw-alert-room',room+'px');
  };
  const observer=new ResizeObserver(measure);
  observer.observe(el);observer.observe(clock);observer.observe(root);
  window.addEventListener('resize',measure);measure();
  return ()=>{observer.disconnect();window.removeEventListener('resize',measure);root.style.removeProperty('--hw-alert-room');};
 },[]);
 const g=engine?.game,founding=!!hud.founding;
 const ex=g&&!founding?explorersSummary(g):{out:0,alert:null},tr=g&&!founding?expeditionsSummary(g):{available:false,out:0,offers:0};
 const trader=!!g&&!founding&&!!waitingTrader(g),jn=g&&!founding?journalSummary(engine):{on:false,leads:0,out:0};
 useEffect(()=>{if(tab==='trader'&&!trader)setTab('map');},[tab,trader]);
 const closePanel=()=>{setTab('map');if(tab==='journeys')openJourneys.current?.focus();};
 useEscapeClose(closePanel,tab!=='map');
 const pages:{id:JourneyTab;label:string;short:string;n:number}[]=[
  {id:'explorers',label:'Explorers',short:'Scout',n:ex.out},
  {id:'expeditions',label:'Expeditions',short:'Trade',n:tr.out+tr.offers},
 ];
 if(jn.on)pages.push({id:'journal',label:'Journal',short:'Log',n:jn.leads+jn.out});
 const active=pages.findIndex(p=>p.id===jr);
 useEffect(()=>{if(active<0)setJr('explorers');},[active]);
 const count=ex.out+tr.out+tr.offers+jn.out,mapOn=tab==='map'&&!collapsed;
 const pickMap=()=>{if(tab!=='map'){setTab('map');setCollapsed(false);}else setCollapsed(!collapsed);};
 const journeysLabel=`Journeys${ex.out+tr.out?`, ${ex.out+tr.out} out`:''}${tr.offers?`, ${tr.offers} offer${tr.offers>1?'s':''}`:''}${ex.alert?`. ${ex.alert}`:''}`;
 return <div ref={dock} className={cx('hw-map-wrap hw-mapdock',collapsed&&tab==='map'&&'is-collapsed')} data-tab={tab}>
  <UnderAttack engine={engine}/>
  <div className="hw-mapdock-strip">
   <div role="tablist" aria-label="Map dock">
    <button type="button" role="tab" data-tab="map" className="hw-mapdock-tab" aria-selected={mapOn} aria-label={mapOn?'Hide map (Shift+M)':'Show map (Shift+M)'} title={mapOn?'Hide map (Shift+M)':'Show map (Shift+M)'} onClick={pickMap}><MapIcon size={24}/><span>Map</span></button>
    {!founding&&engine&&<button type="button" role="tab" data-tab="journeys" ref={openJourneys} className={cx('hw-mapdock-tab',ex.alert&&'t-warn')} aria-selected={tab==='journeys'} aria-label={journeysLabel} title={ex.alert??'Explorers, trade expeditions and the journal'} onClick={()=>setTab(t=>t==='journeys'?'map':'journeys')}><Compass size={24}/><span>Journeys</span>{(count>0||!!ex.alert)&&<i className={cx('hw-ctl-badge',ex.alert&&'t-bad')}>{ex.alert?'!':count}</i>}</button>}
    {trader&&<button type="button" role="tab" data-tab="trader" className="hw-mapdock-tab t-warn" aria-selected={tab==='trader'} aria-label="Trader at your village" title="A trader is waiting at your village" onClick={()=>setTab(t=>t==='trader'?'map':'trader')}><Handshake size={24}/><i className="hw-ctl-badge">1</i></button>}
   </div>
   {!founding&&<IconBtn small label="Home" tip="Centre the view on this settlement" onClick={()=>engine&&focusSettlement(engine,hallId)}><Home size={24}/></IconBtn>}
  </div>
  {ex.alert&&tab!=='journeys'&&<p className="hw-mapdock-alert" role="status" aria-live="polite" title={ex.alert}>{ex.alert}</p>}
  {!founding&&engine&&tab==='map'&&<Worlds engine={engine}/>}
  {mapOn&&<MinimapCard hud={hud} engine={engine} onNeighbours={onNeighbours} onCollapse={()=>setCollapsed(true)}/>}
  {tab==='journeys'&&engine&&<section className="hw-journeys" aria-label="Journeys">
   <header><div role="tablist" aria-label="Journeys" onKeyDown={e=>{
     const n=pages.length,index=e.key==='Home'?0:e.key==='End'?n-1:e.key==='ArrowLeft'?(active+n-1)%n:e.key==='ArrowRight'?(active+1)%n:-1;
     if(index<0)return;
     e.stopPropagation();e.preventDefault();setJr(pages[index].id);
     e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]')[index]?.focus();
    }}>
     {pages.map(({id,label,short,n})=><button key={id} type="button" role="tab" className="hw-mapdock-tab" aria-label={n?`${label}, ${n}`:label} title={label} aria-selected={jr===id} tabIndex={jr===id?0:-1} onClick={()=>setJr(id)}>
      <span className="hw-jr-wide">{label}</span><span className="hw-jr-short">{short}</span>{n>0&&<sup>{n}</sup>}
     </button>)}
    </div><button type="button" className="hw-dock-x" aria-label="Close journeys" title="Close · Esc" onClick={closePanel}><X size={24}/></button></header>
   {jr==='journal'&&jn.on?<JournalPanel engine={engine}/>:jr==='expeditions'?<ExpeditionsPanel engine={engine}/>:<ExplorersPanel engine={engine}/>}
  </section>}
  {tab==='trader'&&engine&&<div className="hw-mapdock-trader hw-legacy"><VisitingTrader engine={engine}/></div>}
  {phoneMap&&<MinimapCard phone hud={hud} engine={engine} onNeighbours={onNeighbours} onClose={onPhoneMapClose}/>}
 </div>;
}
