import {useState} from 'react';
import type {Engine} from '../game/engine';
import type {Building} from '../game/types';
import {hideFinishes,hidePreparation,type HideFinish} from '../game/hidePreparation';
import {useLifecycleAction} from './useLifecycleAction';

export function PrepareHides({engine,yard}:{engine:Engine;yard:Building}){
 const action=useLifecycleAction(engine),epoch=engine.dispatchEpoch,g=engine.game;
 const [message,say]=useState('');
 if(yard.type!=='butcher'||yard.team!==0||!g.finished(yard))return null;
 function order(recipe:HideFinish){
  if(engine.disposed||engine.dispatchEpoch!==epoch)return;
  const {command,issue,label}=hidePreparation(g,yard,recipe);
  if(!command){say(issue??'Workshop unavailable.');return;}
  void action.run(()=>engine.dispatch(command,{selectedUnitIds:[],selectedBuildingId:yard.id},{notice:false}),result=>{
   if(result.epoch!==engine.dispatchEpoch)return;
   say(result.accepted?label+' ordered.':result.reason);
  });
 }
 return <section className="hw-card space-y-2 text-sm" aria-label="Prepare hides">
  <h4>Prepare hides</h4>
  <p>Workers clean the hide and make any missing tannin.</p>
  <div className="grid gap-2" style={{gridTemplateColumns:'repeat(auto-fit,minmax(min(100%,9rem),1fr))'}}>
   {hideFinishes.map(recipe=>{
    const row=hidePreparation(g,yard,recipe);
    return <div key={recipe}>
     <button type="button" className="min-h-11 w-full rounded-md border border-bronze/40 px-2 py-1 disabled:opacity-50"
      disabled={!row.command||action.busy||!!g.state.ended} onClick={()=>order(recipe)}>{row.label}</button>
     <small className="block">{row.issue??row.cost}</small>
    </div>;
   })}
  </div>
  {(action.error||message)&&<p role="status">{action.error||message}</p>}
 </section>;
}
