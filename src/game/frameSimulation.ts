/** Keep a slow simulation from monopolising the next drawing opportunity.
 * Fixed simulation quanta are preserved; excess real-time debt is discarded,
 * never converted into a larger simulation step or skipped world events. */
export const FRAME_SIMULATION_RULES=Object.freeze({stepSeconds:1/30,wallBudgetMs:10,maximumSteps:3,maximumPendingSeconds:1/30});
export function advanceFrameSimulation(pending:number,elapsed:number,step:(dt:number)=>void,now=()=>performance.now()){
 const r=FRAME_SIMULATION_RULES;let accumulator=Math.max(0,pending)+Math.max(0,elapsed),steps=0;
 const start=now();
 while(accumulator+1e-12>=r.stepSeconds&&steps<r.maximumSteps){
  if(steps>0&&now()-start>=r.wallBudgetMs)break;
  step(r.stepSeconds);accumulator=Math.max(0,accumulator-r.stepSeconds);steps++;
 }
 const deferred=accumulator>=r.stepSeconds-1e-12,discardedSeconds=Math.max(0,accumulator-r.maximumPendingSeconds);
 return {pendingSeconds:Math.min(accumulator,r.maximumPendingSeconds),steps,limited:deferred,discardedSeconds};
}

/** Something that can be stepped a piece at a time. `more` works until it is told to stop, and says whether the step is done. */
export type PiecewiseStep={readonly open:boolean;begin(seconds:number):void;more(stop:()=>boolean):boolean};
export const FRAME_PACE_RULES=Object.freeze({/** one beat of a 60 Hz screen, and what the browser wants of each picture for itself */beatMs:1000/60,browserMs:2.2,/** the least the world gets of a picture; if a beat has not even that left, the picture takes two */leastMs:3,
 /** how long a step may last when the world cannot keep up with 1/30 s */quanta:[1/30,1/20,1/15,1/10],/** no step covers more of the world's time than one at 16x does */worldSeconds:16/30,/** a longer step is taken when the shorter would need more than this much of the time there is, and given up again below the second */full:.92,easy:.7,memory:.1});
/** The picture never waits for the world. A picture that is late waits for the next beat of the screen, so every picture gets what drawing takes, and the world works in the time left of the beat, a piece at a time.
 * The same steps run in the same order as if each were taken whole. Where the time is not enough for thirty steps a second they get longer first, up to what a faster speed takes anyway, and only then does the world run slower than its speed. */
export function pictureShare(restMs:number):{beats:number;ms:number}{
 const R=FRAME_PACE_RULES,beats=Math.max(1,Math.min(6,Math.ceil((restMs+R.browserMs+R.leastMs)/R.beatMs-1e-9)));return{beats,ms:Math.max(R.leastMs,beats*R.beatMs-restMs-R.browserMs)};
}
/** How long a step should last: the shortest that keeps the world at its speed, or the longest allowed. `now` is the length in use. */
export function stepLength(stepMs:number,share:{beats:number;ms:number},speed=1,now=FRAME_SIMULATION_RULES.stepSeconds):number{
 const R=FRAME_PACE_RULES,room=share.ms/(share.beats*R.beatMs),fits=R.quanta.filter(q=>q*Math.min(16,Math.max(1,speed))<=R.worldSeconds+1e-9),need=(q:number)=>stepMs/1000/q/room;
 for(const q of fits)if(need(q)<=(q<now-1e-9?R.easy:R.full))return q;
 return fits[fits.length-1];
}
export class FramePacer{
 pending=0;stepMs=0;restMs=0;/** the panels, in the pictures that renew them */extraMs=0;/** how long a step lasts now */quantum:number=FRAME_SIMULATION_RULES.stepSeconds;private spent=0;private over=0;
 private mean(old:number,now:number,k=FRAME_PACE_RULES.memory){return old?old+(now-old)*k:now;}
 /** What the picture took beside the simulation: dear pictures count sooner than cheap ones, or half of them would be late. */
 noteRest(ms:number){if(Number.isFinite(ms)&&ms>=0)this.restMs=this.mean(this.restMs,Math.min(ms,100),ms>this.restMs?.2:.05);}
 /** What renewing the panels took; it is planned for in the pictures that do it. */
 noteExtra(ms:number){if(Number.isFinite(ms)&&ms>=0)this.extraMs=this.mean(this.extraMs,Math.min(ms,60),.3);}
 advance(elapsed:number,sim:PiecewiseStep,now=()=>performance.now(),speed=1,extra=false){
  const r=FRAME_SIMULATION_RULES,start=now();let steps=0;this.pending=Math.max(0,this.pending)+Math.max(0,elapsed);
  const usual=pictureShare(this.restMs),share=extra?pictureShare(this.restMs+this.extraMs):usual,limit=Math.max(1,share.ms-this.over);
  if(!sim.open)this.quantum=stepLength(this.stepMs,usual,speed,this.quantum);
  let used=0;while(steps<r.maximumSteps){
   if(!sim.open){if(this.pending+1e-12<this.quantum||steps>0&&used+this.stepMs>limit)break;this.pending=Math.max(0,this.pending-this.quantum);this.spent=0;sim.begin(this.quantum);}
   const from=now(),done=sim.more(()=>now()-start>=limit);used=now()-start;this.spent+=now()-from;if(!done)break;
   this.stepMs=this.mean(this.stepMs,this.spent);this.spent=0;steps++;if(used>=limit)break;
   if(!sim.open)this.quantum=stepLength(this.stepMs,usual,speed,this.quantum);
  }
  if(used>0)this.over=this.mean(this.over,Math.max(0,Math.min(share.ms/2,used-limit)));
  const limited=this.pending>=this.quantum-1e-12,discardedSeconds=Math.max(0,this.pending-this.quantum);
  this.pending=Math.min(this.pending,this.quantum);return {pendingSeconds:this.pending,steps,limited,discardedSeconds};
 }
}
