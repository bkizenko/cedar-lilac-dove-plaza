import {useState} from 'react';
import {DOMESTICATION_RULES,domesticationReport} from '../game/domestication';
import {animalHandlingLines} from './animalHandling';
import {useLifecycleAction} from './useLifecycleAction';
import type {HusbandryCommand} from '../game/husbandryCommands';
import {penConditions} from './penConditions';
import {penHarvestReport,PEN_POLICIES} from '../game/penPolicy';
import {HerdGuide} from './HerdGuide';
import {herdRules,canPenWild,herdMaturity,herdGestation,PENNABLE_WILD,penKind,PACK_SPECIES} from '../game/animalSpecies';
import {slaughterYield} from '../game/penNutrition';
import {insidePen} from '../game/penGeometry';
import {personName} from '../game/people';
import {PACK_HARNESS_RULES} from '../game/packAnimalState';
import {captureHandler,searchSpecies,goatSearchOrderLabel,type CaptureSpecies} from '../game/animalOrders';
import type {Engine} from '../game/engine';
import {HERD,penAnimals} from '../game/husbandry';

import {BOX_CAPTURE_HINT} from '../game/boxCapture';
import {animalProcessingEnabled} from '../game/production';
const policyNames={keep:'Keep',harvest:'Milk & shear',surplus:'Cull surplus'};
const policyInfo={keep:'Care and breed only',harvest:'Collect milk and fleece. Keep every animal.',surplus:'Milk and shear. Cull spare adult goats, sheep and pigs when overcrowded or to make room for a birth.'};
export function HusbandryControls({engine,pen}:{engine:Engine;pen:number}) {
 return <HusbandryControlsInner key={`${engine.dispatchEpoch}:${pen}`} engine={engine} pen={pen}/>;
}
function HusbandryControlsInner({engine,pen}:{engine:Engine;pen:number}) {
 const action=useLifecycleAction(engine),[feedback,setFeedback]=useState(''),epoch=engine.dispatchEpoch;
 const g=engine.game,b=g.state.buildings.find(b=>b.id===pen&&b.team===0&&b.type==='pen'&&g.finished(b));
 if(!b)return null;
 const animals=penAnimals(g,pen),handling=domesticationReport(g,0);
 const {pasture,grazing,occupied,reserved,capacity,meters,issue,next}=penConditions(g,b,animals);
 const harvest=penHarvestReport(g,b);
 const adult=(a:typeof animals[number])=>g.state.time-a.born>=herdMaturity(a.species,g.state);
 const freeAdult=animals.filter(a=>adult(a)&&!g.state.units.some(u=>u.hp>0&&u.husbandryWork?.animal===a.id));
 const ready=freeAdult.filter(a=>insidePen(b,a.x,a.z));
 const hands=g.state.units.filter(u=>u.team===0&&u.hp>0);
 const care=hands.filter(u=>u.husbandryWork?.pen===pen&&u.husbandryWork.action==='care');
 const pausedKeeper=care.find(u=>u.husbandryWork?.paused&&['idle','hold'].includes(u.order)),keeper=care.find(u=>!u.husbandryWork?.paused)??pausedKeeper;
 const pausedTask=(task:string)=>hands.find(u=>u.husbandryWork?.pen===pen&&u.husbandryWork.action===task&&u.husbandryWork.paused);
 const pausedShearer=pausedTask('shear'),pausedSlaughter=pausedTask('slaughter');
 const pausedPack=hands.filter(u=>u.husbandryWork?.pen===pen&&u.husbandryWork.action==='pack'&&u.husbandryWork.paused);
 const incoming=hands.filter(u=>u.packPastureOrder?.pen===pen);
 const handler=hands.filter(u=>u.type==='worker'&&!u.prisoner&&u.haulage==='pack'&&u.packAnimal&&u.packAnimal.hp>0&&!u.packPastureOrder).sort((a,c)=>Math.hypot(a.x-b.x,a.z-b.z)-Math.hypot(c.x-b.x,c.z-b.z))[0];
 const q=b.goatSearch,kind=searchSpecies(b),active=!!q&&!['complete','exhausted'].includes(q.state);
 const scout=active?hands.find(u=>u.goatSearchPen===pen)??captureHandler(g,b,kind):undefined;
 const task=scout?.tamingWork;
 const status=active&&scout&&task&&!task.paused?
  (g.state.livestock?.some(a=>a.id===task.animal)?'Leading '+kind+' home':task.progress>0?'Taming '+kind+' · '+Math.floor(100*task.progress/herdRules(kind).tamingSeconds)+'%':'Approaching '+kind):
  active&&scout?.exploreAfterDelivery&&q?.reason!=='food'?'Packing for '+kind:goatSearchOrderLabel(b);
 const species=PENNABLE_WILD.filter(s=>canPenWild(g,s));
 const name=(s:string)=>s[0].toUpperCase()+s.slice(1);
 const herd=species.filter(s=>animals.some(a=>a.species===penKind(s)));
 const hideProcessing=herd.length>0&&animalProcessingEnabled(g,0),rawMeat=hideProcessing&&!!b.penPolicy;
 const inTransit=hands.filter(u=>u.husbandryWork?.pen===pen&&u.husbandryWork.phase==='deliver').flatMap(u=>[
  u.carry>0&&u.carryFood==='milk'?Math.floor(u.carry)+' milk':'',
  u.carry>0&&u.carryFood==='meat'?Math.floor(u.carry)+(u.rawHuntMeat?' raw meat':' meat'):'',
  u.itemCargo?.rawMeat?u.itemCargo.rawMeat+' raw meat':'',
  u.itemCargo?.rawWool?u.itemCargo.rawWool+' fleece':'',
  u.itemCargo?.rawHide?u.itemCargo.rawHide+' hides':''
 ]).filter(Boolean);
 const dairy=herd.some(s=>herdRules(s).milkPerSecond>0);
 const outputs=[dairy?harvest.milk+' milk':'',herd.includes('sheep')?harvest.wool+' fleece':'',harvest.surplus?harvest.surplus+' surplus':''].filter(Boolean);
 const clipping=ready.some(a=>a.species==='sheep'&&(a.fleece?.units||0)>=1);
 const step=pausedKeeper?'Resume the keeper':b.keeperPaused?'Assign a keeper to resume care':
  !animals.length&&active?'':issue||((harvest.milk||harvest.wool)&&b.penPolicy==='keep'?'Choose Milk & shear to collect':next);
 const run=(command:Omit<HusbandryCommand,'kind'|'penId'>)=>{
  if(engine.disposed||engine.dispatchEpoch!==epoch)return;
  setFeedback('');
  void action.run(()=>engine.dispatch({kind:'husbandry-order',penId:pen,...command}),reply=>{
   if(reply.epoch===epoch&&engine.dispatchEpoch===epoch&&!reply.accepted&&reply.reason!==goatSearchOrderLabel(b))setFeedback(reply.reason);
  });
 };
 const capture=(s:CaptureSpecies)=>{
  const rules=herdRules(s),running=captureHandler(g,b,s),paused=!!running?.tamingWork?.paused;
  const queued=!!q?.pending?.includes(s),current=active&&kind===s;
  const cancel=queued||current&&!paused;
  const label=name(penKind(s)),text=paused?'Resume '+label:label;
  const alive=g.state.wildlife.some(a=>a.hp>0&&a.species===s);
  const full=capacity-occupied-reserved<rules.places;
  const detail=paused?'Resume':queued?'Queued':current?'Cancel':running?'Handling':!alive?'No wild herd':full?'Needs '+rules.places+' places':rules.tamingFood+' food';
  const hint=s==='boar'?'A boar can injure a handler. It becomes a pig and needs plant feed.':s==='sheep'?'Fleece for wool':s==='cattle'||s==='goat'?'Milk from mothers':s==='ox'?'Draft work':'Pack transport';
  return <button type="button" key={s} disabled={!!running&&!paused&&!current||!cancel&&!paused&&(!alive||full)} aria-label={cancel?'Cancel search for '+s:paused?'Resume '+s+' capture':'Find and capture '+s}
   title={cancel?'Cancel search':hint+' · '+rules.places+(rules.places===1?' place':' places')+' · '+rules.tamingFood+' food per try'} onClick={()=>run({action:cancel?'cancel-search':'search',species:s})}>
   {text}<span>{detail}</span>
  </button>;
 };
 return <div className="craft-group hw-pen"><fieldset className="craft-options" disabled={action.busy}>
  <header className="hw-pen-summary">
   <strong>{herd.length?herd.map(s=>name(penKind(s))+' ×'+animals.filter(a=>a.species===penKind(s)).length).join(' · '):'Empty pen'}</strong>
   <span>{occupied}/{capacity} places{reserved?' · '+reserved+' reserved':''}</span>
  </header>
  {animals.length>0&&<div className="hw-pen-meters" role="group" aria-label="Pen conditions">
   {meters.map(m=><div key={m.label} className="hw-pen-meter" data-tone={m.tone} role="meter" aria-label={m.label}
    aria-valuenow={Math.round(m.fill*100)} aria-valuemin={0} aria-valuemax={100} aria-valuetext={m.value} title={[m.detail,m.fix].filter(Boolean).join(' · ')}>
    <div><b>{m.label}</b> {m.value}</div><i><span style={{width:Math.round(m.fill*100)+'%'}}/></i>
   </div>)}
  </div>}
  {step&&<p className="hw-pen-step" data-risk={!!issue} role="status">{step}</p>}
  {(outputs.length>0||inTransit.length>0)&&<div className="hw-pen-produce">
   {outputs.length>0&&<span>At pen · {outputs.join(' · ')}</span>}
   {inTransit.length>0&&<span>To stores · {inTransit.join(' · ')}</span>}
  </div>}
  {(animals.length>0||keeper)&&<div className="hw-pen-keeper">
   <span>{pasture.keepers}/{pasture.keepersNeeded} keepers</span>
   {(pausedKeeper||pasture.keepers<pasture.keepersNeeded)&&<button type="button" onClick={()=>run({action:'care'})}>{pausedKeeper?'Resume':pasture.keepers?'Add keeper':'Assign keeper'}</button>}
   {keeper&&<button type="button" onClick={()=>run({action:'release-keeper',unitId:keeper.id})}>Release keeper</button>}
  </div>}
  {animals.length>0&&<div className="hw-pen-policy" role="group" aria-label="Harvest">
   {PEN_POLICIES.map(policy=><button type="button" key={policy} aria-pressed={b.penPolicy===policy} title={policyInfo[policy]} onClick={()=>run({action:'policy',policy})}>{policyNames[policy]}</button>)}
  </div>}
  <strong>{animals.length?'Add animals':'Find animals'}</strong>
  {status&&<div role="status">{status}{scout&&<> · <button type="button" title="Show handler on map" onClick={()=>engine.focusMinimap(scout.x,scout.z)}>{personName(scout)} ↗</button></>}</div>}
  {((feedback&&feedback!==status)||action.error)&&<p role="status">{action.error||feedback}</p>}
  <div className="boat-actions" role="group" aria-label="Find and capture">{species.map(capture)}</div>
  {ready.some(a=>PACK_SPECIES.some(sp=>sp===a.species))&&<><strong>Working animals</strong><div className="boat-actions">    {PACK_SPECIES.map(s=>{
     const paused=pausedPack.some(u=>animals.some(a=>a.species===s&&a.id===u.husbandryWork?.animal));
     const animal=ready.filter(a=>a.species===s).sort((x,y)=>Number(x.sex==='female')-Number(y.sex==='female'))[0];
     if(!paused&&!animal)return null;
     const rules=herdRules(s);
     return <button key={s} type="button" onClick={()=>run({action:'pack',species:s})}>{paused?'Resume '+s+' training':animal?.packHarness?'Refit '+s:'Train '+s+' for work'}
      <span>{paused?'Progress kept':animal?.packHarness?PACK_HARNESS_RULES.refitSeconds+'s · Harness kept':rules.harnessWood+' logs · '+(s==='goat'?'Carry supplies':'Haul or plough · Stable')}</span>
     </button>;
    })}
</div></>}
  <details className="hw-pen-advanced" open={pausedShearer||pausedSlaughter||pausedPack.length||incoming.length?true:undefined}>
   <summary>Advanced</summary>
  <details><summary>Pen care</summary>
   {meters.map(m=><p key={m.label}><strong>{m.label}</strong> · {m.detail}{m.fix?' · '+m.fix:''}</p>)}
   {!!animals.length&&<p>{harvest.activity}{grazing.reason&&grazing.reason!==harvest.activity?' · '+grazing.reason:''}</p>}
   <p>{Math.round(pasture.usableAreaSquareMeters)} m² usable · {b.penPolicy?policyInfo[b.penPolicy]:'Existing keeper routines continue until you choose a harvest setting.'}</p>
  </details>
  <details><summary>Search and space</summary>
   <p>Follow tracks up to {HERD.trackingRadiusMeters} m · up to {DOMESTICATION_RULES.maximumSearchTrials} paid tries. Animals may refuse. Bait is charged per try. Travel uses provisions.</p>
   <p>Places per animal · {species.map(s=>name(s)+' '+herdRules(s).places).join(' · ')}</p>
   <p>{BOX_CAPTURE_HINT}</p>
  </details>
  {(herd.length>0||pausedShearer||pausedSlaughter||pausedPack.length>0)&&<details open={pausedShearer||pausedSlaughter?true:undefined}><summary>Herd and products</summary>
   <ul className="boat-passengers">{animals.map(a=><li key={a.id}>{name(a.species)} · {adult(a)?a.sex:'young'} · {Math.round(a.hp/a.maxHp*100)}% health{a.species==='sheep'?' · '+(a.fleece?.units||0).toFixed(1)+' fleece':''}{a.pregnancy?' · '+Math.floor(a.pregnancy/herdGestation(a.species,g.state)*100)+'% gestation':''}</li>)}</ul>
   <div className="boat-actions">
    {(pausedShearer||herd.includes('sheep'))&&<button type="button" disabled={!pausedShearer&&!clipping} onClick={()=>run({action:'shear'})}>{pausedShearer?'Resume fleece delivery':'Clip sheep fleece'}<span>{pausedShearer?'Keep the same parcel':clipping?'Clip one adult':'Needs adult fleece'}</span></button>}
    {pausedSlaughter?<button type="button" onClick={()=>run({action:'slaughter'})}>Resume slaughter</button>:herd.map(s=>{
     const animal=penKind(s),yieldOf=slaughterYield(animal),can=freeAdult.some(a=>a.species===animal&&(insidePen(b,a.x,a.z)||b.grazing?.animals.includes(a.id)));
     return <button type="button" key={'meat-'+s} disabled={!can} onClick={()=>run({action:'slaughter',species:s})}>Slaughter {animal}
      <span>{can?yieldOf.meat+(rawMeat?' raw meat':' meat')+(hideProcessing?' · '+yieldOf.hides+(yieldOf.hides===1?' raw hide':' raw hides')+' · '+yieldOf.bones+' bones':''):'Needs a free adult in the pen'}</span>
     </button>;
    })}
   </div>
   {hideProcessing&&<p>{rawMeat&&'Cook raw meat at a hearth. '}Use hides in Village → Craft → Hide clothing.</p>}
  </details>}
  {(handler||incoming.length>0)&&<div className="boat-actions">
   {handler&&<button type="button" onClick={()=>run({action:'return-pack',unitId:handler.id})}>Return working animal<span>{personName(handler)}</span></button>}
   {incoming.map(u=><button type="button" key={u.id} onClick={()=>run({action:'cancel-return',unitId:u.id})}>Cancel return · {personName(u)}<span>{u.packPastureOrder?.reason||'Leading animal home'}</span></button>)}
  </div>}
  <HerdGuide game={g}/>
  {handling.paidAttempts>0&&<details><summary>Handling history</summary>
   <p>{handling.arrivals} home · {handling.paidAttempts} attempts · {handling.baitSpent} food{handling.woodSpent>0?' · '+handling.woodSpent+' logs':''}</p>
   {handling.recent.slice(-3).map(r=><p key={r.animalId+'-'+r.attempt}>{name(r.species)} · {r.outcome==='refused'?'Refused':r.outcome==='success'?'Handled':'Interrupted'}</p>)}
   {(()=>{const lines=animalHandlingLines(handling.recent,g.state.wildlife,g.state.time);return lines.length>0&&<div data-animal-handling><strong>By animal</strong><ul>{lines.map(l=><li key={l}>{l}</li>)}</ul></div>;})()}
  </details>}
  </details>
 </fieldset></div>;
}
