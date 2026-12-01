import type {Engine} from '../game/engine';
import {fireChip} from '../game/fireView';
import {firebreakCost} from '../game/forces/fire';
import {setFireSteward} from '../game/forces/fireResponse';
import {GameTooltip} from './GameTooltip';

/** D2: fire status chip, firebreak tool and village steward switch. Renders nothing unless the world has fire (new-game option fireVersion 1). */
export function FireControls({engine}:{engine:Engine|null}){
 const g=engine?.game;const chip=g?fireChip(g):null;if(!engine||!g||!chip)return null;
 const alight=chip.burning>0,cost=firebreakCost().wood;
 return <div className="mt-1 flex flex-wrap items-center justify-end gap-1 text-[11px] text-parchment-dim/85" aria-label="Fire">
  <span className={alight?'text-red-300':''} role={alight?'alert':undefined}>{alight?`Fire: ${chip.burning} burning${chip.worst?` (${Math.round(chip.worst.progress*100)}%)`:''}`:'No fire'}</span>
  <GameTooltip title="Firebreak" description={`Click clear ground between roofs to cut a firebreak (${cost} wood). Fire cannot spread across it once it is cleared. Wells and cisterns slow a burn; rain puts it out.`}>
   <button type="button" className="rounded border border-parchment-dim/40 px-1" aria-label="Cut a firebreak" onClick={()=>{engine.toggleFirebreakMode();}}>Firebreak</button>
  </GameTooltip>
  <GameTooltip title="Fire steward" description="When on, villagers cut firebreaks across a spreading fire, dig a well among clustered roofs, and rebuild buildings lost to fire, spending village wood and stone.">
   <button type="button" aria-pressed={chip.steward} className={`rounded border px-1 ${chip.steward?'border-bronze text-bronze':'border-parchment-dim/40'}`} aria-label="Toggle fire steward" onClick={()=>{setFireSteward(g,!chip.steward);}}>Steward {chip.steward?'on':'off'}</button>
  </GameTooltip>
  {(chip.hurt>0||chip.lostGoods>0)&&<span>{chip.hurt?`${chip.hurt} hurt`:''}{chip.hurt&&chip.lostGoods?' · ':''}{chip.lostGoods?`${chip.lostGoods} goods lost`:''}</span>}
 </div>;
}
