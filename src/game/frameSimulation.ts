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
export const FRAME_PACE_RULES=Object.freeze({/** one beat of a 60 Hz screen, and what the browser wants of each picture for itself */beatMs:1000/60,browserMs:2.2,/** the most pieces a step is cut into */pieces:4,/** how much of the best possible speed of the world may be given for a smoother picture */keep:.75,/** a piece may run over its share by this much */slack:1.06,memory:.1});
/** A picture that is late waits for the next beat of the screen. A whole step every other picture made a village of five wait at 30 pictures a second, and a town of three hundred at 20.
 * So a step may be spread over several pictures. The same steps are run, in the same order; how finely they are cut is chosen from what a step and a picture cost here: the smoothest picture that keeps at least
 * three quarters of the speed the world could have, and whole steps as before where cutting does not help. */
export function stepPieces(stepMs:number,restMs:number):number{
 const R=FRAME_PACE_RULES,wanted=1/FRAME_SIMULATION_RULES.stepSeconds;if(!(stepMs>0))return 1;
 const plan=(pieces:number)=>{const beats=Math.max(1,Math.ceil((stepMs/pieces*(pieces>1?R.slack:1)+restMs+R.browserMs)/R.beatMs-1e-9)),pictures=1000/R.beatMs/beats;return{pieces,pictures,speed:Math.min(wanted,pictures/pieces)};};
 const plans=Array.from({length:R.pieces},(_,i)=>plan(i+1)),best=Math.max(...plans.map(p=>p.speed));
 return plans.filter(p=>p.speed>=best*R.keep).reduce((a,b)=>b.pictures>a.pictures+1e-9?b:a).pieces;
}
export class FramePacer{
 pending=0;stepMs=0;restMs=0;private spent=0;private left=0;private cut=1;
 private mean(old:number,now:number){return old?old+(now-old)*FRAME_PACE_RULES.memory:now;}
 /** What the picture took beside the simulation. */
 noteRest(ms:number){if(Number.isFinite(ms)&&ms>=0)this.restMs=this.mean(this.restMs,ms);}
 advance(elapsed:number,sim:PiecewiseStep,now=()=>performance.now()){
  const r=FRAME_SIMULATION_RULES,start=now();let steps=0;this.pending=Math.max(0,this.pending)+Math.max(0,elapsed);
  const work=(limit:number)=>{const from=now(),done=sim.more(()=>now()-from>=limit);this.spent+=now()-from;if(done){this.stepMs=this.mean(this.stepMs,this.spent);this.spent=0;steps++;}return done;};
  const due=()=>this.pending+1e-12>=r.stepSeconds,begin=()=>{this.pending=Math.max(0,this.pending-r.stepSeconds);this.spent=0;sim.begin(r.stepSeconds);};
  const piece=()=>{this.left--;work(this.left>0?this.stepMs/this.cut*FRAME_PACE_RULES.slack:Infinity);};
  let busy=false;if(sim.open){busy=true;piece();}
  this.cut=sim.open?this.cut:stepPieces(this.stepMs,this.restMs);
  if(this.cut>1){if(!busy&&!sim.open&&due()){begin();this.left=this.cut;piece();}}
  else while(!sim.open&&due()&&steps<r.maximumSteps){if((steps>0||busy)&&now()-start>=r.wallBudgetMs)break;begin();work(Infinity);}
  const limited=this.pending>=r.stepSeconds-1e-12,discardedSeconds=Math.max(0,this.pending-r.maximumPendingSeconds);
  this.pending=Math.min(this.pending,r.maximumPendingSeconds);return {pendingSeconds:this.pending,steps,limited,discardedSeconds};
 }
}
