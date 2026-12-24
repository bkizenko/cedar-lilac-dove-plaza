import type {CustomModel} from '../../game/wealth/view';
const CHOICES=[['auto','As custom goes'],['common','All in common'],['families','Families keep theirs']] as const;
/** Who holds the stores: a few lines inside the Government card, no button of its own on the screen. */
export function StoresCustom({model,send}:{model:CustomModel;send:(action:'stores-auto'|'stores-common'|'stores-families'|'cancel-debts')=>void}){
 return <section aria-label="Stores" className="border-t border-parchment/10 pt-1">
  <div className="flex flex-wrap items-center gap-1"><span className="text-parchment-dim">Stores</span>
   {CHOICES.map(([id,label])=><button key={id} type="button" aria-pressed={model.custom===id} className={`rounded border px-1.5 ${model.custom===id?'border-bronze':'border-parchment/30'}`} onClick={()=>send(`stores-${id}`)}>{label}</button>)}</div>
  <p>{model.line}</p>
  {model.top.length>0&&<ul className="text-parchment-dim">{model.top.map(t=><li key={t}>{t}</li>)}</ul>}
  {model.debtors>0&&<p className="flex items-center justify-between gap-2"><span>{model.debtors} {model.debtors===1?'house owes':'houses owe'} food</span><button type="button" className="rounded border border-parchment/30 px-1.5" title="Every debt is wiped out. Those who lent lose it." onClick={()=>send('cancel-debts')}>Cancel debts</button></p>}
  {model.news&&<p className="text-parchment-dim">{model.news}</p>}
 </section>;
}
