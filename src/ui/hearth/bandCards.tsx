import {useState} from 'react';
import {Handshake,Home,Swords,Users} from 'lucide-react';
import type {Engine} from '../../game/engine';
import type {Ask,BandCard,BandsModel} from '../../game/bands/model';
import {useOwnerReadModels} from '../useOwnerReadModels';
import {useActionFeedback,FeedbackList} from '../council/useActionFeedback';
import {cx} from './kit';

const cost=(a:Ask,coins:boolean)=>'price' in a?a.price?coins?`${Math.ceil(a.price/4)} coins`:`${a.price} food`:'':'';
function Deal({label,icon,ask,m,onGo}:{label:string;icon:React.ReactNode;ask:Ask;m:BandsModel;onGo:(pay:'food'|'coins')=>void}){
 if('no' in ask)return <button type="button" className="hw-btn-wide" disabled title={ask.no}>{icon}{label}</button>;
 const coins=ask.price>0&&m.coins>=Math.ceil(ask.price/4),able=coins||m.food>=ask.price;
 return <button type="button" className="hw-btn-wide" disabled={!able} title={able?'A few of theirs come to our hall for it':'We do not have that much'} onClick={()=>onGo(coins?'coins':'food')}>{icon}{label}{ask.price>0&&<b>{cost(ask,coins)}</b>}</button>;
}
export function BandDealings({engine,b,m,compact}:{engine:Engine;b:BandCard;m:BandsModel;compact?:boolean}){
 const {items:feedback,send:order}=useActionFeedback(engine),[against,setAgainst]=useState('');
 const send=(deal:'stay'|'hire'|'land'|'ransom'|'rival',pay:'food'|'coins',x:{against?:number;foe?:number}={})=>void order({kind:'band-word',band:b.id,deal,pay,...x});
 const target=against.startsWith('t')?b.hire.find(h=>'t'+h.team===against):undefined,foe=against.startsWith('b')?b.rivals.find(r=>'b'+r.id===against):undefined,whom=target??foe;
 return <div className="hw-band-deals" data-band={b.id}>
  {b.demand&&<div className="hw-row" role="group" aria-label={`${b.name} want pay`}><button type="button" className="hw-primary" disabled={(b.demand.pay==='food'?m.food:m.coins)<b.demand.price} onClick={()=>void order({kind:'band-answer',band:b.id,yes:true})}>Pay {b.demand.price} {b.demand.pay}</button><button type="button" className="hw-btn-wide" onClick={()=>void order({kind:'band-answer',band:b.id,yes:false})}>Send them away</button></div>}
  {b.busy?!b.demand&&<p className="hw-sub">{b.busy}</p>:<>
   {b.ransom&&<Deal label={`Buy back ${b.held} of ours`} icon={<Users size={18}/>} ask={b.ransom} m={m} onGo={p=>send('ransom',p)}/>}
   {b.peace===undefined&&<Deal label="Pay to stay away a year" icon={<Handshake size={18}/>} ask={b.stay} m={m} onGo={p=>send('stay',p)}/>}
   {(b.hire.length>0||b.rivals.length>0)&&<div className="hw-row"><select aria-label="Hire them against" value={against} onChange={e=>setAgainst(e.target.value)}><option value="">Hire against…</option>{b.hire.map(h=><option key={h.team} value={'t'+h.team}>{h.name}</option>)}{b.rivals.map(r=><option key={'b'+r.id} value={'b'+r.id}>{r.name} (raiders)</option>)}</select>
    {whom&&<Deal label="Hire" icon={<Swords size={18}/>} ask={whom.ask} m={m} onGo={p=>target?send('hire',p,{against:target.team}):send('rival',p,{foe:foe!.id})}/>}</div>}
   {!compact&&<Deal label="Give them land" icon={<Home size={18}/>} ask={b.land} m={m} onGo={p=>send('land',p)}/>}
  </>}
  <FeedbackList items={feedback}/>
 </div>;
}
/** Every raider band we know, in the Council beside the neighbours. */
export function BandCards({engine}:{engine:Engine}){
 const Q={kind:'raider-bands'} as const,m=useOwnerReadModels(engine,[Q])(Q).model?.raiders;if(!m?.bands.length)return null;
 return <section aria-label="Raiders"><h3 className="hw-bands-title">Raiders</h3><ul className="hw-grid-2 hw-plain">{m.bands.map(b=><li key={b.id} className="hw-card" data-raiders={b.id}>
  <div className="hw-card-head"><h3>{b.name}</h3><span className={cx('hw-chip',b.demand&&'t-bad',b.peace!==undefined&&'t-good')}>{b.demand?'At our hall':b.peace!==undefined?`Quiet, ${b.peace>.75?'most of a year':b.peace>.35?'half a year':'not for long'}`:b.news}</span></div>
  <p className="hw-sub">{b.chief} leads about {b.about}, {b.place}. {b.nature.charAt(0).toUpperCase()+b.nature.slice(1)}.</p><BandDealings engine={engine} b={b} m={m}/></li>)}</ul></section>;
}
/** The same bargains on the card of a camp or of one of their people. */
export function BandHere({engine,campId,unitId}:{engine:Engine;campId?:number;unitId?:number}){
 const Q={kind:'raider-bands',...(campId!==undefined?{campId}:{}),...(unitId!==undefined?{unitId}:{})} as const,m=useOwnerReadModels(engine,[Q])(Q).model?.raiders,b=m?.bands[0];if(!m||!b)return null;
 return <div className="hw-band-here"><p>{b.name}, led by {b.chief}: {b.nature}.</p><BandDealings engine={engine} b={b} m={m} compact={unitId!==undefined}/></div>;
}
