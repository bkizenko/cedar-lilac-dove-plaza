/** Run an interruptible job (`Steps`) in short slices so the page keeps painting and answering input. Browser-side only
 * (it needs timers); the pure generators in steps.ts are what tests drive. Each slice works for about `budgetMs`, then
 * yields to the event loop; a paint is allowed at least every `paintEveryMs` so a progress bar can move. */
import type {Steps} from './steps';
export type SliceOptions={budgetMs?:number;paintEveryMs?:number;onProgress?:(fraction:number)=>void;/** called after each slice with its length and the last progress value it reported (diagnostics) */onSlice?:(ms:number,lastProgress:number,stepMs:number)=>void;/** return true to stop early (the job is abandoned, not finished) */cancelled?:()=>boolean;now?:()=>number;/** how to give the event loop a turn; defaults to a message-channel macrotask */yieldTurn?:()=>Promise<void>;/** how to let a frame paint; defaults to rAF with a timer fallback */paint?:()=>Promise<void>};
export type SliceStats={slices:number;longestSliceMs:number;totalMs:number};
const defaultNow=()=>typeof performance!=='undefined'?performance.now():Date.now();
export function macrotask():Promise<void>{
 if(typeof MessageChannel==='function')return new Promise(r=>{const c=new MessageChannel();c.port1.onmessage=()=>{c.port1.close();r();};c.port2.postMessage(0);});
 return new Promise(r=>setTimeout(r,0));
}
export function nextPaint():Promise<void>{
 if(typeof requestAnimationFrame!=='function')return new Promise(r=>setTimeout(r,0));
 return new Promise(r=>{let done=false;const go=()=>{if(!done){done=true;r();}};requestAnimationFrame(()=>setTimeout(go,0));setTimeout(go,100);});
}
export async function runSliced<T>(steps:Steps<T>,options:SliceOptions={}):Promise<T|undefined>{
 const budget=options.budgetMs??8,paintEvery=options.paintEveryMs??50,now=options.now??defaultNow,turn=options.yieldTurn??macrotask,paint=options.paint??nextPaint;
 let lastPaint=now();
 for(;;){
  const start=now();let last=0,longestStep=0,stepStart=start;
  for(;;){
   if(options.cancelled?.()){steps.return(undefined as T);return undefined;}
   const r=steps.next();
   const t=now();longestStep=Math.max(longestStep,t-stepStart);stepStart=t;
   if(r.done){try{options.onSlice?.(t-start,last,longestStep);}catch{/* diagnostics */}return r.value;}
   last=r.value;
   try{options.onProgress?.(r.value);}catch{/* a progress listener never stops a load */}
   if(t-start>=budget)break;
  }
  try{options.onSlice?.(now()-start,last,longestStep);}catch{/* diagnostics */}
  if(now()-lastPaint>=paintEvery){await paint();lastPaint=now();}else await turn();
 }
}
/** Records slices over 100 ms in `window.__slices` (for the performance harness); a no-op without a window. */
export function sliceDiagnostics(phase:string):SliceOptions['onSlice']{
 return(ms,last,step)=>{if(ms<100||typeof window==='undefined')return;const w=window as unknown as {__slices?:unknown[]};(w.__slices??=[]).push([phase,Math.round(ms),+last.toFixed(3),Math.round(step)]);};
}
