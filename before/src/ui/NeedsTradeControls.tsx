import {useEffect,useState} from 'react';
import {ArrowLeftRight,ChevronLeft,ChevronRight,Minus,Plus,Scale,Package,ShoppingBasket,Amphora,Shirt,Pickaxe,Anvil,Gem,Flame,Scroll,Waypoints,Wine,Leaf,Layers,StretchHorizontal,Factory,Lightbulb,Axe,Fish,Coins, type LucideIcon} from 'lucide-react';
import type {Engine} from '../game/engine';
import {tradeGoodTip} from './flintGoods';
import {PLAYER_TRADE_NAMES as names,type PlayerTradeCommand,type PlayerTradeModel,type PlayerTradeOfferView} from '../game/playerTrade';
import {useOwnerReadModels} from './useOwnerReadModels';
import {useLifecycleAction} from './useLifecycleAction';
import {offerAge} from './tradeOfferAge';
import {choices,firstDraft,limit,tradeGoods,type Good,type Kind,type Draft} from './tradeChoices';
import {Carved} from './hearth/carved';
import './hearth/barter.css';

type Run=(command:PlayerTradeCommand)=>void;
type SheetProps={model:PlayerTradeModel;inboxOnly:boolean;busy:boolean;run:Run};
const icons:Partial<Record<Kind,LucideIcon>>={
 basket:ShoppingBasket,pottery:Amphora,wine:Wine,oliveOil:Leaf,cordage:Waypoints,heavyRope:Waypoints,
 cloth:Layers,woolCloth:Layers,blueCloth:Layers,purpleCloth:Layers,skinClothes:Shirt,hideCoat:Shirt,woolCoat:Shirt,
 leather:Scroll,tinOre:Pickaxe,bronze:Anvil,lead:Anvil,tin:Anvil,gold:Gem,silver:Gem,flint:Gem,
 coal:Flame,coke:Flame,pitch:Flame,sailcloth:StretchHorizontal,dynamo:Factory,arcLamp:Lightbulb,coins:Coins
};
function Picture({kind,large=false}:{kind:Kind;large?:boolean}){
 const size=large?58:34;
 if(kind==='food'||kind==='wood'||kind==='stone'||kind==='copper'||kind==='iron')return <Carved name={kind} size={size}/>;
 const Icon=icons[kind]??(kind.endsWith('Axe')?Axe:kind.endsWith('Pick')?Pickaxe:kind==='fishingNet'?Fish:Package);
 return <Icon size={size} strokeWidth={1.7} aria-hidden/>;
}

function Pager({label,index,total,move}:{label:string;index:number;total:number;move:(i:number)=>void}){
 if(total<2)return null;
 return <div className="bt-pager">
  <button type="button" aria-label={'Previous '+label} onClick={()=>move((index+total-1)%total)}><ChevronLeft/></button>
  <span>{index+1} / {total}</span>
  <button type="button" aria-label={'Next '+label} onClick={()=>move((index+1)%total)}><ChevronRight/></button>
 </div>;
}
function Goods({goods,ours,selected,amount,onPick,less,more,busy}:{
 goods:Good[];ours:boolean;selected:Good;amount:number;onPick:(item:Good)=>void;
 less?:()=>void;more?:()=>void;busy:boolean;
}){
 const rows=tradeGoods(goods,ours),count=6;
 const [page,setPage]=useState(()=>Math.max(0,Math.floor(rows.indexOf(selected)/count)));
 const pages=Math.ceil(rows.length/count),at=Math.min(page,pages-1);
 const title=ours?'You give':'They give';
 return <div className="bt-side" role="group" aria-label={title}>
  <div className="bt-head"><h3>{title}</h3><Pager label={ours?'your goods':'their goods'} index={at} total={pages} move={setPage}/></div>
  <div className="bt-grid">{rows.slice(at*count,(at+1)*count).map(g=>{
   const label=names[g.kind],n=ours?Math.floor(g.held):g.seen===undefined?undefined:Math.floor(g.seen);
   const stock=ours?n+' held':n===undefined?'Unknown':n+' seen';
   const hint=g.report==='short'?'Short':g.report==='plenty'?'Plenty':'';
   const info=ours&&g.promised?limit(g)+' free':ours&&g.report==='short'?'Wanted':!ours&&hint?hint:stock;
   return <button type="button" key={g.kind} aria-pressed={selected.kind===g.kind} disabled={busy}
    title={[tradeGoodTip(g.kind),label,stock,ours?'maximum offer '+limit(g):'',ours&&g.promised?g.promised+' promised':'',hint?'Last report · '+hint:''].filter(Boolean).join(' · ')}
    aria-label={title+' '+label+', '+stock+(hint?', they reported '+hint:'')}
    onClick={()=>onPick(g)}>
    <Picture kind={g.kind}/><b>{label}</b>
    <small data-highlight={info!==stock}>{info!==stock&&n!==undefined?String(n)+' · ':''}{info}</small>
   </button>;
  })}</div>
  <div className="bt-step">
   <button type="button" disabled={busy||!less} aria-label={ours?'Decrease your offer':'Ask for less'} onClick={less}><Minus/></button>
   <strong>{amount} {names[selected.kind]}</strong>
   <button type="button" disabled={busy||!more} aria-label={ours?'Increase your offer':'Ask for more'} onClick={more}><Plus/></button>
  </div>
 </div>;
}

function OfferBuilder({model,busy,run,counter}:{model:PlayerTradeModel;busy:boolean;run:Run;counter?:PlayerTradeOfferView}){
 const [draft,setDraft]=useState<Draft|null>(()=>{
  if(counter){
   const get=model.goods.find(g=>g.kind===counter.give.kind&&g.kind!=='coins');
   if(get)for(const give of tradeGoods(model.goods,true)){
    if(give===get)continue;
    const lots=choices(give,get).lots;
    const lot=lots.find(l=>l.take>=counter.give.amount)??lots.at(-1);
    if(lot)return {give:give.kind,get:get.kind,amount:lot.amount};
   }
  }
  return firstDraft(model.goods);
 });
 if(!model.partnerKnown||model.team===null)return <div role="status">Find their town hall before offering goods.</div>;
 const {give,get,amount}=draft??{give:undefined,get:undefined,amount:0};
 const left=model.goods.find(g=>g.kind===give),right=model.goods.find(g=>g.kind===get);
 if(!draft||!left||!right)return <div role="status">No exchange available.</div>;
 const quote=choices(left,right),take=quote.receive(amount);
 const smaller=quote.lots.filter(l=>l.take<take).at(-1),larger=quote.lots.find(l=>l.take>take);
 const best=quote.lots.find(l=>l.take===take);
 const change=(amount:number)=>setDraft({...draft,amount});
 const pick=(ours:boolean,item:Good)=>{
  const a=ours?item:item===left?right:left,b=ours?(item===right?left:right):item;
  const q=choices(a,b);
  setDraft({give:a.kind,get:b.kind,amount:q.lots[0]?.amount??q.min});
 };
 const last=model.offers.find(o=>o.from===0);
 const pending=model.offers.find(o=>o.from===0&&!['declined','failed','complete'].includes(o.phase));
 const missing=amount-quote.max;
 const tooMuch=amount>left.maxOffer||amount>36;
 const unsure=right.seen!==undefined&&take>right.seen;
 const issue=pending?.status??(tooMuch?'Choose a smaller load':missing>0?'Need '+missing+' more '+left.label.toLowerCase():
  amount<quote.min||!take?'They want a little more':best&&best.amount<amount?'You can give less':null);
 const verdict=issue??(unsure?'They may have too little':right.report==='short'?'They are short of this':left.report==='plenty'?'They have plenty':'Fair');
 const reason=amount<quote.min?'Give at least '+quote.min+' '+left.label.toLowerCase()+'.':tooMuch?'Choose another good.':missing>0?'Pick something you have in store.':pending?'Wait for this exchange to finish.':
  best&&best.amount<amount?'The same return costs '+best.amount+'.':unsure?'Last seen with '+Math.floor(right.seen!)+' '+right.label.toLowerCase()+'.':
  right.report==='short'||left.report==='plenty'?'Based on the last report.':'Their answer depends on what they need.';
 return <div className="bt-layout">
  <Goods goods={model.goods} ours selected={left} amount={amount} onPick={g=>pick(true,g)} busy={busy}
   less={amount>1?()=>change(amount-1):undefined} more={amount<quote.max?()=>change(amount+1):undefined}/>
  <div className="bt-middle">
   <Scale size={38} aria-hidden/>
   <div aria-live="polite"><strong>{verdict}</strong><small>{reason}</small></div>
   {best&&best.amount<amount&&<button type="button" disabled={busy} onClick={()=>change(best.amount)}>Give {best.amount} instead</button>}
   <button type="button" className="bt-primary" disabled={busy||!!issue}
    onClick={()=>{if(!issue&&model.team!==null)run({kind:'propose-needs-trade',team:model.team,...draft,expectedReturn:take,...(counter?{counterTo:counter.id}:{})});}}>Offer</button>
   {last?.remedy&&!pending&&<small>{last.remedy}</small>}
  </div>
  <Goods goods={model.goods} ours={false} selected={right} amount={take} onPick={g=>pick(false,g)} busy={busy}
   less={smaller?()=>change(smaller.amount):undefined} more={larger?()=>change(larger.amount):undefined}/>
 </div>;
}

function Invitation({offer,busy,run,suggest}:{offer:PlayerTradeOfferView;busy:boolean;run:Run;suggest? :()=>void}){
 const answer=(accept:boolean)=>run({kind:'answer-needs-trade',offerId:offer.id,accept});
 return <div className="bt-invite">
  <h3>{offer.partnerName} wants to trade</h3>
  <small>{offerAge(offer)?.text}</small>
  <div className="bt-pair">
   <div>You give<Picture kind={offer.get.kind} large/><strong>{offer.get.amount} {names[offer.get.kind]}</strong></div>
   <ArrowLeftRight size={32} aria-hidden/>
   <div>They give<Picture kind={offer.give.kind} large/><strong>{offer.give.amount} {names[offer.give.kind]}</strong></div>
  </div>
  {offer.answerIssue&&<div role="status">{offer.answerIssue}</div>}
  <div className="bt-actions">
   <button type="button" disabled={busy} onClick={()=>answer(false)}>No thanks</button>
   {offer.answerIssue?suggest&&<button type="button" className="bt-primary" disabled={busy} onClick={suggest}>Suggest something else</button>
    :<button type="button" className="bt-primary" disabled={busy} onClick={()=>answer(true)}>Accept</button>}
  </div>
 </div>;
}

export function NeedsTradeSheet({model,inboxOnly,busy,run,onSuggest,feedback,counterId}:SheetProps&{onSuggest?:(team:number,id:number)=>void;feedback?:string;counterId?:number}){
 const incoming=model.offers.filter(o=>o.to===0&&o.canAnswer&&!o.unavailable);
 const [reply,setReply]=useState(counterId),[index,setIndex]=useState(0);
 const counter=incoming.find(item=>item.id===reply);
 const at=Math.min(index,incoming.length-1),o=incoming[at];
 const available=model.partners.some(p=>p.id===o?.partner);
 const blocked=model.offers.find(o=>o.to===0&&o.canAnswer&&o.unavailable);
 if(inboxOnly&&!o&&!blocked&&!feedback)return null;
 return <section className="bt" aria-label={inboxOnly?'Incoming trade offers':'Trade offers'}>
  {o&&!counter?<><Invitation offer={o} busy={busy} run={run} suggest={available?()=>onSuggest?onSuggest(o.partner,o.id):setReply(o.id):undefined}/>
    <Pager label="incoming offer" total={incoming.length} index={at} move={setIndex}/></>:!inboxOnly&&<>
    {o&&<button type="button" onClick={()=>setReply(undefined)}>Back to their offer</button>}
    <OfferBuilder model={model} busy={busy} run={run} counter={counter}/>
  </>}
  {(feedback||(!o&&blocked))&&<div className="bt-message" role="status">{feedback||blocked?.answerIssue}</div>}
 </section>;
}

function TradeCraft({model,busy,run}:Omit<SheetProps,'inboxOnly'>){
 const button='min-h-9 rounded border border-bronze/40 px-2 py-1';
 return (
  <details><summary className="cursor-pointer py-2">Coinage, regional goods &amp; containers</summary>
  <div className="flex flex-wrap items-center gap-2 border-t border-bronze/20 pt-2" aria-label="Coinage">
   <span className="text-parchment-dim">{Math.floor(model.goods.find(g=>g.kind==='coins')?.held||0)} coins in stores</span>
   <button type="button" className={button} disabled={busy} title="Strike 1 copper into 6 coins at a market or town hall" onClick={()=>run({kind:'mint-coins',copper:1})}>Strike coins from 1 copper</button>
   <button type="button" className={button} disabled={busy||(model.goods.find(g=>g.kind==='coins')?.held||0)<6} title="Melt 6 coins back into 1 copper" onClick={()=>run({kind:'melt-coins',coins:6})}>Melt 6 coins</button>
   {(model.goods.find(g=>g.kind==='silver')?.held||0)>=1&&<button type="button" className={button} disabled={busy} title="Strike 1 silver ingot into 28 coins at a market or town hall (Classical Age)" onClick={()=>run({kind:'strike-silver',silver:1})}>Strike coins from 1 silver</button>}
  </div>
  <div className="flex flex-wrap items-center gap-2 border-t border-bronze/20 pt-2" aria-label="Regional goods">
   {(['oliveOil','wine'] as const).map(k=>{
    const press=model.presses?.find(p=>p.kind===k),held=Math.floor(model.goods.find(g=>g.kind===k)?.held||0);
    const recipe=press?`6 ${press.fruit===null?'food':'fruit'} + ${press.vessel} → ${press.yield} jars`:'Press a batch';
    return <div key={k} className="w-full space-y-1">
     <div className="flex flex-wrap items-center gap-1">
      <strong className="mr-auto">{names[k]} · {held} held</strong>
      <button type="button" className={button} disabled={busy||!!press?.issue} title={press?.issue??recipe} onClick={()=>run({kind:'press-regional',good:k,batches:1})}>Press</button>
      <button type="button" className={button} disabled={busy||held<1} title="Share one jar at table as food" onClick={()=>run({kind:'consume-regional',good:k,jars:1})}>Use a jar</button>
     </div>
     <p className="text-parchment-dim">{press?.issue??recipe}{press&&press.fruit!==null&&!press.importOnly?` · ${press.fruit} fruit stored`:''}</p>
    </div>;
   })}
  </div>
  <div className="flex flex-wrap items-center gap-2 border-t border-bronze/20 pt-2" aria-label="Clay containers">
   <button type="button" className={button} disabled={busy} title="Make an amphora from 2 fired pottery vessels: stores and transports wine and olive oil" onClick={()=>run({kind:'craft-container',container:'amphora',count:1})}>Make amphora</button>
   <button type="button" className={button} disabled={busy} title="Make a grain storage jar from 1 fired pottery vessel" onClick={()=>run({kind:'craft-container',container:'storageJar',count:1})}>Make storage jar</button>
  </div>
  </details>

 );
}

export function NeedsTradeControls({engine,team,inboxOnly=false,craft=false,directory=false}:{engine:Engine;team?:number;inboxOnly?:boolean;craft?:boolean;directory?:boolean}){
 return <TradeSession key={engine.dispatchEpoch+':'+team} engine={engine} team={team} inboxOnly={inboxOnly} craft={craft} directory={directory}/>;
}
function TradeSession({engine,team,inboxOnly,craft,directory}:{engine:Engine;team?:number;inboxOnly:boolean;craft:boolean;directory:boolean}){
 const [selected,setSelected]=useState(team),[drafting,setDrafting]=useState<number>();
 const query={kind:'needs-trade' as const,...(selected===undefined?{}:{team:selected})};
 const read=useOwnerReadModels(engine,[query])(query),action=useLifecycleAction(engine),epoch=engine.dispatchEpoch;
 const [feedback,setFeedback]=useState('');
 useEffect(()=>{
  if(!feedback)return;
  const t=window.setTimeout(()=>setFeedback(''),6000);
  return ()=>window.clearTimeout(t);
 },[feedback]);
 const run=(command:PlayerTradeCommand)=>{
  if(action.busy||engine.disposed||engine.dispatchEpoch!==epoch)return;
  void action.run(()=>engine.dispatch(command),reply=>{
   if(reply.epoch!==epoch||engine.dispatchEpoch!==epoch)return;
   setFeedback(reply.reason);engine.pushHud();
  });
 };
 const model=read.model,message=action.error||feedback;
 if(!model)return inboxOnly?null:<div role="status">{read.issue}</div>;
 if(craft)return <><TradeCraft model={model} busy={action.busy} run={run}/>{message&&<div role="status">{message}</div>}</>;
 const choose=(id:number|undefined,suggest?:number)=>{setSelected(id);setDrafting(suggest);setFeedback('');};
 if(directory&&selected===undefined)return <PartnerList model={model} choose={choose} busy={action.busy} run={run} feedback={message}/>;
 return <>
  {team===undefined&&selected!==undefined&&<div className="bt bt-nav">
   <button type="button" disabled={action.busy} onClick={()=>choose(undefined)}><ChevronLeft/>Back</button>
   <strong>{model.partners.find(p=>p.id===selected)?.name}</strong>
  </div>}
  <NeedsTradeSheet key={selected??'all'} model={model} inboxOnly={inboxOnly&&selected===undefined} run={run} busy={action.busy} feedback={message}
   counterId={drafting} onSuggest={selected===undefined?choose:undefined}/>
 </>;
}

function PartnerList({model,choose,busy,run,feedback}:Omit<SheetProps,'inboxOnly'>&{choose:(id:number,suggest?:number)=>void;feedback:string}){
 const [page,setPage]=useState(0);
 const waiting=model.offers.some(o=>o.to===0&&o.canAnswer&&!o.unavailable);
 const [browse,setBrowse]=useState(false);
 const pages=Math.ceil(model.partners.length/6),at=Math.max(0,Math.min(pages-1,page));
 if(waiting&&!browse)return <>
  <NeedsTradeSheet model={model} inboxOnly run={run} busy={busy} feedback={feedback} onSuggest={choose}/>
  <div className="bt"><button type="button" onClick={()=>setBrowse(true)}>Other villages</button></div>
 </>;
 return <div className="bt">
  <div className="bt-head"><h3>Trade with a village</h3><Pager label="villages" total={pages} index={at} move={setPage}/></div>
  {waiting&&<button type="button" onClick={()=>setBrowse(false)}>Incoming offers</button>}
  {!model.partners.length&&<div>Find another town hall to start trading.</div>}
  <div className="bt-partners">{model.partners.slice(at*6,at*6+6).map(p=>
   <button type="button" key={p.id} onClick={()=>choose(p.id)}><Carved name="column" size={36}/>{p.name}<ChevronRight/></button>
  )}</div>
  {!waiting&&<NeedsTradeSheet model={model} inboxOnly run={run} busy={busy} feedback={feedback}/>}
 </div>;
}
