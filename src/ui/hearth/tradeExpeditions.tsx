import {useState} from 'react';
import {RoadStops} from './roadsCard';
import {WindReadout} from '../WindReadout';
import {modeWords} from '../../game/wind';
import type {Engine} from '@/game/engine';
import type {Game} from '@/game/sim';
import type {ResKind} from '@/game/types';
import {knownSettlement} from '@/game/barter';
import {tradeCapacityLeft,tradeCapacityMax,tradeCapacityRefillSeconds} from '@/game/tradeFleet';
import {isRivalTeam} from '@/game/factions';
import {acceptTradeOffer,declineTradeOffer,dispatchTradeExpedition,planExpedition,marketPrices,openTradeOffers,reputationLabel,tradeOfferIssue,tradeParties,tradePartyStatus,tradeReputation} from '@/game/tradeParties';
const GOODS:ResKind[]=['food','wood','stone','copper','iron'];
/** Whether there is anything to do with trade expeditions yet, and the counts the Journeys tab shows. */
export function expeditionsSummary(g:Game):{available:boolean;out:number;offers:number}{
 const known=g.state.tribes.some(t=>isRivalTeam(t.id)&&t.alive&&knownSettlement(g,t.id)),out=tradeParties(g).filter(p=>p.kind==='expedition').length,offers=openTradeOffers(g).length;
 return {available:known||out>0||offers>0,out,offers};
}
/** Expeditions tab of the Journeys panel (map dock): dispatch a land party or ship to a known village, answer trade offers and watch each party's status. */
export function ExpeditionsPanel({engine}:{engine:Engine}){
 const g=engine.game,[team,setTeam]=useState(0),[mode,setMode]=useState<'land'|'sea'>('land'),[give,setGive]=useState<ResKind>('wood'),[amount,setAmount]=useState(10),[msg,setMsg]=useState('');
 const known=g.state.tribes.filter(t=>isRivalTeam(t.id)&&t.alive&&knownSettlement(g,t.id)),mine=tradeParties(g).filter(p=>p.kind==='expedition');
 const offers=openTradeOffers(g);
 if(!known.length&&!mine.length&&!offers.length)return <div className="hw-jr-form" role="tabpanel" aria-label="Expeditions"><p className="hw-jr-dim">No village is known yet. Send explorers out, or meet a visiting trader, and trade expeditions open here.</p><RoadStops engine={engine}/></div>;
 const target=known.find(t=>t.id===team)?.id??known[0]?.id??0,plan=target?planExpedition(g,target,mode,give,Math.max(1,amount)):null,issue=plan?plan.issue:'No known village',seaPlan=mode==='sea'?plan:target?planExpedition(g,target,'sea',give,1):null,seaOk=!!seaPlan&&!!seaPlan.route;
 const prices=target?marketPrices(g,target):null;
 return <div className="hw-jr-form" role="tabpanel" aria-label="Expeditions">
  {offers.map(p=>{const o=p.offer!,why=tradeOfferIssue(g,p.id);return <div key={p.id} className="hw-jr-item">
   <p>{g.tribe(p.team).name} traders offer {o.sellAmt} {o.sell} for {o.buyAmt} {o.buy}.</p>
   <div className="hw-jr-row"><button type="button" className="hw-ctl-s" disabled={!!why} title={why||'Your goods ride home with their party'} onClick={()=>{setMsg(acceptTradeOffer(g,p.id).reason);engine.pushHud();}}>Accept</button>
   <button type="button" className="hw-ctl-s" onClick={()=>{declineTradeOffer(g,p.id);engine.pushHud();}}>Decline</button></div>
  </div>;})}
  {known.length>0&&<>
   <div className="hw-jr-fields hw-jr-trade">
    <label>Destination<select value={target} onChange={e=>setTeam(+e.target.value)}>{known.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
    <label>Travel<select value={mode} onChange={e=>setMode(e.target.value as 'land'|'sea')}><option value="land">Land</option>{(seaOk||mode==='sea')&&<option value="sea">Ship</option>}</select></label>
    <label>Goods<select value={give} onChange={e=>setGive(e.target.value as ResKind)}>{GOODS.map(k=><option key={k} value={k}>{k}</option>)}</select></label>
    <label>Amount<input type="number" min={1} max={Math.max(1,plan?.cargoLimit||60)} value={amount||''} onChange={e=>setAmount(Math.max(0,Math.floor(+e.target.value)))}/></label>
   </div>
   {plan&&<div className="hw-jr-summary"><b>Crew · {plan.crew}</b><span>Cargo {amount}/{plan.cargoLimit}</span></div>}
   <button type="button" className="hw-ctl-s hw-jr-send" disabled={!!issue||amount<1} title={issue||'Goods leave stores now. The party returns with payment.'} onClick={()=>{const r=dispatchTradeExpedition(g,target,mode,give,amount);setMsg(r.reason);engine.pushHud();}}>Send {amount||''} {give}</button>
   {issue&&<p role="status" className="hw-jr-warn">{issue}</p>}
   {msg&&<p role="status">{msg}</p>}
  </>}
  {mode==='sea'&&plan?.sailing&&<p className="hw-jr-row hw-jr-dim"><WindReadout engine={engine} compact/> {plan.sailing.wind} · mostly {modeWords[plan.sailing.mode]} · pace ×{plan.sailing.factor.toFixed(2)}{plan.route?` · about ${Math.ceil(plan.route.slice(1).reduce((a,p,i)=>a+Math.hypot(p.x-plan.route![i].x,p.z-plan.route![i].z),0)/plan.speed)}s each way`:''}</p>}
  {plan&&<p className="hw-jr-dim">{mode==='sea'?`${plan.shipName||'Ship'}${plan.slots!==undefined?` · ${plan.slotsFree}/${plan.slots} berths free`:''}`:'Pack goats and carts increase capacity.'}</p>}
  {target>0&&<p className="hw-jr-dim">Trade capacity at {g.tribe(target).name}: {Math.floor(tradeCapacityLeft(g,target))}/{tradeCapacityMax(g,target)}{tradeCapacityLeft(g,target)<tradeCapacityMax(g,target)?` · full again in ~${Math.ceil(tradeCapacityRefillSeconds(g,target)/60)} min`:''}</p>}
  {target>0&&!seaOk&&seaPlan?.issue?.startsWith('No water')&&<p className="hw-jr-dim">No water route there: no ship can go.</p>}
  {prices&&<details><summary>Prices · {reputationLabel(tradeReputation(g,target))}</summary>
    <dl className="hw-jr-prices">{GOODS.map(k=><div key={k}><dt>{k}</dt><dd>{prices[k]}</dd></div>)}</dl>
  </details>}
  {!known.length&&msg&&<p role="status">{msg}</p>}
  {mine.map(p=><p key={p.id}>{tradePartyStatus(g,p)}</p>)}
  <RoadStops engine={engine}/>
 </div>;
}
