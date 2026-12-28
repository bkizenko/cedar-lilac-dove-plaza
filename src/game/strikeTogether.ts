/** Nobody walks into a town one by one. A party sent against it stops just out of sight of its houses until those behind have come up, and goes in together. The same for every people. */
import type {Game} from './sim';
import type {Unit} from './types';
import {underOrder} from './standingOrder';
import {payOff} from './payOff';
export const TOGETHER={/** metres from what they came for */from:62,to:100,/** nobody waits for one who is further behind than this, or longer than this */behind:12,far:170,seconds:35,/** an enemy with a weapon this near ends the waiting */danger:32,least:3} as const;
const R=TOGETHER,since=new WeakMap<Unit,{key:string;at:number;done?:true}>();
const party=(u:Unit)=>u.hp>0&&!u.prisoner&&u.pillage>=0&&u.order==='attackmove'&&!!u.attackDestination;
export function strikeTogether(g:Game,u:Unit):boolean{
 if(u.team===3||!party(u)||u.carry>0||g.fieldOnly||!(u.returnAfterCombat||u.societyMissionId||underOrder(u)))return false;
 const a=u.attackDestination!,d=Math.hypot(u.x-a.x,u.z-a.z);if(d<R.from||d>R.to)return false;
 const key=`${u.pillage}:${Math.round(a.x/40)}:${Math.round(a.z/40)}`;let w=since.get(u);if(!w||w.key!==key)since.set(u,w={key,at:g.state.time});if(w.done)return false;
 const go=()=>{w!.done=true;return payOff(g,u);};if(g.state.time-w.at>R.seconds)return go();
 let mates=0,late=false;for(const v of g.state.units){if(v===u)continue;
  if(v.team===u.team){if(v.pillage!==u.pillage||!party(v))continue;const b=v.attackDestination!;if(Math.hypot(b.x-a.x,b.z-a.z)>45)continue;mates++;const e=Math.hypot(v.x-a.x,v.z-a.z);if(e>Math.max(d,R.to-8)+R.behind&&Math.hypot(v.x-u.x,v.z-u.z)<R.far)late=true;}
  else if(v.hp>0&&!v.prisoner&&(v.militia||v.type!=='worker')&&v.type!=='leader'&&g.isFoe(u.team,v.team)&&Math.hypot(v.x-u.x,v.z-u.z)<R.danger)return go();}
 if(!late||mates<R.least)return go();
 u.target=null;u.stuckT=0;u.workReason='Waiting for the others';return true;
}
