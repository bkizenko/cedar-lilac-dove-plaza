import {useEffect,useState} from 'react';
import {plural} from '../../game/plural';
import {Castle,UserPlus,Users} from 'lucide-react';
import type {Engine} from '../../game/engine';
import {settlementsView,settlementsBadge,spanLabel,partyOffers,type SettlementsView,type HallRow,type PartyOffer,type Where} from '../../game/settlements/view';
import {answerParty,type PartyChoice} from '../../game/settlements/volunteers';
import {civsView,civsBadge,type CivsView} from '../../game/civs/view';
import {answerSettlementOption} from '../../game/settlements/incentives';
import {setHallSpeciality,type SpecialityId} from '../../game/settlements/speciality';
import {answerArrival} from '../../game/civs/behaviour';
import {FoundingCard} from './FoundingCard';
import {DockSlot,useDockClose} from '../hearth/HandleDock';
import './settlements.css';

type Pt={x:number;z:number};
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
 useEffect(()=>{const id=globalThis.setInterval(()=>setTick(n=>n+1),1000);return()=>globalThis.clearInterval(id);},[]);
 void tick;
 if(!engine?.game)return null;
 const sb=settlementsBadge(engine.game),cb=civsBadge(engine.game);
 const refresh=()=>{setTick(n=>n+1);engine.pushHud();};
 return <>
  {sb&&<DockSlot id="halls" order={3} label="Halls" icon={<Castle size={24}/>} badge={sb.pending+sb.alarms} ariaLabel="Show halls" title="Halls, volunteers, roads and claims"><div className="hw-hl"><HallsPanel engine={engine} refresh={refresh}/></div></DockSlot>}
  {cb&&<DockSlot id="peoples" order={4} label="Peoples" icon={<Users size={24}/>} badge={cb.pending+cb.rumours} ariaLabel="Show peoples" title="Peoples, rumours and newcomers"><div className="hw-hl"><PeoplesPanel engine={engine} refresh={refresh}/></div></DockSlot>}
 </>;
}
function HallsPanel({engine,refresh}:{engine:Engine;refresh:()=>void}){
 const view=readS(engine),[msg,setMsg]=useState(''),[found,setFound]=useState(false),[sel,setSel]=useState<number|null>(null);
 if(!view)return null;
 const g=engine.game;
 const answer=(id:string)=>{const r=answerSettlementOption(g,id);setMsg(r?r.reason:'That answer is no longer open');refresh();};
 return <>
  {msg&&<small role="status" className="hw-hl-msg">{msg}</small>}
  {view.parties.length>0&&<h4>Asking your leave</h4>}
  {view.parties.map(p=><PartyCard key={p.id} p={p} engine={engine} answer={answer}/>)}
  {view.decisions.map(d=>{const h=view.halls.find(x=>x.hall===d.hall);return <div key={d.hall} className="hw-hl-card is-alarm"><b>{h?.name} is {h?.stageLabel.toLowerCase()}</b><small>{h?.stageLine}{d.expiresIn!==null?` Decide within ${spanLabel(d.expiresIn)}.`:''}</small>
   <div className="hw-hl-actions">{d.options.map(o=><button key={o.id} type="button" onClick={()=>answer(o.id)}>{o.label}</button>)}</div></div>;})}
  <h4>Your halls</h4>
  {view.halls.length?view.halls.map(h=><HallCard key={h.hall} h={h} engine={engine} open={sel===h.hall} onToggle={()=>setSel(sel===h.hall?null:h.hall)} refresh={refresh}/>):<small>You have no finished hall yet.</small>}
  {found?<FoundingCard engine={engine} onDone={()=>{setFound(false);refresh();}}/>:<button type="button" className="hw-hl-primary" onClick={()=>setFound(true)}>Found a hearth</button>}
  {(view.gaps.length>0||view.gapWarnings.length>0)&&<h4>Roads</h4>}
  {view.gapWarnings.map(t=><p key={t} className="hw-hl-line hw-hl-warn">{t}</p>)}
  {view.gaps.map(x=><div key={x.key} className={'hw-hl-card'+(x.open?' is-alarm':'')}><b>{x.open?'Gap in the road':'Gap closed'} · {x.rival}</b><small>{x.text}</small><Where w={x.where} engine={engine}/></div>)}
  {view.claims.length>0&&<h4>Frontier claims</h4>}
  {view.claims.map(c=><div key={c.site} className={'hw-hl-card s-'+c.standing}><b>{c.place} <span className={'hw-hl-pill c-'+c.standing}>{c.standingLabel}</span></b>
   <small>Against the {c.rival}: strength {c.strength}%{c.first?', claimed first':''}.</small><small>{c.text}</small><Where w={c.where} engine={engine}/></div>)}
 </>;
}
function PartyCard({p,engine,answer}:{p:PartyOffer;engine:Engine;answer:(id:string)=>void}){
 return <div className="hw-hl-card is-ask"><b>{p.motiveLabel} · {p.hallName}</b><small>{p.reason}</small>
  <small>{p.people} people{p.leader?`, led by ${p.leader}`:''}. They wait {spanLabel(p.expiresIn)}; silence is a refusal.</small>
  {p.site&&<Where w={p.site} engine={engine}/>}
  <div className="hw-hl-actions">{p.options.map(o=><button key={o.id} type="button" disabled={o.disabled} title={o.reason} onClick={()=>answer(o.id)}>{o.label}</button>)}</div></div>;
}
function HallCard({h,engine,open,onToggle,refresh}:{h:HallRow;engine:Engine;open:boolean;onToggle:()=>void;refresh:()=>void}){
 const [msg,setMsg]=useState('');
 return <div className={'hw-hl-card'+(h.stage&&h.stage!=='loyal'?' is-alarm':'')}>
  <button type="button" className="hw-hl-head" aria-expanded={open} onClick={onToggle}><b>{h.name}</b><small>{h.charterLabel} · {h.residents} of {h.capacity} housed{h.stageLabel?` · ${h.stageLabel}`:''}</small></button>
  {h.allegiance!==null&&<div className={'hw-hl-bar b-'+h.band} role="meter" aria-label="Allegiance" aria-valuemin={0} aria-valuemax={100} aria-valuenow={h.allegiance}><i style={{width:`${h.allegiance}%`}}/><span>Allegiance {h.allegiance}</span></div>}
  {h.crowded&&<small className="hw-hl-warn">{h.crowdedLine}</small>}
  {open&&<div className="hw-hl-detail">
   <small>{h.charterLine}</small>{h.resolution&&<small>{h.resolution}</small>}
   {h.stageLine&&<small>{h.stageLine}</small>}
   {h.terms.length>0&&<ul className="hw-hl-terms">{h.terms.map(t=><li key={t.id} className={t.kind}><b>{t.text}</b><small>{t.lever}</small></li>)}</ul>}
   {h.levy&&<small>{h.levy}</small>}
   <small>Housing ceiling {h.ceiling}. {h.room>0?`Room for ${h.room} more.`:'No room.'}</small>
   {h.speciality&&<label className="hw-hl-row">Speciality <select aria-label={`Speciality of ${h.name}`} value={h.speciality.id??''} onChange={e=>{const r=setHallSpeciality(engine.game,h.hall,(e.target.value||null) as SpecialityId|null);setMsg(r.reason);refresh();}}>
    <option value="">None: a general hall</option>{h.speciality.options.map(o=><option key={o.id} value={o.id}>{o.label}</option>)}</select></label>}
   {h.specialityLine&&<small>{h.specialityLine}</small>}{msg&&<small role="status">{msg}</small>}
   <Where w={h.where} engine={engine}/>
  </div>}
 </div>;
}
function PeoplesPanel({engine,refresh}:{engine:Engine;refresh:()=>void}){
 const view=readC(engine),[msg,setMsg]=useState('');
 if(!view)return null;
 const answer=(team:number,id:string)=>{const r=answerArrival(engine.game,team,id);setMsg(r.reason);refresh();};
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

/** BT3-9 / UI3 (BT5-1): a waiting volunteer party is a decision with a clock; two expired unseen (+8 unrest each) when it only lived in the
 * Halls card. It used to float over the play field and kept covering the Build tray, the dock handles and the speed bar. It is now one
 * more handle in the handle dock (a small chip with the head count and the countdown, in a slot that already exists in the layout), and
 * the card opens in the dock's panel slot on click and closes on any answer. A founding with no suggested site (or one the ground
 * refuses) lets the player found at the centre of the view instead. Must render inside <HandleDock>. */
export function PartyOfferBanner({engine}:{engine:Engine|null}){
 const [tick,setTick]=useState(0),[msg,setMsg]=useState(''),[pick,setPick]=useState<{id:number;choice:PartyChoice}|null>(null);
 const closeDock=useDockClose();
 useEffect(()=>{const id=globalThis.setInterval(()=>setTick(n=>n+1),1000);return()=>globalThis.clearInterval(id);},[]);
 void tick;
 const g=engine?.game;if(!engine||!g)return null;
 let offers:PartyOffer[]=[];try{offers=partyOffers(g);}catch{offers=[];}
 const p=offers[0];if(!p)return null;
 const fp=!!engine.firstPerson?.active,done=()=>{engine.pushHud();setTick(n=>n+1);};
 const answer=(choice:PartyChoice)=>{
  const r=answerParty(g,p.id,choice);setMsg(r.reason);
  if(!r.ok&&choice.startsWith('found-')&&/pick a site|open ground|Can't build|cannot|too close|claim/i.test(r.reason))setPick({id:p.id,choice});else{setPick(null);if(r.ok)closeDock?.('party');}
  done();
 };
 const foundAtView=()=>{if(!pick)return;const l=engine.view?.look;if(!l)return;const r=answerParty(g,pick.id,pick.choice,{x:l.x,z:l.z});setMsg(r.reason);if(r.ok){setPick(null);closeDock?.('party');}done();};
 const urgent=p.expiresIn<=60;
 return <DockSlot id="party" order={-1} label={`Party ${spanLabel(p.expiresIn)}`} icon={<UserPlus size={24}/>} badge={offers.length} ariaLabel={`A party asks your leave, ${spanLabel(p.expiresIn)} left. Open`} title={`${plural(p.people,'person','people')} ask${p.people===1?'s':''} your leave. Silence is a refusal.`}>
  <section className={'hw-party-banner'+(urgent?' is-urgent':'')} aria-label="A party asks your leave">
   <header><b>{p.motiveLabel} · {p.hallName}: {p.people} people ask your leave</b><span className="hw-party-clock" aria-label={`Answer within ${p.expiresIn} seconds`}>{spanLabel(p.expiresIn)}</span></header>
   <details className="hw-party-why"><summary>Why they ask</summary><small>{p.reason}</small><small>Silence is a refusal.{offers.length>1?` ${offers.length-1} more waiting in Halls.`:''}</small></details>
   {pick&&pick.id===p.id?<div className="hw-hl-actions"><small>Move the view to open ground for the new hall, then:</small>
    <button type="button" disabled={fp} onClick={foundAtView}>Found at the view centre</button><button type="button" onClick={()=>setPick(null)}>Back</button></div>
   :<div className="hw-hl-actions">{p.options.map(o=><button key={o.id} type="button" disabled={o.disabled} title={o.reason} onClick={()=>answer(o.choice)}>{o.label}</button>)}
    {p.site&&!fp&&<button type="button" onClick={()=>{engine.focusMinimap(p.site!.x,p.site!.z);engine.pushHud();}}>Look at the site</button>}
    <button type="button" onClick={()=>closeDock?.('party')} title="Fold this back into the Party handle; the clock keeps running">Later</button></div>}
   {msg&&<small role="status">{msg}</small>}
  </section>
 </DockSlot>;
}
