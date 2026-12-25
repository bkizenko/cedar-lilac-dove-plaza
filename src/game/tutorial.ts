// The first lessons: a small state machine over the real game. A lesson ends when the thing has been done, never by a clock.
// It can be left at any time and taken up again where it was; absent state = off (old saves).
import {isStoneCamp} from './stoneStages';
import type {GameState} from './types';
import {LESSONS,type LessonId} from './tutorialSteps';
export {LESSONS,type LessonId} from './tutorialSteps';

export const TUTORIAL_VERSION=2;
export type TutorialCamera={x:number;z:number;yaw:number;dist:number};
/** What only the page knows: where the eye is, where home is, how full the store is for the winter (0 to 1), and which button was pressed last. */
export type TutorialContext={season:string;camera?:TutorialCamera;home?:{x:number;z:number};stored?:number;pressed?:string};
export type TutorialState={version:2;/** index into LESSONS; LESSONS.length = finished */step:number;/** false once left or finished */active:boolean;startedAt:number;/** where the eye was when this lesson began */cam?:TutorialCamera};
const mine=(s:GameState,types:string[])=>s.buildings.some(b=>b.team===0&&b.hp>0&&!b.raiderCamp&&b.build>=1&&types.includes(b.type));
const people=(s:GameState)=>s.units.filter(u=>u.team===0&&u.hp>0&&u.type==='worker');
/** How far the eye moved from where a lesson began. */
export function cameraChange(a:TutorialCamera|undefined,b:TutorialCamera|undefined):{moved:number;turned:number;zoomed:number}{
  if(!a||!b)return {moved:0,turned:0,zoomed:0};
  let dy=Math.abs(b.yaw-a.yaw)%(Math.PI*2);if(dy>Math.PI)dy=Math.PI*2-dy;
  return {moved:Math.hypot(b.x-a.x,b.z-a.z),turned:dy,zoomed:a.dist-b.dist};
}
export const LESSON_RULES={/** metres walked over */move:9,/** metres nearer */nearer:6,/** metres from home that still count as home */home:4} as const;
type Check=(s:GameState,t:TutorialState,ctx:TutorialContext)=>boolean;
/** Each looks at the village itself, so whoever has done a thing already is not taught it. */
export const TUTORIAL_CHECKS:Record<LessonId,Check>={
  look:(_s,t,c)=>cameraChange(t.cam,c.camera).moved>=LESSON_RULES.move,
  closer:(_s,t,c)=>cameraChange(t.cam,c.camera).zoomed>=LESSON_RULES.nearer||(c.camera?.dist??99)<=26,
  home:(_s,_t,c)=>!!c.camera&&!!c.home&&Math.hypot(c.camera.x-c.home.x,c.camera.z-c.home.z)<=LESSON_RULES.home,
  pick:s=>people(s).some(u=>u.selected),
  food:s=>people(s).some(u=>(u.job as string|null)==='food')||s.autoWorkEnabled===true,
  wood:s=>people(s).some(u=>(u.job as string|null)==='wood')||s.autoWorkEnabled===true,
  roof:s=>mine(s,['hut','house']),
  fire:s=>!isStoneCamp(s)||mine(s,['hearth']),
  store:s=>mine(s,['warehouse']),
  alone:s=>s.autoWorkEnabled===true,
  faster:s=>s.speed>=4,
  winter:(_s,_t,c)=>c.season==='Winter'||(c.stored??0)>=1,
  horn:(_s,_t,c)=>/horn/i.test(c.pressed??''),
  end:()=>false,
};
export function startTutorial(s:GameState):TutorialState{return s.tutorial={version:2,step:0,active:true,startedAt:s.time};}
export function currentLesson(t:TutorialState|undefined):LessonId|null{return t?.active?LESSONS[t.step]??null:null;}
const enter=(t:TutorialState,c:TutorialContext)=>{if(c.camera)t.cam={...c.camera};else delete t.cam;};
/** Past every lesson already done. True when something changed. */
export function advanceTutorial(s:GameState,ctx:TutorialContext={season:''}):boolean{
  const t=s.tutorial;if(!t?.active)return false;
  if(!t.cam&&ctx.camera)t.cam={...ctx.camera};
  let changed=false;
  for(let id=currentLesson(t);id&&TUTORIAL_CHECKS[id](s,t,ctx);id=currentLesson(t)){t.step++;enter(t,ctx);changed=true;if(id==='horn')ctx={...ctx,pressed:undefined};}
  if(t.step>=LESSONS.length)t.active=false;
  return changed;
}
/** Leave this one out. */
export function nextTutorialStep(s:GameState,ctx:TutorialContext={season:''}){const t=s.tutorial;if(!t?.active)return;t.step++;enter(t,ctx);if(t.step>=LESSONS.length)t.active=false;}
export function skipTutorial(s:GameState){if(s.tutorial)s.tutorial.active=false;}
/** Where he left off; from the beginning when there is nothing left. */
export function resumeTutorial(s:GameState){const t=s.tutorial;if(!t||t.step>=LESSONS.length-1){startTutorial(s);return;}t.active=true;delete t.cam;}

const fin=(v:unknown)=>typeof v==='number'&&Number.isFinite(v);
/** Callers drop the field when false: the lessons are optional and must never make a save unreadable. The lessons of before December 25 (version 1) are dropped. */
export function validTutorial(v:unknown):v is TutorialState{
  const t=v as TutorialState;
  return !!t&&typeof t==='object'&&t.version===2&&Number.isInteger(t.step)&&t.step>=0&&t.step<=LESSONS.length&&typeof t.active==='boolean'&&fin(t.startedAt)
    &&(t.cam===undefined||!!t.cam&&typeof t.cam==='object'&&['x','z','yaw','dist'].every(k=>fin((t.cam as Record<string,unknown>)[k])));
}
