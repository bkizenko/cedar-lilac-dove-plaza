/** What each lesson says at this very moment, and the one thing it points at. No sentence longer than one breath. */
import type {LessonId} from '../../game/tutorialSteps';
/** A place on the page, or in the world. */
export type Target={css:string}|{world:'person'|'other'|'ground'|'site'|'foe'};
export type Facts={
 picked:number;/** somebody who is picked already has the last job */pickedBusy?:boolean;
 screen?:boolean;tray?:boolean;placing?:string|null;/** goods for the thing to build are there */enough?:boolean;/** it stands half done */site?:boolean;
 stored?:number;
 marching?:boolean;
};
export type Say={say:string;at?:Target;/** big buttons on the card itself */pad?:'move'|'zoom';bar?:number;/** a button that ends it: nothing can be done wrong */go?:string};
const css=(s:string):Target=>({css:s}),dock=(n:string)=>css(`.hw-dock-btn[aria-label="${n}"]`),tile=(n:string)=>css(`.hw-tile[aria-label="${n}"]`),job=(n:string)=>css(`.hw-job[aria-label="${n}"]`);
export const BUILD_NAMES={roof:'Hut',fire:'Cooking hearth',store:'Storehouse'} as const;
const PICK:Say={say:'Click one of your people.',at:{world:'person'}};
function build(id:keyof typeof BUILD_NAMES,why:string,f:Facts):Say{
 if(f.placing&&f.site)return{say:'One is enough. Press the cross.',at:css('.hw-place button[aria-label="Cancel placing"]')};
 if(f.placing)return{say:'Now click the ground, here.',at:{world:'ground'}};
 if(f.site)return{say:'They are building. Watch them.',at:{world:'site'}};
 if(f.tray)return f.enough===false?{say:'Not enough wood yet. They are bringing it. Wait a little.'}:{say:`Press ${BUILD_NAMES[id]}.`,at:tile(BUILD_NAMES[id])};
 return{say:why+' Press Build.',at:dock('Build')};
}
export function villageGuide(id:LessonId,f:Facts):Say{
 if(f.screen)return{say:'Close this first.',at:css('.hw-screen .hw-close')};
 switch(id){
  case 'look':return{say:'This is your land. Press an arrow and walk over it.',pad:'move'};
  case 'closer':return{say:'Come closer. Press +.',pad:'zoom'};
  case 'home':return{say:'Lost? Press the little house.',at:css('.hw-mapdock-strip [aria-label="Home"]')};
  case 'pick':return PICK;
  case 'food':return f.picked?{say:'Press Food. They go and find some.',at:job('Food')}:PICK;
  case 'wood':return !f.picked||f.pickedBusy?{say:'Good. Now click somebody else.',at:{world:'other'}}:{say:'Press Logs. You build with wood.',at:job('Logs')};
  case 'roof':return build('roof','Everybody needs a roof.',f);
  case 'fire':return build('fire','A fire cooks and keeps them warm.',f);
  case 'store':return build('store','Food rots in the rain.',f);
  case 'alone':return{say:'They can find work by themselves. Press here.',at:css('.hw-rail [aria-label^="Auto work"]')};
  case 'faster':return{say:'Nothing to do? Let time run. Press 4×.',at:css('[aria-label="Four times speed"]')};
  case 'winter':return{say:'In winter nothing grows. Fill the store.',bar:Math.max(0,Math.min(1,f.stored??0)),at:css('.hw-res:not(.hw-res-pop) [data-resource=food]'),go:'I see'};
  case 'horn':return{say:'Raiders come to steal. Then press this horn. Try it.',at:css('.hw-rail [aria-label="Defense horn"]')};
  case 'end':return{say:'That is all you need. Now it is your village.',go:'Play'};
 }
}
export type FieldLesson='look'|'pick'|'send'|'shape'|'attack'|'end';
export const FIELD_LESSONS:readonly FieldLesson[]=['look','pick','send','shape','attack','end'];
export function fieldGuide(id:FieldLesson,f:Facts):Say{
 switch(id){
  case 'look':return{say:'Press an arrow and look over the field.',pad:'move'};
  case 'pick':return{say:'Pick your soldiers. Press the swords, or draw a box round them.',at:css('.sb button[aria-label^="All soldiers"]')};
  case 'send':return f.picked?{say:'Click the ground. They march there.',at:{world:'ground'}}:{say:'Press the swords first.',at:css('.sb button[aria-label^="All soldiers"]')};
  case 'shape':return f.picked?{say:'Press a shape. A line is always good.',at:css('.hw-forms')}:{say:'Press the swords first.',at:css('.sb button[aria-label^="All soldiers"]')};
  case 'attack':return f.picked?{say:'There is the enemy. Press Attack.',at:css('.hw-order.is-attack')}:{say:'Press the swords first.',at:css('.sb button[aria-label^="All soldiers"]')};
  case 'end':return{say:'Now they fight back. Good luck.',go:'Fight'};
 }
}
export function fieldDone(id:FieldLesson,f:Facts&{moved:number;pressed?:string;fighting?:boolean}):boolean{
 return id==='look'?f.moved>=9:id==='pick'?f.picked>0:id==='send'?!!f.marching:id==='shape'?/line|wedge|shield|order/i.test(f.pressed??''):id==='attack'?!!f.fighting:false;
}
