import {every,stopEvery} from '@/game/restClock';
import {useEffect,useState} from 'react';
import {Handshake,Flag,Coins,Castle,ScrollText,Package,Check,X} from 'lucide-react';
import type {Engine} from '../../game/engine';
import {envoyHere,peaceTalk,type PeaceOption} from '../../game/campaign/terms';
import {WarSheet,type TownChoice} from './TownWarCard';
import './peaceSheet.css';
const ICON:Record<string,typeof Flag>={white:Handshake,tribute:ScrollText,town:Castle,both:Flag,buy:Coins,pay:Package,owe:ScrollText,cede:Castle,land:Castle,'land-more':Coins,'land-sell':Package};
const MOOD:Record<PeaceOption['mood'],string>={yes:'They would agree',perhaps:'They may agree',no:'They would refuse'};
/** One screen for ending a war: who is winning and why, and what peace could cost whom. The same sheet answers an envoy who waits in the hall. */
export function PeaceSheet({engine,blocked}:{engine:Engine;blocked:boolean}){
 const [,tick]=useState(0),[later,setLater]=useState(0),[note,setNote]=useState('');
 useEffect(()=>{const id=every(()=>tick(n=>n+1),1000);return()=>stopEvery(id);},[]);
 const g=engine.game,asked=engine.peaceWith,guest=blocked?undefined:envoyHere(g),team=asked??(guest&&guest.id!==later?guest.team:null);if(team===null)return null;
 const t=peaceTalk(g,team),name=g.tribe(team)?.name??'They',close=()=>{setNote('');if(guest)setLater(guest.id);engine.closePeace();};if(!t){if(asked!==null)queueMicrotask(close);return null;}
 const send=(c:Parameters<Engine['dispatch']>[0])=>{void engine.dispatch(c).then(r=>{if(r.accepted){g.banner(r.reason,5);close();}else setNote(r.reason);engine.pushHud();}).catch(e=>setNote(String(e)));};
 const s=t.standing,word=s>.55?'We are winning clearly':s>.18?'We have the upper hand':s>-.18?'Neither side is winning':s>-.55?'They have the upper hand':'We are losing';
 const choices:TownChoice[]=t.waiting?[{id:'yes',label:'Accept',line:t.waiting.words+'.',icon:<Check size={30}/>},{id:'no',label:'Refuse',line:t.land?'They keep their logs, we keep our town.':'The war goes on.',icon:<X size={30}/>,harsh:true}]
  :t.sent?[]:t.options.map(o=>{const I=ICON[o.id]??Handshake;return{id:o.id,label:o.label,line:`${o.line} ${MOOD[o.mood]}.`,icon:<I size={30}/>,harsh:o.mood==='no'};});
 return <div className="hw-peace"><WarSheet icon={<Handshake size={50}/>} title={t.land?t.waiting?`${name} wants to trade land`:`Land and ${name}`:t.waiting?`${name} offers peace`:`Peace with ${name}`} line={t.sent&&!t.waiting?'Our envoy is on the way.':t.land&&!choices.length?'No town can be bought or sold now.':undefined} choices={choices} note={note} onClose={close} closeLabel="Not now"
  onPick={id=>send(t.waiting?{kind:'answer-terms',envoyId:t.waiting.unitId,accept:id==='yes'}:{kind:'peace-terms',team,option:id})}>
   {!t.land&&<><div className="hw-peace-scale" role="img" aria-label={word}><i style={{left:`${50+Math.max(-1,Math.min(1,s))*47}%`}}/><span>{name}</span><b>{word}</b><span>We</span></div><small className="hw-peace-tale">{t.tale.join(' · ')}</small></>}</WarSheet></div>;
}
