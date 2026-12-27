import {useState} from 'react';
import type {Engine} from '../game/engine';
import type {Game} from '../game/sim';
import type {Critter} from '../game/types';
import {MAX_LEAD_METERS,boxCaptureCommands} from '../game/boxCapture';
import {liveSelectedAnimals} from '../game/animalSelection';
import {herdRules,HERD_SPECIES,canPenWild} from '../game/animalSpecies';
import {huntOffer,huntersOn} from '../game/huntOrder';
import {useLifecycleAction} from './useLifecycleAction';
type HerdSpecies=typeof HERD_SPECIES[number]|'boar';
export {MAX_LEAD_METERS};
export type WildCaptureOffer={species:HerdSpecies;penId:number;distance:number;food:number;hands:number}|{species:string;reason:string};
/** What capturing the selected wild animal would take, read only from real pens, food and selected hands. */
export function wildCaptureOffer(g:Game,animal:Critter|null|undefined):WildCaptureOffer|null{
 if(!animal||animal.hp<=0||!g.state.wildlife.includes(animal))return null;
 const species=animal.species;
 if(!canPenWild(g,species))return{species,reason:`A ${species} cannot be tamed`};
 const pens=g.state.buildings.filter(b=>b.team===0&&b.type==='pen'&&b.hp>0&&g.finished(b)).map(b=>({b,d:Math.hypot(b.x-animal.x,b.z-animal.z)})).sort((a,b)=>a.d-b.d);
 if(!pens.length)return{species,reason:'Taming needs a pen'};
 const near=pens.find(p=>p.d<MAX_LEAD_METERS);
 if(!near)return{species,reason:`The nearest pen is too far: ${Math.round(pens[0].d)} m`};
 const hands=g.state.units.filter(u=>u.team===0&&u.hp>0&&u.selected&&u.type==='worker'&&!u.militia).length;
 return{species:species as HerdSpecies,penId:near.b.id,distance:Math.round(near.d),food:herdRules(species).tamingFood,hands};
}
/** The Hunt and Clear-hunt actions for one selected wild animal (sits inside Contact & orders). Who goes, and why not, comes from game/huntOrder. */
export function WildAnimalHunt({engine,animal}:{engine:Engine;animal:Critter}){
 const g=engine.game,action=useLifecycleAction(engine),[feedback,setFeedback]=useState(''),epoch=engine.dispatchEpoch;
 if(!g.state.wildlife.includes(animal)||(animal.hp<=0&&!huntOffer(g,animal).ok))return null;
 const offer=huntOffer(g,animal),on=huntersOn(g,animal).length;
 const send=(command:Parameters<Engine['dispatch']>[0])=>{if(engine.disposed||engine.dispatchEpoch!==epoch)return;void action.run(()=>engine.dispatch(command),reply=>{if(reply.epoch===epoch&&engine.dispatchEpoch===epoch)setFeedback(reply.reason);});};
 const button='min-h-11 w-full rounded-md border border-bronze/40 px-3 text-left disabled:opacity-50';
 return <div className="mt-2" aria-label="Hunt orders">
  {offer.ok?<button type="button" className={button} title={offer.note||undefined} disabled={action.busy} onClick={()=>send({kind:'hunt-animal',animalId:animal.id})}>
   {offer.verb} · {offer.hunters.length} {offer.hunters.length===1?'hunter':'hunters'}
  </button>:<>
   <button type="button" className={button} disabled>{animal.hp>0?'Hunt':'Butcher'}</button>
   <p className="mt-1 text-[11px] leading-snug" role="note">{offer.reason}{offer.suggest?` · ${offer.suggest}`:''}</p>
  </>}
  {on>0&&<button type="button" className={`${button} mt-1`} disabled={action.busy} onClick={()=>send({kind:'clear-orders',animalId:animal.id})}>
   Call off · {on}
  </button>}
  {feedback&&<p className="mt-1 text-[11px] leading-snug" role="status">{feedback}</p>}
 </div>;
}
export function WildAnimalCapture({engine}:{engine:Engine}){
 const lead=engine.game.selectedCritter;
 return <>{lead&&engine.game.state.wildlife.includes(lead)&&<WildAnimalHunt engine={engine} animal={lead}/>}<WildAnimalTame engine={engine}/></>;
}
/** Tame / Pen: capture herd animals (and boar into pigs) into a near pen, or say why the animal cannot be. */
function WildAnimalTame({engine}:{engine:Engine}){
 const g=engine.game,action=useLifecycleAction(engine),[feedback,setFeedback]=useState(''),epoch=engine.dispatchEpoch;
 const group=liveSelectedAnimals(g).filter(a=>g.state.wildlife.includes(a));
 if(group.length>1){
  const orders=boxCaptureCommands(g,group);
  if(!orders.length)return <p className="mt-1.5 text-[11px] leading-snug text-parchment-dim" role="note">{'Taming needs a pen nearby'}</p>;
  return <div className="mt-2">
   <button type="button" className="min-h-11 w-full rounded-md border border-bronze/40 px-3 text-left" disabled={action.busy} onClick={()=>{if(engine.disposed||engine.dispatchEpoch!==epoch)return;void action.run(async()=>{let accepted=0,reason='';for(const o of orders){const r=await engine.dispatch(o);if(r.accepted)accepted++;reason=r.reason;}return{accepted:accepted>0,reason:accepted?`Capture ordered for ${accepted} of ${orders.length}`:reason,epoch:engine.dispatchEpoch};},reply=>{if(reply.epoch===epoch&&engine.dispatchEpoch===epoch)setFeedback(reply.reason);});}}>
    Capture {orders.length} of the {group.length} selected
   </button>
   {feedback&&<p className="mt-1 text-[11px] leading-snug" role="status">{feedback}</p>}
  </div>;
 }
 const offer=wildCaptureOffer(g,g.selectedCritter);
 if(!offer)return null;
 if('reason' in offer)return <p className="mt-1.5 text-[11px] leading-snug text-parchment-dim" role="note">{offer.reason}</p>;
 const run=()=>{if(engine.disposed||engine.dispatchEpoch!==epoch)return;void action.run(()=>engine.dispatch({kind:'husbandry-order',penId:offer.penId,action:'capture',species:offer.species,animalId:g.selectedCritter!.id,...(offer.hands>1?{group:true}:{})}),reply=>{if(reply.epoch===epoch&&engine.dispatchEpoch===epoch)setFeedback(reply.reason);});};
 return <div className="mt-2">
  <button type="button" className="min-h-11 w-full rounded-md border border-bronze/40 px-3 text-left" disabled={action.busy} onClick={run}>
   Tame · {offer.food} food
  </button>
  {feedback&&<p className="mt-1 text-[11px] leading-snug" role="status">{feedback}</p>}
 </div>;
}
