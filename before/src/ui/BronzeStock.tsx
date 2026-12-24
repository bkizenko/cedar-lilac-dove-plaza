import {GameTooltip} from './GameTooltip';
import {bronzeStoreRows,BRONZE_GOODS} from './bronzeGoods';
/** Stores line for the copper chain (ore, charcoal, copper tools): shown only when the village holds some. */
export function BronzeStock({items}:{items?:Partial<Record<string,number>>}){
 const rows=bronzeStoreRows(items);if(!rows.length)return null;
 return <p className="mt-1 flex flex-wrap items-center gap-x-3 tabular-nums" aria-label="Copper chain stock">{rows.map(r=>
  <GameTooltip key={r.kind} title={BRONZE_GOODS[r.kind].label} description={r.tip}><span className="inline-flex items-center gap-1" aria-label={`${r.label}: ${r.count}`}><span aria-hidden="true">{r.emoji}</span>{r.label} {r.count}</span></GameTooltip>)}</p>;
}
