import {useEffect,useRef,useState} from 'react';
import {ArrowLeftRight,Eye,ChevronDown,ChevronUp,Copy,Plus,RotateCcw,SlidersHorizontal,Swords} from 'lucide-react';
import type {Engine} from '../game/engine';
import type {HudSnapshot} from '../game/types';
import {AGES,UNITS} from '../game/constants';
import {COMBAT_RANKS} from '../game/warfare';
import {fieldStoreSafe} from '../game/fieldStore';
import {applyTune,armySize,beginFight,buildField,deployArmies,enemyTeam,fairArmies,FIELD,fieldText,kindsAt,PLACES,plainField,plainTune,reinforce,resultOf,rosterOf,STANDS,tally,TUNES,type Army,type FieldKind,type FieldSettings,type Place,type Result,type Tally} from '../game/battleField';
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
const BOLD=['Careful','Steady','Bold'];
/** The real game with nothing in it but two armies: its engine, camera, selection, orders, formations, sounds and rival commanders. Only the panel on the left is this page's own. */
export default function BattleSandbox(){
 const canvas=useRef<HTMLCanvasElement>(null),[engine,setEngine]=useState<Engine|null>(null),[hud,setHud]=useState<HudSnapshot|null>(null),[error,setError]=useState('');
 const [set,setSet]=useState(plainField),live=useRef(set),own=useRef(false),[phase,setPhase]=useState<'ready'|'fight'|'over'>('ready'),[result,setResult]=useState<Result|null>(null);
 const [drag,setDrag]=useState<Drag|null>(null),[count,setCount]=useState<[Tally,Tally]|null>(null),[open,setOpen]=useState(true),[tuning,setTuning]=useState(false),[copied,setCopied]=useState('');
 const [adding,setAdding]=useState<{side:0|1;type:FieldKind;n:number}|null>(null),[collapsed,setCollapsed]=useMinimapCollapsed();
 useEffect(()=>{
  if(!fieldStoreSafe()){setError('This browser would not keep the battle field apart from your village, so it stays closed.');return;}
  let gone=false,made:Engine|null=null;
  void (async()=>{
   try{
    const {Engine}=await import('../game/engine');await new Promise(r=>setTimeout(r,30));
    if(gone||!canvas.current)return;
    const e=made=new Engine(canvas.current,s=>{if(!gone)setHud(s);});e.mapZoom=3.2;show(e,live.current);setEngine(e);
   }catch(x){console.error(x);if(!gone)setError('The field could not be made. Reload the page to try again.');}
  })();
  return()=>{gone=true;setEngine(null);setHud(null);void made?.dispose();};
 },[]);
 useEffect(()=>{if(!engine)return;const t=setInterval(()=>setDrag(engine.getDragRect()??null),50);return()=>clearInterval(t);},[engine]);
 useEffect(()=>{
  if(!engine)return;let since=0;
  const t=setInterval(()=>{
   const r=rosterOf(engine.game);if(!r)return;setCount([tally(r.mine),tally(r.theirs)]);
   const end=resultOf(engine.game);if(!end){since=0;return;}
   if(!since)since=engine.game.state.time; // everyone has a moment to turn round again before it is called
   if(engine.game.state.time-since>2.5)setPhase(p=>{if(p!=='fight')return p;setResult(end);return 'over';});
  },300);
  return()=>clearInterval(t);
 },[engine]);
 useEffect(()=>{
  if(!engine)return;
  engine.fieldClick=adding?p=>{
   const n=reinforce(engine.game,live.current,adding.side,adding.type,adding.n,p);
   if(n){if(phase==='over'){setPhase('fight');setResult(null);}engine.view.rebuild(engine.game);}else engine.game.banner('Nobody can stand there, or that side is full',3);return true;
  }:null;
  return()=>{engine.fieldClick=null;};
 },[engine,adding,phase]);
 function show(e:Engine,s:FieldSettings){
  const at=STANDS[s.place];const g=buildField(s);battleColours.set(g,{0:'#2f6fb8',[enemyTeam(s.place)]:'#b03a26'});e.beginSandbox(g);
  e.view.look.set(at.look.x,e.game.height(at.look.x,at.look.z)+.5,at.look.z);e.view.dist=at.dist;e.view.pitch=.86;e.view.yaw=Math.atan2(-(at.theirs.x-at.mine.x),-(at.theirs.z-at.mine.z));
 }
 /** Lay everything out again. Open ground takes no harm, so only the armies change there. */
 function lay(next:FieldSettings,ground=false){
  live.current=next;setSet(next);setResult(null);setPhase('ready');setCopied('');setOpen(true);if(!engine)return;
  if(ground||engine.game.state.buildings.length)show(engine,next);
  else{engine.game.state.paused=true;deployArmies(engine.game,next);engine.view.rebuild(engine.game);}
  engine.pushHud();
 }
 function change(part:Partial<FieldSettings>){
  const next={...live.current,...part};
  if(part.tune&&!part.place&&engine){live.current=next;setSet(next);setCopied('');applyTune(engine.game,next.tune);return;}
  if(phase==='fight'){live.current=next;setSet(next);return;} // a change of armies waits for Again
  lay(next,part.place!==undefined||part.age!==undefined||part.bold!==undefined);
 }
 /** Numbers he has set himself stay; untouched ones suit the place. */
 const toPlace=(place:Place)=>change({place,...(own.current?{}:{armies:fairArmies(place)})});
 const army=(i:0|1,a:Army)=>{own.current=true;change({armies:set.armies.map((b,j)=>j===i?a:b) as [Army,Army]});};
 function age(n:number){
  own.current=true;const kinds=kindsAt(n),swap=(a:Army):Army=>{const m=new Map<FieldKind,number>();for(const g of a.groups){const k=kinds.includes(g.type)?g.type:'spearman';m.set(k,(m.get(k)??0)+g.count);}return{...a,groups:[...m].map(([type,count])=>({type,count}))};};
  change({age:n,armies:[swap(set.armies[0]),swap(set.armies[1])]});
 }
 function fight(){if(!engine)return;engine.audio.unlock();beginFight(engine.game,live.current);engine.audio.play('horn');setPhase('fight');setAdding(null);setOpen(false);setTuning(false);engine.canvas.focus();engine.pushHud();}
 async function copy(){const text=fieldText(set);try{await navigator.clipboard.writeText(text);setCopied('Copied');}catch{setCopied(text);}}
 const eye=!!engine?.firstPerson.active;
 const total=count?count[0].power+count[1].power:0,share=total?100*count![0].power/total:50,raiders=enemyTeam(set.place)===FIELD.raiders;
 return <div id="game-root" className={'hw-field '+(phase==='ready'?'is-ready':'is-fight')+(eye?' is-eye':'')}>
  <canvas ref={canvas} tabIndex={0} aria-label="Battle field" className="hw-field-view" style={{cursor:adding?'copy':'default'}}/>
  <FightOverlay engine={engine}/>
  {drag&&<div className="hw-field-box" style={{left:Math.min(drag.sx,drag.x),top:Math.min(drag.sy,drag.y),width:Math.abs(drag.x-drag.sx),height:Math.abs(drag.y-drag.sy)}}/>}
  <PickedKinds engine={engine}/>
  <div className="hw" data-hw="hearth">
   {hud&&engine&&<header className="hw-top hw-field-top"><TimeCard hud={hud} engine={engine} onAges={()=>{}} onMenu={()=>{window.location.href='/';}}/></header>}
   {count&&<section className="hw-field-score" aria-label="How it stands"><b className="own">{count[0].up}</b><i><u style={{width:share+'%'}}/></i><b className="foe">{count[1].up}</b></section>}
   {(error||!engine||hud?.banner)&&<p className="hw-field-say" role="status">{error||(!engine?'Preparing the field…':hud?.banner)}</p>}
   {engine&&eye&&<FirstPersonOverlay engine={engine}/>}
   <aside className="hw-field-set" aria-label="Armies" hidden={eye}>
    <header><h1>Battle</h1><button type="button" aria-expanded={open} aria-label={open?'Hide the armies':'Show the armies'} onClick={()=>setOpen(!open)}>{open?<ChevronUp size={20}/>:<ChevronDown size={20}/>}</button></header>
    <div className="hw-field-go">
     {phase==='ready'?<button type="button" className="hw-primary" disabled={!engine||!armySize(set.armies[0])||!armySize(set.armies[1])} onClick={fight}><Swords size={20}/>Fight</button>:<button type="button" className="hw-primary" disabled={!engine} onClick={()=>lay(live.current)}><RotateCcw size={20}/>Again</button>}
     <button type="button" className="hw-btn-wide" disabled={!engine} onClick={()=>lay({...set,armies:[set.armies[1],set.armies[0]]})}><ArrowLeftRight size={18}/>Swap sides</button>
    </div>
    {open&&<>
     <label>Place<select value={set.place} onChange={e=>toPlace(e.target.value as Place)}>{PLACES.map(([k,n])=><option key={k} value={k}>{n}</option>)}</select></label>
     <label>Age<select value={set.age} onChange={e=>age(Number(e.target.value))}>{AGES.map((a,i)=><option key={a} value={i}>{a}</option>)}</select></label>
     <Troops name="Yours" side="own" army={set.armies[0]} age={set.age} change={a=>army(0,a)}/>
     <Troops name={raiders?'Raiders':'Theirs'} side="foe" army={set.armies[1]} age={set.age} change={a=>army(1,a)}/>
     <label>Enemy leader<select value={set.bold} onChange={e=>change({bold:Number(e.target.value) as 0|1|2})}>{BOLD.map((b,i)=><option key={b} value={i}>{b}</option>)}</select></label>
    </>}
    <button type="button" className="hw-btn-wide" title="Fight as one of them, eye to eye (Y)" disabled={!engine} onClick={()=>engine?.toggleFirstPerson()}><Eye size={18}/>Fight as one of them</button>
    <button type="button" className="hw-btn-wide" aria-pressed={!!adding} disabled={!engine} onClick={()=>setAdding(adding?null:{side:0,type:'spearman',n:10})}><Plus size={18}/>Add troops</button>
    {adding&&<div className="hw-field-add">
     <div role="group" aria-label="Whose">{(['Yours',raiders?'Raiders':'Theirs'] as const).map((n,i)=><button key={n} type="button" aria-pressed={adding.side===i} className={i?'foe':'own'} onClick={()=>setAdding({...adding,side:i as 0|1})}>{n}</button>)}</div>
     <select aria-label="Kind to add" value={adding.type} onChange={e=>setAdding({...adding,type:e.target.value as FieldKind})}>{kindsAt(set.age).map(k=><option key={k} value={k}>{UNITS[k].name}</option>)}</select>
     <input aria-label="How many to add" type="number" min={1} max={100} value={adding.n} onChange={e=>setAdding({...adding,n:Math.max(1,Math.min(100,Number(e.target.value)||1))})}/><p>Click the ground.</p>
    </div>}
    <button type="button" className="hw-btn-wide" aria-expanded={tuning} onClick={()=>setTuning(!tuning)}><SlidersHorizontal size={18}/>Tune</button>
    {tuning&&<section className="hw-field-tune" aria-label="Tune">
     {TUNES.map(([k,name,low,high])=><label key={k}>{name}<output>×{set.tune[k]}</output><input type="range" min={low} max={high} step={.05} value={set.tune[k]} onChange={e=>change({tune:{...set.tune,[k]:Number(Number(e.target.value).toFixed(2))}})}/></label>)}
     <label>Company size<output>{set.tune.company}</output><input type="range" min={20} max={48} step={2} value={set.tune.company} onChange={e=>change({tune:{...set.tune,company:Number(e.target.value)}})}/></label>
     <button type="button" className="hw-btn-wide" onClick={()=>change({tune:plainTune()})}>As in the game</button>
    </section>}
    <button type="button" className="hw-btn-wide" onClick={()=>void copy()}><Copy size={18}/>{copied==='Copied'?'Copied':'Copy'}</button>
    {copied&&copied!=='Copied'&&<textarea readOnly aria-label="Settings" value={copied} onFocus={e=>e.target.select()}/>}
   </aside>
   {result&&phase==='over'&&!eye&&<section className="hw-field-end" role="dialog" aria-label="Result">
    <h2>{result.won===null?'Nobody is left standing':result.won?'You won':'You lost'}</h2>
    <table><thead><tr><td/><th>Yours</th><th>{raiders?'Raiders':'Theirs'}</th></tr></thead><tbody>
     {([['Stood','up'],['Ran','ran'],['Fell','fell']] as const).map(([n,k])=><tr key={k}><th>{n}</th><td>{result.mine[k]}</td><td>{result.theirs[k]}</td></tr>)}</tbody></table>
    {result.why&&<p>{result.won?'Told for you':'Told for them'}: {result.why.toLowerCase()}</p>}
    <div><button type="button" className="hw-primary" onClick={()=>lay(live.current)}><RotateCcw size={18}/>Again</button><button type="button" className="hw-btn-wide" onClick={()=>setResult(null)}>Look around</button></div>
   </section>}
   <div className="hw-bottom">{hud&&engine&&!eye&&<SelectionCard hud={hud} engine={engine} onOffer={()=>{}}/>}</div>
   {hud&&engine&&<MapDock hud={{...hud,founding:true}} engine={engine} collapsed={collapsed} setCollapsed={setCollapsed} phoneMap={false} onPhoneMapClose={()=>{}} onNeighbours={()=>{}}/>}
  </div>
 </div>;
}
function Troops({name,side,army,age,change}:{name:string;side:'own'|'foe';army:Army;age:number;change:(a:Army)=>void}){
 const size=armySize(army),of=(k:FieldKind)=>army.groups.find(g=>g.type===k)?.count??0;
 const put=(k:FieldKind,n:number)=>{const c=Math.max(0,Math.min(n,FIELD.most-(size-of(k)))),rest=army.groups.filter(g=>g.type!==k);change({...army,groups:[...rest,{type:k,count:c}].filter(g=>g.count).sort((a,b)=>kindsAt(9).indexOf(a.type)-kindsAt(9).indexOf(b.type))});};
 return <fieldset className={side}><legend>{name} <b>{size}</b></legend>
  {kindsAt(age).map(k=><div key={k} className="hw-field-kind"><span>{UNITS[k].name}</span><button type="button" aria-label={`Fewer ${UNITS[k].name}`} disabled={!of(k)} onClick={()=>put(k,of(k)-5)}>−</button>
   <input type="number" aria-label={`${name} ${UNITS[k].name}`} min={0} max={FIELD.most} value={of(k)} onChange={e=>put(k,Number(e.target.value)||0)}/><button type="button" aria-label={`More ${UNITS[k].name}`} disabled={size>=FIELD.most} onClick={()=>put(k,of(k)+5)}>+</button></div>)}
  <label>Skill<select value={army.skill} onChange={e=>change({...army,skill:Number(e.target.value)})}>{COMBAT_RANKS.map((r,i)=><option key={r} value={i}>{r}</option>)}</select></label>
 </fieldset>;
}
