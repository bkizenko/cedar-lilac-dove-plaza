import {useState} from 'react';
import {DEFAULT_YEAR_SECONDS} from '../game/calendarPacing';
import type {GamePrestigeView} from '../game/prestigeGame';
import {rankInternationalEvidence} from '../game/settlementRankings';
import {PRESTIGE_SCORE_RULES,type PrestigeComponent} from '../game/prestigeScore';
const labels:Record<PrestigeComponent,string>={usableArea:'Useful land',resourcesAndChokepoints:'Resources & crossings',healthyPopulation:'Healthy people',foodSecurity:'Food security',demonstratedPractices:'Practiced skills',usefulTrade:'Recent trade',defendedWarAims:'War aims',civicWorks:'Civic works'};
/** Presentation only: every number comes from the authorized HUD snapshot. */
const observationDate=(time:number,Y:number)=>`${['Spring','Summer','Autumn','Winter'][Math.floor((time%Y)/(Y/4))]} · Year ${Math.floor(time/Y)+1}`;
export function PrestigeReadout({view,rivals=[],yearSeconds=DEFAULT_YEAR_SECONDS}:{view?:GamePrestigeView;rivals?:GamePrestigeView[];yearSeconds?:number}){
 const [metric,setMetric]=useState<PrestigeComponent>('civicWorks');
 return <section aria-label="Prestige breakdown" className="space-y-2">
  <div className="flex items-center justify-between"><h3>Prestige</h3><strong aria-label="Your prestige">{view?.total===null||view?.total===undefined?'—':Math.round(view.total)}</strong></div>
  {!view?<p className="text-xs text-parchment-dim">Measuring…</p>:<dl className="space-y-1">
   {view.components.map(row=>{const rule=PRESTIGE_SCORE_RULES.components[row.component],points=row.points??0;
    const detail=!row.available?(row.component==='defendedWarAims'?'No verified objective outcome recorded':'Measurement pending'):`${row.value===undefined?'':`${row.value.toLocaleString(undefined,{maximumFractionDigits:1})} ${rule.unit} · `}${points.toFixed(1)} / ${rule.cap} points. Diminishing returns.`;
    return <div key={row.component} title={detail} className="grid grid-cols-[minmax(0,1fr)_5rem_2rem] items-center gap-2 text-xs">
     <dt>{labels[row.component]}</dt><dd><meter className="h-1.5 w-full" min={0} max={rule.cap} value={points} aria-label={`${labels[row.component]} prestige`} title={detail}/></dd><dd className="text-right tabular-nums">{row.available?points.toFixed(0):'—'}</dd>
    </div>;
   })}
  </dl>}
  {view?.coloursShown&&<p className="text-xs text-parchment-dim" title="Paints and dyes your people have earned from goods, methods and trade. Rare colours add to civic works.">{view.coloursShown}</p>}
  {view?.territoryUpdating&&<p className="text-xs text-parchment-dim">Land survey updating</p>}
  {!!rivals.length&&<details><summary className="text-xs">International comparison</summary>
   <p className="text-xs text-parchment-dim">Compare recorded evidence by category. Foreign evidence is an observed minimum; unmeasured countries have no rank.</p>
   <label className="flex items-center gap-2 text-xs">Rank by <select value={metric} onChange={e=>setMetric(e.target.value as PrestigeComponent)}>{Object.entries(labels).map(([key,label])=><option value={key} key={key}>{label}</option>)}</select></label>
   <ul className="mt-2 space-y-1 text-xs" aria-label="Observed community prestige">
    {rankInternationalEvidence(view,rivals,metric).map(r=><li key={r.id} className="flex justify-between gap-3" title={r.knowledge==='unknown'?'No returned observations':r.knowledge==='own'?'Current own measured points':'Partial dated observations only; total and private stores remain unknown'}>
     <span>{r.rank===null?'—':`#${r.rank}`} {r.name}{r.observedAt!==null&&<small className="block text-parchment-dim">{observationDate(r.observedAt,yearSeconds)}</small>}</span>
     <span className="text-right">{r.value===null?'—':`${r.value.toFixed(1)}${r.knowledge==='observed'?'+ observed':''} points`}{r.knowledge==='observed'&&r.knownSubtotal!==null&&<small className="block text-parchment-dim">{Math.round(r.knownSubtotal)}+ observed prestige</small>}</span>
    </li>)}
   </ul></details>}
 </section>;
}
