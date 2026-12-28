import type {Engine} from '../game/engine';
import type {Building} from '../game/types';
import type {EngineDispatchCommand} from '../game/engineDispatch';
import {eraCards} from '../game/eras/shared/core';
/** What a building decides for the whole town: a few plain lines and the choices open there. */
export function EraCard({engine,building,run}:{engine:Engine;building:Building;run:(c:EngineDispatchCommand)=>Promise<void>}){
 const cards=eraCards(engine.game,building);if(!cards.length)return null;
 return<>{cards.map(c=><section key={c.title} aria-label={c.title} className="space-y-1.5 py-1"><h3 className="text-sm font-medium">{c.title}</h3>{c.lines.map(l=><p key={l} className="text-xs text-parchment-dim">{l}</p>)}
  {!!c.choices?.length&&<div className="flex flex-wrap gap-2">{c.choices.map(o=><button key={o.id} type="button" aria-pressed={!!o.on} disabled={!!o.issue&&!o.on} title={o.issue??undefined} className={`min-h-9 rounded-md border px-3 py-1 text-left text-xs disabled:opacity-50 ${o.on?'border-bronze-bright':'border-bronze/40'}`} style={o.on?{background:'linear-gradient(180deg,#f6d58c,#e3ad4f)',color:'#2b2016',borderColor:'#f6d58c'}:undefined} onClick={()=>run({kind:'era-choice',buildingId:building.id,choice:o.id})}>{o.label}</button>)}</div>}</section>)}</>;
}
