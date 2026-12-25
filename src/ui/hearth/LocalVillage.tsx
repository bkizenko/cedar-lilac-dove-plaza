import {useMemo,useState} from 'react';
import type {Engine} from '@/game/engine';
import {settlementEconomy} from '@/game/settlements/economy';
import {BUILDINGS} from '@/game/constants';
import {ITEM_NAMES} from '@/game/production';
import {personName} from '@/game/people';
import {clothedPeople} from '@/game/clothingDemand';
import {usableSet} from '@/game/wardrobeTarget';
import {focusResident,scopePeople,scopeIdle,scopeBuildings} from './settlementScope';
import {LocateFixed} from 'lucide-react';
import {GameDisclosure} from '../GameDisclosure';
import {looseDraftCartOwner} from '@/game/draftCart';
import type {TownEquipmentKind} from '@/game/townEquipment';
import type {Good} from '@/game/settlements/purpose';
import {townPurposeRow} from '@/game/settlements/view';

const fmt=(n:number)=>Number.isFinite(n)?Math.round(n).toLocaleString():'—';
const rate=(n:number)=>Number.isFinite(n)?n.toFixed(1):'—';
const JOB_LABEL:Record<string,string>={idle:'Idle',hold:'Standing by',return:'Delivering',gather:'Gathering',move:'Travelling',build:'Building',attack:'Fighting'};
export function LocalVillage({engine,hallId,page,onClose}:{engine:Engine;hallId:number;page:'stores'|'work'|'food'|'camp';onClose:()=>void}){
 const g=engine.game,frame=Math.floor(performance.now()/1000);
 const town=useMemo(()=>settlementEconomy(g,hallId),[g,hallId,frame]);
 const people=useMemo(()=>scopePeople(g,hallId),[g,hallId,frame]);
 const buildings=useMemo(()=>scopeBuildings(g,hallId),[g,hallId,frame]);
 const movement=town.materialMovement,hasMovement=!!movement&&Object.values(movement).some(row=>Object.values(row).some(n=>n>0));
 const items=Object.entries(town.localMaterials).filter(([,v])=>(v??0)>0);
 const [equipmentStatus,setEquipmentStatus]=useState<{hall:number;note:string}>(),[equipmentBusy,setEquipmentBusy]=useState(false);
 const equipmentNote=equipmentStatus?.hall===hallId?equipmentStatus.note:'';
 const equipmentRuns=page==='stores'?people.filter(u=>u.townEquipmentRun?.toHall===hallId):[];
 const spareTools=page==='stores'&&g.state.farmToolCargo?.tools.some(t=>t.team===0&&t.condition>0&&t.holder.kind!=='carrier'&&g.visibleAt(t.holder.x,t.holder.z));
 const spareCarts=page==='stores'&&g.state.looseDraftCarts?.some(c=>looseDraftCartOwner(g.state,c)===0&&g.visibleAt(c.x,c.z));
 const collect=async(equipment:TownEquipmentKind,stop=false)=>{
  if(equipmentBusy||engine.disposed)return;
  const epoch=engine.dispatchEpoch;setEquipmentBusy(true);
  try{const r=await engine.dispatch({kind:'town-equipment',hall:hallId,equipment,stop},{selectedUnitIds:[]},{notice:false});if(!engine.disposed&&epoch===engine.dispatchEpoch){setEquipmentStatus({hall:hallId,note:r.reason});engine.pushHud();}}
  catch{if(!engine.disposed&&epoch===engine.dispatchEpoch)setEquipmentStatus({hall:hallId,note:'Equipment order could not be sent. Try again.'});}finally{setEquipmentBusy(false);}
 };

 if(page==='stores')return <>
  <section className="hw-card"><h3>Local supplies</h3><p className="hw-sub">Carried by residents and stored at local workplaces</p>
   <dl className="hw-local-stats">{Object.entries(town.localCarried).map(([k,v])=><div key={k}><dt>{k==='wood'?'Logs':k}</dt><dd>{fmt(v)}</dd></div>)}{items.map(([k,v])=><div key={k}><dt>{ITEM_NAMES[k as keyof typeof ITEM_NAMES]??k}</dt><dd>{fmt(v??0)}</dd></div>)}</dl>
  </section>
  {hasMovement&&movement&&<section className="hw-card"><GameDisclosure label="Material shipments"><dl className="hw-local-stats">
   {(['wood','stone'] as const).map(k=><div key={k}><dt>{k==='wood'?'Logs':'Stone'} incoming / outgoing</dt><dd>{fmt(movement.inTransit[k])} / {fmt(movement.outTransit[k])}</dd></div>)}
   {(['wood','stone'] as const).map(k=><div key={k}><dt>{k==='wood'?'Logs':'Stone'} delivered / sent</dt><dd>{fmt(movement.received[k])} / {fmt(movement.sent[k])}</dd></div>)}
  </dl><p className="hw-sub">Actual carried and delivered material; stores are still shared.</p></GameDisclosure></section>}
  {(spareTools||spareCarts||equipmentRuns.length>0||equipmentNote)&&<section className="hw-card"><GameDisclosure label="Spare equipment" defaultOpen={equipmentRuns.length>0}>
   {equipmentRuns.map(u=>{const run=u.townEquipmentRun!;return <div key={u.id} className="hw-row"><button type="button" className="hw-btn-wide" onClick={()=>{focusResident(engine,u);onClose();}}><LocateFixed size={17}/>{personName(u)} · {run.phase==='collect'?'Collecting':'Returning with'} {run.kind==='farmTool'?'tool':'cart'}</button><button type="button" disabled={equipmentBusy} onClick={()=>void collect(run.kind,true)}>Cancel</button></div>})}
   {spareTools&&<button type="button" className="hw-btn-wide" disabled={equipmentBusy||equipmentRuns.some(u=>u.townEquipmentRun?.kind==='farmTool')} onClick={()=>void collect('farmTool')}>Collect spare farm tool</button>}
   {spareCarts&&<button type="button" className="hw-btn-wide" disabled={equipmentBusy||equipmentRuns.some(u=>u.townEquipmentRun?.kind==='cart')} onClick={()=>void collect('cart')}>Collect spare cart</button>}
   {equipmentNote&&<p role="status">{equipmentNote}</p>}
  </GameDisclosure></section>}
  <section className="hw-card"><GameDisclosure label="Shared empire stores"><p className="hw-sub">These supplies are shared, not separate town inventories.</p>
   <dl className="hw-local-stats">{Object.entries(town.communal).map(([k,v])=><div key={k}><dt>{k==='wood'?'Logs':k}</dt><dd>{fmt(v)}</dd></div>)}</dl>
  </GameDisclosure></section>
 </>;
 if(page==='food')return <section className="hw-card">
  <h3>Food production</h3>
  <dl className="hw-local-stats"><div><dt>Delivered / min</dt><dd>{town.hasFoodHistory?rate(town.localFood):'Measuring'}</dd></div><div><dt>Demand / min</dt><dd>{rate(town.demandPerMinute)}</dd></div><div><dt>Balance / min</dt><dd className={town.hasFoodHistory?town.foodBalancePerMinute<0?'t-warn':'t-good':''}>{town.hasFoodHistory?rate(town.foodBalancePerMinute):'—'}</dd></div><div><dt>Food workers</dt><dd>{town.foodWorkers}</dd></div><div><dt>Annual crop estimate</dt><dd>{fmt(town.annualCropPotential)}</dd></div></dl>
  <h4>Farms and food sites</h4>
  {buildings.filter(b=>['farm','hearth','oven','dock','smokehouse','grindingStone','watermill','windmill','threshingFloor','pen'].includes(b.type)).map(b=><button type="button" key={b.id} className="hw-btn-wide" onClick={()=>{engine.focusMinimap(b.x,b.z);engine.pushHud();onClose();}}><LocateFixed size={17}/>{BUILDINGS[b.type].name}{!g.finished(b)?' · Building':''}</button>)}
 </section>;
 if(page==='camp')return <section className="hw-card"><h3>Buildings · {buildings.length}</h3><div className="hw-local-residents">{buildings.map(b=><button type="button" key={b.id} onClick={()=>{engine.focusMinimap(b.x,b.z);engine.pushHud();onClose();}}>{BUILDINGS[b.type].name}<small>{!g.finished(b)?'Building':'Locate'}</small></button>)}</div></section>;
 const record=g.state.settlements?.halls.find(h=>h.hall===hallId);
 const purpose=record?townPurposeRow(g,hallId):null;
 const idleIds=new Set(scopeIdle(g,hallId).map(u=>u.id));
 const garments=clothedPeople(g).filter(u=>people.some(p=>p.id===u.id));
 const warm=garments.filter(u=>usableSet(u.garment,false)||usableSet(u.spareGarment,false)).length;
 return <section className="hw-card"><h3>Residents · {people.length}</h3>{record&&record.hall!==g.state.settlements?.capital&&<label className="hw-row">Work <select aria-label="Work of the town" value={purpose?.id??''} onChange={e=>void engine.dispatch({kind:'town-purpose',hall:hallId,purpose:(e.target.value||undefined) as Good|'all'|undefined})}><option value="">{purpose?.now&&!purpose.id?'Auto · '+purpose.now:'Auto'}</option>{purpose?.options.map(o=><option key={o.id} value={o.id}>{o.label}</option>)}</select></label>}<p>{people.filter(p=>idleIds.has(p.id)).length} idle · {town.foodWorkers} gathering food · {warm}/{garments.length} warm outfits</p>
  <div className="hw-local-residents">{people.map(u=><button key={u.id} type="button" onClick={()=>{focusResident(engine,u);onClose();}}>{personName(u)}<small>{JOB_LABEL[u.order]??u.order}{u.job?' · '+u.job:''}</small></button>)}</div>
 </section>;
}
