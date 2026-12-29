import {useEffect,useRef,useState} from 'react';
import {Gauge} from 'lucide-react';
import type {Engine} from '../../game/engine';
import {beginFight,type FieldSettings} from '../../game/battleField';
import {fieldSettings,openField} from '../../game/battleOpen';
/** Three fights that are always the same, each timed while both sides attack. The numbers can be read off, or copied. */
export type SpeedCase={name:string;set:()=>FieldSettings};
type Line={name:string;fps:number;slow:number};
const WARM=4000,TIMED=15000;
export function SpeedTest({engine,cases,onOver}:{engine:Engine;cases:readonly SpeedCase[];onOver:()=>void}){
 const [now,setNow]=useState<string|null>(null),[lines,setLines]=useState<Line[]|null>(null),live=useRef(true);useEffect(()=>{live.current=true;return()=>{live.current=false;};},[]);
 const wait=(ms:number)=>new Promise<void>(r=>setTimeout(r,ms));
 const go=async()=>{const out:Line[]=[];setLines(null);for(const c of cases){setNow(c.name);openField(engine,c.set(),true);engine.game.state.paused=true;await wait(700);if(!live.current)return;
   beginFight(engine.game,fieldSettings());const g=engine.game,mine=g.state.units.filter(u=>u.team===0&&u.hp>0),foe=g.state.units.find(u=>u.team!==0&&u.hp>0);engine.pickSoldiers(mine.map(u=>u.id));if(foe)g.issueMove(foe.x,foe.z,true);engine.setSpeed(1);engine.setPaused(false);await wait(WARM);if(!live.current)return;
   engine.profile.reset();const gaps:number[]=[];let was=performance.now(),run=true;const tick=(t:number)=>{gaps.push(t-was);was=t;if(run)requestAnimationFrame(tick);};requestAnimationFrame(tick);await wait(TIMED);run=false;if(!live.current)return;
   const d=engine.profile.report().drawn,sorted=gaps.slice(2).sort((a,b)=>a-b),p95=d.samples?d.p95Ms:sorted[Math.floor(sorted.length*.95)]??0,fps=d.samples?d.fps:1000/(gaps.reduce((a,b)=>a+b,0)/Math.max(1,gaps.length));out.push({name:c.name,fps:Math.round(fps),slow:Math.round(1000/Math.max(1,p95))});}
  setNow(null);setLines(out);onOver();};
 const text=lines?.map(l=>`${l.name} ${l.fps} (slowest ${l.slow})`).join(' · ');
 return <div className="bs-speedtest"><button type="button" disabled={now!==null} title="Three set battles, timed. About a minute" onClick={()=>void go()}><Gauge size={17}/>{now?`Timing: ${now}…`:'Speed test'}</button>
  {lines&&<ul aria-label="Frames a second"><li><span>Frames a second</span><button type="button" onClick={()=>void navigator.clipboard?.writeText('Frames a second: '+text).catch(()=>{})}>Copy</button><button type="button" aria-label="Close" onClick={()=>setLines(null)}>Close</button></li>{lines.map(l=><li key={l.name}><span>{l.name}</span><b>{l.fps}</b><small>slowest {l.slow}</small></li>)}</ul>}
 </div>;
}
