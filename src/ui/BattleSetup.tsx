import {useEffect,useRef,useState} from 'react';
import {Copy,Plus,RotateCcw,Swords} from 'lucide-react';
import type {Engine} from '../game/engine';
import {UNITS} from '../game/constants';
import {AGE_NAMES} from '../game/ladder/industry';
import {GUNS,isGunKind,type GunKind} from '../game/guns/rules';
import {COMBAT_RANKS} from '../game/warfare';
import {applyTune,armySize,bringGun,gunsAt,mostGuns,ENEMY,enemyTeam,fairArmies,FIELD,fieldText,kindsAt,PLACES,plainTune,reinforce,setEnemy,TUNES,usualEnemy,type Army,type Enemy,type FieldKind,type FieldSettings,type Place} from '../game/battleField';
import {fieldSettings,openField,reopen,watchField} from '../game/battleOpen';
import './BattleSetup.css';

/** The one thing the battle field adds to the game: a button that says who fights whom, where, and starts it over. */
export default function BattleSetup({engine}:{engine:Engine}){
 const [set,setSet]=useState(fieldSettings),own=useRef(false),[open,setOpen]=useState(false),[copied,setCopied]=useState(''),[adding,setAdding]=useState<{side:0|1;type:FieldKind|GunKind;n:number}|null>(null);
 useEffect(()=>{const t=setInterval(()=>watchField(engine),300);return()=>clearInterval(t);},[engine]);
 useEffect(()=>{
  engine.fieldClick=open&&adding?p=>{const n=isGunKind(adding.type)?Number(bringGun(engine.game,fieldSettings(),adding.side,adding.type,p)):reinforce(engine.game,fieldSettings(),adding.side,adding.type,adding.n,p);if(n){reopen(engine);engine.view.rebuild(engine.game);}else engine.game.banner('Nobody can stand there, or that side is full',3);return true;}:null;
  return()=>{engine.fieldClick=null;};
 },[engine,adding,open]);
 const lay=(next:FieldSettings)=>{setSet(next);setCopied('');setAdding(null);openField(engine,next);};
 /** These change the field that is open now; nothing starts over. */
 const live=(next:FieldSettings)=>{setSet(next);Object.assign(fieldSettings(),next);setCopied('');};
 const place=(p:Place)=>lay({...set,place:p,enemy:usualEnemy(p),...(own.current?{}:{armies:fairArmies(p)})});
 const army=(i:0|1,a:Army)=>{own.current=true;lay({...set,armies:set.armies.map((b,j)=>j===i?a:b) as [Army,Army]});};
 const age=(n:number)=>{
  own.current=true;const kinds=kindsAt(n),swap=(a:Army):Army=>{const m=new Map<FieldKind,number>();for(const g of a.groups){const k=kinds.includes(g.type)?g.type:'spearman';m.set(k,(m.get(k)??0)+g.count);}return{...a,groups:[...m].map(([type,count])=>({type,count})),guns:swapGuns(a.guns??[],n)};};
  lay({...set,age:n,armies:[swap(set.armies[0]),swap(set.armies[1])]});
 };
 const enemy=(to:Enemy)=>{live({...set,enemy:to});setEnemy(engine.game,fieldSettings(),to);};
 const tune=(part:Partial<FieldSettings['tune']>)=>{const next={...set,tune:{...set.tune,...part}};live(next);applyTune(engine.game,next.tune);};
 const copy=async()=>{const text=fieldText(set);try{await navigator.clipboard.writeText(text);setCopied('Copied');}catch{setCopied(text);}};
 const raiders=enemyTeam(set.place)===FIELD.raiders,theirs=raiders?'Raiders':'Theirs';
 return <div className="hw hw-battle" data-hw="hearth">
  <button type="button" className="hw-btn-wide hw-battle-open" aria-expanded={open} onClick={()=>setOpen(!open)}><Swords size={20}/>Battle</button>
  {open&&<aside className="hw-battle-set" aria-label="Battle">
   <button type="button" className="hw-primary" onClick={()=>lay(set)}><RotateCcw size={18}/>Start again</button>
   {!raiders&&<label>Enemy<select value={set.enemy} onChange={e=>enemy(e.target.value as Enemy)}>{ENEMY.map(([k,n])=><option key={k} value={k}>{n}</option>)}</select></label>}
   <label>Ground<select value={set.place} onChange={e=>place(e.target.value as Place)}>{PLACES.map(([k,n])=><option key={k} value={k}>{n}</option>)}</select></label>
   <label>Age<select value={set.age} onChange={e=>age(Number(e.target.value))}>{AGE_NAMES.map((a,i)=><option key={a} value={i}>{a}</option>)}</select></label>
   <Troops name="Yours" side="own" army={set.armies[0]} age={set.age} change={a=>army(0,a)}/>
   <Troops name={theirs} side="foe" guns={!raiders} army={set.armies[1]} age={set.age} change={a=>army(1,a)}/>
   <button type="button" className="hw-btn-wide" aria-pressed={!!adding} onClick={()=>setAdding(adding?null:{side:0,type:'spearman',n:10})}><Plus size={18}/>Add troops</button>
   {adding&&<div className="hw-battle-add">
    <select aria-label="Whose" value={adding.side} onChange={e=>setAdding({...adding,side:Number(e.target.value) as 0|1})}><option value={0}>Yours</option><option value={1}>{theirs}</option></select>
    <select aria-label="Kind to add" value={adding.type} onChange={e=>setAdding({...adding,type:e.target.value as FieldKind|GunKind})}>{kindsAt(set.age).map(k=><option key={k} value={k}>{UNITS[k].name}</option>)}{gunsAt(set.age).map(k=><option key={k} value={k}>{GUNS[k].name}</option>)}</select>
    {!isGunKind(adding.type)&&<input aria-label="How many to add" type="number" min={1} max={100} value={adding.n} onChange={e=>setAdding({...adding,n:Math.max(1,Math.min(100,Number(e.target.value)||1))})}/>}<p>Click the ground.</p>
   </div>}
   <details><summary>Tune</summary>
    {TUNES.map(([k,name,low,high])=><label key={k} className="is-dial">{name}<output>×{set.tune[k]}</output><input type="range" min={low} max={high} step={.05} value={set.tune[k]} onChange={e=>tune({[k]:Number(Number(e.target.value).toFixed(2))})}/></label>)}
    <label className="is-dial">Company size<output>{set.tune.company}</output><input type="range" min={20} max={48} step={2} value={set.tune.company} onChange={e=>tune({company:Number(e.target.value)})}/></label>
    <button type="button" className="hw-btn-wide" onClick={()=>tune(plainTune())}>As in the game</button>
    <button type="button" className="hw-btn-wide" onClick={()=>void copy()}><Copy size={18}/>{copied==='Copied'?'Copied':'Copy the numbers'}</button>
    {copied&&copied!=='Copied'&&<textarea readOnly aria-label="Numbers" value={copied} onFocus={e=>e.target.select()}/>}
   </details>
  </aside>}
 </div>;
}
/** Each piece becomes the nearest thing of the new age. */
function swapGuns(list:readonly {kind:GunKind;count:number}[],age:number){
 const can=gunsAt(age),m=new Map<GunKind,number>();if(!can.length)return[];
 for(const g of list){const k=can.includes(g.kind)?g.kind:can.find(c=>GUNS[c].lay===GUNS[g.kind].lay)??can[0];m.set(k,Math.min(mostGuns,(m.get(k)??0)+g.count));}
 return[...m].map(([kind,count])=>({kind,count}));
}
function Troops({name,side,army,age,change,guns:withGuns=true}:{guns?:boolean;name:string;side:'own'|'foe';army:Army;age:number;change:(a:Army)=>void}){
 const size=armySize(army),of=(k:FieldKind)=>army.groups.find(g=>g.type===k)?.count??0;
 const put=(k:FieldKind,n:number)=>{const c=Math.max(0,Math.min(n,FIELD.most-(size-of(k)))),groups=[...army.groups.filter(g=>g.type!==k),{type:k,count:c}].filter(g=>g.count).sort((a,b)=>kindsAt(9).indexOf(a.type)-kindsAt(9).indexOf(b.type));if(groups.length)change({...army,groups});};
 return <fieldset className={side}><legend>{name} <b>{size}</b></legend>
  {kindsAt(age).map(k=><div key={k}><span>{UNITS[k].name}</span><button type="button" aria-label={`Fewer ${UNITS[k].name}`} disabled={!of(k)} onClick={()=>put(k,of(k)-5)}>−</button>
   <input type="number" aria-label={`${name} ${UNITS[k].name}`} min={0} max={FIELD.most} value={of(k)} onChange={e=>put(k,Number(e.target.value)||0)}/><button type="button" aria-label={`More ${UNITS[k].name}`} disabled={size>=FIELD.most} onClick={()=>put(k,of(k)+5)}>+</button></div>)}
  {withGuns&&gunsAt(age).map(k=>{const guns=army.guns??[],n=guns.find(g=>g.kind===k)?.count??0,all=guns.reduce((s,g)=>s+g.count,0),put=(c:number)=>change({...army,guns:[...guns.filter(g=>g.kind!==k),{kind:k,count:Math.max(0,Math.min(c,mostGuns-(all-n)))}].filter(g=>g.count)});
   return <div key={k} title={`${GUNS[k].line}. Crew of ${GUNS[k].crew}.`}><span>{GUNS[k].name}</span><button type="button" aria-label={`Fewer ${GUNS[k].name}`} disabled={!n} onClick={()=>put(n-1)}>−</button>
    <input type="number" aria-label={`${name} ${GUNS[k].name}`} min={0} max={mostGuns} value={n} onChange={e=>put(Number(e.target.value)||0)}/><button type="button" aria-label={`More ${GUNS[k].name}`} disabled={all>=mostGuns} onClick={()=>put(n+1)}>+</button></div>;})}
  <label>Skill<select value={army.skill} onChange={e=>change({...army,skill:Number(e.target.value)})}>{COMBAT_RANKS.map((r,i)=><option key={r} value={i}>{r}</option>)}</select></label>
 </fieldset>;
}
