import type {Game} from '../sim';
import type {Unit} from '../types';
import {unitCombatRole} from '../combatDoctrine';
import {eachNear} from '../strike';
import {isLeaving} from '../battleState';
import {byHand} from '../fighterHands';
import {arrowsOf,drawKnife,takeUpBow} from './quiver';
import {pistolOf,sideArmOf} from './sideArms';
import {drawPistol} from './gunfire';

/** Nobody goes on shooting calmly with an enemy upon them: they slip back behind their own spears while there is time, else drop the bow and draw
 *  whatever hangs at the belt, and take the bow up again when the ground before them is clear. The same for every people. */
export const PRESSED_RULES={/** a hand weapon this near, beyond its own reach, is upon them */upon:1.4,/** this near they look for cover behind their own foot */comes:9,/** the bow comes out again with nobody this near for so long */clear:7,clearSeconds:2.5,
 /** own foot this near may stand between, at least so many; so far behind them is safe */mates:18,least:3,behind:6,/** seconds they walk back before they look again */walk:3.5,/** to change weapons */change:.9,/** a pistol comes out for anybody this near while the long gun is empty or too slow for it */draw:8,empty:.7,/** a hand reaches no farther than this, whatever its owner shoots with */arm:2} as const;
const R=PRESSED_RULES;
type Way={x:number;z:number;until:number};
const back=new WeakMap<Unit,Way>(),lastNear=new WeakMap<Unit,number>();
const shoots=(u:Unit)=>{const r=unitCombatRole(u);return r==='archer'||r==='skirmisher'||r==='gun';};
/** The long gun is empty, or takes too long to bring round. */
const slow=(u:Unit)=>u.cd>R.empty||u.firearm==='sniperRifle'||u.firearm==='rocketLauncher';
/** Has a side arm out because of the enemy, not for want of arrows. */
export const sideArmOut=(g:Game,u:Unit)=>!!u.bowAside&&g.state.time-(lastNear.get(u)??-1e9)<R.clearSeconds&&g.state.time>=(lastNear.get(u)??1e9);
export function pressedAI(g:Game,u:Unit,dt:number):boolean{
 if(!shoots(u)||u.range<8&&!u.bowAside||u.fullWeaponKit||u.prisoner||u.boat||u.rout||u.withdraw||u.drilling||byHand(g,u))return false;
 const now=g.state.time;let foe:Unit|undefined,d=1e9,any:Unit|undefined,ad=1e9;
 eachNear(g,u.x,u.z,R.comes,(o,far)=>{if(o.team===u.team||far>=ad&&far>=d)return;if((o.militia||o.type!=='worker'||o.order==='attack')&&!o.prisoner&&!isLeaving(o)&&g.isFoe(u.team,o.team)){if(far<ad){any=o;ad=far;}if(far<d&&o.range<8&&!o.bowAside){foe=o;d=far;}}});
 if(u.bowAside){
  if(any&&ad<R.clear)lastNear.set(u,now);
  // the pistol serves until the last step, then the butt
  if(u.bowAside.gun&&any&&ad<=Math.min(any.range,R.arm)+u.r+.4)drawKnife(u,sideArmOf(g,u));
  else if(!sideArmOut(g,u)&&arrowsOf(u)>0){takeUpBow(u);u.cd=Math.max(u.cd,R.change);}
  return false;
 }
 // somebody who shoots himself is as good as upon them at arm's length; and with an empty gun nobody stands and loads before a man eight steps off
 if(any&&(any.range>=8||any.bowAside)&&ad<=R.arm+u.r+.6||any&&ad<=R.draw&&slow(u)&&pistolOf(g,u)){lastNear.set(u,now);if(ad<=R.arm+u.r+.4||!drawPistol(g,u)){if(ad<=R.arm+u.r+.6)drawKnife(u,sideArmOf(g,u));}if(u.bowAside){back.delete(u);u.cd=Math.min(Math.max(u.cd,.3),R.change);u.workReason=(u.bowAside as Unit['bowAside'])?.gun?'Pistol out':'Hand to hand';return false;}}
 const was=back.get(u);if(!foe){back.delete(u);return false;}
 if(d<=foe.range+u.r+R.upon){back.delete(u);lastNear.set(u,now);if(d<=foe.range+u.r+.5||!drawPistol(g,u))drawKnife(u,sideArmOf(g,u));if(u.bowAside){u.cd=Math.max(u.cd,R.change);u.workReason='Hand to hand';}return false;}
 let to=was&&was.until>now&&was.until-now<=R.walk?was:undefined;
 if(!to){
  let n=0,x=0,z=0;eachNear(g,u.x,u.z,R.mates,(o)=>{if(o!==u&&o.team===u.team&&o.range<8&&!o.bowAside&&(o.militia||o.type!=='worker')&&!isLeaving(o)&&!o.prisoner){n++;x+=o.x;z+=o.z;}});
  if(n<R.least)return false;x/=n;z/=n;const ax=x-foe.x,az=z-foe.z,l=Math.hypot(ax,az)||1,px=x+ax/l*R.behind,pz=z+az/l*R.behind;
  // Only if the spears really stand between, and the way there does not lead into the enemy.
  if((px-u.x)*(foe.x-u.x)+(pz-u.z)*(foe.z-u.z)>0||Math.hypot(px-u.x,pz-u.z)<2.5||!g.walkable(px,pz)||!g.workBoard.connected(g,u.x,u.z,px,pz))return false;
  to={x:px,z:pz,until:now+R.walk};back.set(u,to);
 }
 if(Math.hypot(to.x-u.x,to.z-u.z)<1.5){back.delete(u);return false;}
 const x=u.tx,z=u.tz,o=u.order;u.tx=to.x;u.tz=to.z;u.order='move';g.steer(u,dt,1.2);u.tx=x;u.tz=z;u.order=o;u.workReason='Back behind the spears';return true;
}
