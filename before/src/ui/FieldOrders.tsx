import {fieldNote} from '../game/eras/iron/index';
import {useState} from 'react';
import {LocateFixed,Package,Wheat} from 'lucide-react';
import type {Engine} from '../game/engine';
import type {EngineDispatchCommand} from '../game/engineDispatch';
import type {Building} from '../game/types';
import {describeField,fieldTransit,type FieldTransit} from '../game/fieldTransit';
import {fieldStage} from '../game/productionReport';
import {focusResident} from './hearth/settlementScope';

type FieldAction=Extract<EngineDispatchCommand,{kind:'field-order'}>['action'];
export async function orderField(engine:Engine,buildingId:number,action:FieldAction){
 const epoch=engine.sessionEpoch;
 try{
  const result=await engine.dispatch({kind:'field-order',buildingId,action},undefined,{notice:false});
  if(engine.sessionEpoch!==epoch)return;
  engine.presentationNotice(result.reason,result.accepted?2:4);
  engine.pushHud();
 }catch{
  if(engine.sessionEpoch===epoch)engine.presentationNotice('Field order interrupted · check the crew before retrying',4);
 }
}

/** Same action in the selected field and the food supply readout. A carrier
 * keeps the real load, so finding them also shows where to repair the route. */
export function FieldOrders({engine,row,onLocate}:{engine:Engine;row:FieldTransit;onLocate?:()=>void}){
 const [pending,setPending]=useState<FieldAction|null>(null);
 const {field:b,assigned,slots,blockedCarrier,firstCarrier}=row;
 const {stage,action,c:crop}=fieldStage(engine.game,b);
 const staff=!!action&&assigned<slots;
 const send=(action:FieldAction)=>{if(pending)return;setPending(action);void orderField(engine,b.id,action).finally(()=>setPending(null));};
 const carrier=blockedCarrier??firstCarrier;
 const status=describeField(row);
 return <div className="space-y-2" role="group" aria-label="Field crew">
  <p className="hw-sub">{pending?'Sending order…':status||`${stage} · ${crop?.kind??b.cropType??'grain'}`}{!pending&&(staff||assigned>0)?` · ${assigned}/${slots} farmers`:''}</p>
  <div className="flex flex-wrap gap-2">
   {carrier&&<button type="button" className={blockedCarrier?'hw-primary':'hw-btn-wide'} onClick={()=>{focusResident(engine,carrier);onLocate?.();}}><LocateFixed size={20}/>{blockedCarrier?'Find stranded carrier':'Find carrier'}</button>}
   {row.loading>0&&!blockedCarrier&&<button type="button" className="hw-primary" disabled={!!pending} onClick={()=>send('deliver')} title="Send what has been cut to stores now. Uncut crops stay in the field."><Package size={20}/>Deliver now</button>}
   {staff&&!blockedCarrier&&<button type="button" className={row.loading?'hw-btn-wide':'hw-primary'} disabled={!!pending} onClick={()=>send('staff')} title="Send available local workers to open rows"><Wheat size={20}/>{assigned?'Add farmers':action+' field'}</button>}
   {row.releasable>0&&<button type="button" className="hw-btn-wide" disabled={!!pending} onClick={()=>send('release')} title="Free these farmers for other work. Anyone carrying a load will finish the delivery first.">Release crew{row.loading+row.moving+row.blocked>0?' · finish deliveries':''}</button>}
  </div>
 </div>;
}
export function SelectedFieldOrders({engine,field}:{engine:Engine;field:Building}){
 const row=fieldTransit(engine.game,[field]).get(field.id);
 const note=fieldNote(engine.game,field);
 return row||note?<>{note&&<p role="status" className="text-xs text-parchment-dim">{note}</p>}{row&&<FieldOrders engine={engine} row={row}/>}</>:null;
}
