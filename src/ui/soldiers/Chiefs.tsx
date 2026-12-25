import {Crown,HeartPulse,Shield,Star,Zap} from 'lucide-react';
import type {Engine} from '@/game/engine';
import type {Game} from '@/game/sim';
import {commandersOf,promotionChoices} from '@/game/commanders';
import {POWERS,waitShare,type Power} from '@/game/company/powers';
import {Mark} from './CompanyCard';
import './chiefs.css';
export type ChiefView={id:number;unit:number;name:string;health:number;fallen:boolean;on:boolean;star:boolean;learn:{id:string;says:string}[];waits:number[]};
/** The player's own leaders; the fallen stay a while, so that the loss is seen. */
export function readChiefs(g:Game,picked:number):ChiefView[]{
 const by=new Map(g.state.units.map(u=>[u.id,u]));
 return commandersOf(g,0).filter(c=>c.kind==='army'&&(c.status==='serving'&&by.has(c.unitId)&&(c.memberIds.length>0||!!by.get(c.unitId)!.selected)||c.status==='fallen'&&c.replacedBy===undefined&&g.state.time-(c.fellAt??-99)<25)).slice(-6).map(c=>{
  const u=by.get(c.unitId),on=!!u?.selected&&picked===1;
  return{id:c.id,unit:c.unitId,name:c.name,health:u?Math.round(u.hp/u.maxHp*20)/20:0,fallen:c.status==='fallen',on,star:c.promotionPoints>0,learn:on&&c.promotionPoints>0?promotionChoices(c).slice(0,2).map(p=>({id:p.id,says:`${p.name} \u00b7 ${p.says}`})):[],waits:POWERS.map(p=>Math.round(waitShare(g,c,p)*40)/40)};});
}
const LOOK:Record<Power,[string,typeof Shield,string]>={rally:['Rally',HeartPulse,'Those who run come back'],charge:['Charge',Zap,'All go in together'],hold:['Hold',Shield,'They stand firm']};
/** A leader is a button; picked, he shows what he can call, and what his company may learn. */
export function Chiefs({engine,list}:{engine:Engine;list:readonly ChiefView[]}){
 if(!list.length)return null;
 return <>{list.map(c=><span key={c.id} className="ch">
  <button type="button" className={'ch-face'+(c.fallen?' is-fallen':'')} disabled={c.fallen} aria-pressed={c.on} aria-label={`${c.name}, commander`} title={c.name} onClick={()=>engine.pickSoldiers([c.unit])}><Crown size={28}/><i style={{transform:`scaleX(${c.health})`}}/>{c.star&&!c.fallen&&<Star className="ch-star" size={17} fill="currentColor"/>}</button>
  {c.on&&<span className="ch-more">
   {POWERS.map((p,i)=>{const [name,I,tip]=LOOK[p],w=c.waits[i];return <button key={p} type="button" className="ch-call" disabled={w>0} aria-label={name} title={tip} style={{'--wait':w} as React.CSSProperties} onClick={()=>void engine.dispatch({kind:'power',commanderId:c.id,power:p}).then(()=>engine.pushHud())}><I size={25}/><b>{name}</b></button>;})}
   {c.learn.map(l=><button key={l.id} type="button" className="ch-learn" aria-label={l.says} title={l.says} onClick={()=>void engine.dispatch({kind:'commander-order',action:'promote',commanderId:c.id,promotionId:l.id}).then(()=>engine.pushHud())}><Mark id={l.id} size={30}/></button>)}
  </span>}
 </span>)}<span className="fb-gap"/></>;
}
