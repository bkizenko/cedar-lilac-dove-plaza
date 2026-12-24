import {useEffect,useRef,useState} from 'react';
import {Flag,Pause,Play,RotateCcw,Swords} from 'lucide-react';
import {advanceMatch,arenaField,ARENA_TYPES,deploy,standing,STEP,type Match,type Side} from '../game/combatArena';
import {FORMATION_KINDS,FORMATION_PROFILES,FORMATION_RULES} from '../game/formations';
import {UNITS} from '../game/constants';
import {fieldPainter} from './BattleSandboxField';
import './BattleSandbox.css';

const sides=['West','East'];
const first:Side[]=[{type:'spearman',count:18,formation:'shieldWall'},{type:'swordsman',count:15,formation:'wedge'}];
const score=(m:Match)=>({west:standing(m.a),east:standing(m.b),time:(m.steps*STEP).toFixed(1),result:m.result});

function Company({name,side,change,locked}:{name:string;side:Side;change:(s:Side)=>void;locked:boolean}){
 const small=side.count<FORMATION_RULES.minimumMembers;
 return <fieldset className="hw-form" disabled={locked}>
  <legend><Flag fill="currentColor" size={17}/>{name}</legend>
  <label>Fighters
   <select aria-label={name+' fighters'} value={side.count} onChange={e=>change({...side,count:Number(e.target.value)})}>
    {Array.from({length:FORMATION_RULES.maximumMembers},(_,i)=><option key={i}>{i+1}</option>)}
   </select>
  </label>
  <label>Weapon
   <select aria-label={name+' weapon'} value={side.type} onChange={e=>change({...side,type:e.target.value as Side['type']})}>
    {ARENA_TYPES.map(type=><option key={type} value={type}>{UNITS[type].name}</option>)}
   </select>
  </label>
  <label>Formation
   <select aria-label={name+' formation'} disabled={small} value={small?'':side.formation} onChange={e=>change({...side,formation:e.target.value as Side['formation']})}>
    {small&&<option value="">Needs 4</option>}
    {FORMATION_KINDS.map(k=><option key={k} value={k}>{FORMATION_PROFILES[k].name}</option>)}
   </select>
  </label>
 </fieldset>;
}

export default function BattleSandbox(){
 const canvas=useRef<HTMLCanvasElement>(null);
 const match=useRef<Match|null>(null);
 const paint=useRef<ReturnType<typeof fieldPainter>|null>(null);
 const [teams,setTeams]=useState(first);
 const [stats,setStats]=useState<ReturnType<typeof score>|null>(null);
 const [running,setRunning]=useState(false);
 const [speed,setSpeed]=useState(1);
 const [error,setError]=useState(false);
 const [round,setRound]=useState(0);
 const locked=running||!!stats&&stats.time!=='0.0';
 useEffect(()=>{
  const surface=canvas.current!;
  paint.current=fieldPainter(surface);
  const resize=new ResizeObserver(()=>{if(match.current)paint.current?.(match.current);});
  resize.observe(surface);
  return ()=>{resize.disconnect();paint.current=null;};
 },[]);
 useEffect(()=>{
  const id=requestAnimationFrame(()=>{
   try{
    const g=match.current?.g??arenaField();
    const m=deploy(g,teams[0],teams[1]);
    match.current=m;paint.current?.(m);setStats(score(m));
   }catch{setError(true);}
  });
  return ()=>cancelAnimationFrame(id);
 },[teams,round]);
 useEffect(()=>{
  const m=match.current;
  if(!running||!m)return;
  let id=0,last=performance.now(),pending=0;
  const frame=(now:number)=>{
   pending+=Math.min(.2,Math.max(0,now-last)/1000)*speed;
   last=now;
   if(pending>=STEP){
    try{
     while(pending>=STEP&&!m.result){advanceMatch(m);pending-=STEP;}
     paint.current?.(m);setStats(score(m));
    }catch{setRunning(false);setError(true);return;}
   }
   if(m.result)setRunning(false);
   else id=requestAnimationFrame(frame);
  };
  m.g.state.paused=false;
  id=requestAnimationFrame(frame);
  return ()=>{cancelAnimationFrame(id);m.g.state.paused=true;};
 },[running,speed]);
 function reset(){
  setRunning(false);setError(false);setStats(null);
  match.current=null;setRound(n=>n+1);
 }
 function change(index:number,side:Side){
  setStats(null);
  setTeams(old=>old.map((t,i)=>i===index?side:t));
 }
 const status=error?'Field unavailable · reset to retry':!stats?'Preparing field…':stats.result||(running?'In battle':locked?'Paused':'Ready');
 return <main className="hw-arena">
  <header><div><Swords size={29}/><h1>Battle sandbox</h1></div><span>Hearthwild · No saves</span></header>
  <section className="hw-arena-score" aria-label="Fighters standing">
   <strong>West <b>{stats?.west??teams[0].count}</b></strong>
   <div><span role="status">{status}</span><time>{stats?.time??'0.0'} s</time></div>
   <strong><b>{stats?.east??teams[1].count}</b> East</strong>
  </section>
  <canvas ref={canvas} aria-label="Flat battlefield, West on the left and East on the right"/>
  <footer>
   {teams.map((side,i)=><Company key={i} name={sides[i]} side={side} locked={locked} change={s=>change(i,s)}/>)}
   <div className="hw-arena-actions">
    <button className="hw-primary" disabled={!stats||!!stats.result||error} onClick={()=>setRunning(!running)}>
     {running?<Pause size={18}/>:<Play size={18}/>}{running?'Pause':locked&&!stats?.result?'Resume':'Start'}
    </button>
    <button className="hw-btn-wide" onClick={reset}><RotateCcw size={17}/>Reset</button>
    <button className="hw-btn-wide" aria-label="Battle speed" onClick={()=>setSpeed(s=>s===4?1:s*2)}>{speed}×</button>
   </div>
  </footer>
 </main>;
}
