import {useMemo,useState} from 'react';
import type {Engine} from '../../game/engine';
import {productionCatalogue} from '../../game/productionCatalog';
import {bldIcon} from './icons';
/** Everything else the people know how to make: the place, and what goes in and comes out. Work is ordered at the place itself, above. */
export function WhatCanBeMade({engine,onChooseSite}:{engine:Engine;onChooseSite:()=>void}){
 const g=engine.game,[open,setOpen]=useState(false),[find,setFind]=useState('');
 const places=useMemo(()=>{if(!open)return [];const r=productionCatalogue(g);return r.buildings.map(b=>({b,made:r.recipes.filter(x=>x.workplace===b.id)})).filter(p=>p.made.length&&(p.b.complete>0||p.b.canChooseSite)).sort((a,b)=>Number(b.b.complete>0)-Number(a.b.complete>0));},[g,open,Math.floor(g.state.time/3)]);
 const q=find.trim().toLowerCase(),shown=places.map(p=>({...p,made:p.made.filter(m=>!q||(p.b.name+m.name+m.outputsText+m.inputsText).toLowerCase().includes(q))})).filter(p=>p.made.length);
 return <details className="hw-made" onToggle={e=>setOpen(e.currentTarget.open)}><summary>What else can we make?</summary>
  {open&&<><input aria-label="Find something to make" placeholder="Find: bread, rope, leather" value={find} onChange={e=>setFind(e.target.value)} onKeyDown={e=>e.stopPropagation()}/>
   {shown.map(({b,made})=><section key={b.id} aria-label={b.name}><header>{bldIcon(b.id,30)}<h4>{b.name}</h4>{b.complete>0?<span>{b.complete===1?'You have one':`You have ${b.complete}`}</span>:<button type="button" onClick={()=>{onChooseSite();engine.setPlacing(b.id);engine.pushHud();}}>Build one</button>}</header>
    <ul>{made.map(m=><li key={m.id}><b>{m.outputsText||m.name}</b><small>from {m.inputsText}</small></li>)}</ul></section>)}
   {!shown.length&&<p>Nothing by that name.</p>}</>}
 </details>;
}
