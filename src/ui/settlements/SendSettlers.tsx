import {useState} from 'react';
import {Footprints} from 'lucide-react';
import type {Engine} from '../../game/engine';
import {hallRequirements} from '../../game/settlements/foundingCard';
import {useLifecycleAction} from '../useLifecycleAction';
import './sendSettlers.css';

/** Open a charter without selecting a worker, choosing land or changing Auto. */
export function SendSettlers({engine}:{engine:Engine}){
 const g=engine.game,towns=g.state.settlements;
 if(!towns)return null;
 return <SendOrder key={engine.dispatchEpoch} engine={engine}/>;
}
function SendOrder({engine}:{engine:Engine}){
 const [message,setMessage]=useState('');
 const action=useLifecycleAction(engine),epoch=engine.dispatchEpoch;
 const g=engine.game,surveys=g.state.settlements?.parties?.filter(p=>p.survey)??[],party=surveys[0];
 const bill=hallRequirements(g,party?.site);
 const submit=(recall?:number)=>{
  if(engine.dispatchEpoch!==epoch||engine.disposed)return;
  setMessage('');
  void action.run(()=>engine.dispatch(recall!==undefined?{kind:'recall-settlers',partyId:recall}:{kind:'send-settlers'},{selectedUnitIds:[]},{notice:false}),r=>{
   if(r.epoch!==epoch||engine.dispatchEpoch!==epoch)return;
   setMessage(r.accepted&&recall===undefined?'':r.reason);
   engine.pushHud();
  });
 };
 const status=action.error||message||(!party?bill.issue:undefined);
 return <div className="hw-send-settlers" role="group" aria-label="Settle a new town">
  <div>
   <button type="button" className='hw-primary' disabled={action.busy||!!bill.issue} onClick={()=>submit()}>
    <Footprints size={19} aria-hidden="true"/>Send settlers
   </button>
   <small>{bill.bill}</small>
  </div>
  {surveys.map(p=><div key={p.id}><small>{p.waitingFor||'Surveying frontier'}</small><button type='button' className='hw-hl-link' disabled={action.busy} onClick={()=>submit(p.id)}>Cancel</button></div>)}

  {status&&<small role="status">{status}</small>}
 </div>;
}
