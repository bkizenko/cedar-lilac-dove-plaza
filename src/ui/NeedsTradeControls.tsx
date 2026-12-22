import {useState} from 'react';
import type {Engine} from '../game/engine';
import {tradeGoodTip} from './flintGoods';
import {PLAYER_TRADE_NAMES,type PlayerTradeCommand,type PlayerTradeModel} from '../game/playerTrade';
import {useOwnerReadModels} from './useOwnerReadModels';
import {useLifecycleAction} from './useLifecycleAction';
import {offerAge} from './tradeOfferAge';

type GoodKind=PlayerTradeModel['goods'][number]['kind'];
const button='min-h-9 rounded border border-bronze/40 px-2 py-1 text-xs disabled:opacity-50';
const field='min-h-9 max-w-full rounded border border-bronze/40 bg-ink p-1 text-parchment';

/** Terms and stores come only from the owner read model; the engine validates orders. */
export function NeedsTradeSheet({model,inboxOnly,busy,run}:{model:PlayerTradeModel;inboxOnly:boolean;busy:boolean;run:(command:PlayerTradeCommand)=>void}){
 const [give,setGive]=useState<GoodKind>('food'),[get,setGet]=useState<GoodKind>('wood'),[amount,setAmount]=useState('20');
 const offered=model.goods.find(g=>g.kind===give),received=model.goods.find(g=>g.kind===get),quantity=Number(amount);
 const maxAmount=offered?Math.max(0,Math.floor(Math.min(offered.held-(offered.promised??0),offered.maxOffer))):0;
 const rate=offered?.offerWorth&&received?.askWorth?offered.offerWorth/received.askWorth:0;
 const minimum=Math.max(offered?.lot??1,rate?Math.ceil(((received?.lot??1)-1e-9)/rate):1);
 const quote=(n:number)=>Math.min(received?.maxOffer??0,Math.floor(n*rate+1e-9));
 const receive=quote(quantity);
 const best=rate&&receive?Math.max(minimum,Math.ceil((receive-1e-9)/rate)):quantity;
 const invalid=!offered||!received||give===get||!Number.isSafeInteger(quantity)||quantity<minimum||quantity>maxAmount;
 const offers=inboxOnly?model.offers.filter(o=>o.to===0&&o.canAnswer):model.offers;
 if(inboxOnly&&!offers.length)return null;
 return <section className="space-y-2 text-xs" aria-label={inboxOnly?'Incoming trade offers':'Trade offers'}>
  {!inboxOnly&&model.partnerKnown&&model.team!==null&&<>
   <div className="flex flex-wrap items-end gap-2">
    <label className="flex min-w-0 flex-col gap-1">Offer<select aria-label="Goods to offer" className={field} disabled={busy} value={give} onChange={e=>{
     const kind=e.target.value as GoodKind,item=model.goods.find(g=>g.kind===kind);
     if(kind===get)setGet(give);
     setGive(kind);
     if(item)setAmount(String(Math.min(Math.max(item.lot??1,quantity||1),item.maxOffer,Math.max(1,Math.floor(item.held-(item.promised??0))))));
    }}>{model.goods.map(g=><option key={g.kind} value={g.kind} title={tradeGoodTip(g.kind)??undefined}>{PLAYER_TRADE_NAMES[g.kind]}</option>)}</select></label>
    <label className="flex min-w-0 flex-col gap-1">Quantity<input aria-label="Quantity to offer" className={`${field} w-20`} type="number" min={minimum} max={Math.max(minimum,maxAmount)} step={1} disabled={busy} value={amount} onChange={e=>setAmount(e.target.value)}/></label>
    <label className="flex min-w-0 flex-col gap-1">Receive<select aria-label="Goods to receive" className={field} disabled={busy} value={get} onChange={e=>setGet(e.target.value as GoodKind)}>{model.goods.map(g=><option key={g.kind} value={g.kind} disabled={g.kind===give}>{PLAYER_TRADE_NAMES[g.kind]}</option>)}</select></label>
   </div>
   <div className="flex flex-wrap items-center gap-2" aria-live="polite">
    {rate>0&&!invalid&&<strong className="text-base">{quantity} {PLAYER_TRADE_NAMES[give]} → {receive} {PLAYER_TRADE_NAMES[get]}</strong>}
    {invalid&&<span role="status">{maxAmount<minimum?'Need at least '+minimum+' '+PLAYER_TRADE_NAMES[give]:'Choose a whole amount from '+minimum+' to '+maxAmount}</span>}
    {!invalid&&best<quantity&&<button type="button" className={button} disabled={busy} onClick={()=>setAmount(String(best))}>Offer {best} for the same return</button>}
    {maxAmount>=minimum&&<button type="button" className={button} disabled={busy} onClick={()=>setAmount(String(maxAmount))}>Max</button>}
   </div>
   <p className="text-parchment-dim">{Math.floor(offered?.held??0)} {PLAYER_TRADE_NAMES[give]} held{offered?.promised?` · ${offered.promised} promised`:null} · maximum offer {maxAmount}</p>
   <button type="button" className={button} disabled={busy||invalid} title={busy?'Working on the last order':invalid?'Pick two different goods and a whole quantity you can offer':undefined} onClick={()=>{if(!invalid&&model.team!==null)run({kind:'propose-needs-trade',team:model.team,give,get,amount:quantity});}}>Send offer</button>
  </>}
  {offers.map(offer=>{
   const incoming=offer.to===0,pay=incoming?offer.get:offer.give,take=incoming?offer.give:offer.get;
   return <div key={offer.id} className="space-y-1 border-t border-bronze/20 pt-2">
    <p>{offer.partnerName} · {offer.status}</p>
    {(()=>{const age=offerAge(offer);return age&&<p className={age.tone==='gone'?'text-parchment-dim italic':age.tone==='soon'?'font-semibold':'text-parchment-dim'}>{age.tone==='gone'?'✕ ':age.tone==='soon'?'⏳ ':'· '}{age.text}</p>;})()}
    <p>Give {pay.amount} {PLAYER_TRADE_NAMES[pay.kind].toLowerCase()} · Receive {take.amount} {PLAYER_TRADE_NAMES[take.kind].toLowerCase()}{offer.ownCarriers!==null?` · ${offer.ownCarriers} carriers`:''}</p>
    {incoming&&offer.canAnswer&&<>
     <div className="flex flex-wrap gap-2"><button type="button" className={button} disabled={busy||!!offer.answerIssue} title={offer.answerIssue||'Agree to these goods and quantities'} onClick={()=>run({kind:'answer-needs-trade',offerId:offer.id,accept:true})}>Accept</button><button type="button" className={button} disabled={busy} onClick={()=>run({kind:'answer-needs-trade',offerId:offer.id,accept:false})}>Decline</button></div>
     {offer.answerIssue&&<p className="text-parchment-dim">{offer.answerIssue}</p>}
    </>}
   </div>;
  })}
  {!inboxOnly&&!offers.length&&<p className="text-parchment-dim">No trade journeys or incoming offers.</p>}
  {!inboxOnly&&<details><summary className="cursor-pointer py-2">Coinage, regional goods &amp; containers</summary>
  {!inboxOnly&&<div className="flex flex-wrap items-center gap-2 border-t border-bronze/20 pt-2" aria-label="Coinage">
   <span className="text-parchment-dim">{Math.floor(model.goods.find(g=>g.kind==='coins')?.held||0)} coins in stores</span>
   <button type="button" className={button} disabled={busy} title="Strike 1 copper into 6 coins at a market or town hall" onClick={()=>run({kind:'mint-coins',copper:1})}>Strike coins from 1 copper</button>
   <button type="button" className={button} disabled={busy||(model.goods.find(g=>g.kind==='coins')?.held||0)<6} title="Melt 6 coins back into 1 copper" onClick={()=>run({kind:'melt-coins',coins:6})}>Melt 6 coins</button>
   {(model.goods.find(g=>g.kind==='silver')?.held||0)>=1&&<button type="button" className={button} disabled={busy} title="Strike 1 silver ingot into 28 coins at a market or town hall (Classical Age)" onClick={()=>run({kind:'strike-silver',silver:1})}>Strike coins from 1 silver</button>}
  </div>}
  {!inboxOnly&&<div className="flex flex-wrap items-center gap-2 border-t border-bronze/20 pt-2" aria-label="Regional goods">
   {(['oliveOil','wine'] as const).map(k=>{
    const press=model.presses?.find(p=>p.kind===k),held=Math.floor(model.goods.find(g=>g.kind===k)?.held||0);
    const recipe=press?`6 ${press.fruit===null?'food':'fruit'} + ${press.vessel} → ${press.yield} jars`:'Press a batch';
    return <div key={k} className="w-full space-y-1">
     <div className="flex flex-wrap items-center gap-1">
      <strong className="mr-auto">{PLAYER_TRADE_NAMES[k]} · {held} held</strong>
      {press?.importOnly&&model.partnerKnown
       ?<button type="button" className={button} disabled={busy||get===k} onClick={()=>{if(give===k)setGive('wood');setGet(k);}}>{get===k?'Requested above':'Ask for jars'}</button>
       :<button type="button" className={button} disabled={busy||!!press?.issue} title={press?.issue??recipe} onClick={()=>run({kind:'press-regional',good:k,batches:1})}>Press</button>}
      <button type="button" className={button} disabled={busy||held<1} title="Share one jar at table as food" onClick={()=>run({kind:'consume-regional',good:k,jars:1})}>Use a jar</button>
     </div>
     <p className="text-parchment-dim">{press?.issue??recipe}{press&&press.fruit!==null&&!press.importOnly?` · ${press.fruit} fruit stored`:''}</p>
    </div>;
   })}
  </div>}
  {!inboxOnly&&<div className="flex flex-wrap items-center gap-2 border-t border-bronze/20 pt-2" aria-label="Clay containers">
   <button type="button" className={button} disabled={busy} title="Make an amphora from 2 fired pottery vessels: stores and transports wine and olive oil" onClick={()=>run({kind:'craft-container',container:'amphora',count:1})}>Make amphora</button>
   <button type="button" className={button} disabled={busy} title="Make a grain storage jar from 1 fired pottery vessel" onClick={()=>run({kind:'craft-container',container:'storageJar',count:1})}>Make storage jar</button>
  </div>}
  </details>}
 </section>;
}

export function NeedsTradeControls({engine,team,inboxOnly=false}:{engine:Engine;team?:number;inboxOnly?:boolean}){
 const query={kind:'needs-trade' as const,...(team===undefined?{}:{team})},read=useOwnerReadModels(engine,[query])(query),action=useLifecycleAction(engine),epoch=engine.dispatchEpoch;
 const [feedback,setFeedback]=useState<{epoch:number;team:number|undefined;text:string}|null>(null);
 const run=(command:PlayerTradeCommand)=>{
  if(action.busy||engine.disposed||engine.dispatchEpoch!==epoch)return;
  void action.run(()=>engine.dispatch(command),reply=>{
   if(reply.epoch!==epoch||engine.dispatchEpoch!==epoch)return;
   setFeedback({epoch,team,text:reply.reason});engine.pushHud();
  });
 };
 const message=feedback&&feedback.epoch===epoch&&feedback.team===team?feedback.text:'';
 if(inboxOnly&&!read.model?.offers.some(o=>o.to===0&&o.canAnswer)&&!message&&!action.error)return null;
 return <>
  {read.model?<NeedsTradeSheet key={`${epoch}:${team??'all'}`} model={read.model} inboxOnly={inboxOnly} busy={action.busy} run={run}/>:<p className="text-xs text-parchment-dim">{read.issue}</p>}
  {(message||action.error)&&<p role="status" className="text-xs text-parchment-dim">{action.error||message}</p>}
 </>;
}
