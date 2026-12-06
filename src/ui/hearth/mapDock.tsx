import {useEffect,useState} from 'react';
import {Map as MapIcon,Compass,Handshake,Home,X} from 'lucide-react';
import type {Engine} from '@/game/engine';
import type {HudSnapshot} from '@/game/types';
import {cx,IconBtn} from './kit';
import {MinimapCard} from './parts';
import {useEscapeClose} from './escapeStack';
import {ExplorersPanel,explorersSummary} from './explorationParties';
import {ExpeditionsPanel,expeditionsSummary} from './tradeExpeditions';
import {JournalPanel,journalSummary} from './journalPanel';
import {VisitingTrader,waitingTrader} from '../VisitingTrader';

type Tab='map'|'journeys'|'trader';
/** The map dock (bottom right). One strip of tabs, then ONE body under it: the minimap, or the Journeys panel (Explorers and Expeditions as its two tabs),
 *  or the visiting trader's card. Nothing is ever drawn over the minimap except its own corner controls (rule 12), and Explorers and Expeditions
 *  share one control (rule 13). Home (centre the view on the village) sits at the end of the strip. Escape returns to the map. */
export function MapDock({hud,engine,collapsed,setCollapsed,phoneMap,onPhoneMapClose,onNeighbours}:{hud:HudSnapshot;engine:Engine|null;collapsed:boolean;setCollapsed:(v:boolean)=>void;phoneMap:boolean;onPhoneMapClose:()=>void;onNeighbours:()=>void}){
 const [tab,setTab]=useState<Tab>('map'),[jr,setJr]=useState<'explorers'|'expeditions'|'journal'>('explorers');
 const g=engine?.game,founding=!!hud.founding;
 const ex=g&&!founding?explorersSummary(g):{out:0,alert:null},tr=g&&!founding?expeditionsSummary(g):{available:false,out:0,offers:0};
 const trader=!!g&&!founding&&!!waitingTrader(g),jn=g&&!founding?journalSummary(engine):{on:false,leads:0,out:0};
 useEffect(()=>{if(tab==='trader'&&!trader)setTab('map');},[tab,trader]);
 useEscapeClose(()=>setTab('map'),tab!=='map');
 const count=ex.out+tr.out+tr.offers+jn.out,mapOn=tab==='map'&&!collapsed;
 const pickMap=()=>{if(tab!=='map'){setTab('map');setCollapsed(false);}else setCollapsed(!collapsed);};
 const journeysLabel=`Journeys${ex.out+tr.out?`, ${ex.out+tr.out} out`:''}${tr.offers?`, ${tr.offers} offer${tr.offers>1?'s':''}`:''}${ex.alert?`. ${ex.alert}`:''}`;
 return <div className={cx('hw-map-wrap hw-mapdock',collapsed&&tab==='map'&&'is-collapsed')} data-tab={tab}>
  <div className="hw-mapdock-strip">
   <div role="tablist" aria-label="Map dock">
    <button type="button" role="tab" data-tab="map" className="hw-mapdock-tab" aria-selected={mapOn} aria-label={mapOn?'Hide map (Shift+M)':'Show map (Shift+M)'} title={mapOn?'Hide map (Shift+M)':'Show map (Shift+M)'} onClick={pickMap}><MapIcon size={24}/><span>Map</span></button>
    {!founding&&engine&&<button type="button" role="tab" data-tab="journeys" className={cx('hw-mapdock-tab',ex.alert&&'t-warn')} aria-selected={tab==='journeys'} aria-label={journeysLabel} title={ex.alert??'Explorers, trade expeditions and the journal'} onClick={()=>setTab(t=>t==='journeys'?'map':'journeys')}><Compass size={24}/><span>Journeys</span>{(count>0||!!ex.alert)&&<i className={cx('hw-ctl-badge',ex.alert&&'t-bad')}>{ex.alert?'!':count}</i>}</button>}
    {trader&&<button type="button" role="tab" data-tab="trader" className="hw-mapdock-tab t-warn" aria-selected={tab==='trader'} aria-label="Trader at your village" title="A trader is waiting at your village" onClick={()=>setTab(t=>t==='trader'?'map':'trader')}><Handshake size={24}/><i className="hw-ctl-badge">1</i></button>}
   </div>
   {!founding&&<IconBtn small label="Home" tip="Centre the view on your village (F)" onClick={()=>engine?.focusHome()}><Home size={24}/></IconBtn>}
  </div>
  {ex.alert&&tab!=='journeys'&&<p className="hw-mapdock-alert" role="status" aria-live="polite" title={ex.alert}>{ex.alert}</p>}
  {mapOn&&<MinimapCard hud={hud} engine={engine} onNeighbours={onNeighbours} onCollapse={()=>setCollapsed(true)}/>}
  {tab==='journeys'&&engine&&<section className="hw-journeys" aria-label="Journeys">
   <header><div role="tablist" aria-label="Journeys">
     <button type="button" role="tab" className="hw-mapdock-tab" aria-selected={jr==='explorers'} onClick={()=>setJr('explorers')}><span>Explorers{ex.out?` · ${ex.out}`:''}</span></button>
     <button type="button" role="tab" className="hw-mapdock-tab" aria-selected={jr==='expeditions'} onClick={()=>setJr('expeditions')}><span>Expeditions{tr.out+tr.offers?` · ${tr.out+tr.offers}`:''}</span></button>
     {jn.on&&<button type="button" role="tab" className="hw-mapdock-tab" aria-selected={jr==='journal'} onClick={()=>setJr('journal')}><span>Journal{jn.leads+jn.out?` · ${jn.leads+jn.out}`:''}</span></button>}
    </div><button type="button" className="hw-dock-x" aria-label="Close journeys" title="Close · Esc" onClick={()=>setTab('map')}><X size={24}/></button></header>
   {jr==='journal'&&jn.on?<JournalPanel engine={engine}/>:jr==='expeditions'?<ExpeditionsPanel engine={engine}/>:<ExplorersPanel engine={engine}/>}
  </section>}
  {tab==='trader'&&engine&&<div className="hw-mapdock-trader hw-legacy"><VisitingTrader engine={engine}/></div>}
  {phoneMap&&<MinimapCard phone hud={hud} engine={engine} onNeighbours={onNeighbours} onClose={onPhoneMapClose}/>}
 </div>;
}
