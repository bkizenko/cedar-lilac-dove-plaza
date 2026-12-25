import {useEffect,useRef,useState,type ReactNode} from 'react';
import type {LeaderStage as Stage,Dressed} from './leaderStage';
import type {Bearing,Move} from './stance';
/** The leader in the round, before their own hall. Loads its own piece of the game only when somebody is met; if the picture cannot be made, `fallback` (the drawn face) stands instead. */
export function LeaderView({dressed,dressKey,bearing,moves,beat,name,fallback}:{dressed:()=>Dressed;/** changes when they dress differently */dressKey:string;bearing:Bearing;/** what the body does now; played once a beat */moves:readonly Move[];beat:number;name:string;fallback?:ReactNode}){
 const canvas=useRef<HTMLCanvasElement>(null),stage=useRef<Stage|null>(null),[state,setState]=useState<'wait'|'ready'|'none'>('wait');
 const calm=useRef(typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches);
 const live=useRef({dressed,bearing});live.current={dressed,bearing};
 useEffect(()=>{
  const c=canvas.current;if(!c)return;let gone=false,made:Stage|null=null,watch:ResizeObserver|null=null;
  const move=(e:PointerEvent)=>{const r=c.getBoundingClientRect();made?.watch((e.clientX-r.left-r.width*.3)/r.width*1.6,(e.clientY-r.top-r.height*.35)/r.height*1.6);};
  void import('./leaderStage').then(({LeaderStage})=>{
   if(gone)return;made=stage.current=new LeaderStage(c);made.wear(live.current.dressed());made.stand(live.current.bearing);
   const size=()=>{made?.resize(c.clientWidth,c.clientHeight);if(calm.current)made?.draw();};size();watch=new ResizeObserver(size);watch.observe(c);window.addEventListener('pointermove',move);
   if(calm.current)made.settle();else made.start();setState('ready');
  }).catch(e=>{console.error('leader view',e);made?.dispose();made=null;if(!gone)setState('none');});
  return()=>{gone=true;watch?.disconnect();window.removeEventListener('pointermove',move);made?.dispose();stage.current=null;};
 },[]);
 // eslint-disable-next-line react-hooks/exhaustive-deps
 useEffect(()=>{if(state==='ready'){stage.current?.wear(live.current.dressed());if(calm.current)stage.current?.settle();}},[dressKey,state]);
 const b=JSON.stringify(bearing);
 // eslint-disable-next-line react-hooks/exhaustive-deps
 useEffect(()=>{if(state==='ready'){stage.current?.stand(bearing);if(calm.current)stage.current?.settle();}},[b,state]);
 // eslint-disable-next-line react-hooks/exhaustive-deps
 useEffect(()=>{if(state==='ready'&&beat)stage.current?.react(moves);},[beat]);
 return <div className="lv" data-ready={state==='ready'}>{state!=='none'&&<canvas ref={canvas} role="img" aria-label={`${name}, before their hall`}/>}{state==='none'&&fallback}</div>;
}
