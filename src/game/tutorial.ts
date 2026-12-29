// Tutorial mode: a small, pure state machine over the real game state. Steps complete from state changes
// (or manually with Next). It never blocks play, is skippable at any time, and absent state = off (old saves).
// Content (titles, goals, text, highlight targets) lives in tutorialSteps.ts; the checks it names live here.
import type {GameState} from './types';
import {TUTORIAL_STEP_DATA,type TutorialCheckId,type TutorialStepData,type TutorialTarget} from './tutorialSteps';
export type {TutorialTarget,TutorialCheckId,TutorialStepData} from './tutorialSteps';

export const TUTORIAL_VERSION=1;
/** Camera pose the HUD reads from the view (not stored in game state). */
export type TutorialCamera={x:number;z:number;yaw:number;dist:number};
/** What the HUD knows that game state does not: the season name and the camera. */
export type TutorialContext={season:string;camera?:TutorialCamera};
export type TutorialStep=TutorialStepData&{
  /** Pure completion check; absent = the player presses Next. */
  done?:(s:GameState,t:TutorialState,season:string,ctx?:TutorialContext)=>boolean;
};
export type TutorialState={
  version:1;
  /** index into TUTORIAL_STEPS; TUTORIAL_STEPS.length = finished */
  step:number;
  /** false once skipped or finished */
  active:boolean;
  /** card visible (Hide collapses it to a chip) */
  hints:boolean;
  /** counts at start so existing buildings do not count as the player's work */
  base:{shelter:number;storage:number;farm:number;food:number;wood:number};
  startedAt:number;
  /** season name when the current step began (for "watch the season turn"); optional, absent in older saves */
  stepSeason?:string;
  /** camera pose when the current camera step began; optional */
  cam?:TutorialCamera;
};
const mine=(s:GameState)=>s.buildings.filter(b=>b.team===0&&b.hp>0&&!b.raiderCamp);
const count=(s:GameState,types:string[],built:boolean)=>mine(s).filter(b=>types.includes(b.type)&&(!built||b.build>=1)).length;
const people=(s:GameState)=>s.units.filter(u=>u.team===0&&u.hp>0&&u.type==='worker');
export const SHELTER_TYPES=['hut','house'],STORAGE_TYPES=['warehouse'],FARM_TYPES=['farm'];
/** How far the camera moved from where a step began. Pure. */
export function cameraChange(a:TutorialCamera|undefined,b:TutorialCamera|undefined):{moved:number;turned:number;zoomed:number}{
  if(!a||!b)return {moved:0,turned:0,zoomed:0};
  let dy=Math.abs(b.yaw-a.yaw)%(Math.PI*2);if(dy>Math.PI)dy=Math.PI*2-dy;
  return {moved:Math.hypot(b.x-a.x,b.z-a.z),turned:dy,zoomed:Math.abs(b.dist-a.dist)};
}
export const CAMERA_MOVE_METRES=6,CAMERA_TURN_RADIANS=.35,CAMERA_ZOOM_METRES=6;
type Check=NonNullable<TutorialStep['done']>;
export const TUTORIAL_CHECKS:Record<TutorialCheckId,Check>={
  cameraMove:(_s,t,_season,ctx)=>cameraChange(t.cam,ctx?.camera).moved>=CAMERA_MOVE_METRES,
  cameraTurn:(_s,t,_season,ctx)=>{const c=cameraChange(t.cam,ctx?.camera);return c.turned>=CAMERA_TURN_RADIANS||c.zoomed>=CAMERA_ZOOM_METRES;},
  select:s=>people(s).some(u=>u.selected),
  gather:(s,t)=>people(s).some(u=>u.order==='gather'||u.carry>0)||(s.tribes[0]?.food??0)>t.base.food+2||(s.tribes[0]?.wood??0)>t.base.wood+2,
  shelter:(s,t)=>count(s,SHELTER_TYPES,true)>t.base.shelter,
  storage:(s,t)=>count(s,STORAGE_TYPES,true)>t.base.storage,
  field:(s,t)=>count(s,FARM_TYPES,false)>t.base.farm,
  seasonTurn:(_s,t,season)=>!!season&&!!t.stepSeason&&season!==t.stepSeason,
  winter:(_s,_t,season)=>season==='Winter',
  hearth:(s,_t)=>count(s,['hearth'],true)>0,
  hunt:s=>people(s).some(u=>u.huntOnly===true||(u.job as string|null)==='hunt'),
};
export const TUTORIAL_STEPS:TutorialStep[]=TUTORIAL_STEP_DATA.map(d=>({...d,...(d.check?{done:TUTORIAL_CHECKS[d.check]}:{})}));
export const TUTORIAL_CHAPTERS=[...new Set(TUTORIAL_STEP_DATA.map(d=>d.chapter))];
/** Chapter progress for the card: which chapter the step is in and how far through the whole tutorial. */
export function tutorialProgress(t:TutorialState|undefined){
  const step=t?Math.min(t.step,TUTORIAL_STEPS.length):0,cur=TUTORIAL_STEPS[step];
  return {step,total:TUTORIAL_STEPS.length,chapter:cur?.chapter??null,chapterIndex:cur?TUTORIAL_CHAPTERS.indexOf(cur.chapter):TUTORIAL_CHAPTERS.length,chapters:TUTORIAL_CHAPTERS.length,fraction:step/TUTORIAL_STEPS.length};
}
/** Record what the current step needs as its starting point (season, camera). Only fills what is missing. */
function markStep(t:TutorialState,season:string,ctx?:TutorialContext){
  if(t.stepSeason===undefined&&season)t.stepSeason=season;
  if(t.cam===undefined&&ctx?.camera)t.cam={...ctx.camera};
}
function enterStep(t:TutorialState,season:string,ctx?:TutorialContext){t.stepSeason=season||undefined;t.cam=ctx?.camera?{...ctx.camera}:undefined;if(t.stepSeason===undefined)delete t.stepSeason;if(t.cam===undefined)delete t.cam;}

export function startTutorial(s:GameState):TutorialState{
  // enough stone for the first storehouse: a hillside to quarry may be far, and this is no time to look for it
  if(s.tribes[0]&&s.time<60){s.tribes[0].stone=Math.max(s.tribes[0].stone??0,40);/* and most of the logs, so that the last ones are fetched in a minute */s.tribes[0].wood=Math.max(s.tribes[0].wood??0,85);}
  const t:TutorialState={version:1,step:0,active:true,hints:true,startedAt:s.time,
    base:{shelter:count(s,SHELTER_TYPES,true),storage:count(s,STORAGE_TYPES,true),farm:count(s,FARM_TYPES,false),food:s.tribes[0]?.food??0,wood:s.tribes[0]?.wood??0}};
  s.tutorial=t;return t;
}
export function currentStep(t:TutorialState|undefined,_s?:GameState):TutorialStep|null{return t?.active?TUTORIAL_STEPS[t.step]??null:null;}
/** What to do this very moment: the press inside the step. `onScreen` answers for selectors; the rest is read from the game. */
export function stageOf(step:TutorialStep,s:GameState,onScreen:(selector:string)=>boolean):{text:string;point?:string;/** 0..1 while something is rising */rising?:number}{
 // a site that waits for logs or stone goes up only when somebody fetches them: say so, and who does it
 const site=(step.stages??[]).length?mine(s).find(b=>b.build<1&&b.plannedCost&&step.stages!.some(q=>q.when==='rising:'+b.type)):undefined;
 if(site)for(const [kind,word] of [['wood','Logs'],['stone','Stone']] as const){const want=site.plannedCost?.[kind]??0,have=Math.floor(s.tribes[0]?.[kind]??0),less=Math.ceil(want-have);if(less<=0)continue;const n=people(s).filter(u=>u.job===kind).length,noun=kind==='wood'?'logs':'stone';
  if(n>=2)return{text:`They are fetching ${noun}. ${less} more to go.`,rising:Math.max(0,Math.min(1,have/Math.max(1,want)))};
  const button=`.hw-job[aria-label="${word}"]`;return onScreen(button)?{text:`It needs ${less} more ${noun}. Press ${word}${n?', for one more person':''}.`,point:button}:{text:`It needs ${less} more ${noun}. Click a person.`};}
 for(const q of step.stages??[]){const m=/^(placing|rising):(.+)$/.exec(q.when);
  if(!m){if(onScreen(q.when))return{text:q.text,point:q.point};continue;}
  if(m[1]==='placing'){if((s as {placing?:string|null}).placing===m[2])return{text:q.text};continue;}
  const b=mine(s).find(b=>b.type===m[2]&&b.build<1);if(b)return{text:q.text,rising:b.build};}
 return{text:step.text,point:step.highlight?.find(onScreen)};
}
/** Advance past every step already complete. Returns true if anything changed. Pure apart from mutating t. */
/** `season` is the current season name (the HUD snapshot carries it; it is not stored in game state). */
export function advanceTutorial(s:GameState,season='',ctx?:TutorialContext):boolean{
  const t=s.tutorial;if(!t||!t.active)return false;
  let changed=false;
  for(;;){
    const st:TutorialStep|undefined=TUTORIAL_STEPS[t.step];
    if(!st){t.active=false;return true;}
    markStep(t,season,ctx);
    if(st.done&&st.done(s,t,season,ctx)){t.step++;enterStep(t,season,ctx);changed=true;continue;}
    return changed;
  }
}
/** Manual Next: always moves on, whether or not the check passed. */
export function nextTutorialStep(s:GameState,season='',ctx?:TutorialContext){const t=s.tutorial;if(!t||!t.active)return;t.step++;enterStep(t,season,ctx);if(t.step>=TUTORIAL_STEPS.length)t.active=false;advanceTutorial(s,season,ctx);}
/** Back one step (re-read a hint). Never below the first step. */
export function previousTutorialStep(s:GameState,season='',ctx?:TutorialContext){const t=s.tutorial;if(!t||t.step<=0)return;t.step--;t.active=true;enterStep(t,season,ctx);}
export function skipTutorial(s:GameState){if(s.tutorial)s.tutorial.active=false;}
export function resumeTutorial(s:GameState){const t=s.tutorial;if(t&&t.step<TUTORIAL_STEPS.length){t.active=true;t.hints=true;}}
export function setTutorialHints(s:GameState,on:boolean){if(s.tutorial)s.tutorial.hints=on;}

const int=(v:unknown,lo:number,hi:number)=>typeof v==='number'&&Number.isInteger(v)&&v>=lo&&v<=hi;
const fin=(v:unknown)=>typeof v==='number'&&Number.isFinite(v);
/** Shape check for saved tutorial state. Callers drop the field when false: the tutorial is optional and must never make a save unreadable. */
export function validTutorial(v:unknown):v is TutorialState{
  const t=v as TutorialState;
  return !!t&&typeof t==='object'&&t.version===1&&int(t.step,0,TUTORIAL_STEPS.length)&&typeof t.active==='boolean'&&typeof t.hints==='boolean'&&fin(t.startedAt)
    &&!!t.base&&typeof t.base==='object'&&['shelter','storage','farm','food','wood'].every(k=>fin((t.base as Record<string,unknown>)[k]))
    &&(t.stepSeason===undefined||typeof t.stepSeason==='string'&&t.stepSeason.length<=24)
    &&(t.cam===undefined||!!t.cam&&typeof t.cam==='object'&&['x','z','yaw','dist'].every(k=>fin((t.cam as Record<string,unknown>)[k])));
}
