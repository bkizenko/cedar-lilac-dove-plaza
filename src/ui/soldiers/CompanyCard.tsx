import {Flag} from 'lucide-react';
import type {Engine} from '@/game/engine';
import {commanderOf,promotionChoices,promotionName,type Commander} from '@/game/commanders';
import {markOf} from '@/game/company/marks';
import './companyCard.css';
export const Mark=({id,size=22}:{id:string;size?:number})=>{const d=markOf(id);return d?<svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d}/></svg>:null;};
/** The companies among the picked, the one that has something to choose first. */
export function pickedCompanies(engine:Pick<Engine,'game'>):Commander[]{
 const g=engine.game,all=new Set<Commander>();for(const u of g.selectedUnits()){const c=commanderOf(g,u.id);if(c?.kind==='army'&&c.team===0&&c.status==='serving')all.add(c);}
 return [...all].sort((a,b)=>Number(b.promotionPoints>0)-Number(a.promotionPoints>0)||a.id-b.id);
}
/** Who leads the picked company, what it has learned, and, now and then, what it may learn next. */
export function CompanyCard({engine}:{engine:Engine}){
 const list=pickedCompanies(engine),c=list[0];if(!c||list.length>1&&!c.promotionPoints)return null;
 const learned=c.promotions.filter(markOf),choices=c.promotionPoints>0?promotionChoices(c):[];
 return <div className="cc" role="group" aria-label="Company">
  <div className="cc-head"><Flag size={18}/><b>{c.name}</b><span>{c.memberIds.length+1}</span>{learned.map(id=><i key={id} title={promotionName(id)}><Mark id={id}/></i>)}</div>
  {choices.length>0&&<div className="cc-pick" role="group" aria-label="They have learned something. Choose one."><b>Choose</b>{choices.map(p=><button key={p.id} type="button" title={`${p.name}. ${p.says}.`} aria-label={`${p.name}. ${p.says}.`} onClick={()=>void engine.dispatch({kind:'commander-order',action:'promote',commanderId:c.id,promotionId:p.id}).then(()=>engine.pushHud())}><Mark id={p.id} size={24}/></button>)}</div>}
 </div>;
}
