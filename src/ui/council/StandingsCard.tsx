import type {Engine} from '../../game/engine';
import {useOwnerReadModels} from '../useOwnerReadModels';
import {STANDING_MEASURES,MEASURE_LABEL} from '../../game/standings';
import {Card} from './CouncilParts';
const Q={kind:'standings'} as const;
const num=(n:number,approx:boolean)=>(approx?'about ':'')+n.toLocaleString();
/** Council card beside Aims: every society the player knows, ranked on people, stores, land, techniques and wonders, so "the foremost people in
 * the world" is a thing the player can see. Rows read the owner read model (works over the worker boundary); societies not yet met are only counted. */
export function StandingsCard({engine}:{engine:Engine}){
 const read=useOwnerReadModels(engine,[Q]),s=read(Q).model?.standings;
 if(!s||!s.enabled)return null;
 return <Card label="Standings" title="Standing in the world">
  <p className="text-parchment-dim">{s.line}</p>
  <ol className="space-y-1.5 border-t border-parchment/10 pt-1.5">{s.rows.map(r=><li key={r.team} aria-label={`${r.rank}. ${r.name}`}>
   <div className="grid grid-cols-[auto_1fr_auto] items-baseline gap-2"><span className="tabular-nums text-bronze-bright">{r.rank}.</span>
    <span className={r.you?'font-semibold text-parchment':'text-parchment'}>{r.you?`${r.name} (you)`:r.name}<span className="font-normal text-parchment-dim"> · {r.kind} · {r.age} Age</span></span>
    <span className="tabular-nums text-parchment-dim" title="Average share of the best known society, over the five measures">{Math.round(r.score*100)}%</span></div>
   <span className="block h-2 rounded bg-black/40"><span className="block h-2 rounded bg-bronze-bright" style={{width:Math.round(100*r.score)+'%'}}/></span>
   <p className="text-parchment-dim">{STANDING_MEASURES.map(m=>`${MEASURE_LABEL[m]} ${m==='land'?num(r.values[m],!r.you)+' ha':num(r.values[m],!r.you&&m!=='wonders')}${r.leads.includes(m)?' (first)':''}`).join(' · ')}</p>
   {r.aim&&<p className="text-parchment-dim">{r.aim}.</p>}
  </li>)}</ol>
  {s.unmet>0&&<p className="text-parchment-dim">{s.unmet} other {s.unmet===1?'people is':'peoples are'} not yet met, so not ranked.</p>}
 </Card>;
}
