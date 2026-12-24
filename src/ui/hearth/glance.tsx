import {populationLossTip} from '@/game/losses';
import {SupplyIcon} from './carved';
import {ResourceFunnel} from '../ResourceFunnel';
import {useEffect,useMemo,useReducer,useRef,useState,type ReactNode} from 'react';
import {unrestOf} from '@/game/rulersRuntime';
import type {Game} from '@/game/sim';
import {settlementSkillCard} from '@/game/settlementSkills';
import {localFoodBalance,settlementEconomy} from '@/game/settlements/economy';
import {hearthLedger,type HallHearth} from '@/game/settlements/hearthCap';
import {populationReadout} from './populationReadout';
import {ArrowUp,ArrowDown,ArrowRight,Minus,Swords,Droplets,Wheat,Snowflake,Package,ClipboardList,Users,Flame,Home,BookOpen,Bell,X,Flag,Radar,Gem,Footprints,Hammer,Coins,TriangleAlert,Newspaper,Ellipsis} from 'lucide-react';
import type {Engine} from '@/game/engine';
import type {HudSnapshot} from '@/game/types';
import {foodDiagnosis} from '@/game/foodDiagnostics';
import {mealStock} from '../FoodStoreReadout';
import {GameTooltip} from '../GameTooltip';
import {SocietyFlag} from '../SocietyFlag';
import {cx,IconBtn} from './kit';
import {FoldHandle,FoldMin,useFold} from './fold';
import {RES_ICON,RES_NAME} from './icons';
import {SUPPLY_RULES,TrendTracker,supplyFill,supplyLevel,daysText,rankAlerts,chipRows,alertKey,pinSet,isKeyTip,budgetNotes,infoVisible,INFO_RULES,isConflictResultBanner,isLossBanner,lossFirst,seasonPhaseOf,seasonCueTitle,projectToScreen,edgeArrow,avoidPinControls,PIN_LAYOUT_RULES,type PinRect,type Alert,type AlertKind,type Trend,type SupplyLevel} from './glanceModel';
import {detectAlerts,foodDays,waterDays,drinkingLiters,workloadOf,winterOutlook} from './glanceReads';
import {alertAction} from './alertAction';
export {alertAction} from './alertAction';
import {firstNeeds,firstNeedsVisible,type FirstNeed,type FirstNeedKind} from './firstNeeds';
import {OVERLAY_KEYS,paintOverlays,RESOURCE_COLOR,resourceMarkerSize,type ResourceKind,type OverlayKey} from './overlayModel';
import {hasInfluenceGradient,overlaySourcesOf} from './overlayReads';
import {simulationDaySeconds,yearSecondsOf} from '@/game/calendarPacing';
import {storageFill,foodStoredBreakdown} from './storageFill';
import {MINIMAP_RULES,type MinimapViewport} from '../minimapModel';

/* ====================== top bar: supply meters ====================== */
const TREND_ICON:Record<Trend,typeof ArrowUp>={up:ArrowUp,down:ArrowDown,flat:Minus};
const TREND_WORD:Record<Trend,string>={up:'rising',down:'falling',flat:'steady'};
type Cell={k:keyof typeof RES_ICON;value:string|number;stock:number;days:number|null;fill:number|null;cap?:number|null;level:SupplyLevel;tip:string;trackTrend:boolean;warn?:boolean};
/** Days of supply for food and water, stock and trend for materials, people against housing. Sentences live only in tooltips. */
const WINTER_CHIP:boolean=false; // the "food / to thaw" chip is off
/** What this town is and how it is doing, in plain words: who lives here, whether it feeds itself, what it is known for, and what troubles it. */
function TownGlance({game,local,stability,why,time}:{game:Game;local:HallHearth|null;stability:number;why:readonly string[];time:number}){
 const facts=useMemo(()=>{if(!local)return null;const hall=game.state.buildings.find(b=>b.id===local.hall);if(!hall)return null;const f=localFoodBalance(game,hall),best=settlementSkillCard(game,local.hall).rows.slice().sort((a,b)=>b.pct-a.pct)[0];return{f,best};},[game,local?.hall,Math.floor(time/10)]);
 return <div className="hw-town-glance" role="status">
  {local&&<div><b>{local.residents}</b> people · <b>{local.capacity}</b> beds{local.residents>local.capacity?' · crowded':''}</div>}
  {facts&&<div>{facts.f.hasFoodHistory?<>Grows <b>{Math.round(facts.f.localFood)}</b>, eats <b>{Math.round(facts.f.demandPerMinute)}</b> food a minute</>:<>Eats <b>{Math.round(facts.f.demandPerMinute)}</b> food a minute</>}</div>}
  {facts?.best&&facts.best.pct>0&&<div>Best at {facts.best.label.toLowerCase()}</div>}
  {(stability<50||why.length>0)&&<div className={stability<35?'is-bad':undefined}>{local?'Mood':'Stability'} {stability}%: {why.length?why.slice(0,3).join(', '):'no single cause stands out'}</div>}
 </div>;
}
export function SupplyBar({hud,engine,hallId=null,halls:givenHalls,onScope,onOpen}:{hud:HudSnapshot;engine:Engine|null;hallId?:number|null;halls?:HallHearth[];onScope?:(id:number|null)=>void;onOpen:(s:'council'|'stores'|'work')=>void}){
 const trackers=useRef(new Map<string,TrendTracker>());
 const game=engine?.game;
 const totalWater=game?drinkingLiters(game):undefined,water=Math.floor(totalWater??0),meals=mealStock(hud,game?.tribe(0).items),food=meals.ready;
 const fd=game?foodDays(game):null,wd=game?waterDays(game,totalWater):null,winter=WINTER_CHIP&&game?winterOutlook(game):null;
 const allHalls=useMemo(()=>givenHalls??(game?.state.settlements?hearthLedger(game):[]),[game,hud,givenHalls]);
 const local=allHalls.find(h=>h.hall===hallId),halls=local?[local]:allHalls;
 const econ=useMemo(()=>game&&local?settlementEconomy(game,local.hall):null,[game,local,Math.floor(hud.time/10)]);
 const people=populationReadout(hud.pop,hud.popCap,halls);
 const unrest=useMemo(()=>game?unrestOf(game,0):null,[game,Math.floor(hud.time/12)]);
 const stability=Math.round(local?local.civic.contentment:unrest?100-unrest.value:halls.length?halls.reduce((n,h)=>n+h.civic.contentment*h.residents,0)/Math.max(1,halls.reduce((n,h)=>n+h.residents,0)):100);
 const foodWarning=useMemo(()=>game&&game.state.advisors?.food!=='off'?foodDiagnosis(game):'',[game,Math.floor(hud.time/15)]);
 const cells:Cell[]=[
  {k:'food',value:food,stock:food,days:fd,fill:supplyFill(fd),cap:hud.stockCap,level:supplyLevel(fd),trackTrend:true,tip:`${meals.text}.${fd!==null?` About ${daysText(fd)} in-game days at today's appetite.`:''} ${foodStoredBreakdown(hud.foodLots,hud.stockCap).text} ${foodWarning}`},
  {k:'wood',value:hud.wood,stock:hud.wood,days:null,fill:null,cap:hud.resourceCaps?.wood,level:'unknown',trackTrend:true,tip:'Logs in stores.'},
  {k:'stone',value:hud.stone,stock:hud.stone,days:null,fill:null,cap:hud.resourceCaps?.stone,level:'unknown',trackTrend:true,tip:'Stone in stores.'},
  {k:'water',value:water,stock:water,days:wd,fill:supplyFill(wd),level:wd===null?(water<10?'critical':'unknown'):supplyLevel(wd),trackTrend:true,tip:`${water} litres of drinking water. Click to send carriers.${wd!==null?` About ${daysText(wd)} in-game days at today's use.`:''}`},
  {k:'people',value:people.value,stock:hud.pop,days:null,fill:people.fill,level:people.full?'low':'ok',trackTrend:false,warn:people.full,tip:people.tip+(game?populationLossTip(game.state):'')},
  {k:'stability',value:stability+'%',stock:stability,days:null,fill:stability/100,level:stability<35?'critical':stability<65?'low':'ok',trackTrend:false,tip:local?'Local contentment · '+(local.civic.reasons.join(' · ')||'No immediate pressures'):unrest?'Realm unrest '+Math.round(unrest.value)+'%. '+(unrest.why.join(' · ')||'')+(unrest.value>=70?' Sustained unrest can cause clashes after 2 minutes.':''):'Average settlement contentment'},
  ...(hud.age>=1||hud.copper>0?[{k:'copper' as const,value:hud.copper,stock:hud.copper,days:null,fill:null,cap:hud.resourceCaps?.copper,level:'unknown' as const,trackTrend:true,tip:'Copper in stores.'}]:[]),
  ...(hud.age>=2||hud.iron>0?[{k:'iron' as const,value:hud.iron,stock:hud.iron,days:null,fill:null,cap:hud.resourceCaps?.iron,level:'unknown' as const,trackTrend:true,tip:'Iron in stores.'}]:[]),
 ];
 for(const c of cells){if(!c.trackTrend)continue;let t=trackers.current.get(c.k);if(!t){t=new TrendTracker(simulationDaySeconds);trackers.current.set(c.k,t);}t.push(hud.time,c.stock,game?.state);}
 const f=useFold('resources');
 const [more,setMore]=useState(false);
 const [funnel,setFunnel]=useState<"food"|"wood"|"stone"|"copper"|"iron"|"water"|null>(null);
 useEffect(()=>{if(!more)return;const k=(e:KeyboardEvent)=>{if(e.key==='Escape')setMore(false);},c=(e:PointerEvent)=>{if(!(e.target as Element|null)?.closest?.('.hw-top-left'))setMore(false);};window.addEventListener('keydown',k);window.addEventListener('pointerdown',c);return()=>{window.removeEventListener('keydown',k);window.removeEventListener('pointerdown',c);};},[more]);
 if(!f.showPanel)return <FoldHandle f={f} icon={<Coins size={24}/>} tone={cells.some(c=>c.level==='critical')?'bad':undefined}/>;
 return <div className={cx('hw-top-left',f.cls)}>
  <FoldMin f={f}/>
  {engine&&onScope&&allHalls.length>0?<div className="hw-scope">
   <label><SocietyFlag game={engine.game} team={0}/><select aria-label="Settlement view" title="Switch between villages and the whole empire" value={hallId??'empire'} onChange={e=>{setFunnel(null);setMore(false);onScope(e.target.value==='empire'?null:Number(e.target.value));}}>
    <option value="empire">Entire empire</option>{allHalls.map(h=><option key={h.hall} value={h.hall}>{h.name}</option>)}
   </select></label>
   {allHalls.length>1&&(()=>{const order=[null,...allHalls.map(h=>h.hall)] as (number|null)[],i=Math.max(0,order.indexOf(hallId)),go=(d:number)=>{setFunnel(null);setMore(false);onScope(order[(i+d+order.length)%order.length]);};
    return <span className="hw-scope-step"><button type="button" aria-label="Previous town" onClick={()=>go(-1)}>‹</button><small>{hallId===null?`${allHalls.length} towns`:`${i} of ${allHalls.length}`}</small><button type="button" aria-label="Next town" onClick={()=>go(1)}>›</button></span>;})()}
  </div>:engine&&<button type="button" className="hw-flag" aria-label={`Council of ${engine.game.tribe(0).name}`} onClick={()=>onOpen('council')}><SocietyFlag game={engine.game} team={0}/><span>{engine.game.tribe(0).name}</span></button>}
  {(local||stability<50)&&game&&<TownGlance game={game} local={local??null} stability={stability} why={local?local.civic.reasons:unrest?.why??[]} time={hud.time}/>}
  {WINTER_CHIP&&winter&&<GameTooltip title="Winter food" description={`Food lasts about ${daysText(winter.foodDays)} in-game days at today's appetite; the thaw is ${daysText(winter.thawDays)} days away${winter.phase==='autumn'?`, and winter starts in ${daysText(winter.winterStartDays)}`:''}. Short by about ${daysText(winter.shortfallDays)} days: gather, hunt or ration.`}><button type="button" className={cx('hw-winter',`s-${winter.level}`)} aria-label={`Winter: food for ${daysText(winter.foodDays)} days, thaw in ${daysText(winter.thawDays)} days`} onClick={()=>onOpen('stores')}><Snowflake size={22}/><b>{daysText(winter.foodDays)}d</b><span>food</span><i aria-hidden="true">/</i><b>{daysText(winter.thawDays)}d</b><span>to thaw</span></button></GameTooltip>}
  {(()=>{
   // Use the same visible resource list for the strip and its More menu.
   const visible=cells.filter(c=>c.k!=='water'||game?.state.survivalVersion===1);
   const secondary=(c:Cell)=>c.k!=='people'&&c.k!=='food'&&c.k!=='wood';
   const cell=(c:Cell,sec:boolean)=>{
    const trend=c.trackTrend?trackers.current.get(c.k)?.trend()??null:null,T=trend&&trend!=='flat'?TREND_ICON[trend]:null;
    const carried=econ&&c.k!=='people'&&c.k!=='stability'&&c.k!=='water'&&c.k!=='seeds'?econ.localCarried[c.k]:null;
    const localText=econ&&c.k==='food'&&econ.hasFoodHistory?`${econ.localFood.toFixed(1)}/min local`:carried!==null?`${Math.round(carried)} carried here`:null;
    const tip=`${localText?localText+". ":""}${local&&c.k!=='people'&&c.k!=='stability'?'Shared empire stores. ':''}${c.tip}${trend?` ${TREND_WORD[trend][0].toUpperCase()+TREND_WORD[trend].slice(1)} over the last day.`:''}`;
    const meter=c.k==='people'||c.k==='stability',sf=meter?null:storageFill(c.k==='food'?hud.food:c.stock,c.cap),fillPct=sf?Math.round(sf.fill*100):meter?Math.round((c.fill??0)*100):0,hasBar=meter?c.fill!==null:!!sf;
    const label=`${RES_NAME[c.k]} ${c.k==='food'?meals.text:c.value}${c.days!==null?`, ${daysText(c.days)} in-game days`:''}${trend?`, ${TREND_WORD[trend]}`:''}${sf?`, storage ${sf.full?'full':sf.percent+'% full'}`:''}`;
    return <li key={(sec?'p-':'')+c.k} data-resource={c.k} className={cx(secondary(c)&&!sec&&'is-sec')}><GameTooltip title={RES_NAME[c.k]} description={tip}><button type="button" className={cx('hw-res-cell hw-supply-cell',`s-${c.level}`,c.warn&&'is-warn',T&&'has-trend')} aria-label={c.k==='stability'||c.k==='people'&&halls.length?label+'. '+tip:label} onClick={()=>{if(sec)setMore(false);if(c.k==='food'||c.k==='wood'||c.k==='stone'||c.k==='copper'||c.k==='iron'||c.k==='water'){const k=c.k;setFunnel(v=>v===k?null:k);}else onOpen(c.k==='stability'?'council':'work');}}>
     <span className="hw-supply-row"><SupplyIcon kind={c.k} size={30}/><b className={c.k==='food'?'leading-none':undefined}>{c.value}{c.k==='water'?' L':null}</b>{T&&<i className={cx('hw-trend','tr-'+trend)} aria-hidden="true"><T size={24}/></i>}</span>
     <span className={cx('hw-meter-s',!hasBar&&'is-none',sf&&'st-'+sf.tone,sf?.full&&'is-full')} role={hasBar?'meter':undefined} aria-label={hasBar?`${RES_NAME[c.k]} ${c.k==='people'?(halls.length?'hall capacity':'housing'):c.k==='stability'?'cohesion':'storage'}`:undefined} aria-valuemin={0} aria-valuemax={100} aria-valuenow={hasBar?fillPct:undefined} title={sf?.full?'Full':undefined}><i style={{width:`${fillPct}%`}}/>{sf?.full&&<em className="hw-meter-full">Full</em>}</span>

    </button></GameTooltip></li>;};
   const sec=visible.filter(secondary),bad=sec.some(c=>c.level==='critical');
   return <>
    <ul className="hw-res hw-supply" aria-label={local?"Shared stores and local residents":"Empire stores"}>{visible.map(c=>cell(c,false))}
     <li className="hw-res-more-li"><button type="button" className={cx('hw-res-cell hw-res-more',bad&&'t-bad')} aria-expanded={more} aria-label={`More stores: ${sec.map(c=>`${RES_NAME[c.k]} ${c.value}`).join(', ')}`} onClick={()=>{setFunnel(null);setMore(v=>!v);}}><Ellipsis size={24} aria-hidden="true"/></button></li>
    </ul>
    {more&&<ul className="hw-res-pop hw-res hw-supply" aria-label="More stores">{sec.map(c=>cell(c,true))}</ul>}
   </>;})()}
  {funnel&&engine&&<ResourceFunnel engine={engine} hallId={hallId} resource={funnel} onClose={()=>setFunnel(null)}/> }
 </div>;
}

/** Season turn cue: fires once when the calendar phase changes in the running game, never on load or at the first render. */
function useSeasonCue(engine:Engine|null){
 const game=engine?.game,phase=game?seasonPhaseOf(game.state.time,yearSecondsOf(game.state)):null;
 const last=useRef<{game:unknown;phase:number|null}>({game,phase});
 const [cue,setCue]=useState<{id:string;title:string}>();
 useEffect(()=>{
  const prev=last.current;last.current={game,phase};
  if(!game||phase===null||prev.game!==game||prev.phase===null||prev.phase===phase)return;
  const fd=foodDays(game);
  const fields=game.state.buildings.filter(b=>b.team===0&&b.type==='farm'&&b.hp>0&&game.finished(b));
  const facts={fields:fields.length,inFields:fields.reduce((n,b)=>n+(b.crop?.remaining||0),0),idle:game.state.units.filter(u=>u.team===0&&u.hp>0&&u.type==='worker'&&!u.prisoner&&u.order==='idle').length};
  setCue({id:`season:${Math.floor(game.state.time/yearSecondsOf(game.state))}:${phase}`,title:seasonCueTitle(phase,fd,facts)});
 },[game,phase]);
 return cue;
}
/* ====================== alerts: detection hook, priority stack ====================== */
export const ALERT_ICON:Record<AlertKind,(p:{size:number})=>ReactNode>={
 raiders:p=><Swords {...p}/>,thirsty:p=><Droplets {...p}/>,starving:p=><Wheat {...p}/>,freezing:p=><Snowflake {...p}/>,
 full:p=><Package {...p}/>,exposed:p=><Droplets {...p}/>,harvest:p=><Wheat {...p}/>,backlog:p=><ClipboardList {...p}/>,wild:p=><Footprints {...p}/>,stuck:p=><Hammer {...p}/>,materials:p=><Package {...p}/>,cold:p=><Snowflake {...p}/>,
};
/** Visible words on each world pin: the icon alone (a crate for full stores) never has to be guessed. */
export const ALERT_LABEL:Record<AlertKind,string>={raiders:'Raiders',thirsty:'Thirsty',starving:'Hungry',freezing:'Cold',full:'Stores full',exposed:'Spoiling',harvest:'Harvest',backlog:'Work backlog',wild:'Wild craft',stuck:'Site stuck',materials:'Needs materials',cold:'Cold'};
const CRIT_TITLE:Partial<Record<AlertKind,string>>={raiders:'Raiders near',thirsty:'Thirsty',starving:'Starving',freezing:'Freezing'};
/** Alerts for this frame's HUD render. Positions refresh about twice a second; the workload sum about every two. */
export function useGlanceAlerts(engine:Engine|null):Alert[]{
 const game=engine?.game,fast=Math.floor(performance.now()/500),slow=Math.floor(performance.now()/2000);
 const workload=useMemo(()=>game?workloadOf(game):null,[game,game?.state,slow]);
 return useMemo(()=>game?detectAlerts(game,workload):[],[game,game?.state,fast,workload]);
}
/** Go to the place an alert is about, or sound the horn for raiders. */
/** The raider alert, held for a short grace so a raider stepping in and out of sight is one ping, not a string of them. */
const RAID_PING_GRACE=45;
export function raiderPing(alerts:readonly Alert[]){return alerts.find(a=>a.kind==='raiders')??null;}
type InfoNote={id:string;sticky:boolean;ttl?:number;icon:ReactNode;title:string;chips?:ReactNode;action?:{label:string;onClick:()=>void};dismiss?:()=>void;tone?:'good'|'bad'|'loss';fade?:number};
/** Remembers when each info card first appeared; ones that are not sticky fade after INFO_RULES.ttlSeconds and stay hidden until they clear and return. */
function useInfoClock(notes:readonly InfoNote[]){
 const seen=useRef(new Map<string,number>()),[,tick]=useReducer((n:number)=>n+1,0);
 const now=performance.now()/1000,ids=new Set(notes.map(n=>n.id));
 for(const id of [...seen.current.keys()])if(!ids.has(id))seen.current.delete(id);
 for(const n of notes)if(!seen.current.has(n.id))seen.current.set(n.id,now);
 const visible=notes.map(n=>({n,...infoVisible(seen.current.get(n.id)!,now,n.sticky,n.ttl,n.fade)})).filter(x=>x.show);
 const timed=visible.some(x=>!x.n.sticky);
 useEffect(()=>{if(!timed)return;const t=setInterval(tick,500);return()=>clearInterval(t);},[timed]);
 return visible;
}
function InfoCard({n,fading}:{n:InfoNote;fading:boolean}){
 return <article className={cx('hw-note hw-info',n.tone&&'n-'+n.tone,fading&&'is-fading')} role="status" data-note={n.id} aria-label={n.title}>
  <span className="hw-medal hw-medal-s">{n.icon}</span>
  <div className="hw-note-main"><b>{n.title}</b>{n.chips&&<div className="hw-note-chips">{n.chips}</div>}</div>
  {n.action&&<button type="button" className="hw-note-act" onClick={n.action.onClick}>{n.action.label}</button>}
  {n.dismiss&&<button type="button" className="hw-note-x" aria-label="Dismiss" onClick={n.dismiss}><X size={24}/></button>}
 </article>;
}
/**
 * One sticky critical card (the highest-ranked life-or-death problem, one button), a row of icon chips for everything else that is wrong,
 * and timed info cards for news. `extra` carries the older raid-result and ruler toasts.
 */
export function PriorityStack({hud,engine,alerts,onOpen,hidden,extra}:{hud:HudSnapshot;engine:Engine|null;alerts:readonly Alert[];onOpen:(k:'ages')=>void;hidden:boolean;extra?:ReactNode}){
 const heldRaid=useRef<{at:number;alert:Alert|null}>({at:-1e9,alert:null});
 const nowS=performance.now()/1000,liveRaid=raiderPing(alerts);
 if(liveRaid)heldRaid.current={at:nowS,alert:liveRaid};
 const raiderAlert=liveRaid??(nowS-heldRaid.current.at<RAID_PING_GRACE?heldRaid.current.alert:null);
 const {critical,chips}=rankAlerts(alerts.filter(a=>a.kind!=='raiders'));
 const [gone,setGone]=useState<string[]>([]);
 useEffect(()=>{if(!raiderAlert&&gone.includes('raiders'))setGone(g=>g.filter(x=>x!=='raiders'));},[raiderAlert,gone]);
 const info:InfoNote[]=[];
 /** Raiders ping once as a timed card with a Horn button, not a sticky emergency that sits on screen the whole fight. */
 if(raiderAlert?.severity==='warning')info.push({id:'scouts',sticky:false,ttl:INFO_RULES.resultTtlSeconds/2,icon:<Swords size={24}/>,title:raiderAlert.tip});
 else if(raiderAlert)info.push({id:'raiders',sticky:false,ttl:INFO_RULES.resultTtlSeconds/2,tone:'bad',icon:<Swords size={26}/>,title:`Raiders near · ${raiderAlert.count}`,action:{label:'Horn',onClick:()=>alertAction(raiderAlert,engine)},dismiss:()=>setGone(g=>[...g,'raiders'])});
 if(hud.canAge&&hud.nextAge)info.push({id:'age',sticky:false,tone:'good',icon:<BookOpen size={26}/>,title:engine?.game.state.methods?`The ${hud.nextAge} Age has come`:`${hud.nextAge} ready`,action:{label:'Open',onClick:()=>onOpen('ages')}});
 // A loss banner is held for its full stay even when routine news replaces the banner line, so it is never buried.
 const heldLoss=useRef(new Map<string,number>());
 if(hud.banner&&!hud.placing&&isLossBanner(hud.banner)&&!heldLoss.current.has(hud.banner))heldLoss.current.set(hud.banner,nowS);
 for(const [text,at] of [...heldLoss.current])if(nowS-at>=INFO_RULES.lossTtlSeconds)heldLoss.current.delete(text);
 for(const text of heldLoss.current.keys())info.push({id:'banner:'+text,sticky:false,tone:'loss',ttl:INFO_RULES.lossTtlSeconds,fade:INFO_RULES.lossFadeSeconds,icon:<Bell size={26}/>,title:text,dismiss:()=>{heldLoss.current.delete(text);setGone(g=>[...g,'banner:'+text]);}});
 if(hud.banner&&!hud.placing&&!isKeyTip(hud.banner)&&!heldLoss.current.has(hud.banner))info.push({id:'banner:'+hud.banner,sticky:false,ttl:isConflictResultBanner(hud.banner)?INFO_RULES.resultTtlSeconds:undefined,icon:<Bell size={26}/>,title:hud.banner,dismiss:()=>setGone(g=>[...g,'banner:'+hud.banner])});
 const season=useSeasonCue(engine);
 if(season)info.push({id:season.id,sticky:false,icon:<Snowflake size={26}/>,title:season.title});
 const shown=useInfoClock(lossFirst(info.filter(n=>!gone.includes(n.id))));
 const budget=budgetNotes(shown.map(x=>({...x,id:x.n.id,sticky:x.n.sticky,title:x.n.title})));
 const idle=hud.idleWorkers>0&&hud.selection.kind==='none';
 const fa=useFold('alerts'),fn=useFold('notes');
 const {shown:shownChips,hidden:hiddenChips}=chipRows(chips),alertCount=(critical?1:0)+shownChips.length+hiddenChips.length+(idle?1:0);
 return <aside className={cx('hw-notes hw-prio',hidden&&'is-hidden')} aria-label="Notifications">
  <div className="hw-fold-bar">
   {fa.showHandle?<FoldHandle f={fa} icon={<TriangleAlert size={24}/>} badge={alertCount} tone={critical?'bad':alertCount?'warn':undefined}/>:alertCount>0&&<FoldMin f={fa} text/>}
   {fn.showHandle?<FoldHandle f={fn} icon={<Newspaper size={24}/>} badge={shown.length}/>:shown.length>0&&<FoldMin f={fn} text/>}
  </div>
  {fa.showPanel&&<div className={cx('hw-fold-group',fa.cls)} data-fold="alerts">
   {critical&&<article className="hw-note hw-crit" role="alert" aria-label={critical.tip}>
    <span className="hw-medal hw-medal-s">{ALERT_ICON[critical.kind]({size:30})}</span>
    <div className="hw-note-main"><b>{critical.title??CRIT_TITLE[critical.kind]??critical.tip}</b></div>
    <span className="hw-chip t-bad" title={critical.tip}>{critical.count}</span>
    <button type="button" className="hw-note-act" onClick={()=>alertAction(critical,engine)}>{critical.kind==='raiders'?'Horn':'Find'}</button>
   </article>}
   <FirstNeedsStrip engine={engine}/>
   {(chips.length>0||idle)&&<div className="hw-chiprow" role="group" aria-label="Needs attention">
    {shownChips.map(a=><GameTooltip key={alertKey(a)} title={a.tip}><button type="button" className={cx('hw-chip hw-chip-btn',a.severity==='critical'?'t-bad':'t-warn')} aria-label={a.tip} onClick={()=>alertAction(a,engine)}>{ALERT_ICON[a.kind]({size:24})}{a.kind==='harvest'||a.kind==='stuck'?'':a.count}</button></GameTooltip>)}
    {hiddenChips.length>0&&<GameTooltip title={`${hiddenChips.length} more`} description={hiddenChips.map(a=>a.tip).join(' | ')}><span className="hw-chip hw-chip-more" role="status" aria-label={`${hiddenChips.length} more alerts`}>+{hiddenChips.length}</span></GameTooltip>}
    {idle&&<GameTooltip title={`${hud.idleWorkers} idle`} description="Jump to the next idle resident"><button type="button" className="hw-chip hw-chip-btn" aria-label={`${hud.idleWorkers} idle`} onClick={()=>engine?.focusIdle()}><Users size={24}/>{hud.idleWorkers}</button></GameTooltip>}
   </div>}
  </div>}
  {fn.showPanel&&<div className={cx('hw-fold-group',fn.cls)} data-fold="notes">
   {budget.rows.map(({note:{n,fading},count,title})=><InfoCard key={n.id} n={count>1&&title===n.title?{...n,title:`${n.title} ×${count}`}:{...n,title}} fading={fading}/>)}
   {budget.hidden>0&&<p className="hw-note-more" role="status">+{budget.hidden} more, see the chronicle</p>}
   {extra}
  </div>}
 </aside>;
}


/* ====================== first five minutes: the four starting needs ====================== */
const NEED_ICON:Record<FirstNeedKind,(p:{size:number})=>ReactNode>={water:p=><Droplets {...p}/>,fire:p=><Flame {...p}/>,shelter:p=><Home {...p}/>,food:p=><Wheat {...p}/>};
/** Soft-priority strip for a new village: water, fire, shelter, food. Each chip has icon, word and a tooltip reason; a met need retires for the session. */
export function FirstNeedsStrip({engine}:{engine:Engine|null}){
 const game=engine?.game,retired=useRef(new Set<FirstNeedKind>()),slow=Math.floor(performance.now()/1000);
 const show=useMemo<FirstNeed[]>(()=>{
  if(!game)return [];
  const r=firstNeedsVisible(firstNeeds(game),retired.current);retired.current=r.retired;return r.show;
 },[game,game?.state,slow]);
 if(!show.length)return null;
 return <div className="hw-chiprow hw-firstneeds" role="group" aria-label="First needs">
  <span className="hw-fn-label">First needs</span>
  {show.map(n=><GameTooltip key={n.kind} title={n.label} description={n.hint}><button type="button" className="hw-chip hw-chip-btn t-warn" aria-label={`${n.label}: ${n.hint}`} onClick={()=>{if(engine&&n.at){engine.focusMinimap(n.at.x,n.at.z);engine.pushHud();}}}>{NEED_ICON[n.kind]({size:24})}{n.label}</button></GameTooltip>)}
 </div>;
}

/* ====================== world pins and edge arrows ====================== */
// Room for a chip (about 100 px wide) and its arrow on every side.
const pinInset=(w:number)=>w<760?{left:76,top:176,right:64,bottom:120}:{left:132,top:130,right:72,bottom:130};
/**
 * Pins for up to five problems, drawn where they are. A problem on screen gets a dashed ring and an icon chip; one off screen (or behind the camera)
 * gets the same chip on the viewport edge with an arrow toward it. The layer never takes a click except on a chip itself.
 */
export function AlertPins({engine,alerts}:{engine:Engine|null;alerts:readonly Alert[]}){
 // Non-critical pins are hidden by CSS (glance.css): world pins are for real emergencies only.
 const pins=useMemo(()=>pinSet(alerts),[alerts]);
 // Keep confirmation beside the threat even when the news stack is full.
 // Only our own active defense orders count, including during a pause.
 let mobilized=0;
 if(engine&&pins.some(p=>p.kind==='raiders'))for(const u of engine.game.state.units){
  if(u.team===0&&u.hp>0&&!u.prisoner&&u.emergency?.defending)mobilized++;
 }
 const defenseLabel=mobilized?' · '+mobilized+' mobilized':'';
 const label=(a:Alert)=>a.kind==='raiders'?a.severity==='warning'?a.tip:(a.count===1?'1 raider':a.count+' raiders')+defenseLabel:ALERT_LABEL[a.kind];
 const box=useRef<HTMLDivElement>(null),els=useRef(new Map<AlertKind,HTMLButtonElement>()),arrows=useRef(new Map<AlertKind,HTMLElement>());
 useEffect(()=>{
  if(!engine||!pins.length)return;let raf=0,nextMeasure=0,lastWidth=0,lastHeight=0;let controls:PinRect[]=[];const sizes=new Map<AlertKind,{width:number;height:number}>();
  const frame=()=>{
   raf=requestAnimationFrame(frame);
   const host=box.current,cam=engine.view?.camera as any;if(!host||!cam?.projectionMatrix?.elements||!cam.matrixWorldInverse?.elements)return;
   const r=host.getBoundingClientRect(),W=r.width,H=r.height;if(!W||!H)return;const inset=pinInset(W);
   // Measure the explicit HUD panels/chips once per layout interval, never a
   // full DOM scan for each pin/frame. Resize invalidates this small cache.
   const now=performance.now();if(now>=nextMeasure||W!==lastWidth||H!==lastHeight){
    controls=[];const root=host.closest('[data-hw="hearth"]');
    for(const panel of root?.querySelectorAll<HTMLElement>('.hw-top,.hw-rail,.hw-notes,.hw-map,.hw-sel,.hw-tray,.hw-place,.hw-dock,.hw-hdock,.hw-hint,.hw-paused')??[]){if(controls.length>=PIN_LAYOUT_RULES.maximumBlockers-5)break;const b=panel.getBoundingClientRect();if(b.width>0&&b.height>0)controls.push({x:b.left-r.left,y:b.top-r.top,width:b.width,height:b.height});}
    for(const a of pins){const chip=els.current.get(a.kind)?.querySelector<HTMLElement>('.hw-pin-chip'),b=chip?.getBoundingClientRect();if(b&&b.width>0&&b.height>0)sizes.set(a.kind,{width:b.width,height:b.height});}
    nextMeasure=now+PIN_LAYOUT_RULES.measureMilliseconds;lastWidth=W;lastHeight=H;
   }
   const placed:{x:number;y:number}[]=[],placedChips:PinRect[]=[];
   for(const a of pins){
    const el=els.current.get(a.kind);if(!el||!a.at)continue;
    const p=projectToScreen(cam,{x:a.at.x,y:a.at.y+1.2,z:a.at.z},W,H);
    let x=p.x,y=p.y,angle=0,edge=false;
    if(p.onScreen){x=Math.max(inset.left-30,Math.min(W-inset.right+30,x));y=Math.max(inset.top-60,Math.min(H-inset.bottom+60,y));}
    else{const e=edgeArrow(p,W,H,inset);x=e.x;y=e.y;angle=e.angle;edge=true;}
    el.style.transform=`translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;el.classList.toggle('is-edge',edge);el.style.visibility='visible';
    let lift=0;for(const q of placed)if(Math.abs(q.x-x)<84&&Math.abs(q.y-y)<60)lift+=54;
    placed.push({x,y});el.style.setProperty('--lift',`${lift}px`);
    const size=sizes.get(a.kind)??{width:80,height:52},desired={x:x-size.width/2,y:edge?y-size.height/2:y-size.height-38-lift,...size},safe=avoidPinControls(desired,W,H,[...controls,...placedChips]);
    if(!safe){el.style.setProperty('--pin-chip-visible','hidden');const ar=arrows.current.get(a.kind);if(ar)ar.style.visibility='hidden';continue;}
    el.style.setProperty('--pin-chip-visible','visible');const ax=safe.x-desired.x,ay=safe.y-desired.y;placedChips.push(safe);el.style.setProperty('--avoid-x',`${ax.toFixed(1)}px`);el.style.setProperty('--avoid-y',`${ay.toFixed(1)}px`);
    const ar=arrows.current.get(a.kind);if(ar){ar.style.visibility='visible';ar.style.transform=`translate(${ax.toFixed(1)}px,${ay.toFixed(1)}px) rotate(${angle.toFixed(3)}rad) translateX(46px)`;}
   }
  };
  frame();return()=>cancelAnimationFrame(raf);
 },[engine,pins]);
 if(!pins.length)return null;
 return <div ref={box} className="hw-pins" aria-hidden={false}>
  {pins.map(a=><button key={a.kind} ref={el=>{if(el)els.current.set(a.kind,el);else els.current.delete(a.kind);}} type="button" className={cx('hw-pin','k-'+a.kind,a.severity==='critical'&&'is-crit')} style={{visibility:'hidden'}} aria-label={`${a.tip}${a.kind==='raiders'?defenseLabel+'. Sound the horn':'. Go there'}`} title={a.kind==='raiders'?a.tip+' · Sound the horn':a.tip} onClick={()=>alertAction(a,engine)}>
   <span className="hw-pin-ring" aria-hidden="true"/>
   <span className="hw-pin-chip">{ALERT_ICON[a.kind]({size:26})}<span className="hw-pin-label">{label(a)}</span>{a.kind!=='raiders'&&<b>{a.count}</b>}</span>
   <i className="hw-pin-arrow" aria-hidden="true" ref={el=>{if(el)arrows.current.set(a.kind,el);else arrows.current.delete(a.kind);}}><ArrowRight size={26}/></i>
  </button>)}
 </div>;
}

/* ====================== minimap overlays ====================== */
const OVERLAY_STORE_KEY='hearthwild.ui.mapOverlays';
const overlayListeners=new Set<()=>void>();
let overlayActive:Set<OverlayKey>|null=null;
// The dock and the phone map share a temporary filter. Only layer visibility is remembered.
let resourceFocus:ResourceKind|null=null;
const RESOURCE_KEY:Record<ResourceKind,string>={tree:'Trees',forage:'Forage',fish:'Fish',stone:'Stone',copper:'Copper',iron:'Iron',gold:'Gold'};
function focusResource(kind:ResourceKind){
 resourceFocus=resourceFocus===kind?null:kind;
 overlayListeners.forEach(f=>f());
}
const loadOverlays=():Set<OverlayKey>=>{
 if(overlayActive)return overlayActive;
 try{const raw=globalThis.localStorage?.getItem(OVERLAY_STORE_KEY);overlayActive=new Set((raw?JSON.parse(raw):[]).filter((k:string)=>(OVERLAY_KEYS as readonly string[]).includes(k)));}catch{overlayActive=new Set();}
 return overlayActive!;
};
export function toggleOverlay(k:OverlayKey){
 if(k==='resources')resourceFocus=null;
 const next=new Set(loadOverlays());
 if(next.has(k))next.delete(k);else next.add(k);
 overlayActive=next;
 try{globalThis.localStorage?.setItem(OVERLAY_STORE_KEY,JSON.stringify([...next]));}catch{/* a remembered convenience only */}
 overlayListeners.forEach(f=>f());
}
export function useOverlays(){
 const [,bump]=useReducer((n:number)=>n+1,0);
 useEffect(()=>{overlayListeners.add(bump);return()=>{overlayListeners.delete(bump);};},[]);
 return loadOverlays();
}
const OVERLAY_META:Record<OverlayKey,{label:string;tip:string;icon:ReactNode}>={
 towns:{label:'Town districts',tip:'Local hall jurisdictions within your realm. Amber means autonomous; red means breaking away.',icon:<Home size={26}/>},
 territory:{label:'Territory',tip:'National borders and internal hall boundaries, on explored ground',icon:<Flag size={26}/>},
 influence:{label:'Influence',tip:'How strongly each society holds the land: solid at home, fading with distance and rough ground',icon:<Radar size={26}/>},
 resources:{label:'Resources',tip:'Show the key for resources you’ve found. Pick a label to see it alone, then pick it again to see all.',icon:<Gem size={26}/>},
 water:{label:'Water',tip:'Rivers, lakes and sea you have explored',icon:<Droplets size={26}/>},
};
export function OverlayToggles({engine}:{engine:Engine|null}){
 const active=useOverlays(),influence=engine?hasInfluenceGradient(engine.game):false;
 return <><div className="hw-overlays" role="group" aria-label="Map layers">
  {OVERLAY_KEYS.filter(k=>k!=='influence'||influence).map(k=><IconBtn key={k} label={OVERLAY_META[k].label} tip={OVERLAY_META[k].tip} active={active.has(k)} small onClick={()=>toggleOverlay(k)}>{OVERLAY_META[k].icon}</IconBtn>)}
 </div>
 {active.has('resources')&&<div className="hw-map-resource-key" role="group" aria-label="Resource key. Select one to see it alone. Select it again to see all.">
  {(Object.keys(RESOURCE_KEY) as ResourceKind[]).map(kind=>{
   const label=RESOURCE_KEY[kind],selected=kind===resourceFocus;
   return <button key={kind} type="button" aria-pressed={selected} title={selected?'Show all resources':`Show only ${label.toLowerCase()}`} onClick={()=>focusResource(kind)}>
    <i aria-hidden="true" data-size={resourceMarkerSize(kind)} style={{backgroundColor:`rgb(${RESOURCE_COLOR[kind].join(',')})`}}/>{label}
   </button>;
  })}
 </div>}</>;
}
/** Transparent canvas laid over the minimap; repainted at the minimap's own cadence and whenever a layer is toggled. */
export function OverlayCanvas({hud,engine,viewport}:{hud:HudSnapshot;engine:Engine|null;viewport?:MinimapViewport}){
 const active=useOverlays(),ref=useRef<HTMLCanvasElement>(null),latest=useRef(hud);latest.current=hud;
 const on=OVERLAY_KEYS.filter(k=>active.has(k)).join(),focus=resourceFocus;
 useEffect(()=>{
  const cv=ref.current;if(!engine||!cv||!on)return;const ctx=cv.getContext('2d');if(!ctx)return;
  const N=MINIMAP_RULES.pixels,img=ctx.createImageData(N,N),set=new Set(on.split(',')) as Set<OverlayKey>;
  const draw=()=>{const src=overlaySourcesOf(engine.game,latest.current,set,focus);paintOverlays({...src,viewport},set,img.data as unknown as Uint8ClampedArray);ctx.putImageData(img,0,0);};
  draw();const t=setInterval(draw,MINIMAP_RULES.terrainRefreshMilliseconds);return()=>clearInterval(t);
 },[engine,on,focus,viewport?.x,viewport?.z,viewport?.span]);
 if(!on)return null;
 return <canvas ref={ref} className="hw-map-overlay" width={MINIMAP_RULES.pixels} height={MINIMAP_RULES.pixels} aria-hidden="true"/>;
}
