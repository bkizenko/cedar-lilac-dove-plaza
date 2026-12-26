/** The panels look at the village only between two of its steps. At high speed a step is spread over several pictures; a panel that looked in the middle made the rest of the step
 * run at once and on its own account. The frame loop calls when a step is done; everything due then is read and drawn together, once.
 * Where no village runs (tests, a page without an engine, a hidden tab) the clocks go by themselves. */
type Beat={run:()=>void;ms:number;at:number;timer:ReturnType<typeof setInterval>};
const beats=new Set<Beat>();
let driven=-1e9,together:(work:()=>void)=>void=work=>work();
const now=()=>performance.now();
const led=()=>now()-driven<400;
/** How the page draws several changes as one (React's flushSync, given by GameApp). */
export function drawTogether(how:((work:()=>void)=>void)|null){together=how??(work=>work());}
/** Like setInterval, in step with the village. Clocks of one length strike together. */
export function every(run:()=>void,ms:number):Beat{
 const b:Beat={run,ms,at:Math.floor(now()/ms),timer:setInterval(()=>{if(!led()){b.at=Math.floor(now()/ms);run();}},ms)};
 (b.timer as {unref?:()=>void}).unref?.();beats.add(b);return b;
}
export function stopEvery(b:Beat|undefined|null){if(!b)return;clearInterval(b.timer);beats.delete(b);}
/** The frame loop is here; `extra` is its own reading of the numbers, when that is due. */
export function restBeat(extra?:()=>void){
 driven=now();const due:Beat[]=[];for(const b of beats){const at=Math.floor(driven/b.ms);if(at!==b.at){b.at=at;due.push(b);}}
 if(!due.length&&!extra)return false;
 together(()=>{extra?.();for(const b of due)if(beats.has(b))try{b.run();}catch(error){console.error(error);}});
 return true;
}
