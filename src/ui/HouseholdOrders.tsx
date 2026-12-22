import {useId,useState} from 'react';
import {wardrobe} from '../game/hideClothing';
import {clothingAutoOn} from '../game/clothingDemand';
import {GARMENT_WARMTH} from '../game/production';
import {ClayOrderButton} from './ClayOrderButton';
import type {Engine} from '../game/engine';
import type {EngineDispatchCommand} from '../game/engineDispatch';
import {BUILDINGS} from '../game/constants';
import {householdOrder,HOUSEHOLD,type HouseholdGood} from '../game/householdOrders';
import {cx} from './hearth/kit';
import './householdOrders.css';

function CraftMark({good}:{good:HouseholdGood}){
 const id=useId(),hide=good==='skinClothes',pot=good==='pottery';
 const a=pot?'#f6bd82':hide?'#d59d60':'#fff1c5',b=pot?'#aa5634':hide?'#79482a':'#ad9263';
 return <svg aria-hidden="true" viewBox="0 0 88 80" width="74" height="68" stroke="#482c1c" strokeWidth="1.7" strokeLinejoin="round">
  <defs><linearGradient id={id}><stop stopColor={b}/><stop offset=".36" stopColor={a}/><stop offset="1" stopColor={b}/></linearGradient></defs>
  <ellipse cx="44" cy="70" rx="29" ry="4" fill="#120e0a" opacity=".36" stroke="none"/>
  {pot?<g fill={'url(#'+id+')'}>
   <path d="M33 18C3 3 2 49 26 45L26 39C13 38 13 14 30 24ZM55 18C85 3 86 49 62 45L62 39C75 38 75 14 58 24Z"/>
   <path d="M29 10Q34 21 25 28Q7 43 29 66L28 69Q44 74 60 69L59 66Q81 43 63 28Q54 21 59 10Z"/>
   <ellipse cx="44" cy="10" rx="16" ry="4" fill="#753b22" stroke="#d59d60" strokeWidth="3"/>
   <path d="M23 30Q44 36 65 30M19 39Q44 45 69 39M19 51Q44 57 69 51M29 66Q44 69 59 66" fill="none"/>
   <path d="M19 42L25 49L31 44L38 51L44 45L50 51L57 44L63 49L69 42" fill="none" strokeWidth="2.5"/>
  </g>:<g fill={'url(#'+id+')'}>
   <path d="M33 10L19 15L5 34L19 42L26 33L22 66Q44 73 66 66L62 33L69 42L83 34L69 15L55 10L44 23Z"/>
   <path d="M33 10L44 23L55 10Q44 7 33 10" fill="#65442e"/>
   <path d="M29 12L44 29L59 12M9 30L22 38M79 30L66 38M23 61Q44 68 65 61" fill="none" strokeDasharray={hide?'3 2':undefined}/>
   <path d="M24 42Q44 46 64 42L64 47Q44 51 24 47Z" fill="#845236"/>
   <path d="M42 47L38 59M45 47L49 55" fill="none" strokeWidth="3"/>
  </g>}
 </svg>;
}

export function HouseholdOrders({engine,onChooseSite}:{engine:Engine;onChooseSite:()=>void}){
 const [good,choose]=useState<HouseholdGood>('pottery'),[pending,setPending]=useState(false),[message,say]=useState('');
 const g=engine.game,m=householdOrder(g,good),item=HOUSEHOLD[good],epoch=engine.dispatchEpoch;
 const hide=good==='skinClothes',outfit=!!g.state.outfitVillage,w=wardrobe(g);
 const disabled=pending||!!g.state.ended;
 const send=async(command:EngineDispatchCommand|null,ok:string)=>{
  if(!command||disabled||engine.disposed||engine.dispatchEpoch!==epoch)return;
  setPending(true);
  try{
   const r=await engine.dispatch(command);
   if(!engine.disposed&&r.epoch===engine.dispatchEpoch)say(r.accepted?ok:r.reason);
  }catch{say('Could not place the order. Check your village before trying again.');}
  finally{setPending(false);}
 };
 const verb=good==='pottery'?'Make pots ×':'Sew';
 const qty=m.yieldCount,order=(batches:number)=>send(m.command({mode:'batches',amount:batches,priority:1}),'Order placed. Materials are used as each batch starts.');
 const target=qty*5;
 const plan=m.plan;
 return <section className="hw-household" aria-label="Household orders">
  <div className="hw-household-list" role="group" aria-label="Choose an item">
   {(Object.keys(HOUSEHOLD) as HouseholdGood[]).map(k=><button type="button" key={k} className={cx('hw-household-choice',k===good&&'is-on')} disabled={pending} aria-pressed={k===good} onClick={()=>{choose(k);say('');}}>
    <CraftMark good={k}/><span><strong>{HOUSEHOLD[k].name}</strong><small>{g.tribe(0).items?.[k]??0} in store</small></span>
   </button>)}
  </div>
  <article className="hw-household-detail">
   <header><h3>{item.name}</h3><small>{hide?'+'+GARMENT_WARMTH.skinClothes+'°C warmth':m.style??item.use}</small></header>
   {hide&&<div className="hw-outfit">
    <div><strong>{w.covered} / {w.total} clothed</strong><span>{w.ready} ready · {w.sewing} sewing{w.packed?' · '+w.packed+' awaiting pickup':''}</span></div>
    <progress aria-label="Residents with clothing" max={Math.max(1,w.total)} value={w.covered}/>
    {(outfit||w.need>0&&(!m.missing||w.ready>0))&&<button type="button" className="is-primary" disabled={disabled} aria-pressed={outfit}
     onClick={()=>send({kind:'outfit-village',enabled:!outfit},outfit?'Stopped. Paid batches can finish.':'Clothing order saved.')}>{outfit?'Stop outfitting':'Clothe village'}</button>}
    <small>{outfit?(w.ready?'Residents collect clothes at the stores.':w.sewing?'Sewing tunics.':w.packed?'Waiting for delivery.':w.canSew?'Waiting for a tailor and food reserves.':'Looking for wild deer, goats or carcasses in sight.'):
     'Uses warm clothes first, then hunts and sews as needed. Your herd is safe.'}</small>
   </div>}
   <div className="hw-household-cost" aria-label="Materials available and needed">
    <strong>For {qty} {good==='pottery'?'pots':'tunic'}</strong>
    {m.materials.map(({label,have,need})=><span key={label}>{label} <b className={have<need?'is-low':''}>{Math.floor(have)} / {need}</b></span>)}
   </div>
   <ol>{m.steps.map((s,i)=><li key={s.recipe}><i>{i+1}</i><div><b>{s.name}</b> · {s.seconds}s<small>{BUILDINGS[s.type].name}{!s.site?' needed':''}</small></div></li>)}</ol>
   {good==='pottery'&&g.state.clay?.deposits.some(d=>d.surveyedBy.includes(0))&&<ClayOrderButton engine={engine} disabled={disabled}/>}
   {m.project&&<strong>Batch in progress · {m.project.phase}</strong>}
   {(!hide||m.missing)&&<p>{m.guide}</p>}
   {hide&&<small>2 raw hides or 2 dried skins → 1 tunic. No tannery needed.</small>}
   {plan&&<strong>{plan.mode==='reserve'?'Keep '+plan.amount+' in stock · '+m.stock+' held or in progress':plan.mode==='continuous'?'Continuous production':plan.amount+' '+(plan.amount===1?'batch':'batches')+' waiting'}</strong>}
   <div className="hw-household-actions">
    {m.canPlace&&m.missing&&<button type="button" className="is-primary" disabled={disabled} onClick={()=>{if(m.missing){onChooseSite();engine.setPlacing(m.missing.type);engine.pushHud();}}}>Place {BUILDINGS[m.missing.type].name.toLowerCase()}</button>}
    {m.survey&&<button type="button" disabled={disabled} onClick={()=>send(m.survey!,good==='pottery'?'Clay bank found.':'Fibre source found.')}>Survey near {m.surveyor}</button>}
    {plan?<button type="button" disabled={disabled} onClick={()=>send(m.command(null),'Waiting orders stopped. Paid batches continue.')}>Stop future batches</button>:!m.missing&&<>
     <button type="button" className="is-primary" disabled={disabled} onClick={()=>order(1)}>{verb} {qty}</button>
     <button type="button" disabled={disabled} onClick={()=>order(5)}>{verb} {target}</button>
     <button type="button" disabled={disabled} onClick={()=>send(m.command({mode:'reserve',amount:target,priority:1}),'Workers will replenish stock as it is used.')}>Keep {target} in stock</button>
    </>}
   </div>
   {message&&<p role="status">{message}</p>}
   {good==='pottery'?<small>Greenware means unfired pots. This order shapes, dries and fires them.</small>:!hide?<small>Select a resident to wear a light tunic.</small>:!outfit&&clothingAutoOn(g)&&<small>Auto work also distributes warm clothing.</small>}
  </article>
 </section>;
}
