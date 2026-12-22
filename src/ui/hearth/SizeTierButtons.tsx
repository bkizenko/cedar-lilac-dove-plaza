import {SIZE_TIERS,type SizeTierId} from '../../game/buildingTraits';
/** Size picker on the placement card: bigger crafting buildings hold more work places and work faster, at a higher price. */
export function SizeTierButtons({engine}:{engine:{placementTiers:()=>readonly SizeTierId[];sizeTier:SizeTierId;setSizeTier:(t:SizeTierId)=>boolean;game?:{state:{placing?:string|null}}}}){
 const tiers=engine.placementTiers();if(tiers.length<2)return null;
 return <div className="hw-rotate" role="group" aria-label="Building size">
  {tiers.map(t=>{const r=SIZE_TIERS[t],home=engine.game?.state.placing==='hut',label=home?(t==='large'?'Longhouse':t==='medium'?'Family lodge':'Hut'):r.label;return <button key={t} type="button" aria-pressed={engine.sizeTier===t} className="hw-btn-wide hw-rotate-btn" title={home?`${t==='large'?15:t==='medium'?10:5} housing places · ${r.cost}× materials`:`${r.label}: +${r.slots} work places, ${Math.round((r.efficiency-1)*100)}% faster, ${r.cost}x materials`} onClick={()=>engine.setSizeTier(t)}>{label}</button>;})}
 </div>;
}
