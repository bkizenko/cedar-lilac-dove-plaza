import {GameTooltip} from './GameTooltip';
import {flintStoreRows,FLINT_GOODS} from './flintGoods';
/** Simple knapped-nodule glyph (an angular flake with a flaked edge), drawn like the HUD's other line icons. */
export function FlintIcon({className='size-4'}:{className?:string}){
 return <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinejoin="round" aria-hidden="true"><path d="M4 14 8 5l7 2 5 6-3 6-8 1z"/><path d="M8 5l3 7 6 1M11 12l-2 8"/></svg>;
}
/** Stores line for flint and flint tools: shown only when the village holds some. */
export function FlintStock({items}:{items?:Partial<Record<string,number>>}){
 const rows=flintStoreRows(items);if(!rows.length)return null;
 return <p className="mt-1 flex flex-wrap items-center gap-x-3 tabular-nums" aria-label="Flint stock">{rows.map(r=>
  <GameTooltip key={r.kind} title={FLINT_GOODS[r.kind].label} description={r.tip}><span className="inline-flex items-center gap-1" aria-label={`${r.label}: ${r.count}`}>{r.kind==='flint'?<FlintIcon/>:<span aria-hidden="true">{r.emoji}</span>}{r.label} {r.count}</span></GameTooltip>)}</p>;
}
