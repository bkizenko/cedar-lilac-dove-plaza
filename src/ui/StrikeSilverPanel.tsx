import {useState} from 'react';
import type {Engine} from '../game/engine';
import {ITEM_NAMES,type ItemKind} from '../game/production';
import {SILVER_RULES} from '../game/ladder/silverLead';

/** Ladder goods shown with their HUD labels. Stock is read straight from the society's stores. */
export const LADDER_STOCK_KINDS=['saltLoaf','lead','silver','gold','pitch','heavyRope','sailcloth','saltpetre','sulphur','blueCloth','purpleCloth','marbleSlab','broadcloth','glassPane','ink'] as const satisfies readonly ItemKind[];
export const LADDER_STOCK_LABEL:Record<typeof LADDER_STOCK_KINDS[number],string>={saltLoaf:'Salt',lead:'Lead',silver:'Silver',gold:'Gold',pitch:'Pitch',heavyRope:'Cable',sailcloth:'Canvas',saltpetre:'Saltpetre',sulphur:'Sulphur',blueCloth:'Blue cloth',purpleCloth:'Purple cloth',marbleSlab:'Marble',broadcloth:'Broadcloth',glassPane:'Glass',ink:'Ink'};
const button='min-h-9 rounded border border-bronze/40 px-2 py-1 text-xs disabled:opacity-50';

/** Market or town hall selection: strike silver ingots in stores into coins (the engine `strike-silver` command). */
export function StrikeSilverPanel({engine}:{engine:Engine}){
 const [note,setNote]=useState(''),[busy,setBusy]=useState(false),g=engine.game,t=g.tribe(0),items=(t?.items||{}) as Partial<Record<ItemKind,number>>;
 const silver=Math.floor(items.silver||0),coins=Math.floor(items.coins||0),age=t?.age??0,max=Math.min(SILVER_RULES.maximumBatchSilver,silver);
 const held=LADDER_STOCK_KINDS.filter(k=>(items[k]||0)>0);
 if(age<SILVER_RULES.minimumAge&&!held.length)return null;
 const strike=async(n:number)=>{
  if(busy||engine.disposed||n<1)return;setBusy(true);
  try{const r=await engine.dispatch({kind:'strike-silver',silver:n});setNote(r.reason);engine.pushHud();}catch{setNote('The village was not changed.');}finally{setBusy(false);}
 };
 return <section className="flex flex-col gap-1 text-xs" aria-label="Strike silver">
  <p>{silver} {ITEM_NAMES.silver} in stores · {coins} coins{age<SILVER_RULES.minimumAge?' · silver coinage needs the Classical Age':''}</p>
  <div className="flex flex-wrap items-center gap-2">
   <button type="button" className={button} disabled={busy||silver<1||age<SILVER_RULES.minimumAge} title={`Strike 1 silver ingot into ${SILVER_RULES.coinsPerSilver} coins`} onClick={()=>void strike(1)}>Strike silver · 1 ingot → {SILVER_RULES.coinsPerSilver} coins</button>
   {max>1&&<button type="button" className={button} disabled={busy||age<SILVER_RULES.minimumAge} title={`Strike ${max} ingots into ${max*SILVER_RULES.coinsPerSilver} coins`} onClick={()=>void strike(max)}>Strike {max} ingots → {max*SILVER_RULES.coinsPerSilver} coins</button>}
  </div>
  {held.length>0&&<p className="text-parchment-dim" aria-label="Ladder goods in stores">{held.map(k=>`${LADDER_STOCK_LABEL[k]} ${Math.floor(items[k]||0)}`).join(' · ')}</p>}
  {note&&<p role="status" className="text-parchment-dim">{note}</p>}
 </section>;
}
