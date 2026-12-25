/** Adaptive resolution. Pure and clocked by the frame gaps it is fed, so it is deterministic and testable; no three.js, no DOM.
 *
 * The renderer's pixel ratio is multiplied by `scale`. When the rolling MEDIAN frame gap stays over `budgetMs` the scale drops one step (fewer pixels to
 * shade is the one lever that always helps an integrated GPU); when frames have been comfortably inside the budget for `holdSeconds` it tries one step back
 * up. A display that is locked to its refresh rate cannot show a frame time under one refresh, so "recovered" cannot be measured directly: the restore is a
 * probe, and a probe that pushes the median over budget again steps straight back down and doubles the wait before the next try.
 * Not a setting and never stored: it is part of drawing, like the instance culls. */
export const RENDER_SCALE_RULES={
 /** median frame gap (ms) above this lowers the render scale: 20 ms is 50 fps, so a 60 Hz display that mostly misses its refresh trips it */
 budgetMs:20,
 /** our own code at work longer than this in the middle picture: the graphics chip is not what everybody waits for */
 busyMs:12,
 /** frames in the rolling window, and how many must be collected after any change before judging again */
 windowFrames:90,
 steps:[1,.85,.72,.6] as readonly number[],
 /** seconds of in-budget frames before a step back up is tried; doubled after a failed try, up to the cap */
 holdSeconds:20,holdCapSeconds:240,
 /** Isolated long gaps are hitches; a run of long foreground gaps is sustained load.
  * Clamp individual samples so an enormous gap does not bias the rolling window. */
 hitchMs:250,consecutiveHitches:3,windowSeconds:3,minimumWindowFrames:12,
 /** frames are not judged for this long after start or a rebuild (shader compiles, chunk generation) */
 settleSeconds:6,
} as const;
export class RenderScaleGovernor{
 private step=0;private works:number[]=[];private gaps:number[]=[];private sorted:number[]=[];
 private longFrames=0;
 private settle:number=RENDER_SCALE_RULES.settleSeconds;private good=0;private hold:number=RENDER_SCALE_RULES.holdSeconds;private probing=false;
 get scale(){return RENDER_SCALE_RULES.steps[this.step];}
 /** median of the current window (0 until it has frames): the number the meter shows */
 median(){if(!this.gaps.length)return 0;this.sorted.length=0;for(const g of this.gaps)this.sorted.push(g);this.sorted.sort((a,b)=>a-b);return this.sorted[this.sorted.length>>1];}
 /** Start judging afresh (new world, quality change): keeps the current scale. */
 rest(seconds:number=RENDER_SCALE_RULES.settleSeconds){this.gaps.length=0;this.works.length=0;this.longFrames=0;this.settle=seconds;this.good=0;}
 /** Feed one frame gap (ms), and if known how long the page itself was at work in it. Returns the new scale when this frame changed it, otherwise null.
  * A picture that is late because our own code was busy does not come sooner with fewer pixels: then the scale is left alone, so fast game speeds can be judged too. */
 observe(frameMs:number,foreground=true,workMs?:number):number|null{
  const R=RENDER_SCALE_RULES;
  if(!foreground||!Number.isFinite(frameMs)||frameMs<=0){this.longFrames=0;return null;}
  if(frameMs>R.hitchMs){
   if(++this.longFrames<R.consecutiveHitches)return null;
   frameMs=R.hitchMs;
  }else this.longFrames=0;
  if(this.settle>0){this.settle-=frameMs/1000;return null;}
  this.gaps.push(frameMs);if(this.gaps.length>R.windowFrames)this.gaps.shift();
  if(workMs!==undefined&&Number.isFinite(workMs))this.works.push(workMs);
  const seconds=this.gaps.reduce((a,b)=>a+b,0)/1000;
  if(this.gaps.length<R.windowFrames&&(this.gaps.length<R.minimumWindowFrames||seconds<R.windowSeconds))return null;
  // judged once per full window: sorting 90 numbers every 90 frames is nothing
  const median=this.median(),works=this.works.sort((a,b)=>a-b),work=works.length>=R.minimumWindowFrames?works[works.length>>1]:0;this.gaps.length=0;this.works=[];
  if(median>R.budgetMs&&work>R.busyMs)return null;
  if(median>R.budgetMs){
   this.good=0;
   if(this.probing){this.probing=false;this.hold=Math.min(R.holdCapSeconds,this.hold*2);}
   if(this.step<R.steps.length-1){this.step++;return this.scale;}
   return null;
  }
  this.probing=false;this.good+=seconds;
  if(this.step>0&&this.good>=this.hold){this.good=0;this.step--;this.probing=true;return this.scale;}
  return null;
 }
}
