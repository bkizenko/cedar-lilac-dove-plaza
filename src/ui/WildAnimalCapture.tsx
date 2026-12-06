import {useState} from 'react';
import type {Engine} from '../game/engine';
import type {Game} from '../game/sim';
import type {Critter} from '../game/types';
import {MAX_LEAD_METERS,BOX_CAPTURE_HINT,boxCaptureCommands} from '../game/boxCapture';
import {liveSelectedAnimals} from '../game/animalSelection';
import {herdRules,HERD_SPECIES,canPenWild} from '../game/animalSpecies';
import {useLifecycleAction} from './useLifecycleAction';
type HerdSpecies=typeof HERD_SPECIES[number]|'boar';
export {MAX_LEAD_METERS};
export type WildCaptureOffer={species:HerdSpecies;penId:number;distance:number;food:number;hands:number}|{species:string;reason:string};
/** What capturing the selected wild animal would take, read only from real pens, food and selected hands. */
export function wildCaptureOffer(g:Game,animal:Critter|null|undefined):WildCaptureOffer|null{
 if(!animal||animal.hp<=0||!g.state.wildlife.includes(animal))return null;
 const species=animal.species;
 if(!canPenWild(g,species))return{species,reason:`A wild ${species} cannot be penned — select hunters, then click it to hunt`};
 const pens=g.state.buildings.filter(b=>b.team===0&&b.type==='pen'&&b.hp>0&&g.finished(b)).map(b=>({b,d:Math.hypot(b.x-animal.x,b.z-animal.z)})).sort((a,b)=>a.d-b.d);
 if(!pens.length)return{species,reason:'Build a pasture pen first — captured animals need somewhere to live'};
 const near=pens.find(p=>p.d<MAX_LEAD_METERS);
 if(!near)return{species,reason:`Nearest pen is ${Math.round(pens[0].d)} m away — handlers will not lead animals home from beyond ${MAX_LEAD_METERS} m`};
 const hands=g.state.units.filter(u=>u.team===0&&u.hp>0&&u.selected&&u.type==='worker'&&!u.militia).length;
 return{species:species as HerdSpecies,penId:near.b.id,distance:Math.round(near.d),food:herdRules(species).tamingFood,hands};
}
export function WildAnimalCapture({engine}:{engine:Engine}){
 const g=engine.game,action=useLifecycleAction(engine),[feedback,setFeedback]=useState(''),epoch=engine.dispatchEpoch;
 const group=liveSelectedAnimals(g).filter(a=>g.state.wildlife.includes(a));
 if(group.length>1){
  const orders=boxCaptureCommands(g,group);
  if(!orders.length)return <p className="mt-1.5 text-[11px] leading-snug text-parchment-dim" role="note">{`${group.length} wild animals selected — select hunters, then click one to hunt. A finished pen within ${MAX_LEAD_METERS} m lets you capture herd animals.`}</p>;
  return <div className="mt-2">
   <button type="button" className="min-h-11 w-full rounded-md border border-bronze/40 px-3 text-left" disabled={action.busy} onClick={()=>{if(engine.disposed||engine.dispatchEpoch!==epoch)return;void action.run(async()=>{let accepted=0,reason='';for(const o of orders){const r=await engine.dispatch(o);if(r.accepted)accepted++;reason=r.reason;}return{accepted:accepted>0,reason:accepted?`Capture ordered for ${accepted} of ${orders.length}`:reason,epoch:engine.dispatchEpoch};},reply=>{if(reply.epoch===epoch&&engine.dispatchEpoch===epoch)setFeedback(reply.reason);});}}>
    Capture {orders.length} of the {group.length} selected
    <span className="block text-[11px] text-parchment-dim">each to its nearest pen · feed, a free handler and room are judged per animal · may refuse</span>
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
   {offer.species==='boar'?'Tame this boar (into pigs)':`Capture this ${offer.species}`}
   <span className="block text-[11px] text-parchment-dim">{offer.food} food · pen {offer.distance} m away · {offer.hands>1?`${offer.hands} selected hands work the herd`:'nearest free handler'} · may refuse</span>
  </button>
  <p className="mt-1 text-[11px] leading-snug text-parchment-dim" role="note">{BOX_CAPTURE_HINT}</p>
  {feedback&&<p className="mt-1 text-[11px] leading-snug" role="status">{feedback}</p>}
 </div>;
}
