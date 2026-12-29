import type {Engine} from '../../game/engine';
import {Star,Crown,Flag} from 'lucide-react';
import {goalNow} from '../../game/goalNow';
/** One thin line under the clock: what this people is heading for, how near it is, and who is further. Press it for the ages. */
export function GoalLine({engine,onOpen}:{engine:Engine|null;onOpen:()=>void}){
 const g=engine?.game;if(!g||g.fieldOnly||g.state.founding||g.state.tutorial?.active)return null;const v=goalNow(g);if(!v)return null;const I=v.kind==='leave'?Star:v.kind==='rule'?Crown:Flag;
 return <button type="button" className="hw-goal" onClick={onOpen} aria-label={`Goal: ${v.goal}. ${v.how??''} ${v.ahead?v.ahead+' ahead':''}`} title={v.how}>
  <I size={18}/><b>{v.goal}</b>{v.how&&<span>{v.how}</span>}{v.ahead&&<em>{v.ahead} ahead</em>}
  <i style={{width:Math.max(2,Math.round(v.near*100))+'%'}}/>
 </button>;
}
