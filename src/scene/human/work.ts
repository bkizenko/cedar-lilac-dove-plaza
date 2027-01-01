/** WHICH MOTION A TASK HAS (people v3): the clip the game chose, and what is known of the work, give a motion, its tools and things. Pure; invents no work. */
import {MOTIONS,sample,type PropAt} from './motions';
import {P,newPose,type Pose} from './skeleton';
import type {ClipId,Activity} from '../animationClips';
import type {UnitLike} from '../characterAnim';

export type WorkChoice={/** holds the pose, does no work */still?:boolean;/** null: walking or standing */motion:string|null;right?:string|null;left?:string|null;props?:readonly PropAt[];fight?:boolean;/** carried weapon while walking or standing */hold?:'spear'|'blade'|'bow'|'gun'|null;pull?:boolean;going?:boolean;/** the fist sits this much nearer the butt */slide?:number};
/** On horseback: whatever the arms do, the seat and legs are the rider's. */
const _ride=newPose();
/** What a horseman has in hand: the lance of the heavy, the light spear of the fast; long guns and bows as on foot. */
export function mounted(c:WorkChoice,u:UnitLike,fast:boolean):WorkChoice{
 if(u.type==='cavalry'&&(u.horse as string)==='bow'&&!u.firearm)return /shoot/i.test(u.workReason??'')?M('shoot',{fight:true,left:null}):c.fight?{...c,motion:'rideSlash',right:'blade',props:undefined}:{...c,right:null,left:'bow',hold:null};
 if(c.right!=='spear'&&c.right!==null||u.firearm||c.motion==='shoot')return c.motion==='slash'||c.motion==='slashShield'?{...c,motion:'rideSlash',props:undefined}:c;if(u.type!=='cavalry')return c;
 const lance=u.horse==='lancer',right=lance?'lance':u.horse==='light'?'javelin':'spear';
 if(lance&&(fast||c.fight))return {...c,motion:'rideCouch',right,props:undefined,slide:.3};
 return c.fight?{...c,motion:'rideThrust',right,props:undefined,slide:0}:{...c,right,slide:right==='javelin'?.2:.42};
}
/** `grip`: a shaft carried upright beside the leg; `shield`: on the left arm, outside the knee; without one that hand has the reins. */
export function rideOver(o:Pose,phase:number,grip=false,shield=false){
 sample(_ride,'ride',phase);const dy=_ride[P.pelvis+1]-o[P.pelvis+1],dx=-o[P.pelvis],dz=-o[P.pelvis+2];for(const h of [P.handL,P.handR]){o[h]+=dx;o[h+1]+=dy;o[h+2]+=dz;}
 const yaw=o[P.pelvisRot+1];for(let i=0;i<6;i++)o[i]=_ride[i];o[P.spine+1]+=yaw*.6;for(let i=P.footL;i<=P.kneeR;i++)o[i]=_ride[i];
 const b=o[P.pelvis+1];if(grip){const h=P.handR;o[h]=-.4;o[h+1]=b+.2;o[h+2]=.14;o[h+3]=.25;o[P.axisR]=-.05;o[P.axisR+1]=1;o[P.axisR+2]=.1;o[P.axisR+3]=1;}
 const l=P.handL;if(shield){o[l]=.4;o[l+1]=b+.36;o[l+2]=.12;o[l+3]=.3;o[P.axisL]=0;o[P.axisL+1]=1;o[P.axisL+2]=.05;o[P.axisL+3]=1;o[P.faceL]=1;o[P.faceL+1]=0;o[P.faceL+2]=.42;}else{o[l]=.05;o[l+1]=b+.2;o[l+2]=.34;o[l+3]=.12;}
 return o;
}
export type WorkInput={u:UnitLike;act:Activity;age:number;shield:boolean;swing?:string|null;r:number;child:boolean;woman:boolean;time:number;moving:boolean};
const M=(id:string,o:Partial<WorkChoice>={}):WorkChoice=>({motion:id,right:MOTIONS[id].toolR,left:MOTIONS[id].toolL,props:MOTIONS[id].props,...o});
const SPEARS=new Set(['spearman','hoplite','pikeman','cavalry']),BOWS=new Set(['archer','ranger']);
/** What a person has in the hands when not at work: their real weapon by type. */
/** The gun in the hands, and how it is fired. */
const GUN_LOOK:Record<string,{prop:string;motion:string}>={handCannon:{prop:'handgonne',motion:'fireLong'},matchlock:{prop:'musket',motion:'fireLong'},flintlock:{prop:'bayonetMusket',motion:'fireLong'},rifledMusket:{prop:'bayonetMusket',motion:'fireLong'},repeater:{prop:'rifle',motion:'fireQuick'},machineGun:{prop:'heavyGun',motion:'fireLow'},boltRifle:{prop:'rifle',motion:'fireQuick'},sniperRifle:{prop:'scopedRifle',motion:'fireQuick'},submachineGun:{prop:'shortGun',motion:'fireQuick'},shotgun:{prop:'shortGun',motion:'fireQuick'},assaultRifle:{prop:'assaultGun',motion:'fireQuick'},marksmanRifle:{prop:'scopedRifle',motion:'fireQuick'},rocketLauncher:{prop:'rocketTube',motion:'fireLong'},beamRifle:{prop:'beamGun',motion:'fireQuick'}};
const gunLook=(u:UnitLike)=>GUN_LOOK[u.firearm??'']??(u.type==='rifleman'?GUN_LOOK.boltRifle:u.type==='arquebusier'?GUN_LOOK.matchlock:undefined);
const sword=(u:UnitLike)=>u.firearm==='matchlock';
function standing(i:WorkInput):WorkChoice{const t=i.u.type,gun=gunLook(i.u);if(gun)return i.u.bowAside&&sword(i.u)?{motion:null,right:'blade',hold:'blade'}:{motion:null,right:gun.prop,hold:'gun'};if(i.u.bowAside)return {motion:null,right:'knife',hold:'blade'};if(t==='leader')return {motion:null,right:'standard',hold:'spear'};if(SPEARS.has(t))return {motion:null,right:'spear',hold:'spear'};if(t==='swordsman')return {motion:null,right:i.age>=10?'sunBlade':'blade',hold:'blade'};if(t==='warden')return {motion:null,right:'axe',hold:'blade'};if(BOWS.has(t))return {motion:null,left:'bow',hold:'bow'};return {motion:null};}
export function workFor(clip:ClipId,i:WorkInput):WorkChoice{
 if(i.u.workReason==='Setting the roof alight'&&i.u.order!=='move')return M('kindle',{right:'torchStick',left:null});
 const rec=i.act.recipe??'',f=i.act.fieldAction,stand=standing(i);
 switch(clip){
  case 'idle':return stand;
  case 'walk':case 'run':case 'carry':return stand;
  case 'haul':return {...stand,right:null,left:null,hold:null,pull:true};
  case 'row':return M('row');
  case 'chop':return M('chop');case 'quarry':return M('quarry');
  case 'till':return i.r<.3&&i.act.fieldAction==='till'?M('dig'):M('till');
  case 'plant':return f==='plant'&&!i.u.plantingWork?M('sow'):f==='plant'?M(i.r<.75?'sow':'plant'):M('plant');
  case 'harvest':return f==='harvest'?M('reap'):M('pick');
  case 'thresh':return M('thresh');case 'winnow':return M('winnow');
  case 'grind':return /gunpowder/i.test(rec)?M('pound'):/mill/i.test(rec)?M('buildLift',{props:undefined}):M(i.age>=2?'grindRotary':'grind');
  case 'bake':return M('bake');case 'tend':return i.act.warming?M('warm'):M('tend');case 'stir':return M('stir');case 'hang':return M('hang');
  case 'scrape':return /wash/i.test(rec)?M('wash'):/extractTannin/.test(rec)?M('pound'):M('scrape');
  case 'spin':return M('spin');case 'knead':return M('knead');
  case 'weave':return /^sew/.test(rec)?M('sew'):/basket/i.test(rec)?M('basketry'):M('weave');
  case 'fish':return M('fish');
  // some drive pegs, some kneel to the footings, some lift and lay
  case 'build':return rec?M('smith'):M(i.r<.42?'build':i.r<.68?'buildLow':'buildLift');
  case 'craft':return /knap|flint|stone|antler|bone/i.test(rec)?M('knap'):/forge|cast|shoe|carbur|strike|coin|copper|bronze|iron|steel|nail/i.test(rec)?M('smith'):/mix|dye|ink|pulp|grind|crush/i.test(rec)?M('pound'):/sew|hide|leather|cloth/i.test(rec)?M('sew'):M(i.r<.5?'build':'knap');
  case 'thrust':return M(i.shield?'thrustShield':'thrust',{fight:true,right:i.swing??'spear'});
  case 'shoot':{const gun=gunLook(i.u);
   if(i.u.bowAside&&(i.u.bowAside as {gun?:string}).gun)return M('firePistol',{fight:true,right:'pistol',left:null});
   // the enemy is upon them: bayonet, butt, sword or knife
   if(i.u.bowAside)return !gun?M('slash',{fight:true,right:'knife'}):sword(i.u)?M('slash',{fight:true,right:'blade'}):gun.prop==='bayonetMusket'||i.u.firearm==='boltRifle'?M('thrust',{fight:true,right:gun.prop}):M('club',{fight:true,right:gun.prop});
   return gun?M(gun.motion,{fight:true,right:gun.prop}):M('shoot',{fight:true,left:null});}
  case 'slash':return M(i.shield?'slashShield':'slash',{fight:true,right:i.swing??(i.u.type==='warden'?'axe':i.u.type==='swordsman'&&i.age>=10?'sunBlade':'blade')});
  case 'fight':return i.swing?M('club',{fight:true,right:i.swing}):i.u.type==='warden'||i.u.type==='leader'?M('club',{fight:true,right:'axe'}):M('punch',{fight:true});
  default:return stand;
 }
}
/** The same work on a knee or flat on the ground (arms/cover.ts), and a bow sent high. */
export function lowered(c:WorkChoice,u:UnitLike):WorkChoice{
 if(c.fight&&c.motion==='shoot'&&u.lofting)return {...c,motion:'shootHigh'};
 if(!u.posture)return c;const gun=!!gunLook(u)&&!u.bowAside;
 if(c.fight)return gun?{...c,motion:u.posture==='prone'?'fireProne':c.motion==='fireLong'?'fireLongKneel':'fireQuickKneel'}:c.motion==='shoot'?{...c,motion:'shootKneel'}:c;
 if(c.motion)return c;return {...c,motion:gun?u.posture==='prone'?'fireProne':'fireQuickKneel':'crouchLow',still:true};
}
