import {useEffect,useRef,useState} from 'react';
import {Castle,Equal,Minus,Mountain,PersonStanding,Play,Plus,RotateCcw,Sailboat,Shield,Swords,Tent,Trees,Waves,X} from 'lucide-react';
import type {Engine} from '../game/engine';
import {COMBAT_RANKS} from '../game/warfare';
import {GUNS,isGunKind} from '../game/guns';
import {isAirKind} from '../game/air/rules';
import {ageOfKind,armySize,FIELD,kindName,kindStep,mostCraft,mostGuns,plainTune,usualEnemy,type Army,type FieldKind,type FieldSettings,type Place} from '../game/battleField';
import {fieldSettings,openField,watchField} from '../game/battleOpen';
import {FightBar} from './soldiers/FightBar';
import {artOf,TroopIcon} from './soldiers/troopArt';
import './BattleSetup.css';

/** A few troops to choose from in each time, so that the choice fits on one screen. */
const TIMES:{name:string;kinds:FieldKind[];ready:number[]}[]=[
 {name:'Ancient',kinds:['spearman','swordsman','archer','lightHorse','stoneThrower','ram'],ready:[40,20,20,12,2,1]},
 {name:'Medieval',kinds:['pikeman','swordsman','archer','lancer','trebuchet','ram'],ready:[30,20,25,20,1,1]},
 {name:'Gunpowder',kinds:['pikeman','swordsman','matchlock','cavalry','cannon'],ready:[25,10,40,15,3]},
 {name:'Modern',kinds:['rifledMusket','boltRifle','machineGun','quickGun','airGun','balloon','biplane','biplaneBomber','fighter','bomber'],ready:[20,40,4,2,2,1,3,1,0,0]}];
const GROUNDS:[Place,string,typeof Trees][]=[['field','Field',Trees],['ford','River',Waves],['hill','Hill',Mountain],['attack','Storm',Castle],['defend','Defend',Shield],['land','Raid',Tent],['boat','Ships',Sailboat]];
const ageOf=(armies:readonly Army[])=>Math.max(3,...armies.flatMap(a=>a.groups.map(g=>ageOfKind(g.type))));
const made=(t:number,counts:readonly number[],skill:number):Army=>({skill,groups:TIMES[t].kinds.map((type,i)=>({type,count:counts[i]})).filter(g=>g.count>0)});
type Pick={time:number;place:Place;sides:[{n:number[];skill:number},{n:number[];skill:number}]};
const KEEP='hearthwild:battle-pick',plain=():Pick=>({time:0,place:'field',sides:[{n:[...TIMES[0].ready],skill:2},{n:[...TIMES[0].ready],skill:2}]});
function last():Pick{
 try{const p=JSON.parse(localStorage.getItem(KEEP)??'null') as Pick|null;if(p&&TIMES[p.time]&&GROUNDS.some(g=>g[0]===p.place)&&p.sides?.length===2&&p.sides.every(s=>Array.isArray(s.n)&&s.n.length===TIMES[p.time].kinds.length&&s.n.every(Number.isFinite)&&s.n.some(n=>n>0)&&s.skill>=0&&s.skill<=5))return p;}catch{/* a page that keeps nothing */}
 return plain();
}
const settingsOf=(p:Pick):FieldSettings=>{const armies=p.sides.map(s=>made(p.time,s.n,s.skill)) as [Army,Army];return{...fieldSettings(),place:p.place,enemy:usualEnemy(p.place),armies,age:ageOf(armies),tune:plainTune()};};

/** The battle page opens on this: who fights whom, and where. Start, and it is out of the way. */
export default function BattleSetup({engine}:{engine:Engine}){
 const [pick,setPick]=useState(last),[open,setOpen]=useState(true),laid=useRef(false);
 useEffect(()=>{if(open){engine.game.state.paused=true;return;}const t=setInterval(()=>watchField(engine),300);return()=>clearInterval(t);},[engine,open]);
 const start=()=>{laid.current=true;try{localStorage.setItem(KEEP,JSON.stringify(pick));}catch{/* fine */}setOpen(false);openField(engine,settingsOf(pick));};
 const side=(i:number,part:Partial<Pick['sides'][0]>)=>setPick(p=>({...p,sides:p.sides.map((s,j)=>j===i?{...s,...part}:s) as Pick['sides']}));
 if(!open)return <div className="hw-battle"><div className="bs-bar">
   <button type="button" aria-label="Choose armies" title="Choose armies" onClick={()=>setOpen(true)}><Swords size={23}/></button>
   <button type="button" aria-label="Again" title="Again" onClick={start}><RotateCcw size={22}/></button>
   <button type="button" aria-label="Fight as one of them" title="Fight as one of them (Y)" onClick={()=>engine.toggleFirstPerson()}><PersonStanding size={25}/></button>
  </div><FightBar engine={engine}/></div>;
 return <div className="hw-battle is-setup"><section className="bs" role="dialog" aria-label="Choose the battle">
  {laid.current&&<button type="button" className="bs-x" aria-label="Back to the fight" onClick={()=>{setOpen(false);engine.game.state.paused=false;}}><X size={22}/></button>}
  <div className="bs-seg" role="radiogroup" aria-label="Time">{TIMES.map((t,i)=><button key={t.name} type="button" role="radio" aria-checked={pick.time===i} onClick={()=>setPick(p=>({...p,time:i,sides:p.sides.map(s=>({...s,n:[...t.ready]})) as Pick['sides']}))}>{t.name}</button>)}</div>
  <div className="bs-armies">
   <Side side="own" time={pick.time} {...pick.sides[0]} change={s=>side(0,s)}/>
   <button type="button" className="bs-same" aria-label="Same on both sides" title="Same on both sides" onClick={()=>side(1,{n:[...pick.sides[0].n],skill:pick.sides[0].skill})}><Equal size={22}/></button>
   <Side side="foe" time={pick.time} {...pick.sides[1]} change={s=>side(1,s)}/>
  </div>
  <div className="bs-grounds" role="radiogroup" aria-label="Ground">{GROUNDS.map(([k,n,I])=><button key={k} type="button" role="radio" aria-checked={pick.place===k} onClick={()=>setPick(p=>({...p,place:k}))}><I size={28}/>{n}</button>)}</div>
  <button type="button" className="bs-start" onClick={start}><Play size={24} fill="currentColor"/>Fight</button>
 </section></div>;
}
function Side({side,time,n,skill,change}:{side:'own'|'foe';time:number;n:number[];skill:number;change:(s:{n?:number[];skill?:number})=>void}){
 const kinds=TIMES[time].kinds,army=made(time,n,skill),size=armySize(army),whose=side==='own'?'Yours':'Theirs';
 const put=(i:number,to:number)=>{const k=kinds[i];if(isAirKind(k)){const others=kinds.reduce((m,o,j)=>m+(j!==i&&isAirKind(o)?n[j]:0),0),next=n.map((v,j)=>j===i?Math.max(0,Math.min(to,mostCraft-others)):v);if(next.some(v=>v>0))change({n:next});return;}
 const crew=isGunKind(k)?GUNS[k].crew:1,room=Math.floor((FIELD.most-(size-n[i]*crew))/crew),c=Math.max(0,Math.min(to,room,isGunKind(k)?mostGuns:FIELD.most)),next=n.map((v,j)=>j===i?c:v);if(next.some(v=>v>0))change({n:next});};
 return <div className={'bs-side is-'+side} role="group" aria-label={whose}>
  <header><div className="bs-who"><small>{whose} · men</small><b>{size}</b></div><span role="radiogroup" aria-label={`${whose}: skill`}>{COMBAT_RANKS.map((r,i)=><button key={r} type="button" role="radio" aria-checked={skill===i} className={i<=skill?'is-lit':undefined} aria-label={r} title={r} onClick={()=>change({skill:i})}><i/></button>)}</span></header>
  <div className="bs-troops" style={{gridTemplateColumns:`repeat(${kinds.length>6?5:kinds.length},minmax(0,1fr))`}}>{kinds.map((k,i)=>{const step=kindStep(k);return <div key={k} className={'bs-troop'+(n[i]?' has':'')}>
   <button type="button" className="bs-more" aria-label={`More: ${kindName(k)}`} title={kindName(k)} onClick={()=>put(i,n[i]+step)}><TroopIcon art={artOf(k)} size={42}/><b>{n[i]}</b><small>{kindName(k)}</small></button>
   <span><button type="button" aria-label={`Fewer: ${kindName(k)}`} disabled={!n[i]} onClick={()=>put(i,n[i]-step)}><Minus size={20}/></button><button type="button" aria-label={`Add: ${kindName(k)}`} onClick={()=>put(i,n[i]+step)}><Plus size={20}/></button></span></div>;})}</div>
 </div>;
}
