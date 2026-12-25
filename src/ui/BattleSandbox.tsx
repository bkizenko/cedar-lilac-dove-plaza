import {useEffect,useRef,useState} from 'react';
import {Copy,Eye,Plus,RotateCcw,Settings2,X} from 'lucide-react';
import type {Engine} from '../game/engine';
import type {HudSnapshot} from '../game/types';
import {AGES,UNITS} from '../game/constants';
import {COMBAT_RANKS} from '../game/warfare';
import {fieldStoreSafe} from '../game/fieldStore';
import {applyTune,armySize,buildField,deployArmies,ENEMY,enemyTeam,fairArmies,FIELD,fieldText,kindsAt,PLACES,plainField,plainTune,reinforce,resultOf,rosterOf,setEnemy,STANDS,stirred,tally,TUNES,usualEnemy,type Army,type Enemy,type FieldKind,type FieldSettings,type Place,type Result} from '../game/battleField';
import {battleColours} from '../scene/peopleAdapter';
import {FightOverlay,PickedKinds} from './FightOverlay';
import {FirstPersonOverlay} from './hearth/FirstPersonOverlay';
import {MapDock} from './hearth/mapDock';
import {SelectionCard,TimeCard} from './hearth/parts';
import {useMinimapCollapsed} from './hearth/minimapToggle';
import './hearth/hearth.css';
import './hearth/glance.css';
import './hearth/palette.css';
import './hearth/docks.css';
import './BattleSandbox.css';

type Drag={sx:number;sy:number;x:number;y:number};
/** The real game with nothing in it but two armies on a field: its engine, camera, picking, orders, formations, cards, map, sounds and rivals.
 * This page adds only two buttons, Start again and Set up, and a few words when one side is gone. */
export default function BattleSandbox(){
 const canvas=useRef<HTMLCanvasElement>(null),[engine,setEngine]=useState<Engine|null>(null),[hud,setHud]=useState<HudSnapshot|null>(null),[error,setError]=useState('');
 const [set,setSet]=useState(plainField),live=useRef(set),own=useRef(false),[result,setResult]=useState<Result|null>(null),told=useRef(false);
 const [drag,setDrag]=useState<Drag|null>(null),[up,setUp]=useState<[number,number]|null>(null),[open,setOpen]=useState(false),[copied,setCopied]=useState('');
 const [adding,setAdding]=useState<{side:0|1;type:FieldKind;n:number}|null>(null),[collapsed,setCollapsed]=useMinimapCollapsed();
 useEffect(()=>{
  if(!fieldStoreSafe()){setError('This browser would not keep the battle field apart from your village, so it stays closed.');return;}
  let gone=false,made:Engine|null=null;
  void (async()=>{
   try{
    const {Engine}=await import('../game/engine');await new Promise(r=>setTimeout(r,30));
    if(gone||!canvas.current)return;
    const e=made=new Engine(canvas.current,s=>{if(!gone)setHud(s);});e.mapZoom=3.2;show(e,live.current);setEngine(e);e.canvas.focus();
   }catch(x){console.error(x);if(!gone)setError('The field could not be made. Reload the page to try again.');}
  })();
  return()=>{gone=true;setEngine(null);setHud(null);void made?.dispose();};
 },[]);
 useEffect(()=>{if(!engine)return;const t=setInterval(()=>setDrag(engine.getDragRect()??null),50);return()=>clearInterval(t);},[engine]);
 useEffect(()=>{
  if(!engine)return;
  const t=setInterval(()=>{
   const g=engine.game,r=rosterOf(g);if(!r)return;
   if(r.startedAt===null&&stirred(g))setEnemy(g,live.current); // his first move is the signal
   setUp([tally(g,r.mine).up,tally(g,r.theirs).up]);
   const end=resultOf(g);if(end&&!told.current){told.current=true;setResult(end);}
  },300);
  return()=>clearInterval(t);
 },[engine]);
 useEffect(()=>{
  if(!engine)return;
  engine.fieldClick=adding?p=>{
   const n=reinforce(engine.game,live.current,adding.side,adding.type,adding.n,p);
   if(n){told.current=false;setResult(null);engine.view.rebuild(engine.game);}else engine.game.banner('Nobody can stand there, or that side is full',3);return true;
  }:null;
  return()=>{engine.fieldClick=null;};
 },[engine,adding]);
 function show(e:Engine,s:FieldSettings){
  const at=STANDS[s.place],g=buildField(s);battleColours.set(g,{0:'#2f6fb8',[enemyTeam(s.place)]:'#b03a26'});e.beginSandbox(g);
  e.view.look.set(at.look.x,g.height(at.look.x,at.look.z)+.5,at.look.z);e.view.dist=at.dist;e.view.pitch=.86;e.view.yaw=Math.atan2(-(at.theirs.x-at.mine.x),-(at.theirs.z-at.mine.z));
 }
 /** Everything as it was before the first blow. Open ground takes no harm, so there only the people are set out again. */
 function lay(next:FieldSettings,ground=false){
  live.current=next;setSet(next);setResult(null);told.current=false;setCopied('');setAdding(null);if(!engine)return;
  if(engine.firstPerson.active)engine.toggleFirstPerson();
  if(ground||engine.game.state.buildings.length)show(engine,next);else{deployArmies(engine.game,next);engine.game.state.paused=false;engine.view.rebuild(engine.game);}
  engine.canvas.focus();engine.pushHud();
 }
 const place=(p:Place)=>lay({...set,place:p,enemy:usualEnemy(p),...(own.current?{}:{armies:fairArmies(p)})},true);
 const army=(i:0|1,a:Army)=>{own.current=true;lay({...set,armies:set.armies.map((b,j)=>j===i?a:b) as [Army,Army]});};
 function age(n:number){
  own.current=true;const kinds=kindsAt(n),swap=(a:Army):Army=>{const m=new Map<FieldKind,number>();for(const g of a.groups){const k=kinds.includes(g.type)?g.type:'spearman';m.set(k,(m.get(k)??0)+g.count);}return{...a,groups:[...m].map(([type,count])=>({type,count}))};};
  lay({...set,age:n,armies:[swap(set.armies[0]),swap(set.armies[1])]},true);
 }
 function enemy(to:Enemy){const next={...set,enemy:to};live.current=next;setSet(next);if(engine)setEnemy(engine.game,next);}
 function tune(part:Partial<FieldSettings['tune']>){const next={...set,tune:{...set.tune,...part}};live.current=next;setSet(next);setCopied('');if(engine)applyTune(engine.game,next.tune);}
 async function copy(){const text=fieldText(set);try{await navigator.clipboard.writeText(text);setCopied('Copied');}catch{setCopied(text);}}
 const raiders=enemyTeam(set.place)===FIELD.raiders,eye=!!engine?.firstPerson.active,theirs=raiders?'Raiders':'Theirs';
 return <div id="game-root" className="hw-field">
  <canvas ref={canvas} tabIndex={0} aria-label="Battle field" className="hw-field-view" style={{cursor:adding?'copy':'default'}}/>
  <FightOverlay engine={engine}/>
  {drag&&<div className="hw-field-box" style={{left:Math.min(drag.sx,drag.x),top:Math.min(drag.sy,drag.y),width:Math.abs(drag.x-drag.sx),height:Math.abs(drag.y-drag.sy)}}/>}
  {!eye&&<PickedKinds engine={engine}/>}
  <div className="hw" data-hw="hearth">
   {hud&&engine&&<header className="hw-top"><div className="hw-field-bar">
     <button type="button" className="hw-btn-wide" onClick={()=>lay(live.current)}><RotateCcw size={20}/>Start again</button>
     <button type="button" className="hw-btn-wide" aria-expanded={open} onClick={()=>setOpen(!open)}><Settings2 size={20}/>Set up</button>
     <button type="button" className="hw-btn-wide" title="See and fight as one of them (Y)" onClick={()=>engine.toggleFirstPerson()}><Eye size={20}/>{eye?'Back above':'First person'}</button>
     {up&&<b className="hw-field-count" aria-label={`Standing: ${up[0]} yours, ${up[1]} theirs`}><span className="own">{up[0]}</span><span className="foe">{up[1]}</span></b>}
    </div><TimeCard hud={hud} engine={engine} onAges={()=>{}} onMenu={()=>{window.location.href='/';}}/></header>}
   {(error||!engine||hud?.banner)&&<p className="hw-field-say" role="status">{error||(!engine?'Preparing the field…':hud?.banner)}</p>}
   {eye&&engine&&<FirstPersonOverlay engine={engine}/>}
   {open&&!eye&&<aside className="hw-field-set" aria-label="Set up">
    <Troops name="Yours" side="own" army={set.armies[0]} age={set.age} change={a=>army(0,a)}/>
    <Troops name={theirs} side="foe" army={set.armies[1]} age={set.age} change={a=>army(1,a)}/>
    {!raiders&&<label>Enemy<select value={set.enemy} onChange={e=>enemy(e.target.value as Enemy)}>{ENEMY.map(([k,n])=><option key={k} value={k}>{n}</option>)}</select></label>}
    <label>Ground<select value={set.place} onChange={e=>place(e.target.value as Place)}>{PLACES.map(([k,n])=><option key={k} value={k}>{n}</option>)}</select></label>
    <label>Age<select value={set.age} onChange={e=>age(Number(e.target.value))}>{AGES.map((a,i)=><option key={a} value={i}>{a}</option>)}</select></label>
    <button type="button" className="hw-btn-wide" aria-pressed={!!adding} onClick={()=>setAdding(adding?null:{side:0,type:'spearman',n:10})}><Plus size={18}/>Add troops</button>
    {adding&&<div className="hw-field-add">
     <div role="group" aria-label="Whose">{['Yours',theirs].map((n,i)=><button key={n} type="button" aria-pressed={adding.side===i} className={i?'foe':'own'} onClick={()=>setAdding({...adding,side:i as 0|1})}>{n}</button>)}</div>
     <select aria-label="Kind to add" value={adding.type} onChange={e=>setAdding({...adding,type:e.target.value as FieldKind})}>{kindsAt(set.age).map(k=><option key={k} value={k}>{UNITS[k].name}</option>)}</select>
     <input aria-label="How many to add" type="number" min={1} max={100} value={adding.n} onChange={e=>setAdding({...adding,n:Math.max(1,Math.min(100,Number(e.target.value)||1))})}/><p>Click the ground.</p>
    </div>}
    <details className="hw-field-tune"><summary>Tune</summary>
     {TUNES.map(([k,name,low,high])=><label key={k}>{name}<output>×{set.tune[k]}</output><input type="range" min={low} max={high} step={.05} value={set.tune[k]} onChange={e=>tune({[k]:Number(Number(e.target.value).toFixed(2))})}/></label>)}
     <label>Company size<output>{set.tune.company}</output><input type="range" min={20} max={48} step={2} value={set.tune.company} onChange={e=>tune({company:Number(e.target.value)})}/></label>
     <button type="button" className="hw-btn-wide" onClick={()=>tune(plainTune())}>As in the game</button>
     <button type="button" className="hw-btn-wide" onClick={()=>void copy()}><Copy size={18}/>{copied==='Copied'?'Copied':'Copy the numbers'}</button>
     {copied&&copied!=='Copied'&&<textarea readOnly aria-label="Numbers" value={copied} onFocus={e=>e.target.select()}/>}
    </details>
   </aside>}
   {result&&!eye&&<section className="hw-field-end" role="status" aria-label="Result"><button type="button" aria-label="Close" onClick={()=>setResult(null)}><X size={20}/></button>
    <h2>{result.won===null?'Nobody is left':result.won?'The field is yours':'The field is lost'}</h2>
    <table><thead><tr><td/><th>Yours</th><th>{theirs}</th></tr></thead><tbody>
     {([['Standing','up'],['Fled','ran'],['Fell or taken','fell']] as const).map(([n,k])=><tr key={k}><th>{n}</th><td>{result.mine[k]}</td><td>{result.theirs[k]}</td></tr>)}</tbody></table>
    {result.why&&<p>What told most: {result.why.toLowerCase()}</p>}
   </section>}
   <div className="hw-bottom">{hud&&engine&&!eye&&<SelectionCard hud={hud} engine={engine} onOffer={()=>{}}/>}</div>
   {hud&&engine&&<MapDock hud={{...hud,founding:true}} engine={engine} collapsed={collapsed} setCollapsed={setCollapsed} phoneMap={false} onPhoneMapClose={()=>{}} onNeighbours={()=>{}}/>}
  </div>
 </div>;
}
function Troops({name,side,army,age,change}:{name:string;side:'own'|'foe';army:Army;age:number;change:(a:Army)=>void}){
 const size=armySize(army),of=(k:FieldKind)=>army.groups.find(g=>g.type===k)?.count??0;
 const put=(k:FieldKind,n:number)=>{const c=Math.max(0,Math.min(n,FIELD.most-(size-of(k)))),groups=[...army.groups.filter(g=>g.type!==k),{type:k,count:c}].filter(g=>g.count).sort((a,b)=>kindsAt(9).indexOf(a.type)-kindsAt(9).indexOf(b.type));if(groups.length)change({...army,groups});};
 return <fieldset className={side}><legend>{name} <b>{size}</b></legend>
  {kindsAt(age).map(k=><div key={k} className="hw-field-kind"><span>{UNITS[k].name}</span><button type="button" aria-label={`Fewer ${UNITS[k].name}`} disabled={!of(k)} onClick={()=>put(k,of(k)-5)}>−</button>
   <input type="number" aria-label={`${name} ${UNITS[k].name}`} min={0} max={FIELD.most} value={of(k)} onChange={e=>put(k,Number(e.target.value)||0)}/><button type="button" aria-label={`More ${UNITS[k].name}`} disabled={size>=FIELD.most} onClick={()=>put(k,of(k)+5)}>+</button></div>)}
  <label>Skill<select value={army.skill} onChange={e=>change({...army,skill:Number(e.target.value)})}>{COMBAT_RANKS.map((r,i)=><option key={r} value={i}>{r}</option>)}</select></label>
 </fieldset>;
}
