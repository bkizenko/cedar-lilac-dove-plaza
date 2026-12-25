import {useEffect,useRef,useState} from 'react';
import {Copy,Equal,Minus,Play,Plus,RotateCcw,Swords} from 'lucide-react';
import type {Engine} from '../game/engine';
import {UNITS} from '../game/constants';
import {COMBAT_RANKS} from '../game/warfare';
import {GUNS,GUN_KINDS,isGunKind} from '../game/guns';
import {ageOfKind,applyTune,armySize,bodyOf,ENEMY,enemyTeam,FIELD,FIELD_KINDS,fieldText,kindName,kindSays,kindStep,mostGuns,PLACES,plainTune,reinforce,setEnemy,TUNES,usualEnemy,type Army,type Enemy,type FieldKind,type FieldSettings,type Place} from '../game/battleField';
import {fieldSettings,openField,reopen,watchField} from '../game/battleOpen';
import './BattleSetup.css';

const KINDS:FieldKind[]=[...FIELD_KINDS.filter(k=>k!=='arquebusier'&&k!=='rifleman'),...GUN_KINDS];
const isHorse=(k:FieldKind)=>!isGunKind(k)&&/caval|lancer|horse|chariot|rider|knight|hussar|dragoon|scout/i.test(k+UNITS[bodyOf(k)].name);
const SORTS:[string,(k:FieldKind)=>boolean][]=[
 ['Foot',k=>!isGunKind(k)&&!isHorse(k)&&UNITS[bodyOf(k)].range<8],['Bows and guns',k=>!isGunKind(k)&&!isHorse(k)&&UNITS[bodyOf(k)].range>=8],['Horse',isHorse],['Artillery',isGunKind]];
/** Any troops of any time may meet; the field takes the age of the latest of them. */
const ageOf=(armies:readonly Army[])=>Math.max(3,...armies.flatMap(a=>a.groups.map(g=>ageOfKind(g.type))));
const READY:[string,Partial<Record<FieldKind,number>>][]=[
 ['Ancient',{spearman:40,archer:20,swordsman:20,cavalry:12,stoneThrower:2}],['Horse',{cavalry:40,archer:15,spearman:15}],
 ['Pike and shot',{pikeman:35,matchlock:30,cavalry:12,cannon:3}],['Rifles',{boltRifle:60,machineGun:4,cavalry:10,howitzer:3}]];
const made=(of:Partial<Record<FieldKind,number>>,skill:number):Army=>({skill,groups:KINDS.filter(k=>of[k]).map(type=>({type,count:of[type]!}))});
const KEEP='hearthwild:battle-setup';
function last():FieldSettings{
 const first=fieldSettings();
 try{const s=JSON.parse(localStorage.getItem(KEEP)??'null');if(s&&PLACES.some(p=>p[0]===s.place)&&Array.isArray(s.armies)&&s.armies.length===2){const armies=s.armies.map((a:Army)=>({skill:Math.max(0,Math.min(5,a.skill|0)),groups:a.groups.filter(g=>KINDS.includes(g.type)&&g.count>0)})) as [Army,Army];if(armies.every(a=>a.groups.length))return{...first,place:s.place,enemy:s.enemy,armies,age:ageOf(armies)};}}catch{/* a page that keeps nothing */}
 const armies:[Army,Army]=[made(READY[0][1],2),made(READY[0][1],2)];return{...first,armies,age:ageOf(armies)};
}

/** The battle page opens on this: who fights whom, where, how good they are. Start, and it is out of the way. */
export default function BattleSetup({engine}:{engine:Engine}){
 const [set,setSet]=useState(last),[open,setOpen]=useState(true),[copied,setCopied]=useState(''),[adding,setAdding]=useState<{side:0|1;type:FieldKind;n:number}|null>(null),laid=useRef(false);
 useEffect(()=>{const t=setInterval(()=>{if(!open)watchField(engine);},300);return()=>clearInterval(t);},[engine,open]);
 useEffect(()=>{if(open)engine.game.state.paused=true;},[engine,open]);
 useEffect(()=>{
  engine.fieldClick=!open&&adding?p=>{const n=reinforce(engine.game,fieldSettings(),adding.side,adding.type,adding.n,p);if(n){reopen(engine);engine.view.rebuild(engine.game);}else engine.game.banner('Nobody can stand there, or that side is full',3);return true;}:null;
  return()=>{engine.fieldClick=null;};
 },[engine,adding,open]);
 const change=(next:FieldSettings)=>{setSet({...next,age:ageOf(next.armies)});setCopied('');};
 const start=()=>{const next={...set,age:ageOf(set.armies)};laid.current=true;try{localStorage.setItem(KEEP,JSON.stringify(next));}catch{/* fine */}setAdding(null);setOpen(false);openField(engine,next);};
 const army=(i:0|1,a:Army)=>{setCopied('');setSet(now=>{const armies=now.armies.map((b,j)=>j===i?a:b) as [Army,Army];return{...now,armies,age:ageOf(armies)};});};
 /** These also change the field that is open now; nothing starts over. */
 const tune=(part:Partial<FieldSettings['tune']>)=>{const next={...set,tune:{...set.tune,...part}};setSet(next);Object.assign(fieldSettings(),{tune:next.tune});applyTune(engine.game,next.tune);};
 const enemy=(to:Enemy)=>{setSet({...set,enemy:to});if(laid.current){fieldSettings().enemy=to;setEnemy(engine.game,fieldSettings(),to);}};
 const copy=async()=>{const text=fieldText(set);try{await navigator.clipboard.writeText(text);setCopied('Copied');}catch{setCopied(text);}};
 const raiders=enemyTeam(set.place)===FIELD.raiders;
 if(!open)return <div className="hw hw-battle" data-hw="hearth"><div className="bs-bar">
   <button type="button" onClick={()=>setOpen(true)}><Swords size={19}/>Armies</button>
   <button type="button" onClick={start}><RotateCcw size={18}/>Again</button>
   <button type="button" title="Fight as one of them (Y)" onClick={()=>engine.toggleFirstPerson()}>First person</button>
   <button type="button" aria-pressed={!!adding} onClick={()=>setAdding(adding?null:{side:0,type:'spearman',n:10})}><Plus size={18}/>Add</button>
   {adding&&<span className="bs-add">
    <select aria-label="Whose" value={adding.side} onChange={e=>setAdding({...adding,side:Number(e.target.value) as 0|1})}><option value={0}>Yours</option><option value={1}>Theirs</option></select>
    <select aria-label="Kind to add" value={adding.type} onChange={e=>{const type=e.target.value as FieldKind;setAdding({...adding,type,n:isGunKind(type)?1:10});}}>{KINDS.map(k=><option key={k} value={k}>{kindName(k)}</option>)}</select>
    <input aria-label="How many to add" type="number" min={1} max={100} value={adding.n} onChange={e=>setAdding({...adding,n:Math.max(1,Math.min(100,Number(e.target.value)||1))})}/>click the ground</span>}
  </div></div>;
 return <div className="hw hw-battle is-setup" data-hw="hearth"><section className="bs" aria-label="Choose your armies">
  <Side name="Yours" side="own" army={set.armies[0]} change={a=>army(0,a)}/>
  <div className="bs-mid">
   <h1>Battle</h1>
   <div className="bs-places" role="radiogroup" aria-label="Ground">{PLACES.map(([k,n])=><button key={k} type="button" role="radio" aria-checked={set.place===k} onClick={()=>change({...set,place:k as Place,enemy:usualEnemy(k as Place)})}>{n}</button>)}</div>
   {!raiders&&<div className="bs-row" role="radiogroup" aria-label="Enemy">{ENEMY.map(([k,n])=><button key={k} type="button" role="radio" aria-checked={set.enemy===k} onClick={()=>enemy(k)}>{k==='attack'?'They attack':k==='hold'?'They defend':'They stand'}<span hidden>{n}</span></button>)}</div>}
   <button type="button" className="bs-start" onClick={start}><Play size={24}/>Start</button>
   <button type="button" className="bs-quiet" onClick={()=>army(1,{...set.armies[0],groups:set.armies[0].groups.map(g=>({...g}))})}><Equal size={17}/>Make them equal</button>
   {laid.current&&<button type="button" className="bs-quiet" onClick={()=>{setOpen(false);engine.game.state.paused=false;}}>Back to the fight</button>}
   <details><summary>Fine tuning</summary>
    {TUNES.map(([k,name,low,high])=><label key={k}>{name}<output>×{set.tune[k]}</output><input type="range" min={low} max={high} step={.05} value={set.tune[k]} onChange={e=>tune({[k]:Number(Number(e.target.value).toFixed(2))})}/></label>)}
    <label>Company size<output>{set.tune.company}</output><input type="range" min={20} max={48} step={2} value={set.tune.company} onChange={e=>tune({company:Number(e.target.value)})}/></label>
    <button type="button" className="bs-quiet" onClick={()=>tune(plainTune())}>As in the game</button>
    <button type="button" className="bs-quiet" onClick={()=>void copy()}><Copy size={16}/>{copied==='Copied'?'Copied':'Copy the numbers'}</button>
    {copied&&copied!=='Copied'&&<textarea readOnly aria-label="Numbers" value={copied} onFocus={e=>e.target.select()}/>}
   </details>
  </div>
  <Side name={raiders?'Raiders':'Theirs'} side="foe" army={set.armies[1]} change={a=>army(1,a)}/>
 </section></div>;
}
function Side({name,side,army,change}:{name:string;side:'own'|'foe';army:Army;change:(a:Army)=>void}){
 const size=armySize(army),of=(k:FieldKind)=>army.groups.find(g=>g.type===k)?.count??0;
 const put=(k:FieldKind,n:number)=>{const room=FIELD.most-(size-of(k)*(isGunKind(k)?GUNS[k].crew:1)),guns=army.groups.reduce((m,g)=>m+(isGunKind(g.type)&&g.type!==k?g.count:0),0),top=isGunKind(k)?Math.min(mostGuns-guns,Math.floor(room/GUNS[k].crew)):room;
  const c=Math.max(0,Math.min(n,top)),groups=[...army.groups.filter(g=>g.type!==k),{type:k,count:c}].filter(g=>g.count).sort((a,b)=>KINDS.indexOf(a.type)-KINDS.indexOf(b.type));if(groups.length)change({...army,groups});};
 return <div className={'bs-side is-'+side}>
  <header><h2>{name}</h2><b>{size}</b></header>
  <div className="bs-row bs-ready" aria-label={`${name}: ready armies`}>{READY.map(([n,of])=><button key={n} type="button" onClick={()=>change(made(of,army.skill))}>{n}</button>)}</div>
  <label className="bs-skill"><span>Skill</span><input type="range" min={0} max={COMBAT_RANKS.length-1} step={1} value={army.skill} aria-valuetext={COMBAT_RANKS[army.skill]} onChange={e=>change({...army,skill:Number(e.target.value)})}/><b>{COMBAT_RANKS[army.skill]}</b></label>
  <div className="bs-kinds">{SORTS.map(([title,has])=>{const list=KINDS.filter(has);return !list.length?null:<div key={title}><h3>{title}</h3>{list.map(k=>{const n=of(k),step=kindStep(k);return <div key={k} className={'bs-kind'+(n?' has':'')}>
   <span title={kindSays(k)||undefined}>{kindName(k)}</span>
   <button type="button" aria-label={`Fewer ${kindName(k)}`} disabled={!n} onClick={()=>put(k,n-step)}><Minus size={16}/></button>
   <input type="number" aria-label={`${name} ${kindName(k)}`} min={0} max={FIELD.most} value={n} onFocus={e=>e.target.select()} onChange={e=>put(k,Number(e.target.value)||0)}/>
   <button type="button" aria-label={`More ${kindName(k)}`} disabled={size>=FIELD.most} onClick={()=>put(k,n+step)}><Plus size={16}/></button></div>;})}</div>;})}</div>
 </div>;
}
