import type {Engine} from '@/game/engine';
import {languagePages,tierLine,type TonguePage} from '@/game/languages/view';
import {Card} from '../council/CouncilParts';
import './languages.css';
const pct=(v:number)=>`${Math.round(v*100)}%`;
function Page({p}:{p:TonguePage}){
 return <div className="space-y-2" aria-label={`Language: ${p.chip.name}`}>
  <p><b>{p.chip.name}</b> · {p.chip.tierLabel} · {pct(p.chip.value)}</p>
  <div className="lg-bar" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={p.chip.percent} aria-label="Understanding"><i style={{width:pct(p.chip.value)}}/>{p.marks.map(m=><u key={m.tier} style={{left:pct(m.at)}} title={`${m.label} from ${pct(m.at)}`}/>)}</div>
  <p className="text-parchment-dim">{tierLine(p.chip.tier)}</p>
  {p.chip.why.length>0&&<p className="text-parchment-dim">{p.chip.whyLine}</p>}
  <div><p className="font-semibold">What raised it</p>
   {p.log.length?<ul>{p.log.slice(0,8).map((l,i)=><li key={i}>{l.text}</li>)}</ul>:<p className="text-parchment-dim">Nothing yet. Meet them, trade, host their traders, take in their people.</p>}</div>
  <div><p className="font-semibold">Who can interpret</p>
   {p.interpreters.length?<ul>{p.interpreters.map(i=><li key={i.unitId}>{i.name} · {i.native?'born among them':'learned it'} · {pct(i.skill)} · {i.where}</li>)}</ul>:<p className="text-parchment-dim">No one of yours speaks it. Take in one of their people, or send a guest to live among them.</p>}</div>
  <div><p className="font-semibold">Words</p>
   <dl className="lg-glossary"><dt className="text-parchment-dim">Word</dt><dd className="text-parchment-dim">Yours</dd><dd className="text-parchment-dim">Theirs</dd>
    {p.glossary.map(r=><div key={r.concept} style={{display:'contents'}} data-cognate={r.cognate}><dt>{r.concept}</dt><dd>{r.own}</dd><dd>{r.resolved?<>{r.theirs}{r.cognate&&' ≈'}</>:'···'}</dd></div>)}</dl></div>
  {p.related.length>0&&<div><p className="font-semibold">Related tongues</p><ul>{p.related.map(r=><li key={r.lang}>{r.name}{r.own&&' (yours)'} · {r.relation}{r.known>0&&` · you know ${pct(r.known)}`}</li>)}</ul></div>}
 </div>;
}
/** The language page: understanding bar, what raised it, who can interpret and where, resolved words beside the player's own, related tongues.
 * team = one society; otherwise every tongue met. Renders nothing when languages are off or none met. */
export function LanguagePage({engine,team}:{engine:Engine;team?:number;at?:{x:number;z:number}}){
 const pages=languagePages(engine.game).filter(p=>team===undefined||p.team===team);
 if(!pages.length)return team===undefined?null:<p className="text-xs text-parchment-dim">No words exchanged yet.</p>;
 return <div className="space-y-3 text-xs">{pages.map(p=><Page key={p.team} p={p}/>)}</div>;
}
/** Council card: Language page for every tongue met. Absent when the game keeps no languages. */
export function LanguagesCard({engine}:{engine:Engine}){
 if(!engine.game.state.languages||!languagePages(engine.game).length)return null;
 return <Card label="Languages" title="Tongues you have met"><LanguagePage engine={engine}/></Card>;
}
