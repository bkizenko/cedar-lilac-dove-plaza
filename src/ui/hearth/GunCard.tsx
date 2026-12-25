import type {Engine} from '../../game/engine';
import {gunCards,GUNS} from '../../game/guns';
import './gunCard.css';
const SHOT={bolt:'bolts',stone:'stones',ball:'balls',canister:'canister',shell:'shells'} as const;
/** The guns among the selected people: hands, loading, shot, and two orders. */
export function GunCard({engine}:{engine:Engine}){
 const g=engine.game,units=g.selectedUnits(),cards=g.state.guns?gunCards(g,units):[];if(!cards.length)return null;
 const ids=units.filter(u=>u.gunId!==undefined).map(u=>u.id),tell=(order:'hold'|'free')=>void engine.dispatch({kind:'guns',unitIds:ids,order}).then(()=>engine.pushHud()),quiet=cards.every(c=>c.quiet),given=cards.some(c=>c.given);
 return <div className="hw-guns" role="group" aria-label="Guns">
  {cards.map(c=><div key={c.kind} className="hw-gun" title={GUNS[c.kind].line}><b>{c.count>1?`${c.count} × `:''}{c.name}</b><span>Crew {c.crew} of {c.full}</span><i role="progressbar" aria-label="Loading" aria-valuenow={Math.round(c.load*100)}><em style={{width:`${c.load*100}%`}}/></i><small>{c.state}</small><small>{c.shots.map(s=>`${s.n} ${SHOT[s.kind]}`).join(' · ')}</small></div>)}
  <div className="hw-row"><button type="button" className="hw-btn-wide" aria-pressed={quiet} onClick={()=>tell(quiet?'free':'hold')}>{quiet?'Fire':'Hold fire'}</button>
   {given&&<button type="button" className="hw-btn-wide" onClick={()=>tell('free')}>Pick their own targets</button>}</div>
 </div>;
}
