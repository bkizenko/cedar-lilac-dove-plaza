import {every,stopEvery} from '@/game/restClock';
import {useEffect,useState} from 'react';
import type {Engine} from '../../game/engine';
import {mindReport,apparentAim} from '../../game/mind/runtime';
import type {MindReport} from '../../game/mind/core';
import {Card} from './CouncilParts';
/** Council card for the society mind (src/game/mind): what the player's own people are aiming at and why, the works in hand with measured
 * progress, and, for each neighbour, only what can be told from buildings the player's people have seen. Read-only; refreshed every 2 s. */
type Seen={team:number;name:string;aim:string;seen:number};
function read(engine:Engine):{report:MindReport|null;auto:boolean;seen:Seen[]}|null{
 const g=engine.game;if(!g.state.mind)return null;
 const seen:Seen[]=[];
 for(const t of g.state.tribes){if(!t||t.id===0||t.id===3||!t.alive)continue;const a=apparentAim(g,0,t.id);if(a)seen.push({team:t.id,name:t.name,aim:a.aim,seen:a.seen});}
 return{report:mindReport(g,0),auto:g.state.autoWorkEnabled===true,seen};
}
export function MindCard({engine}:{engine:Engine}){
 const [m,setM]=useState(()=>read(engine));
 useEffect(()=>{const id=every(()=>setM(read(engine)),2000);return()=>stopEvery(id);},[engine]);
 const r=m?.report;if(!m||!r)return null;
 return <Card label="Aims" title={r.aim}>
  {r.now&&<p className="text-parchment">{r.now}.</p>}
  <p className="text-parchment-dim">{r.standing}. Your people are {r.temperament}.</p>
  <p className="text-parchment-dim">{m.auto?'Auto work is on: the works marked "in hand" are being laid out for you.':'Auto work is off: this is counsel only, nothing is built for you.'}</p>
  <ul className="space-y-1.5 border-t border-parchment/10 pt-1.5">{r.projects.map(p=><li key={p.id}>
   <div className="grid grid-cols-[1fr_auto] items-baseline gap-2"><span className="font-semibold text-parchment">{p.title}{m.auto&&p.acts&&<span className="font-normal text-parchment-dim"> · in hand</span>}</span><span className="tabular-nums text-parchment-dim">{p.progressText}</span></div>
   <span className="block h-2 rounded bg-black/40"><span className="block h-2 rounded bg-bronze-bright" style={{width:Math.round(100*p.progress)+'%'}}/></span>
   <p className="text-parchment-dim">{p.reason}</p></li>)}</ul>
  {r.waiting.length>0&&<p className="text-parchment-dim">Waiting: {r.waiting.map(w=>`${w.title.toLowerCase()} (${w.blocked})`).join('; ')}.</p>}
  {m.seen.length>0&&<ul className="space-y-0.5 border-t border-parchment/10 pt-1.5">{m.seen.map(s=><li key={s.team}><span className="text-parchment">{s.name}</span> <span className="text-parchment-dim">{s.aim}, from {s.seen} building{s.seen===1?'':'s'} your people have seen.</span></li>)}</ul>}
 </Card>;
}
