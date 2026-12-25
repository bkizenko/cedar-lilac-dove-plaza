import {useEffect,useState} from 'react';
import {ArrowLeftRight,ArrowUp,ArrowUpDown} from 'lucide-react';
import type {Engine} from '../game/engine';
import {growKinds,growOption,growShort,growStatus,type GrowKind,type GrowWish} from '../game/biggerTaller';
import {expansionStatus} from '../game/plots';
import {housingStatus} from '../game/housing';
import {buildingHousingPlaces,homeStoreys} from '../game/buildingFabric';
import {LODGING_BEDS,addedFloors,canLodge,lodgings} from '../game/tallBuildings';
import {storeysOf} from '../game/forces/buildings';
import {productionSlots} from '../game/production';
const LOOK:Record<GrowKind,{label:string;icon:typeof ArrowUp}>={wider:{label:'Wider',icon:ArrowLeftRight},deeper:{label:'Deeper',icon:ArrowUpDown},taller:{label:'Taller',icon:ArrowUp}};
/** The one place on a building's card to make it bigger or taller: what it costs, what it brings, or what is in the way. */
export function GrowControls({engine,buildingId}:{engine:Engine;buildingId:number}){
 const [said,setSaid]=useState(''),g=engine.game,b=g.state.buildings.find(b=>b.id===buildingId&&b.team===0&&b.hp>0);
 useEffect(()=>setSaid(''),[buildingId]);
 if(!b||!g.finished(b))return null;const kinds=growKinds(g,b);if(!kinds.length)return null;
 const wish=(b as {growWish?:GrowWish}).growWish,busy=b.expansion?expansionStatus(g,b):b.renovation?housingStatus(g,b):b.frameJob?(b.repair?.blockedReason||`Adding a floor · ${Math.floor(100*(b.repair?.progress??0)/Math.max(1,b.repair?.duration??1))}%`):wish?growStatus(g,b):'';
 const press=(kind:GrowKind)=>{void engine.dispatch({kind:'grow-building',buildingId,way:kind},undefined,{notice:false}).then(r=>{setSaid(r.reason);const o=r.accepted?null:growOption(g,b,kind,0);engine.showGrowth(o?.blockers??[],o?.to??null);});};
 const button='flex min-h-11 flex-col items-start rounded-md border border-bronze/40 px-3 py-2 text-left text-sm disabled:opacity-50',floors=storeysOf(b),beds=b.type==='house'||lodgings(b)?buildingHousingPlaces(b):0,floor=(home:boolean)=>void engine.dispatch({kind:'use-floor',buildingId,home},undefined,{notice:false}).then(r=>{setSaid(r.reason);engine.pushHud();}),slots=productionSlots(b);
 return <section className="mt-3 space-y-2 rounded-lg border border-parchment/20 p-3" aria-label="Bigger or taller">
  <div className="flex justify-between gap-2"><strong>Bigger · Taller</strong><span className="text-sm text-parchment-dim">{b.w.toFixed(0)} × {b.d.toFixed(0)} m{floors>1||homeStoreys(b)>1?` · ${Math.max(floors,homeStoreys(b))} floors`:''}{`${beds?` · ${beds} beds`:''}${slots?` · ${slots} work places`:''}`}</span></div>
  {busy?<><p role="status">{busy}</p><div className="flex gap-2">{!wish&&b.expansion&&<button type="button" className={button} onClick={()=>{g.orderConstruction(b);engine.pushHud();}}>Send builders</button>}
    {(wish||b.expansion&&!b.expansion.paid)&&<button type="button" className={button} onClick={()=>void engine.dispatch({kind:'drop-growth',buildingId}).then(()=>engine.pushHud())}>Stop</button>}</div></>
  :<div className="grid grid-cols-1 gap-2">{kinds.map(kind=>{const o=growOption(g,b,kind,0),Icon=LOOK[kind].icon,short=o.why===null?growShort(g,o,0):[],cost=o.cost.seeds?`${o.cost.seeds} seeds`:[o.cost.wood?`${o.cost.wood} logs`:'',o.cost.stone?`${o.cost.stone} stone`:''].filter(Boolean).join(' · ');
    return <button key={kind} type="button" className={button} onClick={()=>press(kind)}><span className="flex items-center gap-2"><Icon size={18} aria-hidden/>{LOOK[kind].label}</span>
     {o.why!==null?<span className="text-dawn">{o.why}</span>:<span className="text-parchment-dim">{cost}{o.gain?` · ${o.gain}`:''}{o.clear.length?` · ${o.clear.length} ${o.clear.length===1?'tree or rock':'trees or rocks'} to clear`:''}{short.length?` · ${short.map(n=>`${n.amount} ${n.kind==='wood'?'logs':'stone'}`).join(', ')} to fetch first`:''}</span>}</button>;})}</div>}
  {canLodge(b)&&<div className="flex gap-2">{lodgings(b)<addedFloors(b)&&<button type="button" className={button} onClick={()=>floor(true)}>Upstairs: homes<span className="text-parchment-dim">{LODGING_BEDS} beds, one work place less</span></button>}{lodgings(b)>0&&<button type="button" className={button} onClick={()=>floor(false)}>Upstairs: workroom<span className="text-parchment-dim">{LODGING_BEDS} beds less, one work place more</span></button>}</div>}
  {said&&!busy&&<p role="status">{said}</p>}
 </section>;
}
