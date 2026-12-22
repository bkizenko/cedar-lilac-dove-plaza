import {useMemo,useState} from 'react';
import type {Engine} from '../game/engine';
import {planClay,POTTERY_RULES} from '../game/pottery';

export const clayOrderCommand=(plan:ReturnType<typeof planClay>)=>plan.action&&plan.deposit?{kind:'request-clay' as const,depositId:plan.deposit.id}:null;

/** Both the selected bank and the pottery recipe send one validated order.
 * The owner chooses the worker at the time of the command. */
export function ClayOrderButton({engine,bank,disabled=false,refresh}:{engine:Engine;bank?:ReturnType<typeof planClay>;disabled?:boolean;refresh?:()=>void}){
 const g=engine.game;
 const [pending,setPending]=useState(false),[message,setMessage]=useState(''),[revision,bump]=useState(0);
 const plan=useMemo(()=>bank??planClay(g),[bank,g,g.state,g.state.clay?.deposits.length,Math.floor(g.state.time),revision]);
 const dig=async()=>{
  const command=clayOrderCommand(plan);
  if(!command||pending||disabled)return;
  const epoch=engine.dispatchEpoch;
  setPending(true);
  try{
   const result=await engine.dispatch(command,{selectedUnitIds:[]},{notice:false});
   if(engine.dispatchEpoch===epoch){setMessage(result.accepted?'':result.reason);bump(n=>n+1);refresh?.();}
  }catch{setMessage('Could not send the order. Check the village is still open.');}
  finally{setPending(false);}
 };
 return <div className="space-y-1">
  {plan.action&&<button type="button" className="hw-ctl-s min-h-10 rounded-md border border-bronze/40 px-2" disabled={disabled||pending||!!g.state.ended} onClick={()=>void dig()}>{plan.action} · {POTTERY_RULES.clayBatch} per trip</button>}
  <p className="text-parchment-dim" role="status">{plan.issue||message||(POTTERY_RULES.digSeconds+' game seconds to dig, plus travel.')} · {g.tribe(0).items?.clay??0} clay in store</p>
 </div>;
}
