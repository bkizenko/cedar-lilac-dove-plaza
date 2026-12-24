import {useMemo,type CSSProperties} from 'react';
import {ArrowDown,ArrowUp} from 'lucide-react';
import type {Engine} from '@/game/engine';
import {watchTroubles,type Trouble,type TroubleKind} from '@/game/troubles';
import {unrestOf} from '@/game/rulersRuntime';
import {Screen} from '../hearth/screens';
import {Carved,type Relief} from '../hearth/carved';
import {GameTooltip} from '../GameTooltip';
import {focusResident} from '../hearth/settlementScope';
import './troubles.css';
/** Where a press goes: the person worst off, or the page that helps. */
export type TroubleGoal={k:'village'|'council';tab:string}|{k:'build'}|{k:'person'};
const LOOK:Record<TroubleKind,{icon:Relief;name:string;tip:string;goal:TroubleGoal}>={
 hunger:{icon:'pot',name:'Hunger',tip:'Food and cooking',goal:{k:'village',tab:'food'}},
 thirst:{icon:'drop',name:'Thirst',tip:'Send for water',goal:{k:'village',tab:'stores'}},
 cold:{icon:'frost',name:'Cold',tip:'Gather fuel',goal:{k:'village',tab:'stores'}},
 clothes:{icon:'tunic',name:'No warm clothes',tip:'Make clothes',goal:{k:'village',tab:'clothing'}},
 home:{icon:'hut',name:'No bed',tip:'Build homes',goal:{k:'build'}},
 crowd:{icon:'people',name:'Crowded',tip:'Build homes',goal:{k:'build'}},
 hurt:{icon:'heart',name:'Wounded',tip:'Go to the worst wounded',goal:{k:'person'}},
 sick:{icon:'herb',name:'Sick',tip:'Go to the sick',goal:{k:'person'}},
 tired:{icon:'sleep',name:'Worn out',tip:'See who does what',goal:{k:'village',tab:'work'}},
 war:{icon:'spear',name:'War',tip:'Your neighbours',goal:{k:'council',tab:'neighbours'}},
 tax:{icon:'jar',name:'Heavy dues',tip:'Laws and dues',goal:{k:'council',tab:'society'}},
 debt:{icon:'lock',name:'Debt',tip:'Laws and custom',goal:{k:'council',tab:'society'}},
 ruler:{icon:'leader',name:'Weak ruler',tip:'Your ruling house',goal:{k:'council',tab:'ruler'}},
 tools:{icon:'tools',name:'Worn tools',tip:'Make tools',goal:{k:'village',tab:'craft'}},
};
/** Medal size by how many it touches: area, not width, so twice the people looks like twice as much. */
export const medalSize=(share:number)=>Math.round(84+76*Math.sqrt(Math.min(1,Math.max(0,share))));
export function TroubleMedal({t,trend,onGo}:{t:Trouble;trend:'up'|'down'|'same';onGo:()=>void}){
 const l=LOOK[t.kind],size=medalSize(t.share),tone=t.depth>=.6?'bad':t.depth>=.25?'warn':'mild',people=t.touched===1?'1 person':`${t.touched} people`;
 return <GameTooltip title={l.name} description={l.tip}><button type="button" className="tr-item" data-trouble={t.kind} data-tone={tone} aria-label={`${l.name}: ${people}${trend==='up'?', growing':trend==='down'?', easing':''}. ${l.tip}`} onClick={onGo}>
  <span className="tr-medal" style={{'--size':size+'px','--share':Math.max(.03,t.share).toFixed(3)} as CSSProperties}><Carved name={l.icon} size={Math.round(size*.52)}/></span>
  <b>{l.name}</b><span className="tr-n"><Carved name="person" size={20}/>{t.touched}{trend!=='same'&&(trend==='up'?<ArrowUp size={20} className="t-bad" aria-hidden="true"/>:<ArrowDown size={20} className="t-good" aria-hidden="true"/>)}</span>
 </button></GameTooltip>;
}
export function TroubleScreen({engine,time,onClose,onGo}:{engine:Engine;time:number;onClose:()=>void;onGo:(g:TroubleGoal)=>void}){
 const g=engine.game,beat=Math.floor(time/2);
 // eslint-disable-next-line react-hooks/exhaustive-deps
 const {list,trend}=useMemo(()=>watchTroubles.look(g),[g,g.state,beat]);
 // eslint-disable-next-line react-hooks/exhaustive-deps
 const calm=useMemo(()=>{const u=unrestOf(g,0);return u?Math.round(100-u.value):null;},[g,g.state,beat]);
 const go=(t:Trouble)=>{
  const goal=LOOK[t.kind].goal,u=t.at?.id!==undefined?g.state.units.find(x=>x.id===t.at!.id):undefined;
  if(goal.k!=='person'){onGo(goal);return;}
  if(u)focusResident(engine,u);onClose();
 };
 return <Screen title={calm===null?'Stability':`Stability ${calm}%`} icon={<Carved name="heart" size={34}/>} onClose={onClose} wide>
  {list.length?<ul className="tr-list">{list.slice(0,10).map(t=><li key={t.kind}><TroubleMedal t={t} trend={trend(t.kind)} onGo={()=>go(t)}/></li>)}</ul>
   :<div className="tr-calm"><Carved name="dawn" size={92}/><p>Nobody is in want.</p></div>}
 </Screen>;
}
