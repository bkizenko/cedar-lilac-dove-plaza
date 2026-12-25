import {useEffect,useState} from 'react';
import {ArrowLeftRight,ArrowUp,ArrowUpDown,BrickWall,House} from 'lucide-react';
import type {Engine} from '../../game/engine';
import {growOption,growStatus,type GrowWish} from '../../game/biggerTaller';
import {expansionStatus} from '../../game/plots';
import {housingStatus} from '../../game/housing';
import {Carved} from '../hearth/carved';
import {growChoices,plainWhy,type GrowChoice} from './growChoices';
import './growth.css';
const ICON={taller:ArrowUp,wider:ArrowLeftRight,deeper:ArrowUpDown,home:House,face:BrickWall} as const;
const GOOD={wood:['wood','logs'],stone:['stone','stone'],seeds:['grain','seeds'],dressed:['stone','dressed stone'],lime:['jar','lime']} as const;
export function GrowButton({c,busy,onClick}:{c:GrowChoice;busy:boolean;onClick:()=>void}){
 const Icon=ICON[c.way],price=c.cost.map(x=>`${x.n} ${GOOD[x.kind][1]}`).join(', ');
 return <button type="button" className={'gr-go'+(c.why?' is-off':'')} data-grow={c.way} disabled={busy} title={c.why??[price,c.gain,c.cost.some(x=>x.short)?(c.way==='face'?'Not in the stores yet':'People fetch what is missing'):''].filter(Boolean).join(' · ')} aria-label={`${c.label}. ${c.why??[price,c.gain].filter(Boolean).join(', ')}`} onClick={onClick}>
  <Icon size={26} aria-hidden="true"/><b>{c.label}</b>
  {c.why?<small>{c.why}</small>:<><span className="gr-cost">{c.cost.map(x=><i key={x.kind} className={x.short?'t-bad':undefined}><Carved name={GOOD[x.kind][0]} size={20}/>{x.n}{x.kind==='dressed'?' cut':''}</i>)}</span>{c.gain&&<small>{c.gain}</small>}</>}
 </button>;
}
/** Bigger, taller, better: the first thing on a finished building's card. One press does it; what is missing is fetched, what is in the way is shown on the ground. */
export function GrowStrip({engine,buildingId}:{engine:Engine;buildingId:number}){
 const [said,setSaid]=useState(''),[busy,setBusy]=useState(false),g=engine.game,b=g.state.buildings.find(x=>x.id===buildingId&&x.team===0&&x.hp>0);
 useEffect(()=>setSaid(''),[buildingId]);
 if(!b||!g.finished(b)||b.type==='farm')return null;
 const wish=(b as {growWish?:GrowWish}).growWish,share=b.renovation?b.renovation.progress/Math.max(1,b.renovation.duration):b.frameJob?(b.repair?.progress??0)/Math.max(1,b.repair?.duration??1):null;
 const r=b.renovation,at=b.expansion?expansionStatus(g,b):r?(r.paid&&!r.blockedReason&&!b.planPaused?(r.phase==='working'?(r.mode==='rebuild'?'Building':'New timber home'):'Goods on the way'):housingStatus(g,b)):b.frameJob?(b.repair?.blockedReason||'Adding a floor'):wish?growStatus(g,b):'';
 if(at)return <div className="gr" role="status"><p className="gr-now">{at}{share!==null&&<b>{Math.floor(share*100)}%</b>}</p>{share!==null&&<div className="hw-bar"><i style={{width:Math.floor(share*100)+'%'}}/></div>}
  {(wish||b.expansion&&!b.expansion.paid)&&<button type="button" className="hw-btn-wide" onClick={()=>void engine.dispatch({kind:'drop-growth',buildingId}).then(()=>engine.pushHud())}>Stop</button>}</div>;
 const list=growChoices(g,b);if(!list.length)return null;
 const press=(c:GrowChoice)=>{
  if(c.way==='home'){setSaid(engine.upgradeHome(buildingId).reason);return;}
  setBusy(true);const way=c.way;
  void engine.dispatch(way==='face'?{kind:'face-building',buildingId}:{kind:'grow-building',buildingId,way},undefined,{notice:false}).then(r=>{setSaid(r.accepted||c.why?'':plainWhy(b,r.reason)); /* a refusal already on the button is not said twice */if(way!=='face'){const o=r.accepted?null:growOption(g,b,way,0);engine.showGrowth(o?.blockers??[],o?.to??null);}engine.pushHud();}).catch(()=>setSaid('Could not send the order')).finally(()=>setBusy(false));};
 return <div className="gr"><div className="gr-row" role="group" aria-label="Make it bigger">{list.map(c=><GrowButton key={c.way} c={c} busy={busy} onClick={()=>press(c)}/>)}</div>{said&&<p className="gr-said" role="status">{said}</p>}</div>;
}
