import {SizeTierButtons} from './SizeTierButtons';
import {FirstPersonOverlay} from './FirstPersonOverlay';
import {useCallback,useEffect,useState} from 'react';
import {Landmark,TriangleAlert,Handshake} from 'lucide-react';
import {UpdateReady} from './UpdateReady';
import type {Engine} from '@/game/engine';
import type {HudSnapshot} from '@/game/types';
import {knownSettlement} from '@/game/barter';
import {useLifecycleAction} from '../useLifecycleAction';
import {TestPanel} from '../TestPanel';
import {MapDock} from './mapDock';
import {PlacementUndoChip} from '../PlacementUndoChip';
import {HearthIdleStory} from '../HearthIdleStory';
import {TradeProposal} from '../TradeProposal';
import {ExcavationControls} from '../ExcavationControls';
import {TowerPlatformControls} from '../TowerPlatformControls';
import {GateRotationControl} from '../GateRotationControl';
import {RotateButtons} from './RotateButtons';
import {TradeBlock} from '../Hud';
import {UiThemeBoot} from '../uiTheme';
import {openNewGameScreen} from '../openStart';
import {StartupHint,TipsToggle} from './StartupHint';
import {PreviouslyCard} from './PreviouslyCard';
import {WhileAwayDigest} from '../WhileAwayDigest';
import {LoadedSaveCard} from '../LoadedSaveCard';
import {YearEndReview,YearDockCard} from '../YearEndReview';
import {FirstHourGoals} from '../FirstHourGoals.tsx';
import {QuietSeasonCue} from '../QuietSeasonCue';
import {SavedCue} from '../SavedCue';
import {OldSaveNoteCard} from './OldSaveNoteCard';
import {AlertPins,useGlanceAlerts} from './glance';
import {DisputeChip} from './DisputeChip';
import {WarPopup} from './WarPopup';
import {HelpScreen} from './helpScreen';
import {RoadsCard} from './roadsCard';
import {RealmCard} from '../realm/RealmCard';
import {QuestCard} from '../quests/QuestCard';
import {AchievementsCard} from '../achievements/AchievementsCard';
import {NeighboursCard} from '../neighbours/NeighboursCard';
import {SettlementsHud,PartyOfferBanner} from '../settlements/SettlementsHud';
import {VictoryCard} from '../victory/VictoryCard';
import {HandleDock,type RealmSummary} from './HandleDock';
import {RecapDockCards} from './recapDock';
import {ForcesCard} from '../forces/ForcesCard';
import {SiegeCard} from '../siege/SiegeCard';
import {PlacementForces} from '../forces/PlacementForces';
import {TutorialCard,TutorialChip} from './TutorialCard';
import {ResourceBar,TimeCard,Rail,Dock,BuildTray,PlacementCard,SelectionCard,NotesStack,IconBtn,type DockKey} from './parts';
import {useMinimapCollapsed} from './minimapToggle';
import {useHudHotkeys} from './fold';
import {layout,bulkIds} from './hudLayout';
import {useEscapeClose} from './escapeStack';
import {useTestLabButton} from './useTestLabButton';
import {FlaskConical} from 'lucide-react';
import {CouncilScreen,VillageScreen,AgesScreen,MenuScreen,Screen} from './screens';
import {WondersScreen} from './wondersScreen';
import './hearth.css';
import './glance.css';
import './palette.css';
import './wildPanel.css';
import './docks.css';

/** The Hearth interface: calm parchment-and-wood chrome, big icons and numbers, a contextual command card and a small number of full screens. */
export function HudHearth({hud,engine}:{hud:HudSnapshot;engine:Engine|null}){
 const lifecycle=useLifecycleAction(engine);
 const [screen,setScreen]=useState<null|{k:'village'|'council'|'ages'|'wonders'|'menu'|'trade'|'help';tab?:string}>(null);
 const [tray,setTray]=useState(false),[tab,setTab]=useState('Village'),[map,setMap]=useState(false),[test,setTest]=useState(false),[hidden,setHidden]=useState(false),[trade,setTrade]=useState<number|null>(null);
 const [mapCollapsed,setMapCollapsed]=useMinimapCollapsed();
 const [showTestLab,setShowTestLab]=useTestLabButton();
 // The Realm entry in the main bar owns the menu of panel handles; the HandleDock draws that menu into the slot above the bar.
 const [realmMenu,setRealmMenu]=useState(false),[realmHost,setRealmHost]=useState<HTMLElement|null>(null),[realm,setRealm]=useState<RealmSummary>({count:0,badge:0,open:false});
 const founding=hud.founding;
 const alerts=useGlanceAlerts(hud.started&&!hud.awaitingStart?engine:null);
 useEffect(()=>{if(hud.placing){setTray(false);setRealmMenu(false);}},[hud.placing]);
 useEscapeClose(()=>setTray(false),tray);
 const closeTray=useCallback(()=>setTray(false),[]);// BT6-9: the dock panel and the tray take turns
 useEscapeClose(()=>setMap(false),map);
 // O: sound effects, U: hide or show the interface, Shift+U: minimise or show every panel. M (mute) and Shift+M (map) are handled elsewhere.
 useHudHotkeys({
  sfx:()=>{engine?.audio?.toggleSfxOff();engine?.pushHud?.();},
  hide:()=>setHidden(v=>!v),
  allPanels:()=>{const ids=bulkIds(),shown=ids.some(id=>!layout.isCollapsed(id));layout.setAll(shown,ids);},
 },hud.started&&!hud.awaitingStart);
 if(!hud.started||hud.awaitingStart)return null;
 if(hidden)return <button type="button" className="hw hw-restore" onClick={()=>setHidden(false)}>Show interface</button>;
 const close=()=>setScreen(null);
 const open=(k:DockKey)=>{
  setRealmMenu(false);
  if(k==='build'){setTray(v=>!v);setMap(false);return;}
  if(k==='map'){setMap(v=>!v);setTray(false);return;}
  setTray(false);setMap(false);setScreen({k});
 };
 const sel=hud.selection.kind!=='none';
 return <div className="hw" data-hw="hearth">
  <UiThemeBoot/>
  {!founding&&!screen&&<AlertPins engine={engine} alerts={alerts}/>}
  {engine&&<UpdateReady engine={engine}/>}
  {!founding&&!screen&&engine&&<OldSaveNoteCard engine={engine}/>}
  {!founding&&!screen&&engine&&<FirstHourGoals engine={engine}/>}
  {!founding&&<SavedCue/>}
  {!founding&&!screen&&engine&&<QuietSeasonCue engine={engine} season={hud.season}/>}
  {!founding&&!screen&&engine&&<PreviouslyCard key={engine.game.state.seed} engine={engine}/>}
  {!founding&&engine&&<div hidden={!!screen}><WhileAwayDigest engine={engine}/></div>}
  {!founding&&engine&&<div hidden={!!screen}><LoadedSaveCard engine={engine}/></div>}
  {!founding&&engine&&<div hidden={!!screen}><YearEndReview engine={engine}/></div>}
  {!founding&&!screen&&engine&&<DisputeChip engine={engine} onOpen={tab=>setScreen({k:'council',tab})}/>}
  {!founding&&!screen&&engine&&<WarPopup engine={engine} onNeighbours={()=>setScreen({k:'council',tab:'neighbours'})}/>}
  {/* Docks 1 and 2. Top left: stores. Top right: clock, speed, sound, Test lab (only when switched on in the menu), menu, with Alerts and News attached under it. */}
  <header className="hw-top"><ResourceBar hud={hud} engine={engine} onOpen={k=>setScreen(k==='council'?{k:'council'}:{k:'village',tab:'stores'})}/><TimeCard hud={hud} engine={engine} onAges={()=>setScreen({k:'ages'})} onMenu={()=>setScreen({k:'menu'})}
   tools={!founding&&showTestLab&&<IconBtn label="Test lab" tip="Open the Test lab" className="hw-testlab-btn" disabled={!engine||lifecycle.busy} onClick={()=>void lifecycle.run(()=>engine!.startTestSession(),(o:unknown)=>{if(o)setTest(true);})}><FlaskConical size={24}/></IconBtn>}
   below={<NotesStack hud={hud} engine={engine} onOpen={open} hidden={false} alerts={alerts}/>}/></header>
  {engine?.firstPerson.active&&<FirstPersonOverlay engine={engine}/>}
  {!founding&&<Rail hud={hud} engine={engine} workOpen={screen?.k==='village'&&screen.tab==='work'} onWork={()=>setScreen({k:'village',tab:'work'})}/>}
  {!founding&&!screen&&<RoadsCard engine={engine}/>}
  {/* Left column under the stores dock: the tutorial card, then the one open Realm panel. Its handles are the Realm menu above the main bar. */}
  {!founding&&!screen&&<HandleDock onPanelOpen={closeTray} yieldTo={tray} menu={realmMenu} onMenu={setRealmMenu} menuHost={realmHost} onSummary={setRealm}>{engine&&<TutorialCard engine={engine} season={hud.season}/>}{engine&&<PartyOfferBanner engine={engine}/>}<RealmCard engine={engine}/><QuestCard engine={engine}/><AchievementsCard engine={engine}/><NeighboursCard engine={engine}/><SettlementsHud engine={engine}/>{!hud.ended&&<VictoryCard engine={engine}/>}<ForcesCard engine={engine}/><SiegeCard engine={engine}/><YearDockCard/><RecapDockCards/></HandleDock>}

  <div className="hw-bottom">
   {founding?<section className="hw-place" role="status"><span className="hw-tile-icon"><Landmark size={32}/></span><div className="hw-place-main"><b>Plant the hall</b><span>Pick open ground by food and timber. The first is free.</span>{hud.placeIssue&&<span className="hw-issue"><TriangleAlert size={18}/>{hud.placeIssue}</span>}</div></section>
   :<>
    {hud.placing?<PlacementCard hud={hud} engine={engine} extra={<>
      {hud.placing==='trench'&&engine&&<ExcavationControls engine={engine}/>}
      {hud.placing==='watchtower'&&engine&&<TowerPlatformControls engine={engine}/>}
      {hud.placing==='gate'&&engine&&<GateRotationControl facing={engine.gateFacing} onChange={f=>engine.setGateFacing(f)}/>}
      {engine?.canRotateAnyPlacement()&&<RotateButtons engine={engine} gate={hud.placing==='gate'}/>}{engine&&<SizeTierButtons engine={engine}/>}<PlacementForces engine={engine} type={hud.placing}/></>}/>
     :tray&&<BuildTray hud={hud} engine={engine} tab={tab} setTab={setTab} onPick={()=>setTray(false)} onClose={()=>setTray(false)}/>}
    {!hud.placing&&!tray&&<div ref={setRealmHost} className="hw-realm-host"/>}
    {/* The reserved status line above the bar: the undo chip, and one line (first-run tip, else the idle village line). Nothing else sits here. */}
    <div className="hw-status">{!screen&&<PlacementUndoChip engine={engine} docked/>}{!screen&&<StartupHint onOpenMenu={()=>setScreen({k:'menu'})} onOpenHelp={()=>setScreen({k:'help'})}/>}{!screen&&<HearthIdleStory engine={engine} season={hud.season} docked/>}</div>
    <SelectionCard hud={hud} engine={engine} onOffer={t=>setTrade(t)}/>
    <Dock active={screen?.k==='village'?'village':screen?.k==='ages'?'ages':screen?.k==='council'?'council':screen?.k==='wonders'?'wonders':tray?'build':map?'map':null} onPick={open} hasMap alerts={{}}
     realm={{...realm,menu:realmMenu,onToggle:()=>{setTray(false);setMap(false);setRealmMenu(v=>!v);}}}
     small={<><TipsToggle/>{engine&&<TutorialChip engine={engine}/>}</>}/>
   </>}
  </div>
  {/* Dock 4, bottom right: Map, Journeys (Explorers + Expeditions), Trader, Home. */}
  <MapDock hud={hud} engine={engine} collapsed={mapCollapsed} setCollapsed={setMapCollapsed} phoneMap={map} onPhoneMapClose={()=>setMap(false)} onNeighbours={()=>{setMap(false);setScreen({k:'council',tab:'neighbours'});}}/>

  {test&&engine&&<TestPanel engine={engine} close={()=>setTest(false)}/>}
  {screen?.k==='village'&&engine&&<VillageScreen hud={hud} engine={engine} initial={screen.tab} onClose={close} onKnowledge={()=>setScreen({k:'ages'})} onOffer={t=>setTrade(t)}/>}
  {screen?.k==='council'&&engine&&<CouncilScreen engine={engine} initial={screen.tab} onClose={close}/>}
  {screen?.k==='wonders'&&engine&&<WondersScreen engine={engine} initial={screen.tab} onClose={close}/>}
  {screen?.k==='ages'&&<AgesScreen hud={hud} engine={engine} onClose={close}/>}
  {screen?.k==='help'&&<HelpScreen onClose={close}/>}
  {screen?.k==='menu'&&<MenuScreen hud={hud} engine={engine} lifecycle={lifecycle as never} onClose={close} onTest={()=>setTest(true)} showTestLab={showTestLab} onShowTestLab={setShowTestLab} onHide={()=>setHidden(true)}/>}
  {trade!==null&&engine&&<Screen title={`Trade · ${engine.game.tribe(trade)?.name??''}`} icon={<Handshake size={32}/>} onClose={()=>setTrade(null)}><div className="hw-legacy">{knownSettlement(engine.game,trade)?<TradeProposal key={trade} engine={engine} team={trade} expanded/>:<p>Find their settlement before sending a shipment.</p>}</div></Screen>}

  {hud.pendingAge&&<div className="hw-scrim"><div className="hw-screen hw-choice" role="dialog" aria-modal="true" aria-label={`Enter the ${hud.pendingAge.next} Age`}>
   <header className="hw-screen-head"><h1>{hud.pendingAge.next} Age</h1></header>
   <div className="hw-screen-body"><div className="hw-grid-2">
    <button type="button" className="hw-card hw-pick t-good" onClick={()=>engine?.pickAge('econ')}><h3>{hud.pendingAge.econ.name}</h3><p>{hud.pendingAge.econ.hint}</p></button>
    <button type="button" className="hw-card hw-pick t-bad" onClick={()=>engine?.pickAge('army')}><h3>{hud.pendingAge.army.name}</h3><p>{hud.pendingAge.army.hint}</p></button></div>
    <button type="button" className="hw-btn-wide" onClick={()=>engine?.cancelAge()}>Wait</button></div></div></div>}
  {hud.ended&&<div className="hw-scrim"><div className="hw-screen hw-choice" role="dialog" aria-modal="true" aria-label={hud.ended==='win'?'Victory':'Defeat'}>
   <header className="hw-screen-head"><h1>{hud.ended==='win'?'Victory':'Defeat'}</h1></header><div className="hw-screen-body"><p className="hw-quote">{hud.endReason}</p><button type="button" className="hw-primary" data-new-game onClick={()=>openNewGameScreen()}>New game</button></div></div></div>}
 </div>;
}
