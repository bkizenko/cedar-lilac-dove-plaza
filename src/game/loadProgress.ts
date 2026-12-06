/** Loading progress, as a tiny observable the loading screen reads. Pure module: no DOM, no engine, safe in workers and tests.
 *
 * A load names its plan (`new`, `save` or `boot`); the engine reports stages as it reaches them. Stages a load never
 * reaches (an old save has no world to generate, a tutorial start skips the save step) are simply skipped: reaching a
 * later stage counts every earlier one as done, and `finish()` always completes the load. Nothing here can throw or block. */
export type LoadStage='save'|'terrain'|'populate'|'scene'|'frame';
export type LoadKind='boot'|'new'|'save';
export type LoadPhase='idle'|'loading'|'done';
export const STAGE_LABEL:Record<LoadStage,string>={save:'Loading your saved village',terrain:'Generating terrain',populate:'Placing trees and animals',scene:'Building the scene',frame:'Raising the first frame'};
/** Relative effort of each stage, only used to shape the bar. */
const WEIGHT:Record<LoadStage,number>={save:3,terrain:4,populate:3,scene:5,frame:1};
const PLANS:Record<LoadKind,readonly LoadStage[]>={
 boot:['save','terrain','populate','scene','frame'],
 new:['terrain','populate','scene','frame'],
 save:['save','scene','frame'],
};
export interface LoadSnapshot{readonly phase:LoadPhase;readonly kind:LoadKind|null;readonly stage:LoadStage|null;readonly label:string;/** 0..1, never decreases within one load */readonly progress:number;readonly plan:readonly LoadStage[];/** what is being made, from the start screen ('Tutorial · Standard world · …'); '' when unknown */readonly note?:string}
const IDLE:LoadSnapshot={phase:'idle',kind:null,stage:null,label:'',progress:0,plan:[]};
let snap:LoadSnapshot=IDLE;
let index=-1;
let pendingNote='';
const listeners=new Set<()=>void>();
const publish=(next:LoadSnapshot)=>{snap=next;for(const l of [...listeners]){try{l();}catch{/* a broken listener never stops a load */}}};
const progressAt=(plan:readonly LoadStage[],at:number,within=.5)=>{
 const total=plan.reduce((s,k)=>s+WEIGHT[k],0)||1;let done=0;
 for(let i=0;i<at&&i<plan.length;i++)done+=WEIGHT[plan[i]];
 if(at>=0&&at<plan.length)done+=WEIGHT[plan[at]]*Math.max(0,Math.min(1,within)); // the running stage counts as half done until it reports real progress
 return Math.max(0,Math.min(.98,done/total)); // only finish() reaches 1
};
export const loadProgress={
 /** Begin (or restart) a load. Always safe to call again. */
 start(kind:LoadKind='boot'){const plan=PLANS[kind]??PLANS.boot,note=pendingNote;pendingNote='';index=-1;publish({phase:'loading',kind,stage:null,label:'Preparing the valley',progress:0,plan,...(note?{note}:{})});},
 /** Name what the next load will make (the start screen calls this just before the engine starts a load). Used once, by the next start(). */
 prepare(note:string){pendingNote=typeof note==='string'?note.slice(0,160):'';},
 /** Report that a stage has begun. Unknown stages, stages not in this plan, earlier stages and calls outside a load are ignored. */
 reach(stage:LoadStage){
  if(snap.phase!=='loading')return;const at=snap.plan.indexOf(stage);if(at<0||at<=index)return;
  index=at;publish({...snap,stage,label:STAGE_LABEL[stage]??'Loading',progress:Math.max(snap.progress,progressAt(snap.plan,at))});
 },
 /** Report real progress (0..1) inside the stage that is running, so the bar moves while a long stage is worked in slices. Never moves backwards; ignored outside a load. */
 advance(within:number){
  if(snap.phase!=='loading'||index<0||!Number.isFinite(within))return;
  const next=progressAt(snap.plan,index,within);if(next<=snap.progress+.002)return;publish({...snap,progress:next});
 },
 /** Complete the load (first frame drawn, or the load failed or was skipped). Idempotent. */
 finish(){if(snap.phase==='loading'){index=snap.plan.length;publish({...snap,phase:'done',stage:null,label:'',progress:1});}},
 /** Back to idle, as before any load. */
 reset(){index=-1;pendingNote='';publish(IDLE);},
 get:():LoadSnapshot=>snap,
 isLoading:()=>snap.phase==='loading',
 subscribe(l:()=>void){listeners.add(l);return()=>{listeners.delete(l);};},
};
/** Let the browser paint between heavy synchronous stages, so the bar can actually move. Resolves at once without a DOM. */
export function yieldToPaint():Promise<void>{
 if(typeof requestAnimationFrame!=='function')return Promise.resolve();
 return new Promise(r=>{let done=false;const go=()=>{if(!done){done=true;r();}};requestAnimationFrame(()=>setTimeout(go,0));setTimeout(go,100);});
}
