import {useState} from 'react';
import {Droplets,Flame,Wind,ChevronDown} from 'lucide-react';
import type {Engine} from '../game/engine';
import {isDependent} from '../game/settlement';
import {clothingNeed} from '../game/clothingNeed';
import {healthRisk} from '../game/healthRisk';
import {survivalStatus,beginWaterCollections,waterCollectionIssue} from '../game/survivalNeeds';

export function reserveLabel(seconds:number){
 if(!Number.isFinite(seconds))return 'none needed now';
 if(seconds<=0)return 'Empty';
 if(seconds<60)return `${Math.max(1,Math.floor(seconds))}s left`;
 return `${Math.floor(seconds/60)}m ${Math.floor(seconds%60)}s left`;
}
/** A compact disclosure in the HUD; the same real inventory and commands appear
 * in the ledger. Actions schedule physical work rather than crediting goods. */
export function NeedsPanel({engine,expanded=false}:{engine:Engine;expanded?:boolean}){
 const [feedback,setFeedback]=useState('');
 const [open,setOpen]=useState(false);
 const g=engine.game,status=survivalStatus(g);
 if(!status.enabled)return null;
 const clothing=clothingNeed(g,0),health=healthRisk(g,0);
 const residue=status.residueFuel,hasResidue=residue.availableWoodEquivalent>0,quantity=(n:number)=>Number(n.toFixed(1)),fuelLabel=`${Math.floor(status.fuel)} logs${hasResidue?' + straw and chaff':''}`;
 const blocked=g.state.ended?'The chapter has ended':null;
 const waterIssue=blocked||((expanded||open)?waterCollectionIssue(g):null);
 const fuelIssue=blocked||(!g.state.units.some(u=>u.team===0&&u.hp>0&&u.type==='worker'&&!isDependent(g,u))?'No adult gatherers available':null);
 const collectWater=()=>{
  const result=beginWaterCollections(g);setFeedback(result.reason);g.banner(result.reason,4);engine.pushHud();
 };
 const gatherFuel=()=>{
  if(fuelIssue){setFeedback(fuelIssue);return;}
  g.setLaborPriority('wood');
  const gathering=g.state.units.filter(u=>u.team===0&&u.hp>0&&u.job==='wood'&&u.order==='gather').length;
  const reason=`Timber focus · ${gathering} gathering`;
  setFeedback(reason);g.banner(reason,5);engine.pushHud();
 };
 const content=<div className="space-y-3 px-3 pb-3 text-xs text-parchment">
  <dl className="grid grid-cols-2 gap-3">
   <div><dt className="text-parchment-dim">Drinking water</dt><dd className="font-medium">{Math.floor(status.water)} L · {reserveLabel(status.waterSeconds)}</dd><dd>{status.waterWorkers} collecting</dd></div>
   <div><dt className="text-parchment-dim">Fuel in stores</dt><dd className="font-medium">{fuelLabel} · {reserveLabel(status.fuelSeconds)}</dd><dd>{status.fuelWorkers} cutting logs</dd>{(hasResidue||residue.strawReserved>0)&&<dd className="text-parchment-dim">{quantity(residue.chaff)} chaff · {quantity(residue.straw)} straw · {quantity(residue.strawReserved)} straw kept for the animals</dd>}</div>
  </dl>
  <p className="text-parchment-dim" title="Shelter and fuel help recovery">{status.temp}°C · {status.coldResidents?`${status.coldResidents} cold`:'warm'} · {status.sheltered} sheltered</p>
  {clothing.residents>0&&<p className={clothing.without&&clothing.season==='cold'?'text-blood':'text-parchment-dim'} aria-label="Clothing" title={`Made from: ${clothing.chain.join(' → ')}`}>{clothing.summary}{clothing.without>0&&clothing.inStock>0?` · ${clothing.inStock} sewn and waiting`:''}</p>}
  {health.multiplier>1.15&&<p className="text-blood" aria-label="Illness risk" title="Illness risk rises with crowded homes and animals, thin drinking water and a marshy or low site">Illness risk ×{health.multiplier.toFixed(1)} · {health.factors.join(', ')||'conditions'}</p>}
  {health.multiplier<=1.15&&health.site.notes.length>0&&<p className="text-parchment-dim" aria-label="Site health">Site: {health.site.notes.join(', ')}</p>}
  {status.warnings.length>0&&<ul className="space-y-1 text-blood" aria-label="Survival warnings">{status.warnings.map(warning=><li key={warning}>{warning}</li>)}</ul>}
  <div className="grid grid-cols-2 gap-2">
   <div><button type="button" className="flex min-h-12 w-full items-center justify-center gap-2 rounded-md border border-bronze/40 bg-ink-soft px-2 py-2 disabled:opacity-50" disabled={!!waterIssue} title={waterIssue||'Send a resident to collect and carry water home'} onClick={collectWater}><Droplets className="size-4"/>Collect water</button>{waterIssue&&<p className="mt-1 text-parchment-dim">{waterIssue}</p>}</div>
   <div><button type="button" className="flex min-h-12 w-full items-center justify-center gap-2 rounded-md border border-bronze/40 bg-ink-soft px-2 py-2 disabled:opacity-50" disabled={!!fuelIssue} title={fuelIssue||'Timber focus may reduce food gathering'} onClick={gatherFuel}><Flame className="size-4"/>Gather fuel</button>{fuelIssue&&<p className="mt-1 text-parchment-dim">{fuelIssue}</p>}</div>
  </div>
  {expanded&&status.metrics&&<details><summary className="cursor-pointer">Since settling</summary><p>Water delivered {status.metrics.waterDeliveredLiters.toFixed(1)} L · consumed {status.metrics.waterConsumedLiters.toFixed(1)} L · lost cargo {status.metrics.waterLostLiters.toFixed(1)} L. Wood burned {status.metrics.fuelBurnedWood.toFixed(1)} logs.</p>{status.metrics.residueFuel&&(status.metrics.residueFuel.chaffBurned>0||status.metrics.residueFuel.strawBurned>0)&&<p>Residues burned: {quantity(status.metrics.residueFuel.chaffBurned)} chaff · {quantity(status.metrics.residueFuel.strawBurned)} straw · {quantity(status.metrics.residueFuel.woodEquivalentDelivered)} logs equivalent of household heat.</p>}<p>Water shortage {Math.floor(status.metrics.waterShortageSeconds)}s · cold exposure {Math.floor(status.metrics.coldExposurePersonSeconds)} person-seconds.</p></details>}
  {feedback&&<p role="status" aria-live="polite">{feedback}</p>}
 </div>;
 if(expanded)return <section aria-label="Water and warmth"><h3>Water and warmth</h3>{content}</section>;
 return <details className="hud-panel max-w-full" aria-label="Water and warmth" onToggle={event=>setOpen(event.currentTarget.open)}>
  <summary className="flex min-h-11 cursor-pointer flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 text-xs">
   <span className="inline-flex items-center gap-1"><Droplets className="size-3"/>{Math.floor(status.water)} L</span>
   <span className="inline-flex items-center gap-1"><Flame className="size-3"/>{fuelLabel}</span>
   <span className={status.coldResidents?'inline-flex items-center gap-1 text-blood':'inline-flex items-center gap-1 text-parchment-dim'}><Wind className="size-3"/>{status.coldResidents?`${status.coldResidents} cold`:'Warmth steady'}</span>
   <span className="ml-auto text-bronze-bright">{status.warnings[0]||'Water & warmth'}</span><ChevronDown className="size-3" aria-hidden="true"/>
  </summary>
  {content}
 </details>;
}
