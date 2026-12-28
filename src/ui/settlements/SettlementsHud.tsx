import {every,stopEvery} from '@/game/restClock';
import {constructionAuthority} from '../../game/settlements/civicLife';
import {useEffect,useState} from 'react';
import {Castle,Users,MapPin,Bell,Coins,Crown,Flag,HeartCrack,Shield,Wheat,type LucideIcon} from 'lucide-react';
import type {Engine} from '../../game/engine';
import {whereOf,partyAtSite,settlementsView,settlementsBadge,settlementProgress,spanLabel,type SettlementsView,type HallRow,type PartyOffer,type Where} from '../../game/settlements/view';
import {volunteerSiteIssue,type ScoutedSite,type PartyChoice} from '../../game/settlements/volunteers';
import {civsView,civsBadge,type CivsView} from '../../game/civs/view';
import {policyFor} from '../../game/realm/policy';
import {buildingsIn} from '../../game/realm/regions';
import {BUILDINGS} from '../../game/constants';
import {hallOrders} from '../../game/settlements/hallOrders';
import type {TermId} from '../../game/settlements/schema';
import type {Good} from '../../game/settlements/purpose';
import {arrivalOptionId} from '../../game/civs/behaviour';
import {SendSettlers} from './SendSettlers';
import {FoundingCard,SiteAlternatives} from './FoundingCard';
import {DockSlot} from '../hearth/HandleDock';
import {requestSettlementScope} from '../hearth/settlementScope';
import './settlements.css';

type Pt={x:number;z:number};
type ManualAnswer=Pt&{partyId:number;choice:PartyChoice};
const origin=(e:Engine|null):Pt|undefined=>{const l=e?.view?.look;return l&&Number.isFinite(l.x)&&Number.isFinite(l.z)?{x:l.x,z:l.z}:undefined;};
function readS(e:Engine|null):SettlementsView|null{try{return e?.game?settlementsView(e.game,origin(e)):null;}catch{return null;}}
function readC(e:Engine|null):CivsView|null{try{return e?.game?civsView(e.game,origin(e)):null;}catch{return null;}}
/** Walk mode has no map jump: say where it is instead (the same bearing text is shown in both). */
function Where({w,engine}:{w:Where;engine:Engine}){
 const fp=!!engine.firstPerson?.active;
 return <span className="hw-hl-where"><small>{w.text}</small>{!fp&&<button type="button" className="hw-hl-link" onClick={()=>{engine.focusMinimap(w.x,w.z);engine.pushHud();}}>Look there</button>}</span>;
}
/** Halls and Peoples: one handle row, one panel at a time. Each part renders nothing when its state (settlements, civs) is absent. */
export function SettlementsHud({engine}:{engine:Engine|null}){
 const [tick,setTick]=useState(0);
 useEffect(()=>{const id=every(()=>setTick(n=>n+1),1000);return()=>stopEvery(id);},[]);
 void tick;
 if(!engine?.game)return null;
 const sb=settlementsBadge(engine.game),cb=civsBadge(engine.game);
 const refresh=()=>{setTick(n=>n+1);engine.pushHud();};
 return <>
  {sb&&<DockSlot id="halls" order={3} label="Halls" icon={<Castle size={24}/>} badge={sb.pending+sb.alarms} ariaLabel="Show halls" title="Halls, taxes, troops, volunteers and roads"><div className="hw-hl"><HallsPanel engine={engine} refresh={refresh}/></div></DockSlot>}
  {cb&&<DockSlot id="peoples" order={4} label="Peoples" icon={<Users size={24}/>} badge={cb.pending+cb.rumours} ariaLabel="Show peoples" title="Peoples, rumours and newcomers"><div className="hw-hl"><PeoplesPanel engine={engine} refresh={refresh}/></div></DockSlot>}
 </>;
}
export function HallsPanel({engine,refresh}:{engine:Engine;refresh:()=>void}){
 const view=readS(engine),[msg,setMsg]=useState(''),[found,setFound]=useState(false),[sel,setSel]=useState<number|null>(null),[tributeOpen,setTributeOpen]=useState(false),[tributeRate,setTributeRate]=useState(1),[tributeGood,setTributeGood]=useState<'wood'|'stone'>('wood');
 if(!view)return null;
 const g=engine.game,survey=g.state.settlements?.parties?.find(p=>p.survey);
 const progress=settlementProgress(g,origin(engine)),surveyKey='approved-'+survey?.id;
 const scout=progress.find(r=>r.key===surveyKey)?.where;
 const answer=async(id:string,pick?:ManualAnswer)=>{const r=pick?await engine.dispatch({kind:'answer-party',...pick}):await engine.dispatch({kind:'settlement-decision',option:id});setMsg(r.reason);refresh();};
 return <>
  <SendSettlers engine={engine}/>
  {scout&&<Where w={scout} engine={engine}/>}
  {msg&&<small role="status" className="hw-hl-msg">{msg}</small>}
  {view.parties.length>0&&<h4>Asking your leave</h4>}
  {view.parties.map(p=><PartyCard key={p.id} p={p} engine={engine} answer={answer}/>)}
  {view.decisions.map(d=>{const h=view.halls.find(x=>x.hall===d.hall);return <div key={d.hall} className="hw-hl-card is-alarm"><b>{h?.name} is {h?.stageLabel.toLowerCase()}</b><small>{h?.stageLine}{d.expiresIn!==null?` Decide within ${spanLabel(d.expiresIn)}.`:''}</small>
   <div className="hw-hl-actions">{d.options.map(o=><button key={o.id} type="button" onClick={()=>answer(o.id)}>{o.label}</button>)}</div></div>;})}
  {progress.filter(r=>r.key!==surveyKey).map(r=><div key={r.key} className="hw-hl-card"><b>{r.label}</b><small>{r.detail}</small>{r.where&&<Where w={r.where} engine={engine}/>}</div>)}
  <h4>Your halls · {view.halls.length}</h4>
  {view.halls.length>1&&<div className="hw-hl-actions">{([{kind:'empire-muster',label:'Call troops'},{kind:'empire-labor',label:'Levy labor'}] as const).map(a=><button key={a.kind} type="button" onClick={async()=>{const r=await engine.dispatch({kind:a.kind});setMsg(r.reason);refresh();}}>{a.label}</button>)}<button type="button" aria-expanded={tributeOpen} onClick={()=>setTributeOpen(v=>!v)}>Tribute</button></div>}
  {tributeOpen&&<div className="hw-hl-actions"><select aria-label="Empire tribute rate" value={tributeRate} onChange={e=>setTributeRate(Number(e.target.value))}><option value={0}>None</option><option value={1}>Light</option><option value={2}>Normal</option><option value={3}>Heavy</option></select><select aria-label="Tribute goods" value={tributeGood} onChange={e=>setTributeGood(e.target.value==='stone'?'stone':'wood')}><option value="wood">Wood</option><option value="stone">Stone</option></select><button type="button" onClick={async()=>{const r=await engine.dispatch({kind:'empire-tribute',rate:tributeRate,good:tributeGood});setMsg(r.reason);setTributeOpen(false);refresh();}}>Set</button></div>}
  {view.halls.length?view.halls.map(h=><HallCard key={h.hall} h={h} engine={engine} open={sel===h.hall} onToggle={()=>setSel(sel===h.hall?null:h.hall)} refresh={refresh}/>):<small>You have no finished hall yet.</small>}
  <FormerHalls engine={engine}/>
  {found?<FoundingCard engine={engine} onDone={()=>{setFound(false);refresh();}}/>:<button type="button" className="hw-hl-primary" onClick={()=>setFound(true)}>Choose site</button>}
  {(view.gaps.length>0||view.gapWarnings.length>0)&&<h4>Roads</h4>}
  {view.gapWarnings.map(t=><p key={t} className="hw-hl-line hw-hl-warn">{t}</p>)}
  {view.gaps.map(x=><div key={x.key} className={'hw-hl-card'+(x.open?' is-alarm':'')}><b>{x.open?'Gap in the road':'Gap closed'} · {x.rival}</b><small>{x.text}</small><Where w={x.where} engine={engine}/></div>)}
  {view.claims.length>0&&<h4>Frontier claims</h4>}
  {view.claims.map(c=><div key={c.site} className={'hw-hl-card s-'+c.standing}><b>{c.place} <span className={'hw-hl-pill c-'+c.standing}>{c.standingLabel}</span></b>
   <small>Against the {c.rival}: strength {c.strength}%{c.first?', claimed first':''}.</small><small>{c.text}</small><Where w={c.where} engine={engine}/></div>)}
 </>;
}
function PartyCard({p:offer,engine,answer}:{p:PartyOffer;engine:Engine;answer:(id:string,pick?:ManualAnswer)=>void}){
 const [site,setSite]=useState<ScoutedSite>(),[error,setError]=useState('');
 const p=site?partyAtSite(engine.game,offer.id,site,origin(engine))??offer:offer;
 const check=(spot:Pt)=>{
  const issue=volunteerSiteIssue(engine.game,p.hall,spot);
  setError(issue??'');return !issue;
 };
 const respond=(id:string,choice:PartyChoice)=>{
  if(!site||!choice.startsWith('found-'))return answer(id);
  if(check(site))answer(id,{x:site.x,z:site.z,partyId:p.id,choice});
 };
 return <div className="hw-hl-card is-ask"><b>{p.motiveLabel} · {p.hallName}</b><small>{p.reason}</small>
  <small>{p.people} people{p.leader?`, led by ${p.leader}`:''}. Answer within {spanLabel(p.expiresIn)}. Silence counts as a refusal.</small>
  <small>{site?site.name+' · '+site.where:'Automatic site'} · {p.requirements}</small>
  <details><summary>Why settle?</summary><small>{p.reason}</small>{site&&<small>{site.why}</small>}<small>Expires without approval.</small></details>
  {p.site&&<Where w={p.site} engine={engine}/>}
  <div className="hw-hl-actions">{p.options.map(o=><button key={o.id} type="button" disabled={o.disabled} title={o.reason} onClick={()=>respond(o.id,o.choice)}>{o.choice==='found-colony'?'Colony':o.choice==='found-town'?'Autonomous town':o.choice==='found-daughter'?'Independent city':o.choice==='elsewhere'?'House locally':o.choice==='refuse'?'Refuse':o.label}</button>)}</div>
  <SiteAlternatives engine={engine} hall={p.hall} current={p.site??undefined} manual={!!site} onChoose={spot=>{
   if(!spot||check(spot)){setError('');setSite(spot);}
  }}/>
  {error&&<small className="hw-hl-warn" role="status">{error} Choose another site before chartering.</small>}
 </div>;
}
const CAUSE_ICON:Record<TermId,LucideIcon>={kin:Users,bread:Wheat,shield:Shield,governor:Crown,dues:Coins,wrongs:HeartCrack,freedom:Flag};
const partingText={recognised:'Independence granted',expired:'Left after an unanswered ultimatum',coerceFailed:'Broke away after fighting',daughter:'Founded as an independent city'};
function FormerHalls({engine}:{engine:Engine}){
 const g=engine.game,s=g.state,here=origin(engine)??g.campOf(0);
 const lost=(s.settlements?.departed??[]).filter(d=>!s.buildings.some(b=>b.id===d.hall&&b.hp>0&&b.team===0));
 const fallen=(s.communities??[]).filter(c=>c.team===0&&c.status==='abandoned'&&!lost.some(d=>d.hall===c.hall)&&!s.buildings.some(b=>b.id===c.hall&&b.hp>0&&b.team===0));
 if(!lost.length&&!fallen.length)return null;
 return <details className="hw-hl-card"><summary>Former halls · {lost.length+fallen.length}</summary>
  {lost.map(d=>{
   const b=s.buildings.find(x=>x.id===d.hall&&x.team===d.team&&x.hp>0);
   return <div key={d.hall}><b>{g.tribe(d.team)?.name??'Independent town'}</b><small>{partingText[d.how]}</small>
    {b&&g.exploredAt(b.x,b.z)&&<Where w={whereOf(here,b)} engine={engine}/>}</div>;
  })}
  {fallen.map(c=><small key={c.hall}>{c.name} · Hall lost</small>)}
 </details>;
}
function HallCard({h,engine,open,onToggle,refresh}:{h:HallRow;engine:Engine;open:boolean;onToggle:()=>void;refresh:()=>void}){
 const [msg,setMsg]=useState('');
 const orders=open?hallOrders(engine.game,h.hall):null;
 const send=async(command:Parameters<Engine['dispatch']>[0])=>{
  const r=await engine.dispatch(command);setMsg(r.reason);refresh();
 };
 const local=open?buildingsIn(engine.game,{kind:'village',hallId:h.hall}):[];
 const projects=local.filter(b=>!engine.game.finished(b));
 const working=!open?0:engine.game.state.units.filter(u=>u.homeHall===h.hall&&u.team===0&&u.hp>0&&['gather','build','return'].includes(u.order)).length;
 const automatic=!policyFor(engine.game.state.realm,{kind:'village',hallId:h.hall})?.paused;
 return <div className={'hw-hl-card'+(h.stage&&h.stage!=='loyal'?' is-alarm':'')}>
  <button type="button" className="hw-hl-head" aria-expanded={open} onClick={onToggle}><b>{h.name}</b><small>{h.civic.rank}{h.capital?' · Capital':''} · {h.residents}/{h.capacity} people{h.purpose?.now?` · ${h.purpose.now}`:''}{h.stageLabel?` · ${h.stageLabel}`:''}</small></button>
  {!h.capital&&h.charter!=='daughter'&&h.stage!=='breakaway'&&engine.game.state.realm&&<button type="button" aria-pressed={automatic} onClick={async()=>{const r=await engine.dispatch({kind:'town-auto',hall:h.hall,enabled:!automatic});setMsg(r.reason);refresh();}}>Local Auto Work · {automatic?'On':'Off'}</button>}
  <button type='button' className='hw-hl-link' title='Go to this hall' onClick={()=>{requestSettlementScope(h.hall);engine.focusMinimap(h.where.x,h.where.z);engine.pushHud();}}><MapPin size={16}/> Visit</button>
  {open&&<div className="hw-hl-actions"><button title='Defend this village: everyone fights now' aria-label='Defense horn' onClick={()=>void send({kind:'defense-horn',hall:h.hall})}><Bell size={16}/> Horn</button>{[false,true].map(empire=><button key={String(empire)} onClick={async()=>{const r=await engine.dispatch({kind:'arm-town',hall:h.hall,empire});setMsg(r.reason);refresh();}}>{empire?'Defend all villages':'Defend this village'}</button>)}</div>}
  {h.allegiance!==null&&<div className={'hw-hl-bar b-'+h.band} role="meter" aria-label="Allegiance" aria-valuemin={0} aria-valuemax={100} aria-valuenow={h.allegiance}><i style={{width:`${h.allegiance}%`}}/><span>Allegiance {h.allegiance}</span></div>}
  {h.charter==='town'&&h.stage!=='breakaway'&&<small>Self-governing · still part of your realm</small>}
  {h.terms.length>0&&(open||h.stage!=='loyal')&&<ul className="hw-hl-causes" aria-label={`What ${h.name} weighs`}>{h.terms.map(t=>{const I=CAUSE_ICON[t.id];return <li key={t.id} className={t.kind} title={`${t.text}${t.lever?' · '+t.lever:''}`}><I size={18}/><i style={{width:`${Math.max(6,Math.round(t.size*100))}%`}}/><span>{t.text}</span></li>;})}</ul>}
  {h.crowded&&<small className="hw-hl-warn">{h.crowdedLine}</small>}
  {open&&<div className="hw-hl-detail">
   {h.purpose&&<label className="hw-hl-row">Work <select aria-label={`Work of ${h.name}`} value={h.purpose.id??''} onChange={e=>void send({kind:'town-purpose',hall:h.hall,purpose:(e.target.value||undefined) as Good|'all'|undefined})}>
    <option value="">{h.purpose.now&&!h.purpose.id?`Auto · ${h.purpose.now}`:'Auto'}</option>{h.purpose.options.map(o=><option key={o.id} value={o.id}>{o.label}</option>)}</select></label>}
   {h.purpose?.road&&<small>{h.purpose.road}</small>}

   <small>{local.length} structures · {working} working{projects.length?' · '+projects.length+' under construction':''}</small>
   {projects.slice(0,3).map(b=><small key={b.id}>{BUILDINGS[b.type].name} · {b.plannedCost?'Waiting for supplies':Math.round(b.build*100)+'% built'}</small>)}
   <small>{h.civic.contentment>=65?'Content':h.civic.contentment>=40?'Uneasy':'Discontent'} · {h.civic.reasons.slice(0,3).join(' · ')||'Daily life is steady'}</small>
   {h.civic.rank!=='City'&&<small>City requires 36 people, market/port + 2 institutions.</small>}
   {h.capital&&(()=>{const a=constructionAuthority(engine.game);return <small>Authority · {a.used}/{a.maximum} buildings · {a.halls} halls</small>})()}{h.resolution&&<small>{h.resolution}</small>}
   {h.stageLine&&<small>{h.stageLine}</small>}
   {orders&&<>
    <b>Tribute &amp; troops</b>
    <small>{orders.minutes} min on foot to the capital</small>
    {orders.allowed&&<>
     <label className="hw-hl-row">Tax <select aria-label={`Tax rate for ${h.name}`} value={orders.rate} onChange={e=>send({kind:'town-tax',hall:h.hall,rate:Number(e.target.value),good:orders.good})}>
      {orders.rates.map((r,n)=><option key={n} value={n}>{r.label}{n?` · ${r.amount}`:''}</option>)}
     </select></label>
     <label className="hw-hl-row">Goods <select aria-label={`Tax goods for ${h.name}`} value={orders.good} onChange={e=>send({kind:'town-tax',hall:h.hall,rate:orders.rate,good:e.target.value==='stone'?'stone':'wood'})}>
      <option value="wood">Wood</option><option value="stone">Stone</option>
     </select></label>
    </>}
    <small>{orders.shipment}</small>
    {orders.troops.length>0?<>
     <div className="hw-hl-actions">{orders.troops.map(t=><button key={t.count} type="button" onClick={()=>send({kind:'town-troops',hall:h.hall,count:t.count})}>Call {t.count}</button>)}</div>
    </>:<small>{orders.reason}</small>}
    <div className="hw-hl-actions"><button type="button" disabled={orders.aid} onClick={()=>send({kind:'town-aid',hall:h.hall})}>{orders.aid?'Aid on the road':'Send aid'}</button></div>
   </>}
   {msg&&<small role="status">{msg}</small>}
   {!orders&&h.levy&&<small>{h.levy}</small>}
   <small>Public institutions support {h.ceiling}. {h.room>0?`Room for ${h.room} more.`:'No room.'}</small>
   <Where w={h.where} engine={engine}/>
  </div>}
 </div>;
}
function PeoplesPanel({engine,refresh}:{engine:Engine;refresh:()=>void}){
 const view=readC(engine),[msg,setMsg]=useState('');
 if(!view)return null;
 const answer=async(team:number,id:string)=>{const r=await engine.dispatch({kind:'settlement-decision',option:arrivalOptionId(team,id)});setMsg(r.reason);refresh();};
 return <>
  {msg&&<small role="status" className="hw-hl-msg">{msg}</small>}
  {view.offers.map(o=><div key={o.team} className={'hw-hl-card '+(o.hostile?'is-alarm':'is-ask')}><b>{o.name} have landed · {o.kindLabel}</b><small>{o.behaviour}.{o.against?` Sheltering them angers ${o.against}.`:''}</small>
   <small>They wait {spanLabel(o.expiresIn)} for your answer.</small><Where w={o.where} engine={engine}/>
   <div className="hw-hl-actions">{o.options.map(x=><button key={x.id} type="button" disabled={x.disabled} title={x.reason} onClick={()=>answer(o.team,x.id)}>{x.label}</button>)}</div></div>)}
  {view.rumours.length>0&&<h4>Rumours</h4>}
  {view.rumours.map(r=><div key={r.id} className="hw-hl-card"><b>{r.label} {r.direction}</b><small>{r.text}</small><small>Expect them {r.soon}.</small></div>)}
  <h4>Peoples of the land</h4>
  {view.civs.length?view.civs.map(c=><div key={c.team} className={'hw-hl-card'+(c.troubled?' is-alarm':'')}><b>{c.line}</b>
   <small>Vigour {c.vigour}%, {c.trend}.{c.origin?` ${c.origin}.`:''}</small>{c.causes.length>0&&c.troubled&&<ul className="hw-hl-list">{c.causes.map(t=><li key={t}>{t}</li>)}</ul>}<Where w={c.where} engine={engine}/></div>)
   :<small>No other people has a recorded history yet.</small>}
  {view.answered.length>0&&<><h4>Answered</h4>{view.answered.map(a=><small key={a.team} className="hw-hl-line">{a.name} ({a.kindLabel}): {a.label}</small>)}</>}
 </>;
}
