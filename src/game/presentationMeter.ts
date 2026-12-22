/** Record successful submissions. Animation callbacks can run without drawing. */
const limit=600;
function push(samples:number[],n:number){
 samples.push(n);
 if(samples.length>limit)samples.shift();
}
function summary(samples:number[]){
 const sorted=samples.slice().sort((a,b)=>a-b),n=sorted.length;
 const pct=(q:number)=>sorted[Math.max(0,Math.ceil(q*n)-1)]??0;
 return {samples:n,meanMs:n?samples.reduce((a,b)=>a+b,0)/n:0,medianMs:pct(.5),p95Ms:pct(.95),p99Ms:pct(.99),maxMs:pct(1)};
}
export class PresentationMeter{
 private intervals:number[]=[];
 private inputDelays:number[]=[];
 private pendingInput:number|null=null;
 private previous:number|null=null;
 private origin:{wall:number;clock:number;speed:number}|null=null;
 private elapsed=0;
 private advanced=0;
 input(stamp:number){
  if(Number.isFinite(stamp)&&stamp>=0&&(this.pendingInput===null||stamp<this.pendingInput))this.pendingInput=stamp;
 }
 submitted(now:number,clock:number,speed:number){
  if(!Number.isFinite(now)||!Number.isFinite(clock)||!Number.isFinite(speed)||now<0)return;
  if(this.previous!==null&&now<=this.previous)return;
  if(this.previous!==null)push(this.intervals,now-this.previous);
  this.previous=now;
  if(this.pendingInput!==null&&now>=this.pendingInput){push(this.inputDelays,now-this.pendingInput);this.pendingInput=null;}
  if(!this.origin||speed!==this.origin.speed||clock<this.origin.clock){
   this.origin={wall:now,clock,speed};this.elapsed=this.advanced=0;
  }else{
   this.elapsed=(now-this.origin.wall)/1000;
   this.advanced=clock-this.origin.clock;
  }
 }
 /** Tab inactivity and world changes are not drawing stalls. */
 interrupt(){this.previous=null;this.pendingInput=null;this.origin=null;this.elapsed=this.advanced=0;}
 reset(){this.interrupt();this.intervals.length=0;this.inputDelays.length=0;}
 report(n=limit){
  const intervals=this.intervals.slice(-n),stats=summary(intervals);
  return {...stats,fps:stats.meanMs?1000/stats.meanMs:0,stalls:intervals.filter(v=>v>100).length,
   speed:this.origin?.speed??0,measuredSeconds:this.elapsed,simSeconds:this.advanced,
   simRate:this.elapsed>0?this.advanced/this.elapsed:0,input:summary(this.inputDelays)};
 }
}
