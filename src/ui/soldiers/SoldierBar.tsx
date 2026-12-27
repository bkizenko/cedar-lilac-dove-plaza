import {every,stopEvery} from '@/game/restClock';
import {useEffect,useState} from 'react';
import {Plus,Star,Swords,X} from 'lucide-react';
import type {Engine} from '@/game/engine';
import type {UnitType} from '@/game/types';
import {commandersOf,promotionChoices} from '@/game/commanders';
import {UNITS} from '@/game/constants';
import {playerCombatant} from '@/game/playerCombatSelection';
import './soldierBar.css';
type View={army:number;all:boolean;picked:number;saved:boolean;groups:{n:number;count:number;on:boolean}[];kinds:[UnitType,number][];/** a company with something to choose */learned?:{id:number;name:string;ids:number[]}};
/** What the bar shows. Pure reading; the same on a battle field and in a village. */
export function soldierView(engine:Pick<Engine,'game'|'soldierGroups'>):View{
 const kinds=new Map<UnitType,number>(),sel=new Set<number>();let army=0;
 for(const u of engine.game.state.units){if(!playerCombatant(u))continue;army++;if(u.selected){sel.add(u.id);kinds.set(u.type,(kinds.get(u.type)??0)+1);}}
 const groups=engine.soldierGroups().map(g=>({n:g.n,count:g.ids.length,on:g.ids.length===sel.size&&g.ids.every(i=>sel.has(i))}));
 const ready=commandersOf(engine.game,0).find(c=>c.kind==='army'&&c.status==='serving'&&c.promotionPoints>0&&promotionChoices(c).length>0);
 return{army,all:army>0&&sel.size===army,picked:sel.size,saved:groups.some(g=>g.on),groups,kinds:kinds.size>1?[...kinds].sort((a,b)=>b[1]-a[1]):[],...(ready?{learned:{id:ready.id,name:ready.name,ids:[ready.unitId,...ready.memberIds]}}:{})};
}
/** The army at the foot of the screen: everybody, his own groups, and the kinds among those picked. One press picks, the next goes there. */
export function SoldierBar({engine}:{engine:Engine|null}){
 const [v,setV]=useState<View|null>(null);
 useEffect(()=>{if(!engine)return;const look=()=>{const next=soldierView(engine);setV(old=>JSON.stringify(old)===JSON.stringify(next)?old:next);};look();const id=every(look,250);return()=>stopEvery(id);},[engine]);
 if(!engine||!v||!v.army||engine.firstPerson?.active||!engine.game.fieldOnly&&!v.picked)return null; // in the village only while soldiers are picked
 const go=(n:number)=>engine.pickSoldiers(engine.soldierGroups().find(g=>g.n===n)?.ids??[]);
 return <div className="sb" role="toolbar" aria-label="Soldiers">
  <button type="button" className={v.all?'is-on':undefined} title={v.all?'Go to them':'Pick every soldier'} aria-label={`All soldiers, ${v.army}`} onClick={()=>engine.pickSoldiers(engine.army())}><Swords size={20}/><b>{v.army}</b></button>
  {v.groups.map(g=><span key={g.n} className="sb-group"><button type="button" className={g.on?'is-on':undefined} title={g.on?'Go to them':`Pick group ${g.n} · key ${g.n}`} aria-label={`Group ${g.n}, ${g.count}`} onClick={()=>go(g.n)}><i>{g.n}</i><b>{g.count}</b></button>{g.on&&<button type="button" className="sb-x" title="No longer a group" aria-label={`Dissolve group ${g.n}`} onClick={()=>engine.dropGroup(g.n)}><X size={14}/></button>}</span>)}
  {v.picked>0&&!v.saved&&v.groups.length<9&&<button type="button" className="sb-new" title="Make those picked a group" onClick={()=>engine.saveGroup()}><Plus size={18}/>Group</button>}
  {v.learned&&<button type="button" className="sb-new" title="They have learned something. Pick them and choose." onClick={()=>engine.pickSoldiers(v.learned!.ids)}><Star size={18}/>{v.learned.name}</button>}
  {v.kinds.length>0&&<span className="sb-kinds" role="group" aria-label="Keep one kind">{v.kinds.map(([type,n])=><button key={type} type="button" title="Keep only these" onClick={()=>engine.keepKind(type)}><b>{n}</b>{UNITS[type].name}</button>)}</span>}
 </div>;
}
