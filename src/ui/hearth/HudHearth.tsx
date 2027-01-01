import {CourtLeaderScreen} from '../LeaderScreen';
import {WALK_PANEL_EVENT} from '@/game/walkMode';
import {skinOfTeam} from '@/game/skinState';
import {WallShapeControls} from '../WallShapeControls';
import {RoadCard} from '../RoadControls';
import {TownWarCard} from './TownWarCard';
import {PeaceSheet} from './PeaceSheet';
import {CampaignHistory} from '../CampaignHistory';
import {crisisAlerts} from './criticalNoticeModel';
import {yearSecondsOf} from '@/game/calendarPacing';
import {MomentCard} from './MomentCard';
import {CriticalNotice} from './CriticalNotice';
import {SizeTierButtons} from './SizeTierButtons';
import {FirstPersonOverlay} from './FirstPersonOverlay';
import {expeditionPicker} from '../expeditionPicker';
import {Still,beat} from '../still';
import {useCallback,useRef,useEffect,useMemo,useState} from 'react';
import {Landmark,TriangleAlert,Handshake} from 'lucide-react';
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

import {UiThemeBoot,GlassLook} from '../uiTheme';
import {openNewGameScreen} from '../openStart';
import {StartupHint} from './StartupHint';
import {PreviouslyCard} from './PreviouslyCard';
import {WhileAwayDigest} from '../WhileAwayDigest';
import {LoadedSaveCard} from '../LoadedSaveCard';
import {YearEndReview,YearDockCard} from '../YearEndReview';
import {FirstHourGoals} from '../FirstHourGoals.tsx';
import type {FirstBuild} from '../firstHourGoals';
import {QuietSeasonCue} from '../QuietSeasonCue';
import {UpdateReady} from './UpdateReady';
import {SavedCue} from '../SavedCue';
import {OldSaveNoteCard} from './OldSaveNoteCard';
import {AlertPins,useGlanceAlerts} from './glance';
import {DisputeChip} from './DisputeChip';
import {WarPopup} from './WarPopup';
import {HelpScreen} from './helpScreen';
import {RealmCard} from '../realm/RealmCard';
import {QuestCard} from '../quests/QuestCard';
import {AchievementsCard} from '../achievements/AchievementsCard';
import {DeedPopup} from '../achievements/DeedPopup';
import {NeighboursCard} from '../neighbours/NeighboursCard';
import {SettlementsHud} from '../settlements/SettlementsHud';
import {VictoryCard} from '../victory/VictoryCard';
import {HandleDock,type RealmSummary} from './HandleDock';
import {RecapDockCards} from './recapDock';
import {ForcesCard} from '../forces/ForcesCard';
import {SiegeCard} from '../siege/SiegeCard';
import {PlacementForces} from '../forces/PlacementForces';
import {TutorialCard,TutorialChip} from './TutorialCard';
import {ResourceBar,TimeCard,Rail,Dock,BuildTray,PlacementCard,SelectionCard,NotesStack,type DockKey} from './parts';
import {useMinimapCollapsed} from './minimapToggle';
import {useHudHotkeys} from './fold';
import {layout,bulkIds} from './hudLayout';
import {useEscapeClose} from './escapeStack';
import {useTestLabButton} from './useTestLabButton';
import {CouncilScreen,VillageScreen,AgesScreen,MenuScreen,Screen} from './screens';
import {WondersScreen} from './wondersScreen';
import {TroubleScreen} from '../troubles/TroubleScreen';
import {focusSettlement,focusSelectedTown,selectedTownHall,scopePeople,scopeIdle,settlementOptions,SETTLEMENT_SCOPE_EVENT} from './settlementScope';
import './hearth.css';
import './glance.css';
import './palette.css';
import './wildPanel.css';
import './docks.css';
import {followWindow} from './hudSize';

/** The Hearth interface: calm parchment-and-wood chrome, big icons and numbers, a contextual command card and a small number of full screens. */
/** The mouse goes back to the eyes of whoever is walked. */
const backToFeet=(e:Engine|null)=>{if(e?.firstPerson.active&&e.firstPersonCursorFree)e.toggleFirstPersonCursor();};
export function HudHearth({hud:globalHud,engine}:{hud:HudSnapshot;engine:Engine|null}){
 const world=engine?.game,epoch=engine?.sessionEpoch,frame=Math.floor(performance.now()/750);
 const halls=useMemo(()=>world?settlementOptions(world):[],[world,world?.state,frame]);
 const [scope,setScope]=useState<number|null>(null);
 const selectedHall=halls.find(h=>h.hall===scope),hallId=selectedHall?.hall??null;
 const people=useMemo(()=>world&&hallId!==null?scopePeople(world,hallId):[],[world,hallId,frame]);
 const localIdle=world&&hallId!==null?scopeIdle(world,hallId).length:null;
 const hud=selectedHall?{...globalHud,pop:people.length,popCap:selectedHall.capacity,idleWorkers:localIdle??0}:globalHud;
 const chooseScope=useCallback((id:number|null)=>{setScope(id);if(engine)focusSettlement(engine,id);},[engine]);
 useEffect(followWindow,[]);
 useEffect(()=>{setScope(null);if(engine)engine.activeSettlementHall=null;},[engine,epoch,world?.state.seed]);
 useEffect(()=>{if(scope!==null&&!selectedHall){setScope(null);if(engine)engine.activeSettlementHall=null;}},[engine,scope,selectedHall]);
 useEffect(()=>{const onScope=(event:Event)=>chooseScope((event as CustomEvent<number|null>).detail);window.addEventListener(SETTLEMENT_SCOPE_EVENT,onScope);return()=>window.removeEventListener(SETTLEMENT_SCOPE_EVENT,onScope);},[chooseScope]);
 // Selection snapshots arrive from both the worker and inline simulation; a hall click
 // switches the scope without deselecting the hall, and other selections keep that scope.
 const clickedHall=world?selectedTownHall(world,globalHud.selection):null;
 useEffect(()=>{if(engine&&clickedHall!==null&&(engine.activeSettlementHall===clickedHall||focusSelectedTown(engine,clickedHall)))setScope(clickedHall);},[engine,epoch,clickedHall]);
 const lifecycle=useLifecycleAction(engine);
 const engineNow=useRef(engine);engineNow.current=engine;
 const [screen,setScreen]=useState<null|{k:'village'|'council'|'ages'|'wonders'|'menu'|'trade'|'help'|'troubles';tab?:string}>(null);
 useEffect(()=>{const on=(e:Event)=>{if(!engineNow.current?.firstPerson.active)return;const k=(e as CustomEvent<'build'|'village'|'council'|'ages'|'wonders'>).detail;if(k==='build')setTray(true);else setScreen({k});};window.addEventListener(WALK_PANEL_EVENT,on);return()=>window.removeEventListener(WALK_PANEL_EVENT,on);},[]);
 const [trayRequest,setTray]=useState<boolean|FirstBuild>(false),tray=!!trayRequest;
 const [criticalVisible,setCriticalVisible]=useState(false),[warVisible,setWarVisible]=useState(false);
 const [tab,setTab]=useState('Village'),[map,setMap]=useState(false),[test,setTest]=useState(false),[hidden,setHidden]=useState(false),[trade,setTrade]=useState<number|null>(null);
 const [mapCollapsed,setMapCollapsed]=useMinimapCollapsed();
 const [showTestLab,setShowTestLab]=useTestLabButton();
 // The Realm entry in the main bar owns the menu of panel handles; the HandleDock draws that menu into the slot above the bar.
 const [realmMenu,setRealmMenu]=useState(false),[realmHost,setRealmHost]=useState<HTMLElement|null>(null),[realm,setRealm]=useState<RealmSummary>({count:0,badge:0,open:false});
 // Panels that read the village by themselves look again once a second, four times a second while somebody is pressing things.
 const slow=beat(engine?.lively?250:1000);
 const [request,requestPanel]=useState<{id:'realm'|'halls';n:number}>();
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
 if(hidden)return <div className="hw"><button type="button" className="hw-restore" onClick={()=>setHidden(false)}>Show interface (U)</button></div>;
 const close=()=>{setScreen(null);if(engine?.firstPerson.active&&engine.firstPersonCursorFree)engine.toggleFirstPersonCursor();};
 const open=(k:DockKey)=>{
  setRealmMenu(false);
  if(k==='build'){setTray(v=>!v);setMap(false);return;}
  if(k==='map'){setMap(v=>!v);setTray(false);return;}
  setTray(false);setMap(false);setScreen({k});
 };
 const sel=hud.selection.kind!=='none';
 return <div className="hw" data-hw="hearth">
  <UiThemeBoot/><GlassLook skin={engine?skinOfTeam(engine.game.state,0):null}/>
  {!founding&&!screen&&<AlertPins engine={engine} alerts={alerts}/>}
  {!founding&&!screen&&engine&&<OldSaveNoteCard engine={engine}/>}
  {!founding&&!screen&&!sel&&engine&&<Still sig={`${epoch}|${world?.state.seed}|${slow}`}><FirstHourGoals engine={engine} onChoose={action=>{
   if(action==='explore'){engine.explore();return;}
   if(action==='raid'){const g=engine.game;g.clearSelect();for(const u of g.state.units)if(u.team===0&&u.hp>u.maxHp*.5&&u.type!=='worker'&&u.type!=='leader'&&!u.prisoner)g.selectEntity(u,true);engine.raidRival();return;}
   if(action==='work'){void engine.gatherFirst();return;}
   if(action==='auto'){void engine.dispatch({kind:'set-auto-work',enabled:true});return;}
   setMap(false);setRealmMenu(false);
   if(action==='camp'){setTray(false);setScreen({k:'village',tab:action});return;}
   // the thing itself is in the hand at once: nobody has to look for it in a menu
   if(action!=='family'){setTray(false);setScreen(null);engine.setPlacing(action);return;}
   setTab('Village');setTray(true);
  }}/></Still>}
  {!founding&&<SavedCue/>}
  {!founding&&!screen&&<DeedPopup/>}
  {!founding&&!screen&&engine&&<QuietSeasonCue engine={engine} season={hud.season}/>}
  {!founding&&!screen&&engine&&<PreviouslyCard key={engine.game.state.seed} engine={engine}/>}
  {!founding&&engine&&<div hidden={!!screen}><WhileAwayDigest engine={engine}/></div>}
  {!founding&&engine&&<div hidden={!!screen}><LoadedSaveCard engine={engine}/></div>}
  {!founding&&engine&&<div hidden={!!screen}><YearEndReview engine={engine}/></div>}
  {!founding&&!screen&&engine&&<DisputeChip engine={engine} onOpen={tab=>setScreen({k:'council',tab})}/>}
  {!founding&&engine&&<CriticalNotice key={engine.sessionEpoch+'-'+engine.game.state.seed} engine={engine} alerts={crisisAlerts(alerts,hud.pop,engine.game.state.autoWorkEnabled===true)} blocked={!!(screen||test||trade!==null||hud.placing||tray||realmMenu||realm.open||hud.ended||hud.pendingAge||engine.firstPerson.active)} onVillage={tab=>setScreen({k:'village',tab})} onVisible={setCriticalVisible}/>}
  {!founding&&engine&&<PeaceSheet key={'peace'+engine.sessionEpoch} engine={engine} blocked={!!(screen||test||trade!==null||hud.placing||realm.open||hud.ended||hud.pendingAge||engine.firstPerson.active)}/>}
  {!founding&&engine&&<TownWarCard key={'town'+engine.sessionEpoch} engine={engine} blocked={!!(screen||test||trade!==null||hud.placing||realm.open||hud.ended||hud.pendingAge||engine.firstPerson.active)}/>}
  {!founding&&engine&&<WarPopup key={engine.sessionEpoch} engine={engine} blocked={!!(criticalVisible||screen||test||trade!==null||hud.placing||tray||realmMenu||realm.open||hud.ended||hud.pendingAge||engine.firstPerson.active)} onVisible={setWarVisible} onNeighbours={()=>setScreen({k:'council',tab:'neighbours'})}/>}
  {/* Docks 1 and 2. Top left: stores. Top right: clock, speed, sound, World tools (only when switched on in the menu), menu, with Alerts and News attached under it. */}
  <header className="hw-top"><ResourceBar hud={hud} engine={engine} hallId={hallId} halls={halls} onScope={chooseScope} onOpen={k=>setScreen(k==='council'||k==='troubles'?{k}:{k:'village',tab:k})}/><TimeCard hud={hud} engine={engine} onAges={()=>setScreen({k:'ages'})} onMenu={()=>setScreen({k:'menu'})}
   tools={!founding&&showTestLab?{busy:lifecycle.busy,open:()=>setTest(true)}:undefined}
   below={<NotesStack hud={hud} engine={engine} onOpen={open} hidden={false} alerts={alerts}/>}/></header>
  {engine?.firstPerson.active&&<FirstPersonOverlay engine={engine}/>}
  {!founding&&<Still sig={[epoch,hallId,screen?.k==='village'&&screen.tab==='work',!!engine?.loggingMode,!!engine?.firstPerson.active,world?.state.autoWorkEnabled,world?.state.fullAutonomy,slow].join('|')}><Rail hud={hud} engine={engine} hallId={hallId} workOpen={screen?.k==='village'&&screen.tab==='work'} onWork={()=>setScreen({k:'village',tab:'work'})}/></Still>}
  {/* Left column under the stores dock: the tutorial card, then the one open Realm panel. Its handles are the Realm menu above the main bar. */}
  {!founding&&!screen&&<Still sig={[epoch,world?.state.seed,request?.n,tray,realmMenu,!!realmHost,hud.ended,hud.season,slow].join('|')}><HandleDock request={request} onPanelOpen={closeTray} yieldTo={tray} menu={realmMenu} onMenu={setRealmMenu} menuHost={realmHost} onSummary={setRealm}>{engine&&<TutorialCard engine={engine} season={hud.season}/>}<RealmCard engine={engine}/><QuestCard engine={engine}/><AchievementsCard engine={engine}/><NeighboursCard engine={engine}/><SettlementsHud engine={engine}/>{!hud.ended&&<VictoryCard engine={engine}/>}<ForcesCard engine={engine}/><SiegeCard engine={engine}/><YearDockCard/><RecapDockCards/></HandleDock></Still>}

  <div className="hw-bottom">
   {!founding&&!screen&&!hud.placing&&!tray&&trade===null&&!test&&!hud.ended&&!hud.pendingAge&&!realm.open&&!realmMenu&&!criticalVisible&&!warVisible&&engine&&!engine.firstPerson.active&&
     <UpdateReady key={engine.sessionEpoch} engine={engine} corner/>}
   {founding?<section className="hw-place" role="status"><span className="hw-tile-icon"><Landmark size={32}/></span><div className="hw-place-main"><b>Plant the hall</b><span>Pick open ground by food and timber. The first is free.</span>{hud.placeIssue&&<span className="hw-issue"><TriangleAlert size={18}/>{hud.placeIssue}</span>}</div></section>
   :<>
    {hud.placing?<PlacementCard hud={hud} engine={engine} extra={<>
      {engine&&<WallShapeControls engine={engine}/>}
      {hud.placing==='trench'&&engine&&<ExcavationControls engine={engine}/>}
      {hud.placing==='watchtower'&&engine&&<TowerPlatformControls engine={engine}/>}
      {hud.placing==='gate'&&engine&&<GateRotationControl facing={engine.gateFacing} onChange={f=>engine.setGateFacing(f)}/>}
      {engine?.canRotateAnyPlacement()&&<RotateButtons engine={engine} gate={hud.placing==='gate'}/>}{engine&&<SizeTierButtons engine={engine}/>}<PlacementForces engine={engine} type={hud.placing}/></>}/>
     :engine?.roadMode?<RoadCard engine={engine}/>
     :tray&&<BuildTray hud={hud} engine={engine} tab={tab} focusBuild={typeof trayRequest==='string'?trayRequest:undefined} setTab={t=>{setTray(true);setTab(t);}} onPick={()=>{setTray(false);backToFeet(engine);}} onClose={()=>{setTray(false);backToFeet(engine);}}/>}
    {engine&&<MomentCard key={engine.sessionEpoch+'-'+engine.game.state.seed} engine={engine}
      blocked={!!(engine.game.state.tutorial?.active||criticalVisible||warVisible||screen||test||trade!==null||hud.placing||tray||realmMenu||realm.open||hud.ended||hud.pendingAge||engine.firstPerson.active)}
      openPanel={id=>id==='food'?setScreen({k:'village',tab:'food'}):requestPanel({id,n:Date.now()})} craft={()=>setScreen({k:'village',tab:'craft'})}/>}
    {!hud.placing&&!tray&&<div ref={setRealmHost} className="hw-realm-host"/>}
    {/* The reserved status line above the bar: the undo chip, and one line (first-run tip, else the idle village line). Nothing else sits here. */}
    <div className="hw-status">{!screen&&<PlacementUndoChip engine={engine} docked/>}{!screen&&!engine?.game.fieldOnly&&!engine?.game.state.tutorial?.active&&<StartupHint onOpenMenu={()=>setScreen({k:'menu'})} onOpenHelp={()=>setScreen({k:'help'})}/>}{!screen&&<HearthIdleStory engine={engine} season={hud.season} docked/>}</div>
    <SelectionCard hud={hud} engine={engine} hallId={hallId} onOffer={t=>setTrade(t)} onTownStores={id=>{chooseScope(id);setScreen({k:'village',tab:'stores'});}}/>
    <Still sig={[epoch,screen?.k,tray,map,realm.count,realm.badge,realm.open,realmMenu,slow].join('|')}><Dock active={screen?.k==='village'?'village':screen?.k==='ages'?'ages':screen?.k==='council'?'council':screen?.k==='wonders'?'wonders':tray?'build':map?'map':null} onPick={open} hasMap alerts={{}}
     realm={{...realm,menu:realmMenu,onToggle:()=>{setTray(false);setMap(false);setRealmMenu(v=>!v);}}}
     small={engine&&<TutorialChip engine={engine}/>}/></Still>
   </>}
  </div>
  {/* Dock 4, bottom right: Map, Journeys (Explorers + Expeditions), Trader, Home. */}
  <Still sig={[epoch,world?.state.seed,hallId,mapCollapsed,map,founding,expeditionPicker.armed,expeditionPicker.target?.x,slow].join('|')}><MapDock hud={hud} engine={engine} hallId={hallId} collapsed={mapCollapsed} setCollapsed={setMapCollapsed} phoneMap={map} onPhoneMapClose={()=>setMap(false)} onNeighbours={()=>{setMap(false);setScreen({k:'council',tab:'neighbours'});}}/></Still>

  {test&&engine&&<TestPanel engine={engine} close={()=>setTest(false)}/>}
  {screen?.k==='village'&&engine&&<VillageScreen key={hallId??'realm'} hud={hud} engine={engine} hallId={hallId} hallName={selectedHall?.name} initial={screen.tab} onClose={close} onKnowledge={()=>setScreen({k:'ages'})}/>}
  {screen?.k==='council'&&engine&&<CouncilScreen engine={engine} initial={screen.tab} onClose={close}/>}
  {screen?.k==='wonders'&&engine&&<WondersScreen engine={engine} initial={screen.tab} onClose={close}/>}
  {screen?.k==='ages'&&<AgesScreen hud={hud} engine={engine} onClose={close}/>}
  {screen?.k==='troubles'&&engine&&<TroubleScreen engine={engine} time={hud.time} onClose={close} onGo={goal=>{if(goal.k==='build'){setScreen(null);setTab('Village');setTray('hut');}else if(goal.k!=='person')setScreen(goal);}}/>}
  {screen?.k==='help'&&<HelpScreen onClose={close}/>}
  {screen?.k==='menu'&&<MenuScreen hud={hud} engine={engine} lifecycle={lifecycle as never} onClose={close} onTest={()=>setTest(true)} showTestLab={showTestLab} onShowTestLab={setShowTestLab} onHide={()=>setHidden(true)}/>}
  {trade!==null&&engine&&knownSettlement(engine.game,trade)&&!engine.game.isFoe(0,trade)?<CourtLeaderScreen engine={engine} neighbour={{team:trade,name:engine.game.tribe(trade)?.name??''}} start="trade" onClose={()=>setTrade(null)}/>:trade!==null&&engine&&<Screen wide title={`Trade · ${engine.game.tribe(trade)?.name??''}`} icon={<Handshake size={32}/>} onClose={()=>setTrade(null)}><div>{knownSettlement(engine.game,trade)?<TradeProposal key={trade} engine={engine} team={trade} expanded/>:<p>Find their settlement before sending a shipment.</p>}</div></Screen>}

  {hud.pendingAge&&<div className="hw-scrim"><div className="hw-screen hw-choice" role="dialog" aria-modal="true" aria-label={`Enter the ${hud.pendingAge.next} Age`}>
   <header className="hw-screen-head"><h1>{hud.pendingAge.next} Age</h1></header>
   <div className="hw-screen-body"><div className="hw-grid-2">
    <button type="button" className="hw-card hw-pick t-good" onClick={()=>engine?.pickAge('econ')}><h3>{hud.pendingAge.econ.name}</h3><p>{hud.pendingAge.econ.hint}</p></button>
    <button type="button" className="hw-card hw-pick t-bad" onClick={()=>engine?.pickAge('army')}><h3>{hud.pendingAge.army.name}</h3><p>{hud.pendingAge.army.hint}</p></button></div>
    <button type="button" className="hw-btn-wide" onClick={()=>engine?.cancelAge()}>Wait</button></div></div></div>}
  {hud.ended&&<div className="hw-scrim"><div className="hw-screen hw-choice" role="dialog" aria-modal="true" aria-label={hud.ended==='win'?'Victory':'Defeat'}>
   <header className="hw-screen-head"><h1>{hud.ended==='win'?'Victory':'Defeat'}</h1></header><div className="hw-screen-body"><p className="hw-quote">{hud.endReason}</p>
   <dl className="hw-end-stats">
    <dt>Final year</dt><dd>{Math.floor(hud.time/yearSecondsOf(hud))+1} · {hud.season}</dd>
    <dt>Age reached</dt><dd>{hud.ages[hud.age]}</dd>
    <dt>Residents left</dt><dd>{hud.pop}</dd>
    <dt>Food remaining</dt><dd>{hud.food}</dd>
    <dt>Wood and stone</dt><dd>{hud.wood} · {hud.stone}</dd>
   </dl>{engine&&<CampaignHistory state={engine.game.state}/>}<button type="button" className="hw-primary" data-new-game onClick={()=>openNewGameScreen()}>New game</button></div></div></div>}
 </div>;
}
