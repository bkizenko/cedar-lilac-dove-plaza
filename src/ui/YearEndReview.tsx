import {useEffect,useRef,useSyncExternalStore} from 'react';
import type {Engine} from '../game/engine';
import {yearSecondsOf} from '../game/calendarPacing';
import {yearReview} from './sessionRecap';
import {DockSlot,useDockClose} from './hearth/HandleDock';
import {CalendarDays} from 'lucide-react';

type Card=NonNullable<ReturnType<typeof yearReview>>;
// The card state lives outside React so the watcher (always mounted) and the dock slot (mounted only while the dock is) share it.
let current:Card|null=null;const subs=new Set<()=>void>();
const setShared=(c:Card|null)=>{current=c;subs.forEach(f=>f());};
const useShared=()=>useSyncExternalStore(f=>{subs.add(f);return()=>{subs.delete(f);};},()=>current,()=>null);
const KEY='hearthwild.ui.yearReview';
const off=()=>{try{return globalThis.localStorage?.getItem(KEY)==='off';}catch{return false;}};
/** At the turn of each in-game year, one dismissible card with real counts for the year just ended (births, deaths,
 * arrivals, finished works, losses, harvests, raids, treaties) from the village chronicle. Can be switched off. */
export function YearEndReview({engine,classic=false}:{engine:Engine;classic?:boolean}){
 const st=engine.game.state,len=yearSecondsOf(st),year=Math.floor(st.time/len);
 const seen=useRef<{game:unknown;state:unknown;year:number}|null>(null),card=useShared(),setCard=setShared;
 useEffect(()=>{
  const prev=seen.current;seen.current={game:engine.game,state:st,year};
  // STAB2 / BT8-7: a new game reuses the Game object but swaps its state; a card from the old village must not outlive it.
  if(prev&&(prev.state!==st||year<prev.year)){setCard(null);return;}
  if(!prev||prev.game!==engine.game||year!==prev.year+1||off())return;
  setCard(yearReview(engine.game.state.lifeHistory,prev.year,len));
 },[engine,st,year,len]);
 if(!classic)return null;
 if(!card)return null;
 const dismiss=()=>setCard(null),never=()=>{try{globalThis.localStorage?.setItem(KEY,'off');}catch{/* preference only */}setCard(null);};
 return <section className="hud-panel text-base leading-snug" role="status" aria-label="Year in review" data-year-review>
  <YearBody card={card} dismiss={dismiss} never={never}/>
 </section>;
}
/** UI4 / BT9-5: the review lives in the handle dock (a handle plus a panel in the dock's own column), not a floating box that covered Realm/Quests/Neighbours/Halls. Mount inside <HandleDock>. */
export function YearDockCard(){
 const card=useShared();
 if(!card)return null;
 const dismiss=()=>setShared(null),never=()=>{try{globalThis.localStorage?.setItem(KEY,'off');}catch{/* preference only */}setShared(null);};
 return <DockSlot id="year" order={6} label={`Year ${card.year}`} icon={<CalendarDays size={24}/>} badge={1} ariaLabel={`Year ${card.year} in review. Open`} title="The year just ended, in numbers">
  <section className="hw-yearcard" role="status" aria-label="Year in review" data-year-review>
   <YearBody card={card} dismiss={dismiss} never={never} docked/>
  </section>
 </DockSlot>;
}
function YearBody({card,dismiss,never,docked=false}:{card:Card;dismiss:()=>void;never:()=>void;docked?:boolean}){
 const closeDock=useDockClose();
 return <>
  <h3>Year {card.year} in review</h3>
  <p className="hw-prev-tally">{card.summary}</p>
  {card.latest.length>0&&<details><summary>What happened</summary><ul>{card.latest.map((l,i)=><li key={i}>{l}</li>)}</ul></details>}
  <div className="hw-yearcard-actions">
   <button type="button" className="min-h-11 px-2" aria-label="Dismiss year review" onClick={()=>{dismiss();if(docked)closeDock?.('year');}}>Dismiss</button>
   <button type="button" className="min-h-11 px-2" onClick={()=>{never();if(docked)closeDock?.('year');}}>Don't show yearly reviews</button>
  </div>
 </>;
}
