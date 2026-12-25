import {PresentationMeter} from './presentationMeter';
import {PersonMethodProfile} from './personMethodProfile';
import {SimulationPhaseProfile} from './simulationPhaseProfile';
import type {AutosaveReport,AutosaveMainThreadWork} from './autosave';
import {browserHeapEstimate,type RendererFrameMetrics} from '../scene/renderMetrics';
export type RuntimeStage='simulation'|'scene'|'draw'|'interface'|'save'|'map';
export const RUNTIME_PROFILE_RULES=Object.freeze({maximumFrames:600,maximumStageSamples:240,displayRateWindowMilliseconds:400,interfaceRefreshMilliseconds:1000});
type CorrelatedMainThreadWork=AutosaveMainThreadWork&{beforeFrame:number|null;afterFrame:number|null;frameGapMs:number|null};
export class RuntimeProfile {
 readonly presentation=new PresentationMeter();
 private frameSequence=0;
 private mainThreadWork:CorrelatedMainThreadWork[]=[];
 /** The adjacent animation callbacks locate a task in a frame interval; they
  * establish temporal overlap, not that this task caused the whole gap. */
 recordMainThreadWork(work:AutosaveMainThreadWork){
  if(!Number.isFinite(work.startMilliseconds)||!Number.isFinite(work.endMilliseconds)||work.endMilliseconds<work.startMilliseconds)return;
  this.mainThreadWork.push({...work,durationMilliseconds:work.endMilliseconds-work.startMilliseconds,beforeFrame:this.frameSequence||null,afterFrame:null,frameGapMs:null});
  if(this.mainThreadWork.length>RUNTIME_PROFILE_RULES.maximumStageSamples)this.mainThreadWork.shift();
 }

 readonly simulationPhases:SimulationPhaseProfile;
 readonly personMethods:PersonMethodProfile;
 private autosaveReport:(()=>AutosaveReport)|undefined;private autosaveReset:(()=>void)|undefined;
 setAutosaveReporter(report:()=>AutosaveReport,reset:()=>void){this.autosaveReport=report;this.autosaveReset=reset;}
 private samples=new Map<RuntimeStage,number[]>();
 private gaps:number[]=[];
 private rendererSamples:RendererFrameMetrics[]=[];
 recordRenderer(sample:RendererFrameMetrics|undefined){if(!sample)return;this.rendererSamples.push({...sample});if(this.rendererSamples.length>RUNTIME_PROFILE_RULES.maximumStageSamples)this.rendererSamples.shift();}
 private lastFrame:number|null=null;
 private scheduling={frames:0,limitedFrames:0,discardedWallSeconds:0,maximumSteps:0};
 private windowStarted:number;
 recordScheduling(s:{steps:number;limited:boolean;discardedSeconds:number}){this.scheduling.frames++;this.scheduling.limitedFrames+=Number(s.limited);this.scheduling.discardedWallSeconds+=s.discardedSeconds;this.scheduling.maximumSteps=Math.max(this.scheduling.maximumSteps,s.steps);}
 private now:()=>number;
 constructor(now=()=>performance.now()){this.now=now;this.windowStarted=now();this.simulationPhases=new SimulationPhaseProfile(now);this.personMethods=new PersonMethodProfile(now);}
 /** The speed panel listens here while it is open: every stage, and 'frame' with the time since the last picture. */
 watcher:((what:RuntimeStage|'frame',ms:number)=>void)|undefined;
 measure<T>(stage:RuntimeStage,fn:()=>T):T {const start=this.now();try{return fn();}finally{const values=this.samples.get(stage)||[],spent=Math.max(0,this.now()-start);values.push(spent);this.watcher?.(stage,spent);if(values.length>RUNTIME_PROFILE_RULES.maximumStageSamples)values.shift();this.samples.set(stage,values);}}
 /** Actual animation timestamps, never the capped simulation delta. */
 frame(timestamp:number){if(!Number.isFinite(timestamp))return 0;const gap=this.lastFrame!==null&&timestamp>this.lastFrame?timestamp-this.lastFrame:0;this.lastFrame=timestamp;this.frameSequence++;
  for(let i=this.mainThreadWork.length-1;i>=0;i--){const work=this.mainThreadWork[i];if(work.afterFrame!==null)break;work.afterFrame=this.frameSequence;work.frameGapMs=gap||null;}
  this.watcher?.('frame',gap);
  if(gap){this.gaps.push(gap);if(this.gaps.length>RUNTIME_PROFILE_RULES.maximumFrames)this.gaps.shift();}return gap;}
 frameRate(windowMilliseconds=Infinity){let milliseconds=0,count=0;for(let i=this.gaps.length-1;i>=0;i--){milliseconds+=this.gaps[i];count++;if(milliseconds>=windowMilliseconds)break;}return milliseconds>0?count*1000/milliseconds:0;}
 /** Rolling frame-gap meter for the Test lab: median and 95th percentile of the most recent frames (ms). */
 frameMeter(frames=240){const recent=this.gaps.slice(-frames).sort((x,y)=>x-y),n=recent.length;return {samples:n,medianMs:n?recent[n>>1]:0,p95Ms:n?recent[Math.max(0,Math.ceil(n*.95)-1)]:0};}
 /** Diagnostics only: does not touch the game, speed, queues or save data. */
 reset(){this.presentation.reset();this.personMethods.reset();this.simulationPhases.reset();this.autosaveReset?.();this.rendererSamples=[];this.mainThreadWork=[];this.frameSequence=0;this.samples.clear();this.gaps=[];this.lastFrame=null;this.scheduling={frames:0,limitedFrames:0,discardedWallSeconds:0,maximumSteps:0};this.windowStarted=this.now();}
 report(){const summary=(values:number[])=>{const sorted=[...values].sort((a,b)=>a-b);return {samples:values.length,meanMs:values.reduce((a,b)=>a+b,0)/Math.max(1,values.length),p99Ms:sorted[Math.max(0,Math.ceil(sorted.length*.99)-1)]||0,p95Ms:sorted[Math.max(0,Math.ceil(sorted.length*.95)-1)]||0,maxMs:sorted.at(-1)||0};};const countSummary=(key:'calls'|'triangles'|'lines'|'points')=>{const r=summary(this.rendererSamples.map(s=>s[key]));return{samples:r.samples,mean:r.meanMs,p95:r.p95Ms,max:r.maxMs};};const latest=this.rendererSamples.at(-1);return {drawn:this.presentation.report(),mainThreadWork:this.mainThreadWork.map(work=>({...work})),personMethods:this.personMethods.report(),simulationPhases:this.simulationPhases.report(),autosave:this.autosaveReport?.(),renderer:latest?{latest:{...latest},calls:countSummary('calls'),triangles:countSummary('triangles'),lines:countSummary('lines'),points:countSummary('points')}:null,heap:browserHeapEstimate(),windowSeconds:Math.max(0,(this.now()-this.windowStarted)/1000),scheduling:{...this.scheduling},frames:{...summary(this.gaps),fps:this.frameRate()},stalls:this.gaps.filter(n=>n>100).length,stages:Object.fromEntries([...this.samples].map(([stage,values])=>[stage,summary(values)])) as Partial<Record<RuntimeStage,ReturnType<typeof summary>>>};}
}
