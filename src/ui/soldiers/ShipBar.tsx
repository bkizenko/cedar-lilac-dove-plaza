import {useEffect,useState} from 'react';
import {Flame,Link2,Ship} from 'lucide-react';
import type {Engine} from '@/game/engine';
import {boatClass} from '@/game/boatClasses';
import {PLAN_TEMPLATES} from '@/game/ships/sections';
import {chosenShips,shipsWay} from '@/game/sea/orders';
import {waysOf} from '@/game/sea/war';
import {artOf,TroopIcon} from './troopArt';
type Way='ram'|'board'|'fire';
type View={kinds:{plan:string;n:number;on:boolean;health:number}[];all:number;every:boolean;ways:Way[];way:Way|''};
const WAYS:[Way,string][]=[['ram','Ram'],['board','Board'],['fire','Keep off and shoot']];
const manned=(g:Engine['game'])=>(g.state.boats??[]).filter(b=>b.team===0&&b.hp>0&&b.captain!==undefined);
function read(e:Engine):View{
 const g=e.game,mine=manned(g),picked=new Set(chosenShips(g).map(b=>b.id)),by=new Map<string,{n:number;sel:number;hp:number;max:number}>(),ways=new Set<Way>(),told=new Set<string>();
 for(const b of mine){const plan=b.planId??'',k=by.get(plan)??{n:0,sel:0,hp:0,max:0};by.set(plan,k);k.n++;k.hp+=b.hp;k.max+=boatClass(b).maxHp;if(picked.has(b.id)){k.sel++;for(const w of waysOf(g,b))ways.add(w);told.add(b.way??'');}}
 return{all:mine.length,every:mine.length>0&&picked.size===mine.length,ways:[...ways],way:told.size===1?[...told][0] as Way|'':'',kinds:[...by].map(([plan,k])=>({plan,n:k.n,on:k.sel===k.n,health:Math.round(k.hp/k.max*20)/20}))};
}
/** The fleet at the foot of the screen: its ships by kind, and, for those picked, how they are to fight. */
export function ShipBar({engine}:{engine:Engine}){
 const [v,setV]=useState<View|null>(null);
 useEffect(()=>{const look=()=>{const next=read(engine);setV(old=>JSON.stringify(old)===JSON.stringify(next)?old:next);};look();const id=setInterval(look,150);return()=>clearInterval(id);},[engine]);
 if(!v||!v.all)return null;
 const pick=(plan?:string)=>engine.pickShips(manned(engine.game).filter(b=>!plan||b.planId===plan).map(b=>b.id));
 return <div className="fb" role="toolbar" aria-label="Fleet">
  <div className="fb-row"><button type="button" className="fb-troop" aria-pressed={v.every} aria-label={`All ships, ${v.all}`} title="All ships" onClick={()=>pick()}><Ship size={27}/><b>{v.all}</b></button>
   {v.kinds.map(k=><button key={k.plan} type="button" className="fb-troop" aria-pressed={k.on} aria-label={`${PLAN_TEMPLATES[k.plan]?.name}, ${k.n}`} title={PLAN_TEMPLATES[k.plan]?.name} onClick={()=>pick(k.plan)}><TroopIcon art={artOf(k.plan)}/><b>{k.n}</b><i style={{transform:`scaleX(${k.health})`}}/></button>)}</div>
  {v.ways.length>0&&<div className="fb-row">{WAYS.filter(([w])=>v.ways.includes(w)).map(([w,label])=><button key={w} type="button" className="fb-do" aria-pressed={v.way===w} aria-label={label} title={label} onClick={()=>{shipsWay(engine.game,chosenShips(engine.game),w);engine.pushHud();}}>{w==='ram'?<TroopIcon art="galley" size={30}/>:w==='board'?<Link2 size={27}/>:<Flame size={27}/>}</button>)}</div>}
 </div>;
}
