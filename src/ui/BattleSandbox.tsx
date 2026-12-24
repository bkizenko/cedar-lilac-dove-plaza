import {useEffect,useRef,useState} from 'react';
import {ArrowLeft,ArrowLeftRight,ChevronsRight,Copy,Flag,Pause,Pencil,Play,RotateCcw,SlidersHorizontal,Swords,Volume2,VolumeX} from 'lucide-react';
import {advanceMatch,arenaField,ARENA_TYPES,deploy,heart,inFight,orderWest,standing,STEP,telling,type ArenaOrder,type Ground,type Match,type Side} from '../game/combatArena';
import {DIALS,plainDials,settingsText,type BattleSettings,type Dials} from '../game/arenaSettings';
import {formationOf} from '../game/combatDoctrine';
import {FORMATION_KINDS,FORMATION_PROFILES,FORMATION_RULES} from '../game/formations';
import {COMBAT_RANKS} from '../game/warfare';
import type {Unit} from '../game/types';
import {UNITS} from '../game/constants';
import {openField,type FieldView} from './BattleSandboxScene';
import {SandboxSound} from './sandboxSound';
import './BattleSandbox.css';

const sides=['West','East'];
const GROUND_NAMES:[Ground,string][]=[['flat','Flat'],['hill','Hill'],['wood','Wood'],['ford','River ford'],['wall','Wall and gate']];
const SPEEDS=[.25,1,2,4];
const fresh=():BattleSettings=>({sides:[{type:'spearman',count:20,formation:'line'},{type:'spearman',count:20,formation:'line'}],ground:'flat',dials:[plainDials(),plainDials()]});
const score=(m:Match,chosen:readonly Unit[]|null)=>{
 const west=heart(m.a),east=heart(m.b),lead=Math.abs(west-east)<.06?null:west>east?0 as const:1 as const,kinds=new Map<Side['type'],number>();
 for(const u of chosen??m.a)if(inFight(u))kinds.set(u.type as Side['type'],(kinds.get(u.type as Side['type'])??0)+1);
 return {west:standing(m.a),east:standing(m.b),time:(m.steps*STEP).toFixed(1),result:m.result,hearts:[west,east],
  why:lead===null?'':telling(m,lead),lead,form:m.a.map(u=>formationOf(m.g,u)?.kind).find(Boolean),kinds:[...kinds]};
};

function Company({name,side,change}:{name:string;side:Side;change:(s:Side)=>void}){
 const small=side.count<FORMATION_RULES.minimumMembers;
 const numbers=Array.from({length:FORMATION_RULES.maximumMembers},(_,i)=><option key={i}>{i+1}</option>);
 const weapons=ARENA_TYPES.map(type=><option key={type} value={type}>{UNITS[type].name}</option>);
 return <fieldset className={'hw-form hw-arena-side '+name.toLowerCase()}>
  <legend><Flag fill="currentColor" size={17}/>{name}</legend>
  <label>Fighters<select aria-label={name+' fighters'} value={side.count} onChange={e=>change({...side,count:Number(e.target.value)})}>{numbers}</select></label>
  <label>Weapon<select aria-label={name+' weapon'} value={side.type} onChange={e=>change({...side,type:e.target.value as Side['type']})}>{weapons}</select></label>
  <label>Formation<select aria-label={name+' formation'} disabled={small} value={small?'':side.formation} onChange={e=>change({...side,formation:e.target.value as Side['formation']})}>
    {small&&<option value="">Needs 4</option>}{FORMATION_KINDS.map(k=><option key={k} value={k}>{FORMATION_PROFILES[k].name}</option>)}</select></label>
  <label>Skill<select aria-label={name+' skill'} value={side.skill??0} onChange={e=>change({...side,skill:Number(e.target.value)})}>{COMBAT_RANKS.map((r,i)=><option key={r} value={i}>{r}</option>)}</select></label>
  <label>Behind them<select aria-label={name+' behind'} value={side.back?.type??''} onChange={e=>change({...side,back:e.target.value?{type:e.target.value as Side['type'],count:side.back?.count??10}:undefined})}><option value="">Nobody</option>{weapons}</select></label>
  <label>How many<select aria-label={name+' behind count'} disabled={!side.back} value={side.back?.count??10} onChange={e=>side.back&&change({...side,back:{...side.back,count:Number(e.target.value)}})}>{numbers}</select></label>
  <label className="hw-arena-check"><input type="checkbox" checked={!!side.armour} onChange={e=>change({...side,armour:e.target.checked||undefined})}/>Padded armour</label>
 </fieldset>;
}

function Mechanics({dials,change}:{dials:[Dials,Dials];change:(d:[Dials,Dials])=>void}){
 const [who,setWho]=useState(2); // 2: both
 const shown=dials[who===1?1:0];
 const set=(key:keyof Dials,n:number)=>change(dials.map((d,i)=>who===2||who===i?{...d,[key]:n}:d) as [Dials,Dials]);
 return <section className="hw-arena-dials" aria-label="Mechanics">
  <div role="group" aria-label="Whose">{['West','East','Both'].map((n,i)=><button key={n} className="hw-btn-wide" aria-pressed={who===i} onClick={()=>setWho(i)}>{n}</button>)}</div>
  {DIALS.map(([key,name,low,high])=><label key={key}>{name}<output>{who===2&&dials[0][key]!==dials[1][key]?'mixed':'×'+shown[key]}</output>
   <input type="range" aria-label={name} min={low} max={high} step={.05} value={shown[key]} onChange={e=>set(key,Number(Number(e.target.value).toFixed(2)))}/></label>)}
 </section>;
}

type Box={x:number;y:number;X:number;Y:number;line?:boolean};
export default function BattleSandbox(){
 const canvas=useRef<HTMLCanvasElement>(null),over=useRef<HTMLCanvasElement>(null);
 const match=useRef<Match|null>(null);
 const view=useRef<FieldView|null>(null);
 const down=useRef<{x:number;y:number;line:boolean}|null>(null);
 const chosen=useRef<Unit[]|null>(null);
 const go=useRef(false); // Again starts at once
 const [settings,setSettings]=useState(fresh);
 const [stats,setStats]=useState<ReturnType<typeof score>|null>(null);
 const [running,setRunning]=useState(false);
 const [speed,setSpeed]=useState(1);
 const [error,setError]=useState(false);
 const [round,setRound]=useState(0);
 const [flat,setFlat]=useState(false);
 const [box,setBox]=useState<Box|null>(null);
 const [mark,setMark]=useState<{x:number;y:number;foe:boolean;n:number}|null>(null);
 const [picked,setPicked]=useState(false);
 const [drawing,setDrawing]=useState(false);
 const [tuning,setTuning]=useState(false);
 const [changed,setChanged]=useState(false);
 const [copied,setCopied]=useState('');
 const current=useRef(settings),sound=useRef<SandboxSound|null>(null);
 const [quiet,setQuiet]=useState(false);
 const ears=()=>sound.current??=new SandboxSound();
 useEffect(()=>()=>{sound.current?.dispose();sound.current=null;},[]);
 const begun=running||!!stats&&stats.time!=='0.0',done=!!stats?.result;
 const tell=(m:Match)=>setStats(score(m,chosen.current));
 useEffect(()=>{
  const resize=new ResizeObserver(()=>view.current?.resize());
  resize.observe(canvas.current!);
  return ()=>{resize.disconnect();view.current?.dispose();view.current=null;};
 },[flat]);
 useEffect(()=>{
  // Two frames, so the words can be seen before the ground is made.
  let id=requestAnimationFrame(()=>{id=requestAnimationFrame(()=>{
   try{
    const s=current.current,setup={played:true,ground:s.ground,dials:s.dials},old=match.current;
    // The same ground can be laid out again until a fight begins on it.
    const m=deploy(old&&!old.steps&&old.ground===s.ground?old.g:arenaField(setup),s.sides[0],s.sides[1],setup);
    if(!view.current)view.current=openField(canvas.current!,over.current!,flat);
    view.current.load(m);match.current=m;ears().bind(m);chosen.current=null;setPicked(false);setChanged(false);tell(m);
    if(go.current){go.current=false;setRunning(true);}
   }catch(e){
    console.error(e);view.current?.dispose();view.current=null;match.current=null;
    if(flat)setError(true);else setFlat(true);
   }
  });});
  return ()=>cancelAnimationFrame(id);
 },[round,flat]);
 // One loop: the picture is always live, the fight only while it runs.
 useEffect(()=>{
  let id=0,last=performance.now(),shown=0;
  const frame=(now:number)=>{
   const dt=Math.min(.1,Math.max(0,now-last)/1000);last=now;
   const m=match.current;
   if(m&&view.current){
    try{
     m.g.state.paused=!running||!!m.result;
     if(running&&!m.result){let left=dt*speed;while(left>1e-4&&!m.result){const step=Math.min(.05,left);advanceMatch(m,step);left-=step;}}
     view.current.draw(m,dt);if(sound.current){const e=view.current.eye();sound.current.hear(e.x,e.z,e.dist);}
     if(running&&(now-shown>150||m.result)){shown=now;tell(m);}
     if(running&&m.result){setRunning(false);ears().horn();}
    }catch(e){console.error(e);setRunning(false);setError(true);return;}
   }
   id=requestAnimationFrame(frame);
  };
  id=requestAnimationFrame(frame);
  return ()=>cancelAnimationFrame(id);
 },[running,speed,round,flat]);
 useEffect(()=>{
  const held=new Set<string>(),keys:Record<string,[number,number]>={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,1],ArrowDown:[0,-1]};
  const pan=()=>{let x=0,z=0;for(const k of held){x+=keys[k][0];z+=keys[k][1];}view.current?.pan(x,z);};
  const press=(e:KeyboardEvent)=>{if(!keys[e.key]||/SELECT|INPUT|TEXTAREA/.test((e.target as HTMLElement).tagName))return;e.preventDefault();held.add(e.key);pan();};
  const lift=(e:KeyboardEvent)=>{if(held.delete(e.key))pan();},drop=()=>{held.clear();pan();};
  addEventListener('keydown',press);addEventListener('keyup',lift);addEventListener('blur',drop);
  return ()=>{removeEventListener('keydown',press);removeEventListener('keyup',lift);removeEventListener('blur',drop);};
 },[]);
 /** Lay the field out afresh with these settings. */
 function lay(next:BattleSettings,start=false){
  setRunning(false);setError(false);setStats(null);setDrawing(false);setCopied('');go.current=start;
  current.current=next;setSettings(next);setRound(n=>n+1);
 }
 /** Before a fight a change shows at once; during one it waits for Again. */
 function change(next:BattleSettings){setCopied('');if(begun){setSettings(next);setChanged(true);}else lay(next);}
 async function copy(){
  const text=settingsText(settings);
  try{await navigator.clipboard.writeText(text);setCopied('Copied');}catch{setCopied(text);} // no clipboard: show it to be copied by hand
 }
 const listening=()=>{const own=(chosen.current??match.current!.a).filter(u=>u.hp>0&&!u.prisoner);return own.length?own:match.current!.a;};
 function order(o:ArenaOrder){const m=match.current;if(m&&orderWest(m,listening(),o)){tell(m);return true;}return false;}
 function choose(units:Unit[]|null){
  const m=match.current;if(!m)return;chosen.current=units;setPicked(!!units);
  m.g.clearSelect();for(const u of units??m.a)if(u.hp>0&&!u.prisoner)m.g.selectEntity(u,true);
  tell(m);
 }
 const point=(e:React.PointerEvent)=>{const r=canvas.current!.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top};};
 function release(e:React.PointerEvent){
  const from=down.current,m=match.current,v=view.current,to=point(e);down.current=null;setBox(null);
  if(!from||!m||!v||m.result)return;
  const up=(u:Unit)=>u.hp>0&&!u.prisoner;
  if(Math.hypot(to.x-from.x,to.y-from.y)>8){
   if(from.line){const a=v.ground(from.x,from.y),b=v.ground(to.x,to.y);if(a&&b)order({kind:'line',from:a,to:b});setDrawing(false);return;}
   const x0=Math.min(from.x,to.x),x1=Math.max(from.x,to.x),y0=Math.min(from.y,to.y),y1=Math.max(from.y,to.y);
   const inside=m.a.filter(u=>{const p=v.show(u);return up(u)&&p.x>=x0&&p.x<=x1&&p.y>=y0&&p.y<=y1;});
   choose(inside.length?inside:null);return;
  }
  const near=(list:Unit[],reach:number)=>{let best:Unit|null=null,d=reach;for(const u of list){if(!up(u))continue;const p=v.show(u),q=Math.hypot(p.x-to.x,p.y-to.y);if(q<d){d=q;best=u;}}return best;};
  const foe=near(m.b,24);
  if(!foe&&e.button===0&&near(m.a,16)){choose(null);return;}
  const ground=v.ground(to.x,to.y);
  if(foe?order({kind:'strike',target:foe}):ground&&order({kind:'go',x:ground.x,z:ground.z}))setMark({...to,foe:!!foe,n:performance.now()});
 }
 const status=error?'Field unavailable · press Again':!stats?'Preparing field…':stats.result||(running?'In battle':begun?'Paused':'Ready');
 const line=changed?'Press Again to use your changes.':begun?(stats?.why?`${sides[stats.lead!]} ahead: ${stats.why}`:' '):'Click ground to send men, an enemy to attack. Drag to pick.';
 return <main className="hw-arena">
  <section className="hw-arena-score" aria-label="Fighters standing">
   <strong className="west">West <b>{stats?.west??settings.sides[0].count}</b><i className="hw-arena-heart" title="Nerve"><u style={{width:100*(stats?.hearts[0]??1)+'%'}}/></i></strong>
   <div><span role="status">{status}</span><time>{stats?.time??'0.0'} s</time></div>
   <strong className="east"><i className="hw-arena-heart" title="Nerve"><u style={{width:100*(stats?.hearts[1]??1)+'%'}}/></i><b>{stats?.east??settings.sides[1].count}</b> East</strong>
   <p>{line}</p>
  </section>
  <div className="hw-arena-field">
   <canvas key={flat?'flat':'scene'} ref={canvas} aria-label="Battlefield, West on the left and East on the right"
    onPointerDown={e=>{down.current={...point(e),line:drawing||e.button===2};e.currentTarget.setPointerCapture(e.pointerId);}}
    onPointerMove={e=>{const d=down.current;if(!d)return;const p=point(e);if(Math.hypot(p.x-d.x,p.y-d.y)>8)setBox(d.line?{x:d.x,y:d.y,X:p.x,Y:p.y,line:true}:{x:Math.min(d.x,p.x),y:Math.min(d.y,p.y),X:Math.abs(p.x-d.x),Y:Math.abs(p.y-d.y)});}}
    onPointerUp={release} onPointerCancel={()=>{down.current=null;setBox(null);}}
    onContextMenu={e=>e.preventDefault()} onWheel={e=>view.current?.zoom(Math.exp(e.deltaY*.001))}/>
   <canvas ref={over} className="hw-arena-over" aria-hidden="true"/>
   {box&&(box.line?<svg className="hw-arena-line"><line x1={box.x} y1={box.y} x2={box.X} y2={box.Y}/></svg>:<div className="hw-arena-box" style={{left:box.x,top:box.y,width:box.X,height:box.Y}}/>)}
   {mark&&<div key={mark.n} className={'hw-arena-mark'+(mark.foe?' foe':'')} style={{left:mark.x,top:mark.y}}/>}
   {tuning&&<Mechanics dials={settings.dials} change={dials=>change({...settings,dials})}/>}
  </div>
  {(!begun||done)&&settings.sides.map((side,i)=>i===1&&tuning?null:<Company key={i} name={sides[i]} side={side} change={s=>change({...settings,sides:settings.sides.map((t,j)=>j===i?s:t) as [Side,Side]})}/>)}
  <footer>
   {begun&&!done&&!!stats?.kinds.length&&<div className="hw-arena-kinds" role="group" aria-label="Picked men">
     {stats.kinds.map(([type,n])=><button key={type} className="hw-btn-wide" onClick={()=>choose(listening().filter(u=>u.type===type))}><b>{n}</b>{UNITS[type].name}</button>)}
     {picked&&<button className="hw-btn-wide" onClick={()=>choose(null)}>All</button>}
    </div>}
   {begun&&!done?<div className="hw-arena-orders" role="group" aria-label="Orders">
     <button className="hw-btn-wide" onClick={()=>order({kind:'attack'})}><Swords size={17}/>Attack</button>
     <button className="hw-btn-wide" onClick={()=>order({kind:'charge'})}><ChevronsRight size={17}/>Charge</button>
     <button className="hw-btn-wide" onClick={()=>order({kind:'back'})}><ArrowLeft size={17}/>Fall back</button>
     <button className="hw-btn-wide" aria-pressed={drawing} onClick={()=>setDrawing(!drawing)}><Pencil size={17}/>Draw line</button>
     {FORMATION_KINDS.map(k=><button key={k} className="hw-btn-wide" aria-pressed={stats?.form===k} onClick={()=>order({kind:'form',formation:k})}>{FORMATION_PROFILES[k].name}</button>)}
    </div>
    :null}
   <div className="hw-arena-actions">
    <button className="hw-primary" disabled={!stats||done||error} onClick={()=>{ears().start();if(!begun)ears().horn();setRunning(!running);}}>{running?<Pause size={18}/>:<Play size={18}/>}{running?'Pause':begun&&!done?'Resume':'Start'}</button>
    <button className="hw-primary" disabled={!stats&&!error} onClick={()=>{ears().start();lay(settings,begun);}}><RotateCcw size={17}/>Again</button>
    <div role="group" aria-label="Speed">{SPEEDS.map(n=><button key={n} className="hw-btn-wide" aria-pressed={speed===n} onClick={()=>setSpeed(n)}>{n===.25?'Slow':n+'×'}</button>)}</div>
    <select aria-label="Ground" value={settings.ground} onChange={e=>change({...settings,ground:e.target.value as Ground})}>{GROUND_NAMES.map(([k,n])=><option key={k} value={k}>{n}</option>)}</select>
    <button className="hw-btn-wide" onClick={()=>change({...settings,sides:[settings.sides[1],settings.sides[0]],dials:[settings.dials[1],settings.dials[0]]})}><ArrowLeftRight size={17}/>Swap sides</button>
    <button className="hw-btn-wide" aria-pressed={tuning} onClick={()=>setTuning(!tuning)}><SlidersHorizontal size={17}/>Mechanics</button>
    <button className="hw-btn-wide" onClick={()=>void copy()}><Copy size={17}/>{copied==='Copied'?'Copied':'Copy settings'}</button>
    <button className="hw-btn-wide" onClick={()=>lay(fresh())}>Reset</button>
    <button className="hw-btn-wide" aria-label={quiet?'Sound on':'Sound off'} onClick={()=>{ears().muted=!quiet;setQuiet(!quiet);}}>{quiet?<VolumeX size={18}/>:<Volume2 size={18}/>}</button>
    {copied&&copied!=='Copied'&&<textarea readOnly aria-label="Settings" value={copied} onFocus={e=>e.target.select()}/>}
   </div>
  </footer>
 </main>;
}
