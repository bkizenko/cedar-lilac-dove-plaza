import type {Engine} from './engine';
import {battleColours} from '../scene/peopleAdapter';
import {buildField,deployArmies,enemyTeam,plainField,resultOf,rosterOf,setEnemy,standEasy,STANDS,stirred,type FieldSettings} from './battleField';

/** What the field was opened with, for the setup button and Start again. */
let settings:FieldSettings=plainField();
export const fieldSettings=()=>settings;
/** Open this field in the running game: the same engine, view and controls as a village, another world. */
export function openField(e:Engine,set:FieldSettings=settings,look=true){
 settings=set;const at=STANDS[set.place];
 if(e.firstPerson.active)e.toggleFirstPerson();const eye=e.view,was={look:eye.look.clone(),dist:eye.dist,pitch:eye.pitch,yaw:eye.yaw};
 const g=e.game;
 // Open ground takes no harm, so there only the people are set out again. Walls are built anew.
 if(g.fieldOnly&&!g.state.buildings.length&&g.fieldPlace===set.place+set.age){deployArmies(g,set);g.state.paused=false;if(look)e.view.rebuild(g);e.game.fieldMusic='pillage';}
 else{const field=buildField(set);field.fieldPlace=set.place+set.age;battleColours.set(field,{0:'#2f6fb8',[enemyTeam(set.place)]:'#b03a26'});e.mapZoom=3.2;e.beginSandbox(field);}
 e.game.clearSelect();if(!look){eye.look.copy(was.look);eye.dist=was.dist;eye.pitch=was.pitch;eye.yaw=was.yaw;e.pushHud();return;} // the whole field first; a click picks a company
 const v=e.view,dx=at.theirs.x-at.mine.x,dz=at.theirs.z-at.mine.z;
 const far=Math.hypot(dx,dz),forwardX=dx/far,forwardZ=dz/far;
 // Look just ahead of our ranks. A wide line needs room between the orders
 // panel and the minimap, even if the opponent is still off screen.
 const game=e.game; // beginSandbox replaces the previous game.
 const mine=rosterOf(game).mine;
 const halfWidth=Math.max(...mine.map(u=>Math.abs((u.z-at.mine.z)*forwardX-(u.x-at.mine.x)*forwardZ)),0);
 const width=e.canvas.clientWidth||1;
 const left=document.querySelector('.hw-bottom>.hw-sel')?.getBoundingClientRect().right;
 const right=document.querySelector('.hw-mapdock')?.getBoundingClientRect().left;
 // Before the HUD mounts, reserve space for both side panels.
 const start=left&&left<width*.5?left/width:.04;
 const end=right&&right>width*.5?right/width:.84;
 const cameraWidth=2*Math.tan(v.camera.fov*Math.PI/360)*v.camera.aspect;
 const dist=Math.max(at.dist,(halfWidth+3)*2/(cameraWidth*Math.max(.3,end-start)*.85));
 // Both armies stand in the picture from the first moment: ours below, theirs above.
 const see=Math.min(far,64),d=Math.max(dist,see*1.5),ahead=see*.36;
 const shift=((start+end)/2-.5)*cameraWidth*d;
 const x=at.mine.x+forwardX*ahead+forwardZ*shift,z=at.mine.z+forwardZ*ahead-forwardX*shift;
 v.look.set(x,game.height(x,z)+.5,z);
 v.dist=d;v.pitch=.8;v.yaw=Math.atan2(-dx,-dz);
 e.canvas.focus();e.pushHud();
}
const told=new WeakMap<object,true>();
const opened=new WeakMap<object,number>();
/** A few times a second: the other side comes on by itself after a breath (or at his first move), and the end is said in the game's own banner. */
export function watchField(e:Engine,waits=false){
 const g=e.game,r=g.fieldOnly?rosterOf(g):undefined;if(!r)return;
 if(!opened.has(r))opened.set(r,g.state.time);
 if(r.startedAt===null&&(stirred(g)||!waits&&g.state.time-opened.get(r)!>4))setEnemy(g,settings);
 const end=resultOf(g);g.fieldMusic=end?'peace':r.startedAt===null?'pillage':'raid';if(!end||told.has(r))return;told.set(r,true);if(end.won&&settings.place==='attack')standEasy(g);
 g.banner(`${end.story} Yours: ${end.mine.fell} fell, ${end.mine.ran} fled. Theirs: ${end.theirs.fell} fell, ${end.theirs.ran} fled.${end.why?` What told most: ${end.why.toLowerCase()}.`:''}`,25);e.pushHud();
}
/** After more people have come in: a later end is told again. */
export const reopen=(e:Engine)=>{told.delete(rosterOf(e.game));};
