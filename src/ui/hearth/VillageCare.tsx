import {useState} from 'react';
import {scopeBuildings,scopePeople} from './settlementScope';
import {clothedPeople,clothingBare} from '@/game/clothingDemand';
import {usableSet} from '@/game/wardrobeTarget';
import {PawPrint,Shirt,MapPin} from 'lucide-react';
import type {Engine} from '../../game/engine';
import type {EngineDispatchCommand} from '../../game/engineDispatch';
import {householdSites,householdCost} from '../../game/householdBuild';
import {buildingEraIssue} from '../../game/methodGates';
import {planStatus} from '../../game/construction';
import {penAnimals} from '../../game/husbandry';
import {wardrobe} from '../../game/hideClothing';
import {wardrobeTarget} from '../../game/wardrobeTarget';
import {HusbandryControls} from '../HusbandryControls';
import {ClothingCard} from '../ClothingCard';
import {useLifecycleAction} from '../useLifecycleAction';
import './villageCare.css';

export function VillageCare({engine,hallId=null,onClose,page}:{engine:Engine;hallId?:number|null;onClose:()=>void;page:'animals'|'clothing'}){
 const [picked,pick]=useState<number>(),[message,say]=useState(''),action=useLifecycleAction(engine);
 const g=engine.game,s=g.state,animals=page==='animals',type=animals?'pen':'tailor';
 const localIds=new Set(scopeBuildings(g,hallId).map(b=>b.id));
 const sites=householdSites(g,type).filter(b=>localIds.has(b.id)),ready=sites.filter(b=>g.finished(b));
 const b=sites.find(b=>b.id===picked)??ready[0]??sites[0],site=b&&g.finished(b)?b:undefined;
 const gate=b?null:buildingEraIssue(g,type),epoch=engine.dispatchEpoch;
 const send=(command:EngineDispatchCommand)=>{
  say('');
  void action.run(()=>engine.dispatch(command,{selectedUnitIds:[]},{notice:false}),reply=>{
   if(epoch!==engine.dispatchEpoch||reply.epoch!==epoch)return;
   say(reply.accepted?'':reply.reason);engine.pushHud();
  });
 };
 const wGlobal=animals?undefined:wardrobe(g),target=animals?undefined:wardrobeTarget(g),active=!!s.keepWardrobe;
 const peopleIds=new Set(scopePeople(g,hallId).map(u=>u.id)),localWardrobe=clothedPeople(g).filter(u=>peopleIds.has(u.id));
 const w=wGlobal&&hallId!==null?{...wGlobal,covered:localWardrobe.filter(u=>!clothingBare(u)).length,total:localWardrobe.length}:wGlobal;
 const localSetCount=(light:boolean)=>localWardrobe.filter(u=>usableSet(u.garment,light)||usableSet(u.spareGarment,light)||usableSet(u.garmentRepair?.garment,light)).length;

 const place=()=>{onClose();engine.setPlacing(type);engine.pushHud();};
 const locate=()=>{if(b){onClose();engine.focusMinimap(b.x,b.z);engine.pushHud();}};
 return <section className="hw-care" aria-label={animals?'Manage animals':'Manage clothing'}>
  <div className="hw-card hw-care-card">
   <header>
    <span className="hw-medal" aria-hidden="true">{animals?<PawPrint/>:<Shirt/>}</span>
    <div><h2>{animals?'Animals':'Clothing'}</h2>
     {animals?(!site&&<small>A keeper catches wild animals and tends the herd.</small>):w&&<small>{w.covered} of {w.total} clothed · {w.ready} warm outfits {hallId!==null?'shared':'in store'}</small>}
    </div>
    {animals&&sites.length>1&&<select value={b.id} aria-label="Choose pen" onChange={e=>pick(Number(e.target.value))}>
     {sites.map((p,i)=><option key={p.id} value={p.id}>Pen {i+1} · {g.finished(p)?penAnimals(g,p.id).length+' animals':'building'}</option>)}
    </select>}
    {b&&!engine.firstPerson?.active&&<button type="button" className="hw-care-locate" onClick={locate}><MapPin size={17}/>Show on map</button>}
   </header>
   {!b&&(gate?<p className="hw-care-next">{gate}</p>:<div className="hw-care-actions">
    {hallId===null&&<button type="button" className="is-primary" disabled={action.busy||!!s.ended} onClick={()=>send({kind:'build-household',building:type})}>{animals?'Build animal pen':'Build clothing shelter & clothe everyone'} · {householdCost(g,type)}</button>}
    <button type="button" onClick={place}>{hallId===null?'Choose spot':animals?'Build local pen':'Build local clothing shelter'}</button>
   </div>)}
   {b&&!site&&<div className="hw-care-actions"><span role="status" className="hw-care-next">{planStatus(g,b)}</span>
    {!s.units.some(u=>u.team===0&&u.hp>0&&(u.buildOrder===b.id||u.sitePreparationId===b.id))&&!b.sitePreparation?.paused&&<button type="button" disabled={action.busy} onClick={()=>send({kind:'order-construction',buildingId:b.id})}>Send builders</button>}
    {b.sitePreparation?.paused&&<button type="button" disabled={action.busy} onClick={()=>send({kind:'site-preparation-pause',buildingId:b.id,paused:false})}>Resume clearing</button>}
   </div>}
   {animals&&site&&<HusbandryControls engine={engine} pen={site.id}/>}
   {!animals&&target&&w&&<>
    <div className="hw-care-stock">{([['Warm outfits',hallId===null?target.total-target.missingWarm:localSetCount(false)],['Light outfits',hallId===null?target.total-target.missingLight:localSetCount(true)]] as const).map(([label,n])=>
     <div key={label}><div><b>{label}</b><span>{Math.min(n,hallId===null?target.total:localWardrobe.length)} / {hallId===null?target.total:localWardrobe.length}</span></div><progress aria-label={label} max={Math.max(1,hallId===null?target.total:localWardrobe.length)} value={Math.min(n,hallId===null?target.total:localWardrobe.length)}/></div>)}</div>
    {(site||active||w.ready>0)&&<div>
     <div className="hw-care-actions"><button type="button" className={active?'':'is-primary'} disabled={action.busy||!!s.ended}
      aria-pressed={active} onClick={()=>send({kind:'outfit-village',enabled:!active,standing:true})}>{active?'Stop automatic clothing':hallId===null?'Keep everyone clothed':'Clothe whole empire'}</button></div>
     <p className="hw-sub" role="status">{active?
      !target.missingWarm&&!target.missingLight?'Everyone is supplied. Worn clothes will be replaced.':
      w.sewing?'Sewing warm clothes.':w.packed?'Collecting finished clothes.':!site?(b?'Clothing starts once the shelter is ready.':'Build a clothing shelter to sew more.'):
      target.missingWarm&&!w.canSew?'Waiting for hides from wild animals. Your herd is safe.':target.missingWarm?'Preparing warm clothes.':'Preparing light clothes from plant fibre.':
      'Villagers make and collect a warm outfit and a light outfit each.'}</p>
    </div>}
   </>}
   {(message||action.error)&&<p role="status">{action.error||message}</p>}
  </div>
  {!animals&&(hallId===null||site)&&<ClothingCard engine={engine} tailor={site}/>}
 </section>;
}
