import {ArrowLeftRight,Swords} from 'lucide-react';
import type {Engine} from '@/game/engine';
import {bestOffers,type BestOffer} from '@/game/commerce/offers';
import {PLAYER_TRADE_NAMES as names,type PlayerTradeCommand,type PlayerTradeModel} from '@/game/playerTrade';
import {simulationDaySeconds} from '@/game/calendarPacing';
import {SocietyFlag} from '../SocietyFlag';
import {Carved} from '../hearth/carved';
import {GoodPicture} from './GoodPicture';
import './quickDeals.css';
/** How long until the goods are home, in days of the game. */
export const wayText=(seconds:number)=>{const d=seconds/simulationDaySeconds;return d<1?'under a day':d<1.75?'a day':`${Math.round(d)} days`;};
const good=(kind:keyof typeof names,name?:string)=>{const w=name??names[kind]??kind;return w[0].toUpperCase()+w.slice(1);};
export function DealCard({o,busy,onTake}:{o:BestOffer;busy:boolean;onTake:()=>void}){
 const give=good(o.give.kind,o.giveName),get=good(o.get.kind,o.getName),who=o.bargain.water?o.carrier==='us'?'Our ship goes':'Their ship brings it':o.carrier==='us'?`${o.carriers} ${o.carriers===1?'carrier goes':'carriers go'}`:'They bring it';
 return <button type="button" className="qd-deal" data-deal={o.key} disabled={busy} title={o.carrier==='us'?`Home again in ${wayText(o.seconds)}`:undefined} aria-label={`Give ${o.give.amount} ${give} for ${o.get.amount} ${get}. ${who}, ${wayText(o.seconds)}.`} onClick={onTake}>
  <span className="qd-side"><GoodPicture kind={o.give.kind} dish={o.give.dish}/><b>{o.give.amount}</b><small>{give}</small></span>
  <ArrowLeftRight size={24} className="qd-swap" aria-hidden="true"/>
  <span className="qd-side is-get"><GoodPicture kind={o.get.kind} dish={o.get.dish}/><b>{o.get.amount}</b><small>{get}</small></span>
  <span className="qd-way">{o.carrier==='us'?<Carved name="walk" size={20}/>:<Carved name="column" size={20}/>}{who}</span>
 </button>;
}
/** One screen: every people we know in rows, the best exchanges open now, one press sends real carriers. */
export function QuickDealRows({partners,offers,open,foe,busy,flag,take,talk}:{partners:readonly {id:number;name:string}[];offers:readonly BestOffer[];open:PlayerTradeModel['offers'];foe:(team:number)=>boolean;busy:boolean;flag:(team:number)=>React.ReactNode;take:(key:string)=>void;talk:(team:number)=>void}){
 const best=(id:number)=>offers.find(o=>o.partner===id)?.gain??-1,rows=[...partners].sort((a,b)=>Number(foe(a.id))-Number(foe(b.id))||best(b.id)-best(a.id)||a.id-b.id);
 return <ul className="qd">{rows.map(p=>{
  const mine=offers.filter(o=>o.partner===p.id).slice(0,3),away=open.find(o=>o.partner===p.id&&['loading','outbound','returning','aborting'].includes(o.phase)),war=foe(p.id),bond=mine[0]?.bond??0;
  return <li key={p.id} className="qd-row" data-people={p.id}>
   <button type="button" className="qd-who" title="Make your own offer" disabled={war} onClick={()=>talk(p.id)}>{flag(p.id)}<b>{p.name}</b>{bond>=.35&&<small>Old customers</small>}</button>
   <div className="qd-deals">{away&&<p className="qd-away"><Carved name="walk" size={26}/>{away.status}</p>}
    {war?<p className="qd-none"><Swords size={22} aria-hidden="true"/>At war</p>:mine.length?mine.map(o=><DealCard key={o.key} o={o} busy={busy} onTake={()=>take(o.key)}/>):!away&&<p className="qd-none">No good deal today</p>}</div>{!war&&<button type="button" className="qd-talk" onClick={()=>talk(p.id)}>Talk and trade</button>}
  </li>;})}</ul>;
}
export function QuickDeals({engine,model,busy,run,talk}:{engine:Engine;model:PlayerTradeModel;busy:boolean;run:(c:PlayerTradeCommand)=>void;talk:(team:number)=>void}){
 const g=engine.game;
 return <QuickDealRows partners={model.partners} offers={bestOffers(g,0,3)} open={model.offers} foe={t=>g.isFoe(0,t)} busy={busy} flag={t=><SocietyFlag game={g} team={t}/>} take={key=>run({kind:'take-best-offer',key})} talk={talk}/>;
}
