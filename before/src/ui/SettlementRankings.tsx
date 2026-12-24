import {useState} from 'react';
import type {Game} from '@/game/sim';
import {SETTLEMENT_RANK_METRICS,rankSettlementRows,settlementRankingSnapshot,type SettlementRankMetric,type SettlementRanking} from '@/game/settlementRankings';
const metricEntries=Object.entries(SETTLEMENT_RANK_METRICS) as [SettlementRankMetric,(typeof SETTLEMENT_RANK_METRICS)[SettlementRankMetric]][];
const format=(value:number)=>value.toLocaleString(undefined,{maximumFractionDigits:1});
function metricText(row:SettlementRanking,metric:SettlementRankMetric){
 const value=row.values[metric];
 if(value!==null)return format(value);
 if(metric==='food'||metric==='foodBalance')return 'Measuring…';
 return 'Not measured';
}
/** Only this open ledger section computes the rankings. The rows contain no live Game references. */
export function SettlementRankings({game,onFocus}:{game:Game;onFocus:(id:number)=>void}){
 const [metric,setMetric]=useState<SettlementRankMetric>('present');
 const snapshot=settlementRankingSnapshot(game);
 if(!snapshot.rows.length)return null;
 const rows=rankSettlementRows(snapshot.rows,metric);
 return <section aria-label="Settlements" className="space-y-2">
  <h3>Settlement rankings</h3>
  <label className="flex items-center gap-2">Rank by
   <select value={metric} onChange={e=>setMetric(e.target.value as SettlementRankMetric)}>
    {metricEntries.map(([key,description])=><option key={key} value={key}>{description.label}</option>)}
   </select>
  </label>
  <ul className="space-y-2" aria-label="Ranked settlements">
   {rows.map(row=><li key={row.id} className="space-y-1">
    <div className="flex items-center justify-between gap-2">
     <span><strong>{row.rank===null?'—':`#${row.rank}`} {row.name}</strong><span className="block text-xs">{row.values.present} nearby · {row.assigned} assigned</span></span>
     <button type="button" onClick={()=>onFocus(row.id)} aria-label={`Show ${row.name} on map`}>Show on map</button>
    </div>
    {metric!=='present'&&<p title={SETTLEMENT_RANK_METRICS[metric].hint}>{SETTLEMENT_RANK_METRICS[metric].label}: {metricText(row,metric)}</p>}
    {(row.birthsThisYear!==null||row.deathsThisYear!==null)&&<p className="text-xs">Recorded this year: {row.birthsThisYear??'—'} births · {row.deathsThisYear??'—'} deaths</p>}
    <details><summary>Statistics</summary>
     <dl className="space-y-1 text-xs">
      {metricEntries.map(([key,description])=><div className="flex justify-between gap-2" key={key} title={description.hint}><dt>{description.label}</dt><dd>{metricText(row,key)}{(key==='births'||key==='deaths')&&row.demographicYears>0&&` · ${row.demographicYears} measured years`}</dd></div>)}
     </dl>
    </details>
   </li>)}
  </ul>
  {snapshot.unassigned>0&&<p>{snapshot.unassigned} residents without a completed hall assigned</p>}
  {snapshot.outside>0&&<p>{snapshot.outside} residents outside town reach</p>}
  <details><summary className="text-xs">How rankings work</summary><p className="text-xs">People count once, within 90 m of their nearest completed hall. Food and material receipts are actual recorded deliveries, not independent town stocks. Birth and death rates need a complete measured year. Unmeasured statistics have no rank.</p></details>
 </section>;
}
