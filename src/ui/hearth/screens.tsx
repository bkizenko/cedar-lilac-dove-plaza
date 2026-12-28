import {quietSplit,type Place} from '../quietHud';
import {CampaignHistory} from '../CampaignHistory';
import {VillageCare} from './VillageCare';
import {Ellipsis,Shirt,PawPrint} from 'lucide-react';
import {isStoneCamp,stoneProgress,stonePeriods} from '../../game/stoneStages';
import {NeedsTradeControls} from '../NeedsTradeControls';
import {SeedCard} from './seedCard';
import {openNewGameScreen} from '../openStart';
import {MusicPanel} from './MusicControls';
import {LayoutControls} from './fold';
import {useEffect,useMemo,useRef,useState,type ReactNode} from 'react';
import {personName} from '../../game/people';
import {X,Crown,Users,Heart,Handshake,Shield,BookOpen,Settings,Swords,Route,Skull,TriangleAlert,Target,Clock,Eye,Home,Scroll,Scale,Hammer,Wheat,Package,Landmark,Check,CircleHelp} from 'lucide-react';
import type {Engine} from '@/game/engine';
import {buildStamp} from '@/game/buildInfo';
import {GraphicsSettingsPanel} from '@/ui/GraphicsSettingsPanel';
import {DETAIL_LEVELS,DETAIL_LABELS,type DetailLevel} from '@/game/detailLevel';
import type {HudSnapshot} from '@/game/types';
import {BUILDINGS,BUILD_ORDER} from '@/game/constants';
import {yearSecondsOf} from '@/game/calendarPacing';
import {villageChronicle} from '../villageChronicle';
import {DIFFICULTIES,difficultyEffects} from '@/game/difficulty';
import {foodExperienceReport} from '@/game/foodExperience';
import {STAGES} from '@/game/breakaways';
import {useOwnerReadModels} from '../useOwnerReadModels';
import {PeaceActions,ConquestActions,type WarCommand} from './warActions';
import {useActionFeedback,FeedbackList} from '../council/useActionFeedback';
import {BandCards} from './bandCards';
import {CivicPanel} from './civicPanel';
import {VillageSkillsCard} from './skillsCard';
import {KinTree} from './kinTree';
import {HearthCaptiveCard,HearthCapitulationTerms,HandoverCard,RulerPortrait,FameFeed,NeighbourNewsFeed,FactionsCard,RenownCard} from './councilCards';
const nice=(s:string)=>{const t=s.replace(/([a-z])([A-Z])/g,"$1 $2").toLowerCase();return t.charAt(0).toUpperCase()+t.slice(1);};
import {FACTION_LABEL,lawLabel,loyaltyWord,partyLabel} from '../council/CouncilParts';
import {SocietyFlag} from '../SocietyFlag';
import {SocietiesStrip,focusKnownSettlement} from '../council/SocietiesStrip';
import {KinTreeView} from '../council/KinTreeView';
import {kinTree} from '../council/kinTree';
import {AttentionInbox} from '../council/AttentionInboxPanel';
import {DiplomacyTimeline} from '../council/DiplomacyTimeline';
import {DiplomacyLedger} from '../council/DiplomacyLedger';
import {GameTooltip} from '../GameTooltip';
import {GameDisclosure} from '../GameDisclosure';
import {foodDiagnosis} from '@/game/foodDiagnostics';
import {FoodStoreReadout} from '../FoodStoreReadout';
import {PrestigeReadout} from '../PrestigeReadout';
import {NeedsPanel} from '../NeedsPanel';
import {GovernmentControl} from './GovernmentControl';
import {AdvisorControls} from './AdvisorControls';
import {WorkloadPanel} from '../WorkloadPanel';
import {HearthWildPanel} from './wildPanel';
import {FarmingProgress} from '../FarmingProgress';
import {HouseholdOrders} from '../HouseholdOrders';
import {WeaponsCraft} from './WeaponsCraft';
import {WhatCanBeMade} from './WhatCanBeMade';
import {SettlementProduction} from './SettlementProduction';
import {LocalVillage} from './LocalVillage';
import {TownExchange} from './TownExchange';
import {CraftingAndBuildings} from '../CraftingAndBuildings';
import {NomadicCampControl} from '../NomadicCampControl';
import {SeasonCamps} from '../SeasonCamps';
import {SocietyIdentityEditor} from '../SocietyIdentityEditor';
import {KnowledgePanel} from '../KnowledgePanel';
import {DiscoveryPanel} from '../discovery/DiscoveryPanel';
import {AgeReadiness} from '../AgeReadiness';
import {PerformanceReadout} from '../PerformanceReadout';
import {VillageSaveButton} from '../VillageSaveButton';
import {SaveStatus} from './SaveStatus';
import {VillageFileTransfer} from '../VillageFileTransfer';
import {WaterEngineeringControls} from '../WaterEngineeringControls';
import {WorldSetup} from '../WorldSetup';
import {lookOfPerson} from './FirstContact';
import {ContactPortrait,portraitSpec} from './ContactPortrait';
import {CourtLeaderScreen,type CourtNeighbour} from '../LeaderScreen';
import {TUTORIAL_STEPS,resumeTutorial,startTutorial} from '@/game/tutorial';
import {UiThemeToggle} from '../uiTheme';

import {RouteInvitation} from './RouteInvitation';
import {IconBtn,cx} from './parts';
import {useEscapeClose} from './escapeStack';
import {HelpBody} from './help';
import {loadMapStyle,rememberMapStyle,MAP_STYLE_KEY,type MapStyle} from '@/scene/mapStyle';
import {MAP_GALLERY,galleryPose} from '@/scene/mapGallery';
import {PLAN_ICON,PLAN_NAME,POSTURE_ICON,POSTURE_NAME,AGREEMENT_ICON,AGREEMENT_NAME,ROUTE_ICON,ago,freshness} from './icons';
import {courtLine} from '../council/courtLine';
import {reportAgeLabel} from '../council/DiplomacySheet';
import {isLadderEBuilding} from '../../game/ladder/industry';
import {isLadderFBuilding} from '../../game/ladder/electric';

/** Full-height screen: one title, tabs, one close. Esc closes; focus moves in and returns. */
export function Screen({title,icon,onClose,tabs,tab,setTab,children,wide,place}:{/** its tabs may step back (quietHud.ts) */place?:Place;title:string;icon:ReactNode;onClose:()=>void;tabs?:{id:string;label:string;icon?:ReactNode;badge?:number}[];tab?:string;setTab?:(t:string)=>void;children:ReactNode;wide?:boolean}){
 const ref=useRef<HTMLDivElement>(null),[allTabs,setAllTabs]=useState(false);
 const row=tabs&&place?quietSplit(place,tabs.map(t=>({id:t.id,live:t.id===tab||!!t.badge,item:t}))):null,seen=row&&!allTabs?row.shown.map(i=>i.item):tabs;
 useEffect(()=>{
  const prev=document.activeElement as HTMLElement|null;ref.current?.querySelector<HTMLElement>('[data-autofocus]')?.focus();
  const key=(e:KeyboardEvent)=>{
   if(e.key!=='Tab'||!ref.current)return;const f=Array.from(ref.current.querySelectorAll<HTMLElement>('button:not([disabled]),input:not([disabled]),select:not([disabled]),summary,[tabindex="0"]')).filter(n=>n.getClientRects().length);
   if(!f.length)return;if(e.shiftKey&&document.activeElement===f[0]){e.preventDefault();f[f.length-1].focus();}else if(!e.shiftKey&&document.activeElement===f[f.length-1]){e.preventDefault();f[0].focus();}};
  window.addEventListener('keydown',key,true);return()=>{window.removeEventListener('keydown',key,true);prev?.focus();};
 },[]);
 useEscapeClose(onClose);
 return <div className="hw-scrim" onPointerDown={e=>{if(e.target===e.currentTarget)onClose();}}>
  <div ref={ref} className={cx('hw-screen',wide&&'is-wide')} role="dialog" aria-modal="true" aria-label={title}>
   <header className="hw-screen-head"><span className="hw-medal">{icon}</span><h1>{title}</h1><IconBtn label="Close" tip="Esc" onClick={onClose} className="hw-close"><X size={26}/></IconBtn></header>
   {tabs&&<div className={cx('hw-tabs hw-screen-tabs',title==='Village'&&'hw-village-tabs')} role="tablist" >{seen!.map(t=><button key={t.id} role="tab" type="button" aria-selected={tab===t.id} data-autofocus={tab===t.id?'':undefined} onClick={()=>setTab?.(t.id)}>{t.icon}<span>{t.label}</span>{!!t.badge&&<i className="hw-badge">{t.badge}</i>}</button>)}{!!row?.back.length&&!allTabs&&<button type="button" role="tab" aria-selected={false} aria-label="More" title={row.back.map(i=>i.item.label).join(', ')} onClick={()=>setAllTabs(true)}><Ellipsis size={20}/></button>}</div>}
   <div className="hw-screen-body">{children}</div>
  </div></div>;
}

/* ---------- council ---------- */
const bar=(v:number,cls='')=><span className={cx('hw-meter',cls)}><i style={{width:Math.max(0,Math.min(100,v))+'%'}}/></span>;
const tone=(n:number)=>n<35?'bad':n>65?'good':'mid';
function Fresh({seconds,label,icon}:{seconds:number|null;label:string;icon:ReactNode}){
 const f=freshness(seconds);
 return <GameTooltip title={label} description={seconds===null?'Never seen':`Last report ${ago(seconds)} ago`}><span className={cx('hw-chip','f-'+f)} tabIndex={0} aria-label={`${label}: ${seconds===null?'never':ago(seconds)+' ago'}`}>{icon}{ago(seconds)}</span></GameTooltip>;
}
const FORM_NAME:Record<string,string>={bigMan:'Big-man',chiefly:'Chiefdom',monarchy:'Monarchy',oligarchy:'Oligarchy',republic:'Republic',theocracy:'Theocracy'};
const STAGE_NAME:Record<string,string>={loyal:'Loyal',restive:'Restive',autonomous:'Autonomous',breakaway:'Breakaway'};
function StageMeter({stage,label}:{stage:string;label:string}){
 const i=STAGES.indexOf(stage as never);
 return <GameTooltip title={`${label}: ${STAGE_NAME[stage]}`}><span className={cx('hw-stages','s-'+stage)} role="img" aria-label={`${label}: ${STAGE_NAME[stage]}`}>{STAGES.map((s,k)=><i key={s} className={k<=i?'on':''}/>)}</span></GameTooltip>;
}
const CASUS_NAME:Record<string,string>={claim:'a land claim',tribute:'unpaid tribute',holy:'a sacred grievance',reconquest:'lost lands',defence:'a defence wrong',raid:'raid grudge',succession:'a disputed succession',liberation:'kin held captive'};
/** Who speaks for them, as they look today; a press meets them. */
function LeaderFace({engine,team,name,onMeet}:{engine:Engine;team:number;name:string;onMeet?:(team:number)=>void}){
 const g=engine.game,u=g.state.units.find(u=>u.team===team&&u.hp>0&&u.type==='leader')??g.state.units.find(u=>u.team===team&&u.hp>0&&!u.prisoner),era=g.tribe(team)?.age??0,id=u?.id;
 const spec=useMemo(()=>{const who=id===undefined?null:lookOfPerson(engine,id);return who?portraitSpec(who.look,who.ind,{era,cold:era<=0}):null;},[engine,id,era]);
 if(!spec||!u)return null;const who=personName(u);
 return <button type="button" className="hw-face" aria-label={`Meet ${who} of ${name}`} title={`Meet ${who}`} data-meet={team} onClick={()=>onMeet?.(team)}><ContactPortrait spec={spec} name={who} width={88}/><b>{who}</b></button>;
}
function NeighbourCard({n,soc,face,route,send,act,news=[],onCentre,onMeet}:{n:any;soc?:any;route?:any;news?:{kind:string;with:number;text:string}[];onCentre?:(team:number)=>void;onMeet?:(team:number)=>void;send:(team:number,kind:'marry-houses'|'foster-houses'|'exchange-hostages')=>void;act?:(c:WarCommand)=>void;face?:ReactNode}){
 const mood=n.hostile?['At odds','bad']:n.atPeace?['At peace','good']:n.trust>=60?['Friendly','good']:n.trust>=25?['Cordial','']:['Reserved',''];
 const PI=soc?.plan?PLAN_ICON[soc.plan.kind]:null,PO=soc?.posture?POSTURE_ICON[soc.posture.kind]:null;
 return <li id={`house-${n.team}`} className="hw-card hw-neighbour">
  <div className="hw-card-head">{n.identity&&<SocietyFlag identity={n.identity} label={`${n.name} flag`}/>}<h3>{n.name}</h3><span className={cx('hw-chip','t-'+mood[1])}>{mood[0]}</span></div>
  <div className="hw-meetrow">{face}<div>
  {onMeet&&<button type="button" className="hw-primary hw-meet" data-meet={n.team} onClick={()=>onMeet(n.team)}><Crown size={20}/>Meet their leader</button>}
  {n.voice&&<GameTooltip title={`Manner: ${n.voice.manner}`} description={`If refused: ${n.voice.refusal} If they give: ${n.voice.gift}`}><p className="hw-voice" data-manner={n.voice.manner} tabIndex={0}>{n.voice.greeting}</p></GameTooltip>}
  <div className="hw-meters"><GameTooltip title="Trust"><span className="hw-meter-row"><Handshake size={20}/>{bar(n.trust,'good')}<b>{n.trust}</b></span></GameTooltip><GameTooltip title="Grudge"><span className="hw-meter-row"><Swords size={20}/>{bar(n.grievance??0,'bad')}<b>{n.grievance??0}</b></span></GameTooltip></div>
  </div></div>
  <details className="hw-moreabout"><summary>What we know of them</summary>
  {n.report&&<p className={cx('hw-court',n.report.stale&&'t-warn')} data-report-age="1" data-stale={n.report.stale?'1':'0'} title={`Received by ${n.report.via}; what we know may have changed.`}>{n.report.stale?'\u25CC ':'\u25CF '}{reportAgeLabel(n.report)}</p>}
  {courtLine(n.court)&&<p className="hw-court" data-court="1">{courtLine(n.court)}</p>}
  {n.mind&&<p className="hw-court" data-ruler-mind="1">Wants to {n.mind.aim}{n.mind.now?<> · now: {n.mind.now}</>:null}</p>}
  {n.strength&&<ul className="hw-chips" aria-label={`How strong ${n.name} looks`} data-strength={n.strength.tier}><li className={cx('hw-chip',n.strength.tier==='Dominant'&&'t-bad',n.strength.tier==='Strong'&&'t-warn')} title={`Estimated from what your people have seen of them: economy ${n.strength.axes.economy}, growth ${n.strength.axes.growth}, army ${n.strength.axes.military}, expansion ${n.strength.axes.expansion}, diplomacy ${n.strength.axes.diplomacy}.`} tabIndex={0}><Shield size={16}/>{n.strength.tier}</li>{n.strength.annexed>0&&<li className="hw-chip t-warn" title="Neighbours this society has absorbed">Annexed {n.strength.annexed}</li>}</ul>}
  <KinTreeView tree={kinTree(n,news)} onCentre={onCentre?()=>onCentre(n.team):undefined}/>
  {soc&&<div className="hw-chips" aria-label={`What ${n.name} is doing`}>
   {soc.plan&&PI&&<GameTooltip title={`Plan: ${PLAN_NAME[soc.plan.kind]}${soc.plan.target?` → ${soc.plan.target}`:''}`} description={soc.plan.why.join(' · ')||undefined}><span className={cx('hw-chip',soc.plan.kind==='raid'&&soc.plan.target==='you'&&'t-bad')} tabIndex={0} aria-label={`Plan ${PLAN_NAME[soc.plan.kind]}${soc.plan.target?` against ${soc.plan.target}`:''}, ends in ${ago(soc.plan.endsInSeconds)}`}>{PI({size:20})}{PLAN_NAME[soc.plan.kind]}{soc.plan.target&&<em>→ {soc.plan.target}</em>}<small><Clock size={14}/>{ago(soc.plan.endsInSeconds)}</small></span></GameTooltip>}
   {soc.posture&&PO&&<GameTooltip title={`Posture: ${POSTURE_NAME[soc.posture.kind]}`} description={soc.posture.why.join(' · ')||undefined}><span className={cx('hw-chip',soc.posture.kind==='raid'&&'t-bad')} tabIndex={0} aria-label={`Posture ${POSTURE_NAME[soc.posture.kind]}`}>{PO({size:20})}{POSTURE_NAME[soc.posture.kind]}</span></GameTooltip>}
   <Fresh seconds={soc.known.contactAgeSeconds} label="Last contact" icon={<Eye size={18}/>}/>
   {soc.known.sightingAgeSeconds!==null&&<Fresh seconds={soc.known.sightingAgeSeconds} label={`Our sighting: ${soc.known.structures} structures, ${soc.known.defenders} defenders`} icon={<Landmark size={18}/>}/>}
   {soc.theyKnowUs&&<Fresh seconds={soc.theyKnowUs.sightingAgeSeconds} label={`Their picture of us: ${soc.theyKnowUs.structures} structures`} icon={<Target size={18}/>}/>}
   {soc.agreements.map((a:any)=>{const AI=AGREEMENT_ICON[a.kind];return <GameTooltip key={a.kind} title={`${AGREEMENT_NAME[a.kind]} (${a.status})`}><span className={cx('hw-chip',a.status==='strained'&&'t-warn')} tabIndex={0} aria-label={`${AGREEMENT_NAME[a.kind]}, ${a.status}`}>{AI({size:20})}{AGREEMENT_NAME[a.kind]}</span></GameTooltip>;})}
   {soc.breakaways.map((b:any,i:number)=><span key={i} className="hw-chip"><StageMeter stage={b.stage} label="Their outlying hall"/>{b.resolution?<em>{b.resolution}</em>:<small>{b.pressure}%</small>}</span>)}
  </div>}
  {route&&route.mode!=='open'&&<div className="hw-chips"><GameTooltip title={`Route: ${route.reason}`}><span className={cx('hw-chip',route.mode==='blocked'&&'t-bad',route.abandoned&&'t-bad')} tabIndex={0} aria-label={`Route ${route.mode}. ${route.reason}`}>{ROUTE_ICON({size:20})}{route.mode==='agreement'?'Passage agreed':route.mode==='escort'?`Escort ×${route.guards||2}`:'Blocked'}{route.expiresIn!==undefined&&<small><Clock size={14}/>{ago(route.expiresIn)}</small>}</span></GameTooltip></div>}
  {n.means.length>0&&<ul className="hw-chips">{n.means.map((x:string)=><li key={x} className="hw-chip hw-chip-soft">{x}</li>)}</ul>}
  {!!n.wards?.length&&<ul className="hw-chips">{n.wards.map((w:any)=><li key={w.name+w.sinceYear} className="hw-chip hw-chip-soft" title={w.effect}><Heart size={16}/>{w.name} · {w.kind==='foster'?'fostered':'hostage'} · {w.endsIn?`${w.endsIn}y`:'<1y'}</li>)}</ul>}
  {!!n.casus?.length&&<ul className="hw-chips" aria-label={`Grievances between us and ${n.name}`}>{n.casus.map((k:any,i:number)=><li key={k.kind+i} className={cx('hw-chip',k.byUs?'hw-chip-soft':'t-bad')} title={k.reason}><Swords size={16}/>{k.byUs?'We hold':'They hold'} {CASUS_NAME[k.kind]??k.kind} · {k.endsIn?`${k.endsIn}y`:'<1y'}</li>)}</ul>}
  {!!n.memory?.length&&<ul className="hw-chips hw-memory" aria-label={`What ${n.name} remembers`} data-memory="1">{n.memory.slice(0,4).map((m:any,i:number)=><li key={m.kind+m.year+i} className="hw-chip hw-chip-soft" style={{opacity:Math.max(0.55,Math.min(1,m.weight/100))}} title={`${m.text}. Year ${m.year}; memory fades by half every ten years.`}><Clock size={16}/>{m.text}</li>)}</ul>}
  </details>
  {act&&n.hostile&&<><ConquestActions c={n.conquest} send={act}/><PeaceActions team={n.team} peace={n.peace} send={act}/></>}
  {act&&!n.hostile&&n.peace?.incoming&&<PeaceActions team={n.team} peace={n.peace} send={act}/>}
  {n.canMarry&&<div className="hw-row">{([['marry-houses','Marry',<Heart size={22} key="m"/>],['foster-houses','Foster',<Users size={22} key="f"/>],['exchange-hostages','Hostages',<Shield size={22} key="h"/>]] as const).map(([k,l,i])=><button key={k} type="button" className="hw-btn-wide" onClick={()=>send(n.team,k)}>{i}{l}</button>)}</div>}
 </li>;
}
/** Captives remain reachable even when nobody has offered capitulation terms. */
export function councilTermsTab(offers:number,captives:number){
 const count=offers+captives;return count?{id:'terms',label:offers?'Terms':'Captives',icon:<Swords size={20}/>,badge:count}:null;
}
export function CouncilWithoutHouse({onClose,terms,captives,advisors}:{onClose:()=>void;terms:ReactNode;captives:ReactNode;advisors?:ReactNode}){
 return <Screen title="Council" icon={<Crown size={32}/>} onClose={onClose}>{advisors}<p className="hw-empty">No ruling house in this world.</p>{terms}{captives}</Screen>;
}
export function CouncilScreen({engine,onClose,initial}:{engine:Engine;onClose:()=>void;initial?:string}){
 const QC={kind:'rulers-council'} as const,QS={kind:'society-decisions'} as const,QB={kind:'combat-doctrine'} as const,QV={kind:'society-civic'} as const,QO={kind:'capitulation-offers'} as const,QP={kind:'captives'} as const,QE={kind:'elder-counsel'} as const;
 const read=useOwnerReadModels(engine,[QC,QS,QB,QV,QO,QP,QE]),c=read(QC).model?.council,elder=read(QE).model?.elder,s=read(QS).model?.societies,b=read(QB).model?.combat,civic=read(QV).model?.civic;
 const fb=useActionFeedback(engine);
 const [tab,setTab]=useState(initial||'advisors');
 const [meet,setMeet]=useState<number|null>(null);
 const terms=read(QO).model?.offers??[],captives=read(QP).model?.captives??[],termsTab=councilTermsTab(terms.length,captives.length);
 if(!c)return <Screen title="Council" icon={<Crown size={32}/>} onClose={onClose}><p className="hw-empty">Reading the council…</p></Screen>;
 if(!c.enabled)return <CouncilWithoutHouse onClose={onClose} terms={<HearthCapitulationTerms engine={engine}/>} captives={<HearthCaptiveCard engine={engine}/>} advisors={<AdvisorControls engine={engine}/>}/>;
 const tabs=[{id:'advisors',label:'Advisors',icon:<Users size={20}/>},{id:'ruler',label:'Ruler',icon:<Crown size={20}/>},{id:'realm',label:'Realm',icon:<Scale size={20}/>},{id:'neighbours',label:'Neighbours',icon:<Handshake size={20}/>,badge:c.neighbours.length||undefined},...(civic?.enabled?[{id:'society',label:'Society',icon:<Landmark size={20}/>,badge:civic.warnings.length||undefined}]:[]),{id:'chronicle',label:'Chronicle',icon:<Scroll size={20}/>},...(termsTab?[termsTab]:[])];
 const active=tabs.some(t=>t.id===tab)?tab:'advisors';/* a tab that vanished (terms settled, captive freed) must not leave a blank panel */
 return <Screen title={c.house?`House ${c.house.name}`:'Council'} icon={<Crown size={32}/>} onClose={onClose} place="council" tabs={tabs} tab={active} setTab={setTab} wide>
  {active==='advisors'&&<AdvisorControls engine={engine}/>}
  {active==='ruler'&&<div className="hw-grid-2">
   {c.ruler&&<section className="hw-card hw-ruler"><div className="hw-card-head"><RulerPortrait engine={engine} name={c.ruler.name} fallback={<span className="hw-medal hw-medal-l"><Crown size={40}/></span>}/><div><h2>{c.ruler.name}</h2><p className="hw-sub">Age {c.ruler.age}{c.house?` · generation ${c.house.generation+1}`:''}{c.polity?` · ${FORM_NAME[c.polity.form]??nice(c.polity.form)}`:''}</p></div></div>
    <p className="hw-quote">{c.ruler.headline}{c.ruler.contradiction?`. ${c.ruler.contradiction}`:''}</p>
    {c.ruler.wants.length>0&&<div className="hw-chips"><span className="hw-row-label"><Target size={18}/>Wants</span>{c.ruler.wants.map(w=><span key={w} className="hw-chip">{w}</span>)}</div>}
    <div className="hw-chips"><span className="hw-row-label"><TriangleAlert size={18}/>Fears</span><span className="hw-chip t-warn">{c.ruler.fears}</span></div>
    {elder&&<p className="hw-elder" data-elder-counsel="1"><b>{elder.name}</b>, {elder.age}, {elder.level==='master'||elder.level==='expert'?`${elder.level} in ${elder.skillLabel}`:`skilled in ${elder.skillLabel}`}: <em>“{elder.line}”</em></p>}
    <div className="hw-chips">{Object.entries(c.ruler.competences).map(([k,v])=><span key={k} className="hw-chip hw-chip-soft">{nice(k)} {v}</span>)}</div>
   </section>}
   {c.handover&&<HandoverCard h={c.handover} mourning={c.mourning}/>}
   {c.house&&<KinTree house={c.house} rulerName={c.ruler?.name}/>}
  </div>}
  {active==='realm'&&<div className="hw-grid-2">
   {c.showFactions&&c.factions.length>0&&<FactionsCard factions={c.factions} coalitionLoss={c.coalitionLoss}/>}
   <RenownCard glory={c.glory} score={c.gloryScore}/>
   {c.expansion&&<section className="hw-card"><div className="hw-card-head"><h3>Expansion</h3><span className="hw-chip">{nice(c.expansion.mode)}</span></div>{c.expansion.why.length>0&&<ul className="hw-chips">{c.expansion.why.map(w=><li key={w} className="hw-chip hw-chip-soft">{w}</li>)}</ul>}</section>}
   {!!c.parties?.length&&<section className="hw-card"><div className="hw-card-head"><h3>Parties abroad</h3></div><ul className="hw-list">{c.parties.map((p,i)=><li key={p.kind+i} data-party={p.kind}><b className="hw-lbl">{partyLabel(p.kind)}</b> {p.crew} · {p.distance} m to go · carrying {p.carrying||'nothing'} <span className={cx('hw-chip',/struggling|running low/.test(p.status)&&'t-bad')}>{p.status}</span></li>)}</ul></section>}
   {(s?.own.length||0)>0&&<section className="hw-card"><div className="hw-card-head"><h3>Our outlying halls</h3></div><ul className="hw-chips">{s!.own.map((o,i)=><li key={i} className="hw-chip"><StageMeter stage={o.stage} label="Outlying hall"/>{o.resolution?<em>{o.resolution}</em>:<small>{o.pressure}%</small>}</li>)}</ul></section>}
   {b?.enabled&&b.routes.length>0&&<section className="hw-card"><div className="hw-card-head"><h3>Routes</h3></div><ul className="hw-list">{b.routes.map(r=><li key={r.team}><span className="hw-meter-row"><b className="hw-lbl">{r.name}</b><span className={cx('hw-chip',r.mode==='blocked'&&'t-bad')}>{ROUTE_ICON({size:18})}{r.mode==='open'?'Open':r.mode==='agreement'?'Agreed':r.mode==='escort'?`Escort ×${r.guards||2}`:'Blocked'}</span></span></li>)}</ul></section>}
  </div>}
  {active==='neighbours'&&<>{c.neighbours.length===0?<p className="hw-empty">No neighbours met yet. Explore to find them.</p>:<><AttentionInbox council={c} onFocus={t=>focusKnownSettlement(engine,t)} onAnswer={(team,kind)=>fb.send({kind,team})}/><ul className="hw-grid-2 hw-plain">{[...c.neighbours].sort((a,b)=>Number(!!b.hostile)-Number(!!a.hostile)||b.trust-a.trust).map(n=><NeighbourCard key={n.team} news={c.news??[]} onCentre={t=>focusKnownSettlement(engine,t)} n={n} soc={s?.societies.find(x=>x.team===n.team)} route={b?.routes.find(r=>r.team===n.team)} send={(t,k)=>void fb.send({kind:k,team:t})} act={x=>void fb.send(x)} onMeet={setMeet} face={<LeaderFace engine={engine} team={n.team} name={n.name} onMeet={setMeet}/>}/>)}</ul></>}<BandCards engine={engine}/>{c.neighbours.length>0&&<details className="hw-moreabout"><summary>All dealings</summary><DiplomacyTimeline council={c} onFocus={t=>focusKnownSettlement(engine,t)}/><DiplomacyLedger council={c} onFocus={t=>focusKnownSettlement(engine,t)}/><SocietiesStrip neighbours={c.neighbours} onFocus={t=>focusKnownSettlement(engine,t)}/></details>}<FeedbackList items={fb.items}/></>}
  {active==='society'&&civic&&<CivicPanel civic={civic} onAnswer={(proposalId,accept)=>fb.send({kind:'answer-proposal',proposalId,accept})}/>}
  {active==='chronicle'&&<><FameFeed log={c.log}/><NeighbourNewsFeed news={c.news??[]} nameOf={t=>c.neighbours.find(n=>n.team===t)?.name??'A neighbour'}/></>}
  {active==='terms'&&<><HearthCapitulationTerms engine={engine}/><HearthCaptiveCard engine={engine}/></>}
  {meet!==null&&(()=>{const n=c.neighbours.find(x=>x.team===meet);return n?<CourtLeaderScreen engine={engine} neighbour={n as CourtNeighbour} onClose={()=>setMeet(null)}/>:null;})()}
 </Screen>;
}

/* ---------- village ---------- */
export function VillageScreen({hud,engine,hallId=null,hallName,onClose,initial,onKnowledge}:{hud:HudSnapshot;engine:Engine;hallId?:number|null;hallName?:string;onClose:()=>void;initial?:string;onKnowledge:()=>void}){
 const [tab,setTab]=useState(initial||'stores');
 const [meeting,setMeeting]=useState<number|null>(null),[browseTrade,setBrowseTrade]=useState(false);
 const tabs=[{id:'stores',label:'Stores',icon:<Package size={20}/>},{id:'clothing',label:'Clothing',icon:<Shirt size={20}/>},{id:'animals',label:'Animals',icon:<PawPrint size={20}/>},{id:'work',label:'Work',icon:<Hammer size={20}/>},{id:'food',label:'Food',icon:<Wheat size={20}/>},{id:'craft',label:'Craft',icon:<Hammer size={20}/>},{id:'camp',label:'Camp',icon:<Home size={20}/>},{id:'trade',label:'Trade',icon:<Handshake size={20}/>,badge:hud.routeOffer?1:0},{id:'history',label:'History',icon:<Scroll size={20}/>}];
 const visibleTabs=hallId===null?tabs:tabs.filter(t=>t.id!=='history');
 const history=villageChronicle(engine.game.state.lifeHistory,engine.game.state.rulers?.societies?.['0']?.dynasty?.log);
 return <Screen title={hallName??(engine.game.state.buildings.filter(b=>b.team===0&&b.type==='townhall'&&b.hp>0).length>1?"Empire":"Village")} icon={<Users size={32}/>} onClose={onClose} place="village" tabs={visibleTabs} tab={tab} setTab={setTab} wide>
  <div className={tab==='trade'&&hallId===null?'bt-directory':'hw-legacy'}>
   {tab==='stores'&&hallId!==null&&<LocalVillage engine={engine} hallId={hallId} page='stores' onClose={onClose}/>}
   {tab==='stores'&&hallId===null&&<>{foodDiagnosis(engine.game)&&<p role="status">{foodDiagnosis(engine.game)}</p>}<FoodStoreReadout stock={hud} items={engine.game.tribe(0).items} experience={foodExperienceReport(engine.game.tribe(0),engine.game.state.time)}/>{(hud.age>=1||hud.copper>0||hud.iron>0)&&<p>Copper {hud.copper} · Iron {hud.iron}</p>}<NeedsPanel engine={engine} expanded/></>}
   {(tab==='animals'||tab==='clothing')&&<VillageCare key={tab+engine.dispatchEpoch} engine={engine} hallId={hallId} onClose={onClose} page={tab}/>}
   {tab==='work'&&hallId!==null&&<LocalVillage engine={engine} hallId={hallId} page='work' onClose={onClose}/>}
   {tab==='work'&&hallId===null&&<><GovernmentControl engine={engine}/><WorkloadPanel engine={engine}/><HearthWildPanel engine={engine}/></>}
   {tab==='food'&&(hallId!==null?<LocalVillage engine={engine} hallId={hallId} page='food' onClose={onClose}/>:<FarmingProgress engine={engine} onKnowledge={onKnowledge}/>)}
   {tab==='craft'&&<SettlementProduction key={engine.dispatchEpoch} engine={engine} initialHallId={hallId} lockedHall={hallId!==null} onChooseSite={onClose}> <HouseholdOrders engine={engine} onChooseSite={onClose}/><WeaponsCraft engine={engine} onChooseSite={onClose}/>{hallId===null&&hud.age>0&&<NeedsTradeControls engine={engine} craft/>}<WhatCanBeMade engine={engine} onChooseSite={onClose}/>{hud.villageSkills&&<VillageSkillsCard card={hud.villageSkills}/>}</SettlementProduction>}
   {tab==='camp'&&hallId!==null&&<LocalVillage engine={engine} hallId={hallId} page='camp' onClose={onClose}/>}
   {tab==='camp'&&hallId===null&&<><SeasonCamps engine={engine}/><NomadicCampControl engine={engine}/><SocietyIdentityEditor engine={engine}/><PrestigeReadout view={hud.prestigeBreakdown} rivals={hud.prestigeRivals} yearSeconds={yearSecondsOf(hud)}/></>}
   {tab==='trade'&&hallId!==null&&<TownExchange key={hallId} engine={engine} hallId={hallId} onLocate={onClose}/>}
   {tab==='trade'&&hallId===null&&<>{hud.routeOffer&&!browseTrade?<><RouteInvitation offer={hud.routeOffer} engine={engine}/><button type="button" className="hw-ctl-s" onClick={()=>setBrowseTrade(true)}>Other trades</button></>:<>{hud.routeOffer&&<button type="button" className="hw-ctl-s" onClick={()=>setBrowseTrade(false)}>Route invitation</button>}<NeedsTradeControls engine={engine} directory onMeet={setMeeting}/></>}{meeting!==null&&<CourtLeaderScreen engine={engine} neighbour={{team:meeting,name:engine.game.tribe(meeting)?.name??''}} start="trade" onClose={()=>setMeeting(null)}/>}</>}
   {tab==='history'&&<CampaignHistory state={engine.game.state}/>}
   {tab==='history'&&(history.length===0?<p className="hw-empty">Nothing recorded yet.</p>:<ol className="hw-chron" aria-label="Village chronicle">{history.map((e,i)=><li key={i} data-source={e.source}><b>Y{Math.floor(e.time/yearSecondsOf(engine.game.state))+1}</b> {e.source==='house'?'♛ ':''}{e.text}</li>)}</ol>)}
  </div>
 </Screen>;
}

/* ---------- ages ---------- */
export function AgesScreen({hud,engine,onClose}:{hud:HudSnapshot;engine:Engine|null;onClose:()=>void}){
 const camp=engine&&isStoneCamp(engine.game.state);
 const next=hud.ages[hud.age+1],stone=engine&&hud.age===0?stoneProgress(engine.game,0):null;
 return <Screen title="Ages" icon={<BookOpen size={32}/>} onClose={onClose} wide>
  <section className="hw-card hw-age-hero"><div className="hw-age-steps" role="list">{hud.ages.map((a,i)=><span key={a} role="listitem" className={cx('hw-age-step',i<hud.age&&'done',i===hud.age&&'now')} aria-current={i===hud.age?'step':undefined}>{i<hud.age?<Check size={18}/>:<i/>}<b>{a}</b></span>)}</div>
   <div className="hw-card-head"><h2>{hud.ages[hud.age]}</h2>{next&&<button type="button" className="hw-primary" disabled={!hud.canAge||!!hud.ended} onClick={()=>{engine?.ageUp();onClose();}}><BookOpen size={22}/>{hud.canAge?(engine?.game.state.methods?`${next} is here: choose its course`:`Advance to ${next}`):`${next} not ready`}</button>}</div>
   {stone&&<><div className="hw-age-steps" aria-label="Prehistoric milestones">{stonePeriods.map((name,i)=><span key={name} className={cx('hw-age-step',i<stone.index&&'done',i===stone.index&&'now')}>{name}</span>)}</div><p className="hw-sub">{stone.next}</p></>}
   {hud.ageIssue&&<p className="hw-sub t-warn"><TriangleAlert size={18}/> {hud.ageIssue}</p>}
  </section>
  <div className="hw-legacy"><AgeReadiness hud={hud} engine={engine} onAdvance={onClose}/>{engine&&(engine.game.state.methods?<><DiscoveryPanel engine={engine}/><GameDisclosure label="Tools, carts, clothes and records"><KnowledgePanel engine={engine} expanded onChooseSite={onClose} without={/^(method|crop):/}/></GameDisclosure></>:<KnowledgePanel engine={engine} expanded onChooseSite={onClose} advanceTo={next?{index:hud.age+1,name:next}:undefined}/>)}
   <GameDisclosure label="Buildings by age"><div className="hw-grid-3">{hud.ages.map((name,age)=><div key={name} className={cx('hw-card',age===hud.age&&'is-now',age>hud.age&&'is-later')}><h4>{name}</h4><ul>{BUILD_ORDER.filter(t=>BUILDINGS[t].age===age&&(!camp||age!==0||hud.buildOptions.some(b=>b.type===t))&&(!isLadderEBuilding(t)||hud.ages.length>6)&&(!isLadderFBuilding(t)||hud.ages.length>7)).map(t=><li key={t}><button type="button" disabled={age>hud.age||!!hud.ended} onClick={()=>{engine?.setPlacing(t);onClose();}}>{BUILDINGS[t].name}</button></li>)}</ul></div>)}</div></GameDisclosure></div>
 </Screen>;
}

/* ---------- menu ---------- */
/** Map look switch. Terrain is built once, so the choice is remembered and applies after a reload. */
function MapStyleToggle({engine}:{engine:Engine|null}){
 const live:MapStyle=engine?.view.getMapStyle?.()??loadMapStyle();
 const [pick,setPick]=useState<MapStyle>(()=>{try{return (localStorage.getItem(MAP_STYLE_KEY) as MapStyle|null)??live;}catch{return live;}});
 const pending=pick!==live;
 const go=(m:MapStyle)=>{rememberMapStyle(m);setPick(m);};
 const reload=()=>{try{const u=new URL(location.href);u.searchParams.delete('map');location.replace(u.toString());}catch{location.reload();}};
 return <div className="hw-row hw-map-style" role="group" aria-label="Map style"><span className="hw-row-label"><Route size={18}/>Map</span>
  {([['painterly','Painterly'],['classic','Classic']] as const).map(([m,l])=><button key={m} type="button" className="hw-btn-wide" aria-pressed={pick===m} onClick={()=>go(m)}>{l}</button>)}
  {pending&&<button type="button" className="hw-chip t-warn" onClick={reload} title="Save first. The map is rebuilt on reload."><TriangleAlert size={16}/>Reload to apply</button>}</div>;
}
/** Map gallery: camera-only jumps to the ten review scenes (close/middle/wide, overcast, water, fall, cliff, dune, route, contour farm). */
function MapGallery({engine,onClose}:{engine:Engine|null;onClose:()=>void}){
 const [note,setNote]=useState('');
 const go=(id:string)=>{const sc=MAP_GALLERY.find(s=>s.id===id);if(!engine||!sc)return;const g=engine.game,c=g.campOf(0);
  const p=galleryPose({size:g.world.size,height:(x,z)=>g.height(x,z),waterAt:(x,z)=>g.waterAt(x,z),camp:{x:c.x,z:c.z}},sc),v=engine.view;
  v.look.set(p.x,p.lookY,p.z);v.yaw=p.yaw;v.pitch=p.pitch;v.dist=p.dist;
  setNote(`${sc.label}: ${p.found?'':'no such ground nearby, showing camp. '}${sc.weather?'Best in rain. ':''}${sc.season?'Best in autumn. ':''}${sc.check}`);onClose();};
 return <div className="hw-map-gallery" role="group" aria-label="Map gallery"><div className="hw-row" style={{flexWrap:'wrap'}}>{MAP_GALLERY.map(s=><button key={s.id} type="button" className="hw-btn-wide" disabled={!engine} onClick={()=>go(s.id)}>{s.label}</button>)}</div>{note&&<p role="status">{note}</p>}</div>;
}
/** Menu > World: switches for worn routes, waystations and raiders' pull toward stops (each reads the save's own switch). */
function RouteSwitches({engine}:{engine:Engine}){
 const [,bump]=useState(0);const st=engine.game.state as any;
 const routes=st.routeWear?.enabled!==false,stops=st.waystations?.enabled!==false,raid=st.waystations?.raidBias===true;
 const set=(c:{routes?:boolean;waystations?:boolean;raiders?:boolean})=>{void engine.dispatch({kind:'set-route-switches',...c}).then(()=>bump(n=>n+1));};
 return <section className="hw-card"><h3>Routes and waystations</h3><div className="hw-form">
  <label className="hw-check"><input type="checkbox" checked={routes} onChange={e=>set({routes:e.target.checked})}/>Worn routes</label>
  <label className="hw-check"><input type="checkbox" checked={routes&&stops} disabled={!routes} onChange={e=>set({waystations:e.target.checked})}/>Waystations on long routes</label>
  <label className="hw-check"><input type="checkbox" checked={routes&&stops&&raid} disabled={!routes||!stops} onChange={e=>set({raiders:e.target.checked})}/>Raiders seek out stops</label></div></section>;
}

export function MenuScreen({hud,engine,onClose,lifecycle,onTest,onHide,onTrade,showTestLab=true,onShowTestLab}:{showTestLab?:boolean;onShowTestLab?:(v:boolean)=>void;hud:HudSnapshot;engine:Engine|null;onClose:()=>void;lifecycle:{busy:boolean;error?:string|null;run:(f:()=>Promise<unknown>,after?:(r:any)=>void)=>unknown};onTest:()=>void;onHide:()=>void;onTrade?:()=>void}){
 const d=engine?.game.state.difficulty??'normal';
 const [tab,setTab]=useState('play');
 const [saveMessage,setSaveMessage]=useState(''),[saveRevision,setSaveRevision]=useState(0);
 const tabs=[{id:'play',label:'Game',icon:<Settings size={20}/>},{id:'graphs',label:'History',icon:<Route size={20}/>},{id:'world',label:'World',icon:<Route size={20}/>},{id:'tools',label:'Tools',icon:<Hammer size={20}/>},{id:'help',label:'Help',icon:<CircleHelp size={20}/>}];
 return <Screen title="Menu" icon={<Settings size={32}/>} onClose={onClose} tabs={tabs} tab={tab} setTab={setTab}>
  {tab==='graphs'&&engine&&<CampaignHistory state={engine.game.state}/>}
  {tab==='play'&&<div className="hw-stack">
   <section className="hw-card"><h3>Save</h3><div className="hw-legacy hw-row"><VillageSaveButton engine={engine} onResult={message=>{setSaveMessage(message);setSaveRevision(n=>n+1);}}/><button type="button" disabled={!engine||lifecycle.busy} onClick={()=>void lifecycle.run(()=>engine!.game.testMode?engine!.loadTestSession():engine!.resumeSaved(),message=>{if(typeof message==='string')setSaveMessage(message);setSaveRevision(n=>n+1);})}>{engine?.game.testMode?'Load saved test run':'Load'}</button><button type="button" disabled={!engine||lifecycle.busy||engine.game.testMode} title="Go back to the last safe copy" onClick={()=>void lifecycle.run(()=>engine!.resumeSaved(true))}>Restore checkpoint</button></div><div className="hw-legacy"><VillageFileTransfer engine={engine}/></div>{lifecycle.error&&<p role="status" className="t-bad">{lifecycle.error}</p>}{saveMessage&&<p role="status">{saveMessage}</p>}<SaveStatus engine={engine} refresh={saveRevision}/><div className="hw-row"><button type="button" className="hw-btn-wide" data-new-game title="Opens the New game screen: people, map, size, difficulty and year length. Nothing is abandoned until you press Begin there." onClick={()=>{onClose();openNewGameScreen();}}>New game</button></div></section>
   <section className="hw-card" aria-label="Start"><h3>Start</h3><div className="hw-row"><button type="button" className="hw-btn-wide" onClick={()=>{onClose();window.dispatchEvent(new Event('hw-open-start'));}}>Start screen · new game, tutorial</button>{engine?.game.state.tutorial&&!engine.game.state.tutorial.active&&engine.game.state.tutorial.step<TUTORIAL_STEPS.length&&<button type="button" className="hw-btn-wide" onClick={()=>{resumeTutorial(engine.game.state);engine.pushHud();onClose();}}>Resume tutorial</button>}{engine&&!engine.game.state.tutorial?.active&&<button type="button" className="hw-btn-wide" title="Tutorial hints on this village, from the first step" onClick={()=>{startTutorial(engine.game.state);engine.pushHud();onClose();}}>Tutorial hints here</button>}</div></section>
   <p className="hw-sub" data-build-stamp>{buildStamp().label} · Based on Claude’s Dec 20 release (a0be66e)</p>
   <SeedCard engine={engine}/>
   <section className="hw-card"><h3>Interface</h3><div className="hw-legacy hw-ui-switch"><UiThemeToggle/></div><MapStyleToggle engine={engine}/></section>
   <section className="hw-card" aria-label="Sound"><h3>Sound</h3><MusicPanel engine={engine}/></section>
   <section className="hw-card" aria-label="Interface layout"><h3>Layout</h3><p className="hw-sub">Each panel can be minimised. A small tab stays behind. Saved on this device.</p><LayoutControls/><div className="hw-row"><button type="button" className="hw-btn-wide" onClick={()=>{onClose();onHide();}}>Hide interface</button></div></section>
   <section className="hw-card"><h3>Display</h3><div className="hw-form">
    <GraphicsSettingsPanel engine={engine} variant="hearth"/>
    <label>Detail<select aria-label="Detail" value={engine?.view.getDetailLevel?.()??'standard'} onChange={e=>{engine?.setDetailLevel(e.target.value as DetailLevel);engine?.pushHud();}}>{DETAIL_LEVELS.map(l=><option key={l} value={l}>{DETAIL_LABELS[l]}</option>)}</select></label>
    <label>World style<select aria-label="World visual style" value={engine?.view.getStyle()??'village'} onChange={e=>{engine?.setRenderStyle(e.target.value as 'current'|'optionH'|'village');engine?.pushHud();}}><option value="village">Village</option><option value="optionH">Carved (old)</option><option value="current">Blocks (old)</option></select></label>
    <label className="hw-check"><input type="checkbox" checked={!!engine?.view.shadowsEnabled} onChange={e=>{if(engine){engine.view.shadowsEnabled=e.target.checked;engine.setQuality(engine.gfx.effective.graphics);engine.pushHud();}}}/>Shadows</label>
    <label className="hw-check"><input type="checkbox" checked={!!engine?.view.unitRingsEnabled} onChange={e=>{if(engine){engine.view.unitRingsEnabled=e.target.checked;engine.pushHud();}}}/>Selection rings</label>
    {onShowTestLab&&<label className="hw-check"><input type="checkbox" checked={showTestLab} onChange={e=>onShowTestLab(e.target.checked)}/>Show World tools on main screen</label>}
    </div>
    <div className="hw-row"><button type="button" className="hw-btn-wide" onClick={()=>{if(engine){engine.keyboard.help=true;engine.pushHud();}onClose();}}>Controls · H</button><button type="button" className="hw-btn-wide" onClick={()=>{if(engine){engine.keyboard.ledger=true;engine.pushHud();}onClose();}}>Ledger · L</button></div></section>
  </div>}
  {tab==='help'&&<HelpBody/>}
  {tab==='world'&&<div className="hw-stack">
   <section className="hw-card"><h3>This world</h3><div className="hw-chips"><span className="hw-chip">Seed {engine?.game.state.seed}</span><span className="hw-chip">Gen {engine?.game.state.worldgenVersion??1}</span><GameTooltip title={DIFFICULTIES[d].name} description={`${DIFFICULTIES[d].description} ${difficultyEffects(d)}`}><span className="hw-chip" tabIndex={0}>{DIFFICULTIES[d].name}</span></GameTooltip></div>{engine&&<div className="hw-legacy"><PerformanceReadout engine={engine}/></div>}</section>
   {engine&&<section className="hw-card"><h3>New world</h3><div className="hw-legacy"><WorldSetup engine={engine}/></div></section>}
   {engine&&<RouteSwitches engine={engine}/>}
   {engine&&<section className="hw-card"><h3>Map gallery</h3><MapGallery engine={engine} onClose={onClose}/></section>}
   {engine&&<section className="hw-card"><h3>Water works</h3><div className="hw-legacy"><WaterEngineeringControls engine={engine}/></div></section>}
  </div>}
  {tab==='tools'&&<div className="hw-stack"><section className="hw-card"><div className="hw-row">
   <button type="button" className="hw-btn-wide" disabled={!engine||lifecycle.busy} onClick={()=>{onClose();onTest();}}>World tools</button>
   <button type="button" className="hw-btn-wide" onClick={()=>{onClose();onHide();}}>Hide interface</button>
   <button type="button" className="hw-btn-wide" onClick={()=>{engine?.game.planReturnCrossing();engine?.pushHud();}} title="Bridge for cut-off people">Return crossing</button>
   <button type="button" className="hw-btn-wide" data-new-game title="Opens the New game screen: people, map, size, difficulty and year length. Nothing is abandoned until you press Begin there." onClick={()=>{onClose();openNewGameScreen();}}>New game</button></div></section></div>}
 </Screen>;
}
