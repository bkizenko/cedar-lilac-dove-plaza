/** NO BLOOD. When raiders have gathered before a town that sees it cannot win, the town brings out goods and they go home with them. The bold think longer about it than the timid. Same for every people; the player is asked by other means (rivalInvasion.ts). */
import type {Game} from './sim';
import type {Unit} from './types';
import {societyPower} from './rivalConquest';
import {villagePersonality} from './villagePersonality';
import {STORE_LOOT} from './storeLoot';
import {noteRaidCarried} from './raidReports';
import {planFoodWithdrawal,commitFoodWithdrawal,setCarriedFood} from './tradeFood';
import {lifeEvent} from './communities';
export const PAY_OFF={/** the party must be so strong beside the whole town in arms, for a people of middling courage */odds:.8,/** the most of their food they give */share:.45,least:60,party:5,/** those who stand this near share in it */near:70} as const;
const P=PAY_OFF,str=(u:Unit)=>Math.max(.2,u.dmg/10)*Math.min(1,u.hp/Math.max(1,u.maxHp));
const refused=new WeakMap<Game,Map<string,number>>();
/** How a raiding party looks from the wall: 1 and more, and they pay. */
export function raidOdds(g:Game,party:readonly Unit[],foe:number){return party.reduce((s,u)=>s+str(u),0)/Math.max(.1,societyPower(g,foe,true)*P.odds*villagePersonality(g,foe).boldness);}
export function payOff(g:Game,u:Unit):boolean{
 const foe=u.pillage;if(u.townGoal!=='raid'||foe<=0||foe===3||foe===u.team||g.fieldOnly)return false;const t=g.tribe(foe);if(!t?.alive)return false;
 let m=refused.get(g);if(!m)refused.set(g,m=new Map());const key=u.team+':'+foe;if((m.get(key)??-1e9)>g.state.time)return false;
 const party=g.state.units.filter(v=>v.team===u.team&&v.hp>0&&!v.prisoner&&v.pillage===foe&&v.townGoal==='raid'&&Math.hypot(v.x-u.x,v.z-u.z)<P.near);
 const free=party.filter(v=>!(v.carry>0)),n=Math.floor(Math.min(STORE_LOOT.carry,t.food*P.share/Math.max(1,free.length)));
 if(party.length<P.party||!free.length||n*free.length<P.least||n<3||raidOdds(g,party,foe)<1){m.set(key,g.state.time+60);return false;}
 let sum=0;for(const v of free){const lots=planFoodWithdrawal(g,foe,n);if(!lots||!commitFoodWithdrawal(g,foe,lots))break;setCarriedFood(v,lots);noteRaidCarried(g,v,foe,'food',n);sum+=n;}
 if(!sum)return false;
 for(const v of party){v.townGoal=undefined;v.pillage=-1;v.target=null;v.node=null;v.attackDestination=null;v.order='return';v.recalled=v.carry>0?undefined:true;v.returnAfterCombat=true;v.workReason='Paid to go home';g.invalidateRoute(v);}
 const text=`${t.name} pay ${sum} food not to be raided`;lifeEvent(g,u.team,text,u.x,u.z);if(u.team===0)g.banner(text,8);return true;
}
