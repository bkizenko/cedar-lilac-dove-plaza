import {GoalLine} from './GoalLine';
import {stopTownMove,townMove} from '@/game/townMove';
import {GunCard} from './GunCard';
import {wallHint} from '../WallShapeControls';
import {Route} from 'lucide-react';
import {roadsPossible} from '../../game/drawnRoad';
import {ageCategory} from '../../game/ages/table';
import {eraNotes} from '../../game/eras/hooks';
import {playerCombatant} from '@/game/playerCombatSelection';
import {armedForGuardDuty} from '@/game/guardDuty';
import {visibleMatchupTarget} from '@/game/combatView';
import {FAST_FORWARD_SPEEDS} from '@/game/simulationSpeed';
import {Carved,SupplyIcon,portrait} from './carved';
import {activeRaider} from '../../game/defense';
import {BandHere} from './bandCards';
import {canReclaimSite} from '@/game/settlements/reclaim';
import {townPlan} from '@/game/settlements/outpost';
import {squadsOf,SQUAD_SIZES} from '../../game/squads';
import {combatRank} from '../../game/warfare';
import type {Unit} from '../../game/types';
import {disciplineWord} from '../../game/soldierLife';
import {arrowsOf,gunner,QUIVER_RULES} from '../../game/arms/quiver';
import {trainingReport} from '../../game/arms/winterTraining';
import {hasShield,mayCarryShield} from '../../game/arms/shields';
import {isStoneCamp,stoneProgress} from '../../game/stoneStages';
import type {FirstBuild} from '../firstHourGoals';
import {useEffect,useLayoutEffect,useMemo,useRef,useState,type ReactNode} from 'react';
import {Still} from '../still';
import {QuietRow} from '../QuietRow';
import {TipsToggle} from './StartupHint';
import {SkillStrip} from './skillsCard';
import {PlantCard} from '../discovery/PlantCard';
import {GrowStrip} from '../growth/GrowStrip';
import {PeaceActions,ConquestActions,type WarCommand} from './warActions';
import {nerveOf} from '../../game/battle';
import './fightPanel.css';
import {allPacked} from '../../game/company/pack';
import {CompanyCard} from '../soldiers/CompanyCard';
import {Sprout,MoveHorizontal,MoveVertical,ChevronsRight,FlaskConical,Minimize2,Landmark,Anchor,Flag,X,Pause,Play,Sun,Moon,Menu as MenuIcon,Hammer,Repeat,BookOpen,Crown,Home,Users,Heart,Swords,Package,Droplets,Snowflake,ClipboardList,Compass,Hand,Sword,Skull,Flame,Shield,Check,Info,Wheat,Axe,Pickaxe,Recycle,ChevronLeft,ChevronRight,Map as MapIcon,Bell,TriangleAlert,Footprints,Clock,Wrench,LayoutGrid,Tent,UserRound,Eye} from 'lucide-react';
import type {Engine} from '@/game/engine';
import {MusicChip} from './MusicControls';
import {FoldHandle,FoldMin,useFold} from './fold';
import type {HudSnapshot} from '@/game/types';
import {BUILDINGS} from '@/game/constants';
import {yearSecondsOf} from '@/game/calendarPacing';
import {SURVIVAL_RULES} from '@/game/survivalNeeds';
import {exposedHarvestUnits} from '@/game/production';
import {foodAlerts} from '@/game/foodGuard';
import {harvestBacklogAlert} from '@/game/cerealProcessing';
import {workloadOf} from './glanceReads';
import {readyFoodStock} from '../FoodStoreReadout';
import {GameTooltip} from '../GameTooltip';
import {GameDisclosure} from '../GameDisclosure';
import {fireOrders} from '../../game/fireView';
import {WindReadout} from '../WindReadout';
import {SocietyFlag} from '../SocietyFlag';
import {TownName} from './TownName';
import {WorldMinimap} from '../WorldMinimap';
import {MinimapCollapseButton} from './minimapToggle';
import {useOwnerReadModels} from '../useOwnerReadModels';
import {RulerEventToast} from '../RulerEventToast';
import {WorkDeliveryCue} from '../WorkDeliveryCue';
import {AchievementObserver} from '../AchievementObserver';
import {housingAdoptionIssue,HOUSING_RULES} from '../../game/housing';
import {buildingHelp} from '../buildingHelp';
import {shortName,SelectionDetails,resWord} from '../Hud';
import {CommanderStrip,BoatStrip} from './commandPanels';
import {buildLockReason} from '../buildLockReason';
import {RES_ICON,RES_NAME,bldIcon,PLAN_ICON,PLAN_NAME,POSTURE_ICON,POSTURE_NAME,FORMATION_ICON,ago,freshness} from './icons';

import {cx,IconBtn,Stat} from './kit';
import {SelectedFieldOrders} from '../FieldOrders';
import {campIssue,OWN_CAMP} from '../../game/ownCamp';
import {focusResident,scopePeople,scopeIdle,scopeBuildings,selectedTownHall,settlementOptions} from './settlementScope';
import type {HallHearth} from '@/game/settlements/hearthCap';
import {workerAuto} from '@/game/settlements/localPolicy';

import {TraderVerbs} from '../TraderVerbs';
import {SupplyBar,PriorityStack,useGlanceAlerts,OverlayCanvas,OverlayToggles} from './glance';
import type {Alert} from './glanceModel';
import {peaceOfferIssue} from '@/game/peace';
import {paceWord} from '../../game/formations';
export {cx,IconBtn,Stat};

/* ---------- top bar ---------- */
export function ResourceBar(props:{hud:HudSnapshot;engine:Engine|null;hallId?:number|null;halls?:HallHearth[];onScope?:(id:number|null)=>void;onOpen:(s:'council'|'stores'|'work'|'troubles')=>void}){return <SupplyBar {...props}/>;}
/** The clock dock (top right). `tools` are extra small controls in the bar (Test lab when switched on); `below` is attached under the dock (Alerts and News). */
export function TimeCard({hud,engine,onAges,onMenu,tools,below}:{hud:HudSnapshot;engine:Engine|null;onAges:()=>void;onMenu:()=>void;tools?:{busy:boolean;open:()=>void};below?:ReactNode}){
 const bits=hud.weather.split(' · '),temp=bits[1]||'',speed=hud.speed;
 const f=useFold('time');
 return <div className="hw-top-right">
  {f.showPanel&&<div className={cx('hw-time',f.cls)} role="group" aria-label="Time">
   <span className="hw-time-icon">{hud.night?<Moon size={28}/>:<Sun size={28}/>}{hud.paused&&<Pause size={24} className="hw-time-pause"/>}</span>
   <div className="hw-time-text"><b>{hud.clock}</b><span>{hud.season} · Y{Math.floor(hud.time/yearSecondsOf(hud))+1}{temp?` · ${temp}`:''} · <WindReadout engine={engine} compact className="inline-flex items-center gap-0.5"/></span></div>
   <GameTooltip title={hud.ages[hud.age]+' Age'} description={hud.canAge&&hud.nextAge?`Ready for ${hud.nextAge}`:undefined}><button type="button" className={cx('hw-era',hud.canAge&&'is-ready')} aria-label={`${hud.ages[hud.age]} Age. Open ages`} onClick={onAges}><BookOpen size={20}/><span>{hud.ages[hud.age]}</span></button></GameTooltip>
  </div>}
  {/* The bar always exists: the clock and speed buttons fold into a "Clock" handle, the sound chip folds on its own, and Menu never hides. */}
  <Still sig={[engine?.sessionEpoch,!!engine,hud.paused,!!hud.ended,speed,f.showPanel,f.showHandle,f.cls,tools?.busy,!!tools].join("|")}><div className="hw-clock-row">
  <div className="hw-speed" role="group" aria-label="Game speed">
   {f.showPanel&&<span className={cx('hw-speed-set',f.cls)} role="group" aria-label="Speed">
    <QuietRow place="speed" items={[
     {id:'pause',live:true,item:<IconBtn label={hud.paused?'Resume':'Pause'} tip="Space" active={hud.paused} onClick={()=>engine?.setPaused(!hud.paused)}><Pause size={24}/></IconBtn>},
     {id:'x1',live:true,item:<IconBtn label="Normal speed" active={!hud.paused&&speed===1} onClick={()=>engine?.setSpeed(1)}><Play size={24}/></IconBtn>},
     {id:'x4',live:speed===4,item:<IconBtn label="Four times speed" active={!hud.paused&&speed===4} onClick={()=>engine?.setSpeed(4)}><span className="hw-x4">4×</span></IconBtn>},
     {id:'x8',live:speed===8,item:<IconBtn label="Eight times speed" active={!hud.paused&&speed===8} onClick={()=>engine?.setSpeed(8)}><span className="hw-x4">8×</span></IconBtn>},
     {id:'x16',live:speed===16,item:<IconBtn label="Sixteen times speed" tip="Fast simulation · reduced animation" active={!hud.paused&&speed===16} onClick={()=>engine?.setSpeed(16)}><span className="hw-x4">16×</span></IconBtn>},
     {id:'x32',live:speed===32,item:<IconBtn label="Thirty-two times speed" tip="Fast simulation · reduced animation" active={!hud.paused&&speed===32} onClick={()=>engine?.setSpeed(32)}><span className="hw-x4">32×</span></IconBtn>},
     {id:'more',live:speed>32,item:<select aria-label="Fast forward" title="Fast forward · simulation speed depends on village size" style={{width:70,fontWeight:700,color:speed>32?'#ffd28c':'#fff1db',background:'#392a1c',borderRadius:8,padding:'6px 2px',cursor:'pointer'}} value={speed>32?speed:0} onChange={e=>engine?.setSpeed(Number(e.target.value))}>
      <option value={0} disabled>More</option>
      {FAST_FORWARD_SPEEDS.map(n=><option key={n} value={n}>{n}×</option>)}
    </select>},
    ]}/>
    <FoldMin f={f}/>
   </span>}
   <FoldHandle f={f} icon={hud.paused?<Pause size={24}/>:<Clock size={24}/>} badge={undefined}/>
   <MusicChip engine={engine}/>
   {tools&&<IconBtn label="Test lab" tip="Test lab: change age, add supplies, land peoples" className="hw-testlab-btn" disabled={!engine||tools.busy} onClick={tools.open}><FlaskConical size={24}/></IconBtn>}
   <IconBtn label="Menu" onClick={onMenu}><MenuIcon size={24}/></IconBtn>
  </div>
  {hud.paused&&!hud.ended&&<div className="hw-paused" role="status"><Pause size={24}/>Paused</div>}
  </div></Still>
  {/* what it is all for */}{hud.started&&!hud.ended&&<GoalLine engine={engine} onOpen={onAges}/>}
  {below}
 </div>;
}

/* ---------- left rail ---------- */
export function Rail({hud,engine,hallId=null,workOpen,onWork}:{hud:HudSnapshot;engine:Engine|null;hallId?:number|null;workOpen:boolean;onWork:()=>void}){
 const outlying=!!engine&&hallId!==null&&engine.game.state.settlements?.capital!==hallId;
 const town=outlying&&engine?.game.state.settlements?.halls.some(h=>h.hall===hallId&&!h.intent&&h.stage!=='breakaway');
 const selfGoverning=outlying&&!town;
 const auto=town&&engine?workerAuto(engine.game,hallId!):engine?.game.state.autoWorkEnabled!==false;
 const council=!!engine?.game.state.fullAutonomy;
 const f=useFold('rail'),game=engine?.game,win=Math.floor(performance.now()/2000);
 const load=useMemo(()=>game&&hallId===null?Math.round(workloadOf(game)??0):null,[game,game?.state,win,hallId]);
 if(!f.showPanel)return <FoldHandle f={f} icon={<Wrench size={24}/>}/>;
 return <nav className={cx('hw-rail',f.cls)} aria-label="Village commands">
  <FoldMin f={f}/>
  <QuietRow place="rail" items={[
   {id:'auto',live:true,item:<IconBtn label={selfGoverning?'Local work self-governing':town?(auto?'Local auto work on':'Local auto work off'):auto?'Auto work on':'Auto work off'}
   tip={selfGoverning?'This town has its own work policy.':town?'Let this town assign its own workers.':'Everybody finds work by himself.'}
   active={!selfGoverning&&auto} disabled={selfGoverning} onClick={()=>{if(engine&&!selfGoverning)void engine.dispatch(town?{kind:'town-auto',hall:hallId!,enabled:!auto}:{kind:'set-auto-work',enabled:!auto});}}>
    <Repeat size={24}/>
  </IconBtn>},
   {id:'council',live:council,item:<IconBtn label={council?'Full autonomy on':'Full autonomy off'} tip="The council runs everything. Your orders come first." active={council} onClick={()=>{if(engine)void engine.dispatch({kind:'set-full-autonomy',enabled:!council}).then(()=>engine.pushHud());}}><Landmark size={24}/></IconBtn>},
   {id:'load',live:workOpen||load!==null&&load>100,item:<IconBtn label={load===null?"Workload":`Workload ${load}%`} tip={load===null?"Planned work, capacity, blocked tasks":`Work planned is ${load}% of what residents can do. Over 100% means a backlog.`} active={workOpen} onClick={onWork}><span className={cx('hw-rail-load',load!==null&&load>100?'t-bad':load!==null&&load>80?'t-warn':'')}><ClipboardList size={24}/>{load!==null&&<b>{load}%</b>}</span></IconBtn>},
   {id:'trees',live:!!engine?.loggingMode,item:<IconBtn label="Mark trees" tip="Drag over trees to mark them for felling (N)" active={!!engine?.loggingMode} onClick={()=>engine?.toggleLogging()}><Axe size={24}/></IconBtn>},
   {id:'recall',item:<IconBtn label={hallId===null?"Empire recall":"Recall settlement"} tip="Call residents home" onClick={()=>{if(engine)void engine.dispatch({kind:"recall",...(hallId!==null?{hall:hallId}:{})});}}><Home size={24}/></IconBtn>},
   {id:'horn',item:<IconBtn label="Defense horn" tip={hallId===null?'Defend every village: all fight, then go back to work':'Defend the village: all fight, then go back to work'} onClick={()=>{if(engine)void engine.dispatch({kind:"defense-horn",...(hallId!==null?{hall:hallId}:{empire:true})});}}><Bell size={24}/></IconBtn>},
   {id:'walk',live:!!engine?.firstPerson.active,item:<IconBtn label="Walk" tip="Walk the village at eye level (Y). Esc returns." active={!!engine?.firstPerson.active} onClick={()=>engine?.toggleFirstPerson()}><Eye size={24}/></IconBtn>},
   {id:'explore',item:<IconBtn label="Explore" tip="Press X to send up to two idle scouts, or select your own. See finds in Journeys → Journal." onClick={()=>engine?.explore()}><Compass size={24}/></IconBtn>},
  ]}/>
 </nav>;
}

/* ---------- dock ---------- */
export type DockKey='build'|'village'|'ages'|'council'|'wonders'|'map';
/** The Realm entry: the one way into the panel handles (Realm, Quests, Neighbours, Halls, Peoples, Legacy, Forces, Riding and siege). */
export type RealmEntry={count:number;badge:number;open:boolean;menu:boolean;onToggle:()=>void};
/** The main bar (bottom centre). Every entry is the same tile; `small` holds the small controls at its end (Tips, the tutorial chip).
 *  Rule 13: a new feature does not add a tile here; it goes inside one of these screens or the Realm menu. */
export function Dock({active,onPick,hasMap,alerts,realm,small}:{active:DockKey|null;onPick:(k:DockKey)=>void;hasMap:boolean;alerts:Partial<Record<DockKey,number>>;realm?:RealmEntry;small?:ReactNode}){
 const items:{k:DockKey;label:string;icon:ReactNode;tip:string}[]=[
  {k:'build',label:'Build',icon:<Carved name="build"/>,tip:'Place buildings and fields'},
  {k:'village',label:'Village',icon:<Carved name="people"/>,tip:'Stores, work, food, craft and camp'},
  {k:'ages',label:'Ages',icon:<Carved name="ages"/>,tip:'Knowledge and the next age'},
  {k:'council',label:'Council',icon:<Carved name="council"/>,tip:'Ruler, house, neighbours'},
  {k:'wonders',label:'Wonders',icon:<Carved name="column"/>,tip:'Great works, suggestions and ruins'},
 ];
 const f=useFold('dock');
 if(!f.showPanel)return <FoldHandle f={f} icon={<LayoutGrid size={24}/>}/>;
 const realmOn=!!realm&&(realm.menu||realm.open);
 return <nav className={cx('hw-dock',f.cls)} aria-label="Main menu">
  <QuietRow place="dock" items={[
   ...items.map(i=>({id:i.k,live:active===i.k||!!alerts[i.k],item:<GameTooltip key={i.k} title={i.label} description={i.tip}><button type="button" className={cx('hw-dock-btn',active===i.k&&'is-on')} aria-pressed={active===i.k} aria-label={i.label} onClick={()=>onPick(i.k)}>{i.icon}<span>{i.label}</span>{!!alerts[i.k]&&<i className="hw-badge">{alerts[i.k]}</i>}</button></GameTooltip>})),
   ...(realm&&realm.count>0?[{id:'realm',live:realmOn||realm.badge>0,item:<GameTooltip title="Realm" description="Realm, quests, neighbours, halls, peoples, legacy, forces, riding and siege"><button type="button" data-dock-entry="realm" className={cx('hw-dock-btn',realmOn&&'is-on')} aria-haspopup="true" aria-expanded={realm.menu} aria-label={realm.badge>0?`Realm, ${realm.badge} waiting`:'Realm'} onClick={realm.onToggle}><Carved name="castle"/><span>Realm</span>{realm.badge>0&&<i className="hw-badge">{realm.badge}</i>}</button></GameTooltip>}]:[]),
   {id:'map',item:hasMap&&<button type="button" className={cx('hw-dock-btn hw-dock-map',active==='map'&&'is-on')} aria-pressed={active==='map'} aria-label="Map" onClick={()=>onPick('map')}><Carved name="map"/><span>Map</span></button>},
   {id:'sep',item:<span className="hw-dock-sep" aria-hidden="true"/>},
   {id:'tips',item:<TipsToggle/>},
  ]}/>
  {small}
  <FoldMin f={f}/>
 </nav>;
}

/* ---------- build tray ---------- */
const CATS=['Village','Food','Industry','Defense'] as const;
const CAT_ICON:Record<string,ReactNode>={Village:<Home size={22}/>,Food:<Wheat size={22}/>,Industry:<Hammer size={22}/>,Defense:<Shield size={22}/>};
const catOf=(t:string)=>ageCategory(t)??(['farm','pen','dock','grove','snare','henhouse','vineyard','hearth','butcher','threshingFloor','grindingStone','watermill','windmill','oven','smokehouse'].includes(t)?'Food':['lumber','quarry','workshop','forge','stables','dryrack','tanner','tailor','potter','kiln','fibreWorkshop'].includes(t)?'Industry':['barracks','trainingGround','palisade','gate','stonewall','trench','moat','watchtower','keep'].includes(t)?'Defense':'Village');
/** What every age needs, whatever it is called: never parked under an older era. */
const EVERYDAY:ReadonlySet<string>=new Set(['farm','hut','house','warehouse']);
const buildAge=(t:string)=>BUILDINGS[t as keyof typeof BUILDINGS]?.age??0;
const COSTS=[['seeds','seeds'],['wood','wood'],['stone','stone'],['food','food'],['copper','copper'],['iron','iron']] as const;
export function CostChips({cost,have,extra}:{cost:Record<string,number|undefined>;have:Record<string,number>;extra?:{fibre?:number}}){
 return <span className="hw-cost">{COSTS.filter(([k])=>cost[k]).map(([k,icon])=>{const short=(have[k]??0)<(cost[k]||0);return <span key={k} className={cx(short&&'t-bad')} title={`${cost[k]} ${RES_NAME[icon]}`}><SupplyIcon kind={icon} size={20}/>{cost[k]}</span>;})}{!!extra?.fibre&&<span title="Plant fibre"><Package size={16}/>{extra.fibre}</span>}</span>;
}
export function BuildTray({hud,engine,tab,focusBuild,setTab,onPick,onClose}:{hud:HudSnapshot;engine:Engine|null;tab:string;focusBuild?:FirstBuild;setTab:(t:string)=>void;onPick:()=>void;onClose?:()=>void}){
 // Reveal the actual cost and shortage before a second click or Enter starts placement.
 // Run only on a new request so HUD updates never pull focus back from another tile.
 const target=useRef<HTMLButtonElement>(null);
 useLayoutEffect(()=>{
  const tile=target.current;
  if(!tile)return;
  tile.scrollIntoView({block:'nearest',inline:'nearest'});
  tile.focus({preventScroll:true});
 },[focusBuild]);
 const have={seeds:engine?.game.tribe(0).seeds||0,wood:hud.wood,stone:hud.stone,food:hud.food,copper:hud.copper,iron:hud.iron};
 const camp=engine&&isStoneCamp(engine.game.state)?stoneProgress(engine.game,0):null;
 const visibleTab=camp&&tab!=='Defense'?'Village':tab;
 // one era at a time: the newest with something of this kind, the older ones a press away
 const inTab=hud.buildOptions.filter(b=>camp?visibleTab==='Village':catOf(b.type)===tab),eras=camp?[]:[...new Set(inTab.map(b=>buildAge(b.type)))].sort((a,b)=>b-a),[picked,setPicked]=useState<{tab:string;age:number}|null>(null);
 const wanted=focusBuild??hud.placing,aim=wanted&&inTab.some(b=>b.type===wanted)&&!EVERYDAY.has(wanted)?buildAge(wanted):undefined,era=picked?.tab===tab&&eras.includes(picked.age)?picked.age:aim??eras[0],shown=eras.length<2?inTab:[...inTab.filter(b=>buildAge(b.type)===era),...inTab.filter(b=>buildAge(b.type)!==era&&EVERYDAY.has(b.type))];
 return <section className="hw-tray" aria-label="Build">
  <div className="hw-tabs" role="tablist" aria-label="Building categories">{CATS.filter(c=>!camp||c==='Village'||c==='Defense').map(c=><button key={c} role="tab" type="button" aria-label={c} aria-selected={visibleTab===c} onClick={()=>setTab(c)}>{CAT_ICON[c]}<span>{camp&&c==='Village'?'Camp':c}</span></button>)}{onClose&&<button type="button" className="hw-tray-x" aria-label="Minimise build menu" title="Close · Esc" onClick={onClose}><Minimize2 size={24}/></button>}</div>
  {eras.length>1&&<div className="hw-eras" role="group" aria-label="Eras">{eras.map(a=><button key={a} type="button" aria-pressed={a===era} title={`Buildings of the ${hud.ages[a]??'older'} age`} onClick={()=>setPicked({tab,age:a})}>{hud.ages[a]??a}</button>)}</div>}
  <div className="hw-tiles">
   {shown.map(b=>{
    const home=b.type==='house'&&engine?housingAdoptionIssue(engine.game):null;
    const lack=COSTS.some(([k])=>(have[k]??0)<(b.cost[k]||0));
    const costText=COSTS.filter(([k])=>b.cost[k]).map(([k,l])=>`${b.cost[k]} ${RES_NAME[l]}`).join(' · ');
    const name=b.type==='farm'?'Field':shortName(b.name);
    const lock=buildLockReason(b.cost as Record<string,number|undefined>,have,home);
    return <GameTooltip key={b.type} title={b.type==='farm'?'Plant field':b.name} description={`${home||buildingHelp(b.type,b.hint)} ${b.type==='house'?`${HOUSING_RULES.plantFibre>0?`${HOUSING_RULES.plantFibre} plant fibre · `:''}${HOUSING_RULES.workSeconds}s actual work + hauling. `:''}${costText}${lack?' Supplies are not ready yet.':''}`}>
     <button type="button" ref={focusBuild===b.type?target:undefined} aria-description={focusBuild===b.type?[costText,lock].filter(Boolean).join('. '):undefined} className={cx('hw-tile',(hud.placing===b.type||focusBuild===b.type)&&'is-on',lack&&'is-short')} disabled={!!hud.ended||!!home} aria-label={b.type==='farm'?'Plant field':b.name} onClick={()=>{engine?.setPlacing(b.type);onPick();}}>
      <span className="hw-tile-icon">{portrait(b.type,52)??bldIcon(b.type,32)}</span><span className="hw-tile-name">{name}</span>
      <CostChips cost={b.cost as Record<string,number|undefined>} have={have} extra={{fibre:b.type==='house'?HOUSING_RULES.plantFibre:0}}/>
      {lock&&<span className="hw-tile-lock t-bad" data-build-lock>{lock}</span>}
     </button></GameTooltip>;})}
   {visibleTab==='Defense'&&engine&&roadsPossible(engine.game)&&<GameTooltip title="Road" description="Draw a stone road from place to place. People lay it. Loaded carts go much faster on it, walkers a little, in any weather. Towns joined by road hold together better and share food further."><button type="button" className={cx('hw-tile',engine.roadMode&&'is-on')} disabled={!!hud.ended} aria-label="Road" onClick={()=>{engine.setRoadMode(true);onPick();}}><span className="hw-tile-icon"><Route size={32}/></span><span className="hw-tile-name">Road</span><span className="hw-cost">Cost by length</span></button></GameTooltip>}
   {camp&&visibleTab==='Village'&&<span className="hw-sub">{camp.next}. Then you can build a storehouse.</span>}
   {visibleTab==='Defense'&&hud.trainOptions.filter(u=>u.type!=='worker'&&(u.lock!==undefined?!u.lock:hud.age>=u.age)).map(u=><GameTooltip key={u.type} title={u.name} description="Queue a real adult to walk to the training building. Supplies are spent only on completion."><button type="button" className="hw-tile" disabled={!!hud.ended} aria-label={`Recruit ${u.name}`} onClick={()=>engine?.train(u.type)}><span className="hw-tile-icon"><Sword size={32}/></span><span className="hw-tile-name">{u.name}</span><CostChips cost={u.cost as Record<string,number|undefined>} have={have}/></button></GameTooltip>)}
  </div>
 </section>;
}

/* ---------- placement ---------- */
export function PlacementCard({hud,engine,extra}:{hud:HudSnapshot;engine:Engine|null;extra?:ReactNode}){
 const p=hud.placing!;
 const hint=hud.founding?'Pick open ground by food and timber':p==='bridge'?'Drag bank to bank · 5–28 m':p==='palisade'||p==='stonewall'?wallHint(engine):['trench','moat'].includes(p)?'Drag a line · leave a gap for a gate':['farm','warehouse','pen'].includes(p)?'Drag to size · [ ] width':'Click to place';
 return <section className="hw-place" role="status" aria-label="Placing">
  <span className="hw-tile-icon">{bldIcon(p,32)}</span>
  <div className="hw-place-main"><b>{BUILDINGS[p].name}</b><span>{hint}</span>
   {hud.placeIssue?<span className="hw-issue" title={hud.placeIssue}><TriangleAlert size={18}/>{hud.placeIssue}</span>:hud.plotSummary?<span className="t-good">{hud.plotSummary}</span>:null}
   {extra}</div>
  <IconBtn label="Cancel placing" tip="Esc" onClick={()=>engine?.setPlacing(null)}><X size={26}/></IconBtn>
 </section>;
}

/* ---------- selection ---------- */
const JOBS:{id:string;label:string;icon:ReactNode;need?:(h:HudSnapshot)=>boolean}[]=[
 {id:'food',label:'Food',icon:<Wheat size={28}/>},{id:'wood',label:'Logs',icon:<RES_ICON.wood size={28}/>},{id:'stone',label:'Stone',icon:<RES_ICON.stone size={28}/>},
 {id:'copper',label:'Copper',icon:<RES_ICON.copper size={28}/>,need:h=>h.age>=1||h.copper>0},{id:'iron',label:'Iron',icon:<RES_ICON.iron size={28}/>,need:h=>h.age>=2},
 {id:'drill',label:'Drill',icon:<Sword size={28}/>,need:h=>h.age>=1},
 {id:'auto',label:'Auto',icon:<Play size={28}/>},
];
const JOB_TIP:Record<string,string>={food:'Gather berries, fish and hunt game',wood:'Cut logs',stone:'Quarry stone',copper:'Gather discovered copper',iron:'Gather iron',hunt:'Hunt deer, boar and goats',drill:'Practise at a barracks: better fighting, less work',rest:'Recover, then resume work',auto:'Release the job lock; follow village priorities'};
function MatchupChip({engine,hud}:{engine:Engine;hud:HudSnapshot}){
 const g=engine.game,mine=g.selectedUnits().find(playerCombatant);
 const focused=mine?.target?.kind==='unit'&&visibleMatchupTarget(g,mine.target)?mine.target:undefined;
 let foe=mine&&focused?{u:focused,d:Math.hypot(focused.x-mine.x,focused.z-mine.z)}:undefined;
 if(mine&&!focused)for(const u of g.state.units)if(visibleMatchupTarget(g,u)){const d=Math.hypot(u.x-mine.x,u.z-mine.z);if(!foe||d<foe.d)foe={u,d};}
 const q=useMemo(()=>mine&&foe&&foe.d<80?{kind:'combat-matchup' as const,attackerId:mine.id,targetId:foe.u.id}:null,[mine?.id,foe?.u.id,foe&&foe.d<80]);
 const read=useOwnerReadModels(engine,q?[q]:[]),mm=q?read(q).model:undefined,m=mm&&mm.kind==="combat-matchup"?mm:undefined;
 if(!q||!m)return null;
 const tone=m.multiplier>1.02?'t-good':m.multiplier<.98?'t-bad':'';
 return <GameTooltip title={`Against visible foe ×${m.multiplier.toFixed(2)}`} description={m.reasons.length?m.reasons.join(' · '):'No edge either way'}><span className={cx('hw-chip',tone)} tabIndex={0} aria-label={`Matchup ×${m.multiplier.toFixed(2)}. ${m.reasons.join('. ')}`}><Swords size={18}/>×{m.multiplier.toFixed(2)}</span></GameTooltip>;
}
/** How the selected fighters feel: steady, shaken, about to break, or already running. */
function NerveChip({engine}:{engine:Engine}){
 const us=engine.game.selectedUnits().filter(playerCombatant);if(!us.length||!us.some(u=>u.nerve!==undefined||u.rout||u.withdraw))return null;
 const running=us.filter(u=>u.rout).length,mean=us.reduce((n,u)=>n+(u.rout?0:nerveOf(u)),0)/us.length;
 const word=running===us.length?'Running':us.every(u=>u.withdraw)?'Falling back':mean>.65?'Steady':mean>.3?'Shaken':'About to break';
 return <GameTooltip title={word} description={`Losses, blows from behind, a dead leader and being outnumbered break a group. Rest and a commander bring them back.${running?` ${running} running.`:''}`}><span className={cx('hw-chip',word==='Steady'?'t-good':word==='Shaken'||word==='Falling back'?'':'t-bad')} tabIndex={0}><Heart size={18}/>{word}</span></GameTooltip>;
}
/** One chip per player formation: size, how tightly it holds together (cohesion) and nerve (morale), in words first, numbers in the tip. */
export function GroupChips({groups}:{groups:{id:number;kind:string;members:number;cohesion:number;morale:number;casualties:number;commander:boolean}[]}){
 if(!groups.length)return null;
 const word=(n:number)=>n>=70?'steady':n>=40?'wavering':'breaking';
 return <div className="hw-row" role="group" aria-label="Fighting groups">{groups.map(g=>{const worst=Math.min(g.cohesion,g.morale),tone=worst>=70?'t-good':worst<40?'t-bad':'';
  return <GameTooltip key={g.id} title={`${g.kind} of ${g.members}`} description={`Cohesion ${g.cohesion}% · Morale ${g.morale}% · ${g.casualties} fallen${g.commander?' · has a commander':' · no commander'}`}><span className={cx('hw-chip',tone)} tabIndex={0} aria-label={`${g.kind} group of ${g.members}, ${word(g.cohesion)} cohesion, ${word(g.morale)} morale`}><Users size={18}/>{g.members} <em>{word(worst)}</em></span></GameTooltip>;})}</div>;
}
/** Squads of 5/10/25/50/100 armed adults; selected squads' members take post or patrol where the selection stands. */
function SquadRow({engine,send}:{engine:Engine;send:(c:Parameters<Engine['dispatch']>[0])=>void}){
 const g=engine.game,squads=squadsOf(g,0);
 return <div className="hw-row" role="group" aria-label="Squads">
  {SQUAD_SIZES.map(n=><IconBtn key={n} label={`Form squads of ${n}`} tip={`Organise free armed adults into squads of ${n}, led by the most experienced fighter`} small onClick={()=>send({kind:'form-squads',size:n})}><span>{n}</span></IconBtn>)}
  {squads.length>0&&<>
   <IconBtn label="Squads patrol" tip="All squads patrol here, taking turns on watch and drill" onClick={()=>{const u=g.selectedUnits()[0];const p=u?{x:u.x,z:u.z}:g.campOf(0);squads.forEach((q,i)=>send({kind:'squad-order',squadId:q.id,order:'patrol',x:p.x,z:p.z,rotate:squads.length>1}));}}><Footprints size={24}/></IconBtn>
   <IconBtn label="Man the walls" tip="Squad members take wall posts at gates and towers and walk the wall" onClick={()=>send({kind:'man-walls',unitIds:squads.flatMap(q=>q.memberIds).slice(0,128)})}><Shield size={24}/></IconBtn>
   <IconBtn label="Disband squads" tip="Squads end; people keep their weapons" onClick={()=>send({kind:'disband-squads'})}><X size={24}/></IconBtn>
   <span className="hw-chip">{squads.length} {squads.length===1?'squad':'squads'} · {squads.reduce((n,q)=>n+q.memberIds.length,0)} soldiers</span></>}
 </div>;
}
const FORMATION_TIP:Record<string,string>={line:'Wide front. Good all round.',wedge:'Hits hardest. Open to blows in return.',shieldWall:'Slow and tight. Turns arrows.',phalanx:'Spears four deep. Strong in front, helpless from behind. Needs practice.',loose:'Spread out. Quick, safe from cannon.'};
/** Kept outside the panel: made inside it, every refresh would replace the button and swallow a click under way. */
const Order=({label,tip,icon,on,onClick,className}:{label:string;tip:string;icon:ReactNode;on?:boolean;onClick:()=>void;className?:string})=><button type="button" className={cx('hw-order',on&&'is-on',className)} aria-pressed={!!on} title={tip} onClick={onClick}>{icon}<span>{label}</span></button>;
/** What the picked fighters carry: arrows left, shields on arms. */
function KitChips({units}:{units:readonly Unit[]}){
 const bows=units.filter(u=>u.type==='archer'||u.type==='ranger'),guns=units.filter(gunner),shots=guns.reduce((n,u)=>n+arrowsOf(u),0),foot=units.filter(mayCarryShield),left=bows.reduce((n,u)=>n+arrowsOf(u),0),shields=foot.filter(hasShield).length,full=bows.length*QUIVER_RULES.full;
 return <>{bows.length>0&&<span className={cx('hw-chip',left<full*.25&&'t-bad')} title="Arrows left. Bowmen gather fallen ones and fetch more from the stores.">Arrows {left}/{full}</span>}
 {guns.length>0&&<span className={cx('hw-chip',shots<guns.length*QUIVER_RULES.full*.25&&'t-bad')} title="Shots left. More come from the powder in the stores.">Shots {shots}/{guns.length*QUIVER_RULES.full}</span>}
 {foot.length>0&&<span className="hw-chip" title="Shields stop arrows and blows from the front, and wear out. Make them at a crafting shelter.">Shields {shields}/{foot.length}</span>}</>;
}
/** Plain orders for whoever is selected and armed: seven labelled buttons, four formations, the rest folded away. */
/* guns: GunCard.tsx */
function MilitaryPanel({hud,engine}:{hud:HudSnapshot;engine:Engine}){
 const Q={kind:'combat-doctrine'} as const,read=useOwnerReadModels(engine,[Q]),c=read(Q).model?.combat;
 const [sure,setSure]=useState(false),units=engine.game.selectedUnits().filter(playerCombatant),key=units.map(u=>u.id).join(),packed=allPacked(engine.game,units);
 useEffect(()=>{setSure(false);},[key]);
 const send=(command:Parameters<Engine['dispatch']>[0])=>{void engine.dispatch(command).then(()=>engine.pushHud());};
 const all=(k:GuardDutyKindName)=>units.length>0&&units.every(u=>c?.duties.find(d=>d.unitId===u.id)?.kind===k);
 return <div className="hw-mil">
  <GunCard engine={engine}/>
  <div className="hw-orders" role="group" aria-label="Soldier orders">
   {/* the bar at the foot of the screen has the other orders: each stands once */}
   {engine.game.fieldOnly&&<><Order label="Attack" className="is-attack" tip="Attack the nearest enemy, or click the one you want" icon={<Swords size={26}/>} on={engine.attackMoveArmed||units.length>0&&units.every(u=>u.assault)} onClick={()=>engine.attack()}/></>}
   <Order label="Run" tip="They run wherever you send them. Running tires them." icon={<ChevronsRight size={26}/>} on={engine.runOrders} onClick={()=>engine.toggleRun()}/>
   {engine.game.fieldOnly&&<><Order label="Stop" tip="Stop where they are" icon={<Hand size={26}/>} onClick={()=>engine.halt()}/>
   <Order label="Guard" tip="Hold this spot and fight whoever comes near" icon={<Shield size={26}/>} on={all('post')} onClick={()=>engine.soldierOrder('guard')}/>
   <Order label="Patrol" tip="Walk a loop round this spot" icon={<Footprints size={26}/>} on={all('patrol')} onClick={()=>engine.soldierOrder('patrol')}/>
   <Order label="Drill" tip="March, hold rank, shoot and spar every day until you press it again. Costs food." icon={<Sword size={26}/>} on={units.length>0&&units.every(u=>u.drilling)} onClick={()=>engine.soldierOrder('drill')}/>
   <Order label="Work" tip="Arms go home, they go to work. Call them up again at any time." icon={<Hammer size={26}/>} onClick={()=>engine.soldierOrder('stand-down')}/>
   <Order label="Retreat" tip="Break off and go home together" icon={<Flag size={26}/>} on={units.length>0&&units.every(u=>u.withdraw)} onClick={()=>engine.fallBack()}/></>}
   {packed?<Order label="Unfold" tip="Press where the line shall stand and drag the way it shall look" icon={<MoveHorizontal size={26}/>} on={engine.lineArmed} onClick={()=>engine.toggleUnfold()}/>
   :<Order label="Pack up" tip="Fall in as one marching column. Faster on the way, weak in a fight." icon={<MoveVertical size={26}/>} onClick={()=>engine.packUp()}/>}
  </div>
  <CompanyCard engine={engine}/>
  {engine.game.fieldOnly&&c?.enabled&&c.flags.formations&&<div className="hw-forms" role="radiogroup" aria-label="Formation">
   {c.formations.map(f=>{const I=FORMATION_ICON[f.kind];return <button key={f.kind} type="button" role="radio" aria-checked={c.preferred===f.kind} className={cx('hw-form',c.preferred===f.kind&&'is-on')} title={FORMATION_TIP[f.kind]} onClick={()=>engine.formUp(f.kind)}>{I({size:20})}<span>{f.name}</span></button>;})}</div>}
  <div className="hw-row"><KitChips units={units}/><NerveChip engine={engine}/><MatchupChip engine={engine} hud={hud}/></div>
  <details className="hw-mil-more"><summary>Raids and groups</summary>
   {!engine.game.fieldOnly&&<div className="hw-orders" role="group" aria-label="Army life">
   <Order label={sure?`Sure? ${units.length}`:'Disband'} className={sure?'is-sure':undefined} tip="Hand weapons in at the stores and become villagers again" icon={<X size={26}/>} onClick={()=>{if(!sure){setSure(true);return;}setSure(false);engine.soldierOrder('disband');}}/>
   </div>}
   <div className="hw-row">
    <button type="button" className="hw-btn-wide" onClick={()=>engine.raidRival()}>{hud.raidName?`Attack ${hud.raidName}`:'Raid a camp'}</button>
    <button type="button" className="hw-btn-wide" title={`They arm, meet and wait for your order · ${hud.spears+hud.bows+hud.blades} weapons ready`} onClick={()=>engine.callToArms()}>Gather army</button></div>
   {units.length>0&&<span className="hw-chip" title="Fighting practice grows with use and drill: up to +25% damage dealt and 15% less taken">Best: {combatRank(units.reduce((b,u)=>(u.combatXP||0)>(b.combatXP||0)?u:b,units[0]))}</span>}
   {units.length>0&&<span className="hw-chip" title="Drill teaches people to keep rank: they form up faster, lose heart later and rally sooner">Discipline: {disciplineWord(units.reduce((n,u)=>n+(u.discipline||0),0)/units.length)}</span>}
   <SquadRow engine={engine} send={send}/>
   {!engine.game.fieldOnly&&<CommanderStrip engine={engine}/>}
   {c?.enabled&&<GroupChips groups={c.groups}/>}
  </details>
 </div>;
}
type GuardDutyKindName='post'|'patrol';
/** A raider camp: how many our people have counted, and how many to send. */
function RaiderCampOrders({engine,campId}:{engine:Engine;campId:number}){
 const Q={kind:'raider-camp',campId} as const,c=useOwnerReadModels(engine,[Q])(Q).model?.camp,[n,setN]=useState<number|null>(null);if(!c)return null;
 const most=c.ready||c.able,count=Math.max(1,Math.min(most||1,n??c.suggest)),ago=c.ago??0;
 return <div className="hw-camp"><p>{c.seen===undefined?'Nobody has counted them yet.':`${c.seen===0?'Nobody':`About ${c.seen} raiders`} ${ago<20?'there now':`there ${ago<90?'a minute':`${Math.round(ago/60)} minutes`} ago`}.`} {c.arming&&!c.ready?'Your people are arming.':c.ready?`${c.ready} of yours can go.`:c.able?`${c.able} of yours can take up arms and go.`:'No weapons in the stores. Make spears first.'}</p>
  <div className="hw-camp-row"><button type="button" aria-label="Fewer" disabled={count<=1} onClick={()=>setN(count-1)}>−</button><b>{count}</b><button type="button" aria-label="More" disabled={count>=most} onClick={()=>setN(count+1)}>+</button>
   <button type="button" className="hw-order is-attack" disabled={!most||!!c.arming&&!c.ready} title={most?undefined:'No weapons in the stores'} onClick={()=>void engine.dispatch({kind:'clear-camp',campId,count}).then(()=>engine.pushHud())}><Swords size={24}/><span>{c.ready||!c.able?'Attack':'Arm and attack'}</span></button></div><BandHere engine={engine} campId={campId}/></div>;
}
/** One selection card for every kind (person, crowd, building, tree/fish, boat): medal + name + hp bar, up to four icon stats,
 * context rows (work, military, command, hull), one action row. Details are one tap away; the legacy sheet is behind the last button. */
const JOB_ICON:Record<string,ReactNode>={food:<Wheat size={22}/>,wood:<RES_ICON.wood size={22}/>,stone:<RES_ICON.stone size={22}/>,copper:<RES_ICON.copper size={22}/>,iron:<RES_ICON.iron size={22}/>,hunt:<Footprints size={22}/>,drill:<Sword size={22}/>,hold:<Hand size={22}/>};
export function selectionStats(sel:HudSnapshot['selection'],hud:HudSnapshot,count=0){
 const out:{k:string;icon:ReactNode;value:ReactNode;label:string;tone?:'bad'|'good'|'warn'}[]=[];
 if(sel.kind==='units')out.push({k:'n',icon:<Users size={22}/>,value:count||'',label:'People selected'});
 if(hud.workerSelected&&hud.job&&JOB_ICON[hud.job])out.push({k:'job',icon:JOB_ICON[hud.job],value:'',label:`Job: ${hud.job==='hold'?'resting':hud.job}`});
 if(sel.carry)out.push({k:'carry',icon:<Package size={22}/>,value:sel.carry.replace(/^Carrying\s*/i,''),label:sel.carry});
 if(sel.queue)out.push({k:'queue',icon:<ClipboardList size={22}/>,value:sel.queue,label:sel.queue});
 return out.slice(0,4);
}
/** A selected foreign person or held prisoner shows its hostile verbs on the card itself, not behind More orders. */
/** An outpost can be guarded, or become a town where it stands. */
/** The training ground says in a few words who trains, what they have learned, and lets everybody train in winter. */
function TrainingCard({engine}:{engine:Engine}){
 const r=trainingReport(engine.game),pct=(n:number)=>`${Math.round(n*100)}%`;
 return <div className="hw-row" role="group" aria-label="Training">
  <span className="hw-chip">Training now {r.now}/{r.people}</span>
  <span className="hw-chip" title="They form up faster, lose heart later, rally sooner and cover one another">Keep rank {r.keepRank}/{r.people} · {disciplineWord(r.discipline)}</span>
  <span className="hw-chip" title="How well the people as a whole handle a spear">Spear {pct(r.spear)}</span>
  <button type="button" className={cx('hw-btn-wide',r.on&&'is-on')} aria-pressed={r.on} title="A group at a time, while the others keep the place going. Costs their work and some food." onClick={()=>void engine.dispatch({kind:'winter-training',on:!r.on}).then(()=>engine.pushHud())}>{r.on?'✓ Everybody trains in winter':'Let everybody train in winter'}</button>
  <small className="hw-info">Soldiers: pick them and press Drill. They come here and go on until you stop them.</small></div>;
}
/** Only when the people picked stand well away from every hall of ours. */
function CampHere({engine}:{engine:Engine}){
 const ids=engine.game.selectedUnits().filter(u=>u.team===0).map(u=>u.id),issue=campIssue(engine.game,ids);if(issue&&!issue.startsWith('Needs '+OWN_CAMP.wood))return null;
 return <button type="button" className="hw-btn-wide" disabled={!!issue} title={issue??'They live here and work round it'} onClick={()=>void engine.dispatch({kind:'make-camp',unitIds:ids}).then(()=>engine.pushHud())}><Tent size={24}/>Camp here · {OWN_CAMP.wood} wood</button>;
}
function OutpostOrders({engine,id}:{engine:Engine;id:number}){
 const post=engine.game.state.buildings.find(b=>b.id===id);if(!post)return null;
 const plan=townPlan(engine.game,post),pay=Object.entries(plan.pay).map(([k,n])=>`${n} ${k}`).join(', '),run=(kind:'raise-outpost'|'guard-outpost')=>()=>void engine.dispatch({kind,buildingId:id}).then(()=>engine.pushHud());
 return <><button type="button" className="hw-primary" disabled={!!plan.issue} title={plan.issue??undefined} onClick={run('raise-outpost')}>Make it a town{pay?` · ${pay}`:''}</button>{plan.issue&&<small className="hw-info">{plan.issue}</small>}<button type="button" className="hw-btn-wide" onClick={run('guard-outpost')}>Post guards</button>{engine.game.state.units.some(u=>u.camper===id&&u.hp>0)&&<button type="button" className="hw-btn-wide" onClick={()=>void engine.dispatch({kind:'leave-camp',buildingId:id}).then(()=>engine.pushHud())}>Call them home</button>}</>;
}
function SelectedForeignVerbs({engine}:{engine:Engine}){
 const selected=engine.game.state.units.filter(p=>p.selected&&p.hp>0&&(p.team!==0||!!p.prisoner));
 const raiders=selected.filter(p=>activeRaider(engine.game,p)&&engine.game.visibleAt(p.x,p.z)),u=selected[0];
 const [feedback,setFeedback]=useState('');
 useEffect(()=>setFeedback(''),[u?.id,raiders.length]);
 if(!u)return null;
 return <>
  {!!raiders.length&&<button type="button" className="hw-primary" title="Sound the defense horn and rally nearby defenders immediately" onClick={()=>void engine.dispatch({kind:'repel-raiders',targetIds:raiders.map(p=>p.id)}).then(r=>{setFeedback(r.reason);engine.pushHud();}).catch(e=>setFeedback(String(e)))}><Bell size={26}/>Sound horn · Repel {raiders.length>1?`${raiders.length} raiders`:'raiders'}</button>}
  {u.raiderBand!==undefined&&!u.prisoner&&<BandHere engine={engine} unitId={u.id}/>}
  {selected.length===1&&((engine.isWorkerSession||raiders.length>0)?<div className="flex flex-wrap gap-2" role="group" aria-label={u.prisoner?'Prisoner orders':'Hostile orders'}>
   {(u.prisoner?[['interrogate','Question prisoner'],['ransom','Ransom'],['release-prisoner','Release']]:[['attack','Attack'],['capture','Capture'],['rob','Seize goods']]).filter(([action])=>!raiders.length||action!=='attack').map(([action,label])=><button type="button" className="rounded border border-bronze/40 px-2 py-2" key={action} onClick={()=>void engine.dispatch({kind:'foreign-person-order',targetId:u.id,action:action as 'attack'|'capture'|'rob'|'interrogate'|'ransom'|'release-prisoner'}).then(r=>{setFeedback(r.reason);engine.pushHud();}).catch(e=>setFeedback(String(e)))}>{label}</button>)}
  </div>:<TraderVerbs engine={engine} strangerId={u.id}/>)}
  {feedback&&<p role="status" aria-live="polite" className="text-xs text-parchment-dim">{feedback}</p>}
 </>;
}
export function SelectionCard({hud,engine,hallId=null,onOffer,onTownStores}:{hud:HudSnapshot;engine:Engine|null;hallId?:number|null;onOffer:(t:number)=>void;onTownStores?:(id:number)=>void}){
 const focusIdle=()=>{if(!engine)return;if(hallId===null){engine.focusIdle();return;}const idle=scopeIdle(engine.game,hallId);if(idle.length){const current=idle.findIndex(u=>u.selected);focusResident(engine,idle[(current+1)%idle.length]);}};
 const cyclePerson=(direction:number)=>{if(!engine)return;if(hallId===null){engine.cycleVillager(direction);return;}const people=scopePeople(engine.game,hallId).sort((a,b)=>a.id-b.id);if(!people.length)return;const i=people.findIndex(u=>u.selected);focusResident(engine,people[i<0?(direction<0?people.length-1:0):(i+direction+people.length)%people.length]);};
 const cycleSite=(direction:number)=>{if(!engine)return;if(hallId===null){engine.cycleBuilding(direction);return;}const b=engine.game.state.selBld;if(!b)return;const peers=scopeBuildings(engine.game,hallId).filter(x=>x.type===b.type).sort((a,c)=>a.id-c.id);if(!peers.length)return;const i=peers.findIndex(x=>x.id===b.id),next=peers[(i+direction+peers.length)%peers.length];if(engine.isWorkerSession)engine.setWorkerSelection({selectedUnitIds:[],selectedBuildingId:next.id});else engine.game.selectEntity(next);engine.focusMinimap(next.x,next.z);engine.pushHud();};
 const sel=hud.selection,[more,setMore]=useState(sel.kind==='building'&&sel.team===0&&!!sel.completed),[info,setInfo]=useState(sel.kind==='building'),[tab,setTab]=useState('');
 const f=useFold('selection');
 useEffect(()=>{setMore(sel.kind==='building'&&sel.team===0&&!!sel.completed);setInfo(sel.kind==='building');setTab('');},[sel.kind,sel.name,sel.buildingId]);
 /** A clicked building always shows what it does and its orders at once: no Details or More-orders button to find first. */
 const direct=sel.kind!=='none';
 if(sel.kind==='none')return null;
 if(!f.showPanel)return <FoldHandle f={f} icon={<UserRound size={24}/>}/>;
 const hp=sel.maxHp>0?Math.round(100*sel.hp/sel.maxHp):0;
 const person=sel.kind==='unit'||sel.kind==='units';
 const icon=sel.kind==='building'?(portrait(sel.type,48)??bldIcon(sel.type,40)):sel.kind==='resource'?(sel.type==='tree'?<RES_ICON.wood size={40}/>:sel.type==='fish'?bldIcon('dock',40):sel.type==='forage'||sel.type==='plot'?<Sprout size={38}/>:<RES_ICON.stone size={40}/>):sel.kind==='boat'?bldIcon('dock',40):<Users size={40}/>;
 const own=sel.team===0;
 const selectedTown=engine?selectedTownHall(engine.game,sel):null;
 const townName=selectedTown===null||!engine?null:settlementOptions(engine.game).find(h=>h.hall===selectedTown)?.name;
 const title=townName??sel.name;
 const fireB=engine&&sel.kind==='building'&&own&&sel.buildingId?engine.game.state.buildings.find(b=>b.id===sel.buildingId):undefined,fire=engine&&fireB?fireOrders(engine.game,fireB):null;
 const hpLabel=sel.kind==='resource'&&sel.type==='fish'?`${sel.hp}/${sel.maxHp}`:`${hp}%`;
 const stats=selectionStats(sel,hud,engine?.game.state.units.filter(u=>u.selected&&u.hp>0&&(u.team===0||engine.game.visibleAt(u.x,u.z))).length??0);
 const mil=person&&(hud.militarySelected>0||hud.militiaSelected>0),cmdOk=own&&(mil||sel.kind==='boat');
 // work can be given to anybody of ours, soldiers too: their arms go home and they start
 const armed=hud.workerSelected===0&&hud.militarySelected>0,showJobs=person&&(hud.workerSelected>0||own&&armed&&!engine?.game.fieldOnly);
 const tabs=[showJobs&&!mil&&{id:'work',label:'Work',icon:<Hammer size={26}/>},mil&&{id:'fight',label:'Army',icon:<Swords size={26}/>},cmdOk&&(sel.kind==='boat'||!!engine?.game.fieldOnly)&&{id:'command',label:sel.kind==='boat'?'Hull':'Command',icon:sel.kind==='boat'?<Anchor size={26}/>:<Flag size={26}/>}].filter(Boolean) as {id:string;label:string;icon:ReactNode}[];
 const ctx=tabs.find(t=>t.id===tab)?.id??(mil?'fight':tabs[0]?.id);
 return <section className={cx('hw-sel',(more||direct)&&'is-open',f.cls)} data-kind={sel.kind} aria-label={`Selected: ${title}`}>
  <header className="hw-sel-head">
   <span className="hw-medal">{icon}</span>
   <div className="hw-sel-title">{engine&&selectedTown!==null&&townName?<TownName engine={engine} hall={selectedTown} name={townName}/>:<h2 title={sel.info||undefined}>{title}</h2>}
    <div className={cx('hw-bar',hp<35&&'is-low')} role="progressbar" aria-label={`Condition ${hpLabel}`} aria-valuenow={hp} aria-valuemin={0} aria-valuemax={100} title={`Condition ${hpLabel}`}><i style={{width:`${hp}%`}} className={hp<35?'t-bad':''}/></div></div>
   {!direct&&<IconBtn label="Details" tip={sel.info} active={info} onClick={()=>setInfo(v=>!v)} small><Info size={24}/></IconBtn>}
   <IconBtn label="Deselect" tip="Esc" onClick={()=>engine?.clearSelection()} small><X size={24}/></IconBtn>
   <FoldMin f={f}/>
  </header>
  {engine&&person&&<SelectedForeignVerbs engine={engine}/>}
  {engine&&person&&own&&!!engine.game.state.fires?.burning.some(b=>b.team===0)&&<button type="button" className="hw-primary" onClick={()=>engine.fightFires()}><Droplets size={26}/>Fight fire</button>}
  {stats.length>0&&<div className="hw-sel-meta">{stats.map(s=><Stat key={s.k} icon={s.icon} value={s.value} label={s.label} tone={s.tone} className="hw-chip"/>)}</div>}
  {sel.kind==='unit'&&sel.skills&&<SkillStrip card={sel.skills}/>}
  {own&&sel.kind==='building'&&sel.completed&&engine&&sel.buildingId&&!fire&&<GrowStrip key={sel.buildingId} engine={engine} buildingId={sel.buildingId}/>}
  {own&&sel.kind==='building'&&sel.type==='farm'&&sel.completed&&engine&&fireB&&!fire&&<SelectedFieldOrders key={fireB.id} engine={engine} field={fireB}/>}
  {engine&&sel.kind==='resource'&&(sel.type==='forage'||sel.type==='plot')&&<PlantCard engine={engine}/>}
  {info&&!!sel.info&&selectedTown===null&&sel.kind==='building'&&!(own&&sel.completed)&&<p className="hw-info">{sel.info}</p>}
  {!direct&&!more&&own&&sel.kind==='building'&&sel.completed&&engine?.game.state.selBld&&(n=>n&&<p className="hw-info" role="status">{n}</p>)(eraNotes(engine.game,engine.game.state.selBld))}
  {tabs.length>1&&showJobs&&!mil&&<div className="hw-ctx" role="tablist" aria-label="Orders">{tabs.map(t=><GameTooltip key={t.id} title={t.label}><button type="button" role="tab" aria-selected={ctx===t.id} aria-label={t.label} className={cx('hw-ctx-tab',ctx===t.id&&'is-on')} onClick={()=>setTab(t.id)}>{t.icon}<span>{t.label}</span></button></GameTooltip>)}</div>}
  {showJobs&&engine&&engine.game.selectedUnits().some(u=>u.reserve)&&<button type="button" className="hw-btn-wide" title="Take up the arms they keep at home" onClick={()=>engine.soldierOrder('call-up')}><Swords size={24}/>Call up</button>}
  {showJobs&&<div className="hw-jobs" role="group" aria-label="Assign work">{JOBS.filter(j=>(!j.need||j.need(hud))&&!(armed&&j.id==='drill')).map(j=><GameTooltip key={j.id} title={j.label} description={armed?`${JOB_TIP[j.id]}. Arms go home.`:JOB_TIP[j.id]}><button type="button" className={cx('hw-job',hud.job===j.id&&'is-on')} aria-pressed={hud.job===j.id} aria-label={j.label} onClick={()=>engine?.assignJob(j.id as never)}>{j.icon}<span>{j.label}</span></button></GameTooltip>)}</div>}
  {person&&own&&engine&&<CampHere engine={engine}/>}
  {ctx==='fight'&&engine&&mil&&<MilitaryPanel hud={hud} engine={engine}/>}
  {ctx==='command'&&engine&&cmdOk&&<>{sel.kind==='boat'&&<BoatStrip engine={engine}/>}<CommanderStrip engine={engine}/></>}
  {engine&&sel.kind==='building'&&sel.buildingId!==undefined&&engine.game.state.selBld?.raiderCamp&&<RaiderCampOrders key={sel.buildingId} engine={engine} campId={sel.buildingId}/>}
  <div className="hw-actions">
   {selectedTown!==null&&onTownStores&&<button type="button" className="hw-primary" onClick={()=>onTownStores(selectedTown)}><Package size={26}/>Stores</button>}
   {sel.kind==='building'&&own&&sel.completed&&engine&&sel.buildingId&&['townhall','barracks'].includes(sel.type||'')&&<button type="button" className="hw-primary" onClick={()=>void engine.dispatch({kind:'defense-horn',hall:sel.buildingId!}).then(()=>engine.pushHud())}><Bell size={26}/>Sound defense horn</button>}
   {sel.kind==='building'&&own&&sel.completed&&engine&&sel.buildingId&&sel.type==='townhall'&&<button type="button" className="hw-btn-wide" onClick={()=>{if(townMove(engine.game))stopTownMove(engine.game);else engine.moveTown(sel.buildingId!);engine.pushHud();}}><Route size={24}/>{townMove(engine.game)?`Stop the move · ${townMove(engine.game)!.left.length+townMove(engine.game)!.pairs.length} to go`:'Move the town'}</button>}
   {sel.kind==='building'&&!own&&engine&&engine.game.state.selBld&&canReclaimSite(engine.game,engine.game.state.selBld)&&<button type='button' className='hw-primary' onClick={()=>void engine.dispatch({kind:'reclaim-site',buildingId:sel.buildingId!}).then(()=>engine.pushHud())}>Reclaim settlement</button>}
   {sel.kind==='building'&&own&&sel.completed&&sel.type==='cornerstone'&&engine&&sel.buildingId&&<OutpostOrders engine={engine} id={sel.buildingId}/>}
   {sel.kind==='building'&&own&&sel.completed&&sel.type==='trainingGround'&&engine&&<TrainingCard engine={engine}/>}
   {sel.kind==='building'&&own&&!sel.completed&&engine?.game.state.selBld&&<button type="button" className="hw-primary" onClick={()=>{engine.game.orderConstruction(engine.game.state.selBld!);engine.pushHud();}}><Hammer size={26}/>Build</button>}
   {fire&&engine&&fireB&&<><p className="hw-info" role="alert" aria-label="Fire">{fire.status}</p><GameTooltip title="Fight the fire" description="Send a bucket chain from the nearest well, cistern, river, pond or sea. Soaked roofs resist the fire; rain helps."><button type="button" className="hw-primary" onClick={()=>engine.fightFire(fireB.id,engine.game.selectedUnits().filter(u=>u.type==='worker').map(u=>u.id))}><Droplets size={26}/>Fight fire</button></GameTooltip><GameTooltip title="Clear a firebreak" description="Pull down the neighbouring building the fire is likeliest to take, thatch first, so it has nothing to cross to. Salvage comes back."><button type="button" className="hw-btn-wide" onClick={()=>engine.clearFirebreakFrom(fireB.id)}><Axe size={26}/>Clear a firebreak</button></GameTooltip></>}
   {sel.kind==='building'&&own&&sel.completed&&sel.type==='quarry'&&engine&&sel.buildingId&&<>{(['stone','copper','iron'] as const).map(ore=><button key={ore} type="button" className="hw-btn-wide" onClick={()=>void engine.dispatch({kind:'staff-quarry',buildingId:sel.buildingId!,ore}).then(()=>engine.pushHud())}><Pickaxe size={22}/>Assign {ore} miners</button>)}</>}
   {sel.kind==='resource'&&['stone','copper','iron','gold'].includes(sel.type||'')&&engine&&<button type="button" className="hw-primary" onClick={()=>{const r=engine.game.selectedResource;if(r?.kind==='stone')engine.mineStones([r.id]);else if(r?.kind==='copper'||r?.kind==='iron'||r?.kind==='gold')void engine.dispatch({kind:'mine-node',ore:r.kind,nodeId:r.id}).then(()=>engine.pushHud());}}><Pickaxe size={26}/>Mine {sel.type}</button>}
   {sel.kind==='resource'&&sel.type==='tree'&&engine&&<button type="button" className="hw-primary" onClick={()=>{const t=engine.game.selectedResource;if(t?.kind==='tree'){engine.markTrees([t.id],false);engine.pushHud();}}}><Axe size={26}/>Fell</button>}
   {hud.idleWorkers>0&&sel.kind!=='boat'&&<GameTooltip title={`${hud.idleWorkers} idle`} description="Jump to the next idle resident"><button type="button" className="hw-btn-wide" aria-label={`${hud.idleWorkers} idle`} onClick={focusIdle}><Users size={26}/>{hud.idleWorkers}</button></GameTooltip>}
   {sel.canRecycle&&<IconBtn label={!sel.completed?'Cancel construction':'Recycle'} onClick={()=>engine?.recycle()}><Recycle size={26}/></IconBtn>}
   {sel.kind==='building'&&engine&&engine.game.state.selBld&&(hallId===null?engine.game.state.buildings:scopeBuildings(engine.game,hallId)).some(b=>b.id!==engine.game.state.selBld?.id&&b.type===engine.game.state.selBld?.type&&b.team===engine.game.state.selBld?.team&&b.hp>0)&&<><IconBtn label='Previous building of this type' onClick={()=>cycleSite(-1)}><ChevronLeft size={26}/></IconBtn><IconBtn label='Next building of this type' onClick={()=>cycleSite(1)}><ChevronRight size={26}/></IconBtn></>}
   {person&&!(mil&&sel.kind==='units')&&<><IconBtn label="Previous person" tip="Shift+," onClick={()=>cyclePerson(-1)}><ChevronLeft size={26}/></IconBtn><IconBtn label="Next person" tip="," onClick={()=>cyclePerson(1)}><ChevronRight size={26}/></IconBtn></>}
   {!direct&&<span className="hw-more"><IconBtn label={more?'Fewer orders':'More orders'} tip="Contact, equipment, storage and everything else" active={more} onClick={()=>setMore(v=>!v)}><ClipboardList size={26}/></IconBtn></span>}
  </div>
  {(more||direct)&&!engine?.game.fieldOnly&&!(sel.kind==='resource'&&(sel.type==='plot'||sel.type==='forage'&&!!engine?.game.state.foragers&&!!engine.game.selectedResource?.cropCandidate))&&<div className="hw-legacy hw-sel-more">{selectedTown!==null?<GameDisclosure key={selectedTown} label="Hall details & orders"><SelectionDetails hud={hud} engine={engine} selMin={false} onOffer={onOffer} hideJobs hideCommand={cmdOk} hideGrow lean fighters={mil}/></GameDisclosure>:<SelectionDetails hud={hud} engine={engine} selMin={false} onOffer={onOffer} hideJobs hideCommand={cmdOk} hideGrow lean fighters={mil}/>}</div>}
 </section>;
}

/* ---------- notifications ---------- */
export type Note={id:string;icon:ReactNode;title:string;label?:string;chips?:ReactNode;action?:{label:string;onClick:()=>void};dismiss?:()=>void;tone?:'bad'|'warn'|'good'|'info'};
export function NoteCard({n}:{n:Note}){
 return <article className={cx('hw-note',n.tone&&'n-'+n.tone)} role="status" aria-label={n.title||n.label}>
  <span className="hw-medal hw-medal-s">{n.icon}</span>
  <div className="hw-note-main">{n.title&&<b>{n.title}</b>}{n.chips&&<div className="hw-note-chips">{n.chips}</div>}</div>
  {n.action&&<button type="button" className="hw-note-act" onClick={n.action.onClick}>{n.action.label}</button>}
  {n.dismiss&&<button type="button" className="hw-note-x" aria-label="Dismiss" onClick={n.dismiss}><X size={20}/></button>}
 </article>;
}
export function useAlerts(engine:Engine|null){
 const game=engine?.game,win=Math.floor(performance.now()/2000);
 const workload=useMemo(()=>game?workloadOf(game):null,[game,game?.state,win]);
 if(!game)return [];
 let starving=0,thirsty=0,freezing=0,full=0;
 for(const r of game.state.units){if(r.team!==0||r.hp<=0)continue;if(r.workReason?.includes('cache full'))full++;if((r.hunger??0)>=60)starving++;if((r.thirstSeconds??0)>=SURVIVAL_RULES.thirstGraceSeconds)thirsty++;if((r.coldSeconds??0)>=SURVIVAL_RULES.coldGraceSeconds)freezing++;}
 const harvest=harvestBacklogAlert(game),exposed=harvest?0:exposedHarvestUnits(game,0);
 return [
  starving>0&&{k:'starving',icon:<Wheat size={20}/>,n:starving,tip:`${starving} starving`},
  thirsty>0&&{k:'thirsty',icon:<Droplets size={20}/>,n:thirsty,tip:`${thirsty} dangerously thirsty`},
  freezing>0&&{k:'freezing',icon:<Snowflake size={20}/>,n:freezing,tip:`${freezing} freezing`},
  full>0&&{k:'full',icon:<Package size={20}/>,n:full,tip:`${full} blocked by full material stores`},
  exposed>=8&&{k:'exposed',icon:<Droplets size={20}/>,n:Math.floor(exposed),tip:`${Math.floor(exposed)} harvest units exposed to spoilage`},
  ...foodAlerts(game).map((tip,i)=>({k:'foodguard'+i,icon:<Wheat size={20}/>,n:'!',tip})),
  harvest?{k:'harvest',icon:<Wheat size={20}/>,n:'!',tip:harvest}:false,
  workload!==null&&workload>100&&{k:'work',icon:<ClipboardList size={20}/>,n:`${Math.ceil(workload)}%`,tip:`Work backlog · ${Math.ceil(workload)}% of capacity`},
 ].filter(Boolean) as {k:string;icon:ReactNode;n:string|number;tip:string}[];
}
/** How long a finished raid's result card stays before it clears itself. */
export const RAID_NOTE_MS=9000;
const LOOT=['food','wood','stone','copper','iron'] as const;
function RaidTerms({engine,team}:{engine:Engine;team:number}){
 const Q={kind:'rulers-council'} as const,read=useOwnerReadModels(engine,[Q]),n=read(Q).model?.council.neighbours.find(x=>x.team===team);
 if(!n?.conquest&&!n?.peace?.incoming)return null;
 const send=(c:WarCommand)=>void engine.dispatch(c as never,undefined,{notice:true});
 return <div className="hw-raid-terms"><ConquestActions c={n.conquest as never} send={send} compact/><PeaceActions team={team} peace={n.peace as never} send={send}/></div>;
}
function RaidNote({engine}:{engine:Engine}){
 const Q={kind:'combat-doctrine'} as const,read=useOwnerReadModels(engine,[Q]),r=read(Q).model?.combat.raid;
 const [gone,setGone]=useState<number>(-1);
 // UI5 / BT10-3: a finished raid's result is news for a few seconds, not a fixture (it sat 4000 s once). The Council keeps the record.
 const doneId=r&&r.phase!=='fighting'?r.id:-1;
 useEffect(()=>{if(doneId<0)return;const t=window.setTimeout(()=>setGone(doneId),RAID_NOTE_MS);return()=>window.clearTimeout(t);},[doneId]);
 if(!r)return null;
 if(r.phase==='fighting')return r.ours==='attacker'?<RaidTerms engine={engine} team={r.otherTeam}/>:null;
 if(gone===r.id)return null;
 const total=LOOT.reduce((t,k)=>t+(r.carried[k]||0),0),title=r.outcome==='sacked'?(r.ours==='attacker'?'Camp sacked':'Village sacked'):r.outcome==='repelled'?(r.ours==='defender'?'Raid repelled':'Raid failed'):r.outcome==='destroyed'?(r.ours==='attacker'?'Raiders lost':'Raiders destroyed'):r.outcome==='overrun'?(r.ours==='defender'?'Village overrun':'Raid won'):'Raid ended';
 const tone=((r.outcome==='sacked'||r.outcome==='overrun')&&r.ours==='defender')||(r.outcome==='destroyed'&&r.ours==='attacker')||(r.outcome==='repelled'&&r.ours==='attacker')?'bad':'good';
 const lootText=LOOT.filter(k=>r.carried[k]).map(k=>`${r.carried[k]} ${RES_NAME[k==='wood'?'wood':k]}`).join(' · ');
 return <><NoteCard n={{id:'raid'+r.id,tone,icon:<Swords size={24}/>,title:title,dismiss:()=>setGone(r.id),chips:<>
  <span className="hw-chip" title="Our losses"><Skull size={18}/>{r.lostOurs===0?'None of ours lost':`${r.lostOurs} of ours lost`}</span>
  <span className="hw-chip" title="Their losses"><Swords size={18}/>{r.lostTheirs===0?'None of theirs lost':`${r.lostTheirs} of theirs lost`}</span>
  {r.civiliansLost>0&&<span className="hw-chip t-bad" title="Civilians lost"><Users size={18}/>{r.civiliansLost} civilians lost</span>}
  {r.burned>0&&<span className="hw-chip t-bad" title="Buildings burned"><Flame size={18}/>{r.burned} buildings burned</span>}
  <span className="hw-chip" title={lootText||'Nothing carried off'}><Package size={18}/>{total>0?`${total} goods carried off`:'Nothing carried off'}</span></>}}/><RaidTerms engine={engine} team={r.otherTeam}/></>;
}
/** Priority stack (glance.tsx): one sticky critical card, icon-chip warnings, timed info. The raid result and ruler toasts ride along. */
export function NotesStack({hud,engine,onOpen,hidden,alerts}:{hud:HudSnapshot;engine:Engine|null;onOpen:(k:DockKey)=>void;hidden:boolean;alerts?:readonly Alert[]}){
 const own=useGlanceAlerts(alerts?null:engine);
 return <PriorityStack hud={hud} engine={engine} alerts={alerts??own} onOpen={onOpen} hidden={hidden} extra={<>
  {engine&&<RaidNote engine={engine}/>}
  {engine&&<div className="hw-legacy-note"><RulerEventToast engine={engine}/><WorkDeliveryCue engine={engine}/><AchievementObserver engine={engine} chronicle/></div>}</>}/>;
}

/** Two presses, so that no war starts by a slip of the hand. */
function DeclareWar({name,go}:{name:string;go:()=>void}){
 const [sure,setSure]=useState(false);
 useEffect(()=>{if(!sure)return;const t=setTimeout(()=>setSure(false),4000);return()=>clearTimeout(t);},[sure]);
 return <button type="button" className={cx('hw-neigh-peace','hw-neigh-war',sure&&'is-sure')} aria-label={sure?`Yes, declare war on ${name}`:`Declare war on ${name}`} onClick={()=>{if(sure){setSure(false);go();}else setSure(true);}}>{sure?'Yes, war':'Declare war'}</button>;
}
/* ---------- minimap + neighbours ---------- */
export function MinimapCard({hud,engine,onNeighbours,phone,onClose,onCollapse}:{hud:HudSnapshot;engine:Engine|null;onNeighbours:()=>void;phone?:boolean;onClose?:()=>void;onCollapse?:()=>void}){
 const Q={kind:'society-decisions'} as const;
 const known=hud.tribes.filter(t=>t.id!==0&&hud.camps?.some(c=>c.team===t.id&&c.known));
 return <section className={cx('hw-map',phone&&'is-phone')} aria-label="Map">
  {phone&&<IconBtn label="Close map" onClick={onClose!} small className="hw-map-x"><X size={22}/></IconBtn>}
  <WorldMinimap hud={hud} engine={engine} collapse={!phone&&onCollapse&&<MinimapCollapseButton onClick={onCollapse}/>} overlay={viewport=><OverlayCanvas hud={hud} engine={engine} viewport={viewport}/>}/>
  <OverlayToggles engine={engine}/>
  {known.length>0&&<div className="hw-map-neigh" role="group" aria-label="Neighbours">{known.map(t=>{const w=!t.alive?'Fallen':t.hostile?'War':t.ally?'Pact':(t.tension||0)>.52?'Tense':'Peace';return <span key={t.id} className="hw-neigh" title={`${t.name}: ${w}${t.relationStale?' (last report)':''}`}><button type="button" aria-label={`${t.name}: ${w}. Open neighbours`} onClick={onNeighbours}><i style={{background:t.alive?t.color:'#6b6256'}}/><b>{t.name}</b><em className={cx(t.hostile&&'t-bad',t.ally&&'t-good')}>{w}</em></button>
   {t.hostile&&t.alive&&engine&&peaceOfferIssue(engine.game,t.id)===null&&<button type="button" className="hw-neigh-peace" title="See what peace would cost" onClick={()=>engine.openPeace(t.id)}>Offer peace</button>}
   {!t.hostile&&!t.ally&&t.alive&&(t.tension||0)>=.2&&engine&&<button type="button" className="hw-neigh-peace" title="Bad feeling is building. Send a messenger offering a ceasefire: ten quiet minutes with no raiding either way, and the tension cleared." onClick={()=>void engine.dispatch({kind:'propose-peace',team:t.id},undefined,{notice:true})}>Offer ceasefire</button>}
   {!t.hostile&&t.alive&&engine&&<DeclareWar name={t.name} go={()=>void engine.dispatch({kind:'declare-war',team:t.id},undefined,{notice:true})}/>}</span>;})}</div>}
 </section>;
}
