import{useState}from'react';
import type {Engine} from '../../game/engine';
import type {Riverboat} from '../../game/boats';
import {shipsOn,planOffers,shipBuildViews,shipCardView,beginSectionalBuild,resumeSectionalBuild,type SectionRow} from '../../game/ships/index';
import {navalBuilderAvailable} from '../../game/navalPorts';

/** SHP1: section list used by the yard and the ship card. */
function Sections({rows}:{rows:SectionRow[]}){
  return <ol className="ship-sections text-xs">{rows.map((r,i)=><li key={i} data-state={r.state}>
    {r.state==='done'?'Done':r.state==='current'?'Now':'Later'} · {r.slot}: {r.name} <span>{r.cost} · {r.workSeconds}s</span></li>)}</ol>;
}

/** Nearest free adults to the dock, used as builders. */
function nearestBuilders(engine:Engine,dock:{x:number;z:number},n:number){
  const g=engine.game,picked=g.selectedUnits().filter(u=>navalBuilderAvailable(g,u,0));
  const pool=picked.length?picked:g.state.units.filter(u=>navalBuilderAvailable(g,u,0));
  return pool.sort((a,b)=>Math.hypot(a.x-dock.x,a.z-dock.z)-Math.hypot(b.x-dock.x,b.z-dock.z)).slice(0,n).map(u=>u.id);
}

/** Dock panel: plans the yard proposes and hulls on this slip, section by section. Nothing without state.ships. */
export function SectionalYard({engine,dock}:{engine:Engine;dock:number}){
  const g=engine.game;const[plan,setPlan]=useState('plankBoat');
  if(!shipsOn(g))return null;
  const d=g.state.buildings.find(b=>b.id===dock);if(!d)return null;
  const offers=planOffers(g,dock),offer=offers.find(o=>o.id===plan)??offers[0],builds=shipBuildViews(g,dock);
  const run=(fn:()=>{accepted:boolean;reason:string})=>{const r=fn();g.banner(r.reason,4);engine.pushHud();};
  const crew=nearestBuilders(engine,d,2);
  return <details className="craft-group" open><summary>Hull in sections</summary>
    <label>Plan<select value={offer.id} onChange={e=>setPlan(e.target.value)}>{offers.map(o=><option key={o.id} value={o.id}>{o.name} · {o.sections} sections</option>)}</select></label>
    <small>{offer.note}. Goods are taken one section at a time: {offer.cost} · {offer.workSeconds}s of work in all.</small>
    <button type="button" disabled={!!offer.issue||!crew.length} title={offer.issue??(!crew.length?'No free adult to build':undefined)} onClick={()=>run(()=>beginSectionalBuild(g,dock,offer.id,crew))}>
      <strong>Lay the keel · {crew.length} builder{crew.length===1?'':'s'}</strong></button>
    {offer.issue&&<small>{offer.issue}</small>}
    {builds.map(b=><section key={b.id} className="boat-card">
      <div className="boat-status"><strong>{b.planName}</strong><span>{b.paused?'Paused':b.phase} · {Math.floor(b.progress*100)}% of this section · {b.builders} at work</span></div>
      {b.waiting&&<small>{b.waiting}</small>}
      <Sections rows={b.rows}/>
      {b.paused&&<button type="button" disabled={!crew.length} onClick={()=>run(()=>resumeSectionalBuild(g,b.id,crew))}>Resume with {crew.length} builder{crew.length===1?'':'s'} · nothing charged again</button>}
    </section>)}
  </details>;
}

/** Ship card addition: the sections a launched sectional hull is made of. */
export function ShipSectionsCard({engine,boat}:{engine:Engine;boat:Riverboat}){
  const v=boat.planId?shipCardView(engine.game,boat.id):null;if(!v)return null;
  const d=v.derived;
  return <details className="ship-card-sections"><summary>{v.planName} · {v.rows.length} sections</summary>
    <span className="text-xs">Sails as built: {d.lengthM.toFixed(1)} m · {d.seats} seats · {d.hp} hull health · pace {Math.round(d.speed*100)}% · cargo {d.cargo} · {d.draftM.toFixed(1)} m draught · seaworthiness ×{d.seaworthiness.toFixed(2)}{d.ram||d.missiles||d.boarding?` · ram ${d.ram.toFixed(2)} · boarding ${d.boarding.toFixed(2)} · missiles ${d.missiles.toFixed(2)}`:''}</span>
    <Sections rows={v.rows}/>
  </details>;
}
