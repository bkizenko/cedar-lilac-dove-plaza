import type {Engine} from './engine';
import {battleColours} from '../scene/peopleAdapter';
import {buildField,deployArmies,enemyTeam,plainField,resultOf,rosterOf,setEnemy,STANDS,stirred,type FieldSettings} from './battleField';

/** What the field was opened with, for the setup button and Start again. */
let settings:FieldSettings=plainField();
export const fieldSettings=()=>settings;
/** Open this field in the running game: the same engine, view and controls as a village, another world. */
export function openField(e:Engine,set:FieldSettings=settings){
 settings=set;const at=STANDS[set.place];
 if(e.firstPerson.active)e.toggleFirstPerson();
 const g=e.game;
 // Open ground takes no harm, so there only the people are set out again. Walls are built anew.
 if(g.fieldOnly&&!g.state.buildings.length&&g.fieldPlace===set.place+set.age){deployArmies(g,set);g.state.paused=false;e.view.rebuild(g);}
 else{const field=buildField(set);field.fieldPlace=set.place+set.age;battleColours.set(field,{0:'#2f6fb8',[enemyTeam(set.place)]:'#b03a26'});e.mapZoom=3.2;e.beginSandbox(field);}
 const far=Math.hypot(at.theirs.x-at.mine.x,at.theirs.z-at.mine.z),fx=(at.theirs.x-at.mine.x)/far,fz=(at.theirs.z-at.mine.z)/far,look={x:at.mine.x+fx*5+fz*6,z:at.mine.z+fz*5-fx*6},v=e.view;v.look.set(look.x,e.game.height(look.x,look.z)+.5,look.z); // his own people stand in the open middle, right of the card, the way to the enemy above them
 v.dist=at.dist+14;v.pitch=.86;v.yaw=Math.atan2(-(at.theirs.x-at.mine.x),-(at.theirs.z-at.mine.z));
 e.canvas.focus();e.pushHud();
}
const told=new WeakMap<object,true>();
/** A few times a second: his first move wakes the other side, and the end is said in the game's own banner. */
export function watchField(e:Engine){
 const g=e.game,r=g.fieldOnly?rosterOf(g):undefined;if(!r)return;
 if(r.startedAt===null&&stirred(g))setEnemy(g,settings);
 const end=resultOf(g);if(!end||told.has(r))return;told.set(r,true);
 g.banner(`${end.won===null?'Nobody is left on the field.':end.won?'The field is yours.':'The field is lost.'} Yours: ${end.mine.fell} fell, ${end.mine.ran} fled. Theirs: ${end.theirs.fell} fell, ${end.theirs.ran} fled.${end.why?` What told most: ${end.why.toLowerCase()}.`:''}`,25*Math.max(1,g.state.speed||1));e.pushHud();
}
/** After more people have come in: a later end is told again. */
export const reopen=(e:Engine)=>{told.delete(rosterOf(e.game));};
