import {useEffect,useMemo,useReducer,useRef,useState,type ReactNode} from 'react';
import {ArrowDown,ArrowLeft,ArrowRight,ArrowUp,GraduationCap,Minus,Plus} from 'lucide-react';
import type {Engine} from '@/game/engine';
import {every,stopEvery} from '@/game/restClock';
import {LESSONS,advanceTutorial,currentLesson,nextTutorialStep,resumeTutorial,skipTutorial,startTutorial,type TutorialContext} from '@/game/tutorial';
import {fieldSettings,openField} from '@/game/battleOpen';
import {playerCombatant} from '@/game/playerCombatSelection';
import {reserveSeconds} from '@/game/settlement';
import {yearSecondsOf} from '@/game/calendarPacing';
import {FIELD_LESSONS,fieldDone,fieldGuide,villageGuide,type Facts,type FieldLesson,type Say,type Target} from './guide';
import {Pointer,type Spot} from './Pointer';
import './lessons.css';

/** The words of the last button pressed; a lesson that is about pressing one asks for it. */
function usePressed(){
 const last=useRef<string>(undefined);
 useEffect(()=>{const on=(e:Event)=>{const b=(e.target as Element|null)?.closest?.('button');if(b&&!b.closest('.ls1'))last.current=b.getAttribute('aria-label')??b.textContent??'';};document.addEventListener('click',on,true);return()=>document.removeEventListener('click',on,true);},[]);
 return last;
}
const camera=(e:Engine)=>({x:e.view.look.x,z:e.view.look.z,yaw:e.view.yaw,dist:e.view.dist});
/** Walk the eye over the land by a step; for those who do not find the arrow keys. */
function step(e:Engine,x:number,y:number){const v=e.view,d=9,fx=-Math.sin(v.yaw),fz=-Math.cos(v.yaw),half=e.game.world.size/2-4,nx=v.look.x-fz*x*d+fx*y*d,nz=v.look.z+fx*x*d+fz*y*d;
 v.look.x=Math.max(-half,Math.min(half,nx));v.look.z=Math.max(-half,Math.min(half,nz));v.look.y=e.game.height(v.look.x,v.look.z)+.5;}
/** Good open ground by the fire, in sight. Looked for once for each thing to place. */
function openGround(e:Engine):{x:number;z:number}|null{
 const g=e.game,type=g.state.placing,c=g.campOf(0),W=e.canvas.clientWidth,H=e.canvas.clientHeight;
 for(let r=type?7:10;r<34;r+=3)for(let i=0;i<16;i++){const a=i*Math.PI/8,x=c.x+Math.cos(a)*r,z=c.z+Math.sin(a)*r;if(type?g.placementIssue(type,x,z,0):!g.walkable(x,z))continue;
  const p=e.view.project(x,g.height(x,z),z);if(!p.behind&&p.x>W*.3&&p.x<W*.72&&p.y>H*.3&&p.y<H*.78)return{x,z};}
 return null;
}
function spotOf(e:Engine,at:Target|undefined,memo:{key:string;ground:{x:number;z:number}|null}):Spot{
 if(!at)return null;
 if('css' in at){for(const el of document.querySelectorAll(at.css)){const r=el.getBoundingClientRect();if(r.width&&r.height)return{x:r.x,y:r.y,w:r.width,h:r.height};}return null;}
 const g=e.game,round=(x:number,y:number,z:number,size:number):Spot=>{const p=e.view.project(x,y,z);return p.behind||p.x<0||p.y<0||p.x>e.canvas.clientWidth||p.y>e.canvas.clientHeight?null:{x:p.x-size/2,y:p.y-size/2,w:size,h:size};};
 if(at.world==='site'){const b=[...g.state.buildings].reverse().find(b=>b.team===0&&b.hp>0&&b.build<1);return b?round(b.x,b.y+1.5,b.z,110):null;}
 if(at.world==='ground'){const key=(g.state.placing??'go')+Math.round(e.view.look.x/6)+','+Math.round(e.view.look.z/6)+','+Math.round(e.view.yaw*3)+','+Math.round(e.view.dist/8);if(memo.key!==key){memo.key=key;memo.ground=e.game.fieldOnly?ahead(e):openGround(e);}const p=memo.ground;return p?round(p.x,g.height(p.x,p.z),p.z,84):null;}
 // the one nearest to the middle of the picture, so that the frame does not jump about
 let best:Spot=null,far=Infinity;const free=at.world==='other';
 for(const u of g.state.units){if(u.team!==0||u.hp<=0||u.type!=='worker'||u.maturesAt!==undefined&&u.maturesAt>g.state.time||free&&(u.selected||(u.job as string|null)==='food'))continue;const s=round(u.x,u.y+1,u.z,58);if(!s)continue;const d=Math.hypot(s.x-e.canvas.clientWidth/2,s.y-e.canvas.clientHeight/2)+(u.id%7);if(d<far-30){far=d;best=s;}}
 return best;
}
/** A little way before our own ranks. */
function ahead(e:Engine){const us=e.game.state.units.filter(u=>u.team===0&&u.hp>0),them=e.game.state.units.filter(u=>u.team!==0&&u.hp>0);if(!us.length)return null;const m=(l:typeof us)=>({x:l.reduce((n,u)=>n+u.x,0)/l.length,z:l.reduce((n,u)=>n+u.z,0)/l.length}),a=m(us),b=them.length?m(them):{x:a.x,z:a.z-50},d=Math.hypot(b.x-a.x,b.z-a.z)||1;return{x:a.x+(b.x-a.x)/d*22,z:a.z+(b.z-a.z)/d*22};}

function Card({say,n,of,engine,onSkip,onLeave,onGo}:{say:Say;n:number;of:number;engine:Engine;onSkip:()=>void;onLeave:()=>void;onGo:()=>void}){
 const pad=(label:string,icon:ReactNode,go:()=>void)=><button type="button" aria-label={label} onClick={()=>{go();engine.pushHud();}}>{icon}</button>;
 return <section className="ls1" role="status" aria-live="polite" aria-label="Lesson">
  <p>{say.say}</p>
  {say.bar!==undefined&&<progress className="ls1-bar" aria-label="Food for the winter" max={100} value={Math.round(say.bar*100)}/>}
  {say.pad==='move'&&<div className="ls1-pad is-move">{pad('Left',<ArrowLeft/>,()=>step(engine,-1,0))}{pad('Up',<ArrowUp/>,()=>step(engine,0,1))}{pad('Down',<ArrowDown/>,()=>step(engine,0,-1))}{pad('Right',<ArrowRight/>,()=>step(engine,1,0))}</div>}
  {say.pad==='zoom'&&<div className="ls1-pad">{pad('Closer',<Plus/>,()=>engine.zoomMap(.8))}{pad('Farther',<Minus/>,()=>engine.zoomMap(1.25))}</div>}
  {say.go&&<button type="button" className="hw-primary ls1-go" onClick={onGo}>{say.go}</button>}
  <footer><span className="ls1-dots" aria-label={`${n+1} of ${of}`}>{Array.from({length:of},(_,i)=><i key={i} className={i<n?'is-done':i===n?'is-now':undefined}/>)}</span>
   {!say.go&&<button type="button" onClick={onSkip}>Skip</button>}<button type="button" onClick={onLeave}>Stop</button></footer>
 </section>;
}
function useBeat(on:boolean){const [,tick]=useReducer((n:number)=>n+1,0);useEffect(()=>{if(!on)return;const t=every(tick,250);return()=>stopEvery(t);},[on]);}
/** While a lesson runs, only what it needs is on the screen (lessons.css reads these). */
function useOnly(id:string|null){useEffect(()=>{const r=document.documentElement;if(!id){delete r.dataset.lesson;return;}r.dataset.lesson=id;return()=>{delete r.dataset.lesson;};},[id]);}

/** The first lessons of a village. Everything it knows it reads from the village and the page; nothing is given and nothing is hurried. */
export function VillageLessons({engine,season}:{engine:Engine;season:string}){
 const s=engine.game.state,on=!!s.tutorial?.active,pressed=usePressed(),memo=useRef({key:'',ground:null as {x:number;z:number}|null});
 useBeat(on);
 const ctx:TutorialContext={season,camera:camera(engine),home:engine.game.campOf(0),stored:on&&currentLesson(s.tutorial)==='winter'?reserveSeconds(engine.game,0)/(yearSecondsOf(s)/4):0,pressed:pressed.current};
 if(on&&advanceTutorial(s,ctx))pressed.current=undefined;
 const id=currentLesson(s.tutorial);useOnly(id);
 if(!id)return null;
 const own=s.units.filter(u=>u.selected&&u.team===0&&u.hp>0),want={roof:'hut',fire:'hearth',store:'warehouse'}[id as 'roof'],tileOf={roof:'Hut',fire:'Cooking hearth',store:'Storehouse'}[id as 'roof'],tile=tileOf?document.querySelector(`.hw-tile[aria-label="${tileOf}"]`):null;
 const facts:Facts={picked:own.length,pickedBusy:own.some(u=>(u.job as string|null)==='food'),screen:!!document.querySelector('.hw-screen'),tray:!!document.querySelector('.hw-tray'),placing:s.placing,enough:tile?!tile.classList.contains('is-short'):true,site:!!want&&s.buildings.some(b=>b.team===0&&b.hp>0&&b.build<1&&b.type===want),stored:ctx.stored};
 const say=villageGuide(id,facts),next=()=>{nextTutorialStep(s,ctx);engine.pushHud();};
 return <><Pointer engine={engine} id={id} find={()=>spotOf(engine,say.at,memo.current)}/><Card engine={engine} say={say} n={s.tutorial!.step} of={LESSONS.length} onSkip={next} onGo={next} onLeave={()=>{skipTutorial(s);engine.pushHud();}}/></>;
}
/** In the main bar while lessons are left: takes them up again. */
export function LessonChip({engine}:{engine:Engine}){
 const t=engine.game.state.tutorial;if(!t||t.active||t.step>=LESSONS.length-1)return null;
 return <button type="button" className="hw-tut-chip hw-ctl-s" aria-label="Go on with the lessons" title="Go on with the lessons" onClick={()=>{resumeTutorial(engine.game.state);engine.pushHud();}}><GraduationCap size={24}/></button>;
}
export const beginLessons=(engine:Engine)=>{if(engine.game.state.tutorial&&!engine.game.state.tutorial.active)resumeTutorial(engine.game.state);else startTutorial(engine.game.state);engine.pushHud();};

/** Six short ones for the battle page. The enemy stands still until the last word. */
export function FieldLessons({engine,onEnd}:{engine:Engine;onEnd:()=>void}){
 const [n,setN]=useState(0),pressed=usePressed(),memo=useRef({key:'',ground:null as {x:number;z:number}|null}),from=useRef(camera(engine)),enemy=useRef(fieldSettings().enemy);
 useBeat(true);
 useEffect(()=>{enemy.current=fieldSettings().enemy;openField(engine,{...fieldSettings(),enemy:'still'});engine.clearSelection();from.current=camera(engine);/* once, when the lessons begin */},[engine]);
 const id:FieldLesson|null=FIELD_LESSONS[n]??null;useOnly(id?'field-'+id:null);
 const own=useMemo(()=>engine.game.state.units.filter(u=>u.team===0&&u.selected&&playerCombatant(u)),[engine.game.state.units,Math.floor(performance.now()/250)]);
 const cam=camera(engine),facts={picked:own.length,moved:Math.hypot(cam.x-from.current.x,cam.z-from.current.z),pressed:pressed.current,marching:own.some(u=>u.order==='move'||u.order==='attackmove'),fighting:own.some(u=>!!u.assault||u.order==='attack')};
 const done=!!id&&fieldDone(id,facts);
 const next=()=>{pressed.current=undefined;setN(v=>v+1);},end=()=>{openField(engine,{...fieldSettings(),enemy:enemy.current});onEnd();};
 useEffect(()=>{if(done)next();},[done,id]);
 if(!id)return null;const say=fieldGuide(id,facts);
 return <><Pointer engine={engine} id={id} find={()=>spotOf(engine,say.at,memo.current)}/><Card engine={engine} say={say} n={n} of={FIELD_LESSONS.length} onSkip={next} onGo={end} onLeave={end}/></>;
}
