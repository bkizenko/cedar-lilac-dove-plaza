import {useEffect,useRef,useState} from 'react';
import type {Engine} from '../game/engine';
import {isolatedProfile} from '../game/saveStore';
import {buildStamp} from '../game/buildInfo';
import {selectValley,VALLEYS} from '../game/startingValleys';
import {coreStartOptions,newWorldArgs,DEFAULT_START_OPTIONS} from '../game/startOptions';

const fixed=(n=0)=>n.toFixed(1);
const pause=(ms:number)=>new Promise<void>(r=>setTimeout(r,ms));

/** Loopback-only QA route. The game is unchanged, saves live only in this
 * document, and the selected file is decoded locally by the normal importer. */
export function LocalTrial({engine:e}:{engine:Engine}){
 const [busy,setBusy]=useState(false),[status,setStatus]=useState('Ready'),[results,setResults]=useState<string[]>([]);
 const [latency,setLatency]=useState('');
 const inspect=()=>{
  const input=e.profile.report().drawn.input;
  setLatency(input.samples?input.samples+' input frames · median / p95 / p99 '+[input.medianMs,input.p95Ms,input.p99Ms].map(fixed).join('/')+' ms':'No previous input frames');
 };
 const [file,setFile]=useState<File|null>(null),running=useRef(false);
 useEffect(()=>()=>{running.current=false;},[]);
 async function run(){
  if(!isolatedProfile||!e.commandReady||running.current)return;
  setBusy(true);running.current=true;setResults([]);setLatency('');
  try{
   setStatus('Preparing a disposable village…');
   if(file){
    const result=await e.importVillage(file);
    if(!result.applied)throw Error(result.message);
   }else{
    const args=newWorldArgs(coreStartOptions(selectValley(DEFAULT_START_OPTIONS,VALLEYS[0])),false);
    if(!await e.configureNewWorld(args.request,args.previewRiverbanks,args.wildCraft,args.seed))throw Error('Could not start Pine Strait');
   }
   if(!running.current)return;
   await e.setPaused(true);
   const g=e.game,s=g.state,people=s.units.filter(u=>u.hp>0&&u.team===0&&u.type!=='leader');
   const halls=s.buildings.filter(x=>x.hp>0&&x.team===0&&x.type==='townhall'&&g.finished(x));
   const focus=halls.find(x=>x.id===s.settlements?.capital)??halls[0]??g.campOf(0);
   e.focusMinimap(focus.x,focus.z);
   const gl=e.view.renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
   setResults([buildStamp().label,
    [s.seed,people.length+' people',halls.length+' halls',g.world.size+' m',e.view.quality,e.isWorkerSession?'worker':'main',innerWidth+'×'+innerHeight].join(' · '),
    String(gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER))]);
   let hidden=false,resized=false;
   const resizedView=()=>{resized=true;};
   window.addEventListener('resize',resizedView);
   const interrupted=()=>{if(document.hidden)hidden=true;};
   document.addEventListener('visibilitychange',interrupted);
   try{
    for(const [speed,view] of [[0,'paused'],[1,'village'],[4,'village'],[8,'village'],[1,'wide'],[1,'moving']] as const){
     if(!running.current||e.game!==g)return;
     if(speed)await e.setSpeed(speed);
     if(view==='wide')e.view.zoomMap(100);
     if(view==='moving')e.view.zoomMap(.3);
     setStatus('Warming up · '+speed+'× '+view);
     await pause(2400);
     if(!running.current||e.game!==g)return;
     hidden=document.hidden;
     setStatus('Sampling · '+speed+'× '+view);
     e.profile.reset();
     const t0=performance.now(),yaw=e.view.yaw;
     if(view==='moving'){
      while(running.current&&performance.now()-t0<8000){
       e.view.yaw=yaw+Math.sin((performance.now()-t0)/540)*1.8;
       await new Promise(requestAnimationFrame);
      }
     }else await pause(8000);
     if(!running.current||e.game!==g)return;
     const r=e.profile.report(),d=r.drawn,st=r.stages;
     const row=[speed+'× '+view,fixed(d.fps)+' FPS',d.samples+' draws',
      'ms '+[d.medianMs,d.p95Ms,d.p99Ms,d.maxMs].map(fixed).join('/'),
      d.stalls+' stalls',d.simRate.toFixed(2)+' sim/s',
      d.input.samples?d.input.samples+' inputs p95/p99 '+fixed(d.input.p95Ms)+'/'+fixed(d.input.p99Ms)+' ms':'',
      'step/scene/draw/UI '+[st.simulation,st.scene,st.draw,st.interface].map(x=>fixed(x?.meanMs)).join('/'),
      Math.round(r.renderer?.calls.mean??0)+' calls',Math.round(r.renderer?.triangles.mean??0)+' tris',
      r.heap?Math.round(r.heap.usedMiB)+' MiB':'',resized||hidden||d.samples<3||d.speed!==speed?'INVALID':''].filter(Boolean).join(' · ');
     setResults(prev=>[...prev,row]);
    }
    setStatus('Finished · paused');
   }finally{document.removeEventListener('visibilitychange',interrupted);window.removeEventListener('resize',resizedView);}
  }catch(err){setStatus(err instanceof Error?err.message:String(err));}
  finally{if(running.current)await e.setPaused(true);running.current=false;setBusy(false);}
 }
 return <details data-ui open style={{position:'fixed',top:6,left:'12%',width:'76%',zIndex:88,padding:10,color:'#fff4dc',background:'#142322eb',font:'13px/1.55 system-ui',maxHeight:'65vh',overflow:'auto'}}>
  <summary>Temporary performance test · no persistent saves · {status}</summary>
  <input type="file" accept=".json" aria-label="Local village copy" disabled={busy} onChange={ev=>setFile(ev.target.files?.[0]??null)}/>
  <button disabled={busy} style={{padding:'6px 12px',background:'#614020'}} onClick={()=>void run()}>{file?'Measure copy':'Measure Pine Strait'}</button>
  <button disabled={busy} style={{padding:'6px 12px',marginLeft:8,background:'#614020'}} onClick={inspect}>Read input timing</button>
  {latency&&<div>{latency}</div>}
  <p>Frame times in ms · median / p95 / p99 / worst · stalls over 100 ms</p>
  {results.map((line,i)=><div key={i}>{line}</div>)}
 </details>;
}
