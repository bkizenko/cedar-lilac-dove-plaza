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
export const FRAME_PACE_RULES=Object.freeze({/** a picture on a 60 Hz screen has 16.7 ms; the browser wants some of it */frameMs:14.5,share:.55,memory:.1});
/** A step every other picture made every other picture late, and a picture that is late waits for the next beat of the screen: 30 pictures a second in a village of five.
 * When half a step and the drawing fit where a whole step does not, the step is spread over two pictures. The same steps are run, in the same order and as many a second. When it would not help, whole steps are run as before. */
export class FramePacer{
 pending=0;stepMs=0;restMs=0;private spent=0;
 private mean(old:number,now:number){return old?old+(now-old)*FRAME_PACE_RULES.memory:now;}
 /** What the picture took beside the simulation. */
 noteRest(ms:number){if(Number.isFinite(ms)&&ms>=0)this.restMs=this.mean(this.restMs,ms);}
 get splits(){const r=FRAME_PACE_RULES;return this.stepMs>0&&this.stepMs+this.restMs>r.frameMs&&this.stepMs*r.share+this.restMs<=r.frameMs;}
 reset(){this.pending=0;}
 advance(elapsed:number,sim:PiecewiseStep,now=()=>performance.now()){
  const r=FRAME_SIMULATION_RULES,start=now();let steps=0;this.pending=Math.max(0,this.pending)+Math.max(0,elapsed);
  const work=(limit:number)=>{const from=now(),done=sim.more(()=>now()-from>=limit);this.spent+=now()-from;if(done){this.stepMs=this.mean(this.stepMs,this.spent);this.spent=0;steps++;}return done;};
  const due=()=>this.pending+1e-12>=r.stepSeconds,begin=()=>{this.pending=Math.max(0,this.pending-r.stepSeconds);this.spent=0;sim.begin(r.stepSeconds);};
  if(sim.open)work(Infinity);
  if(this.splits){if(due()){begin();work(this.stepMs*FRAME_PACE_RULES.share);}}
  else while(due()&&steps<r.maximumSteps){if(steps>0&&now()-start>=r.wallBudgetMs)break;begin();work(Infinity);}
  const limited=this.pending>=r.stepSeconds-1e-12,discardedSeconds=Math.max(0,this.pending-r.maximumPendingSeconds);
  this.pending=Math.min(this.pending,r.maximumPendingSeconds);return {pendingSeconds:this.pending,steps,limited,discardedSeconds};
 }
}
