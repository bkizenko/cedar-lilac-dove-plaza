/** PAID TO STAY AWAY. A people that has been robbed in the open, and is no stronger than those who did it, sends them food every season to be left alone. Rob them after they have paid and the bargain is off.
 *  So a village can live by raiding without robbing the same store every night. The player is never made to pay by this: peoples who want something of him ask for it (rivalInvasion.ts). The same for all others. */
import type {Game} from '../../sim';
import {societyPower} from '../../rivalConquest';
import {commitFoodWithdrawal,planFoodWithdrawal,receiveFoodLots,TRADE_FOOD_RULES} from '../../tradeFood';
import {reserveSeconds} from '../../settlement';
import {nudgeSocietyRelation} from '../../societyRelations';
import {registerRaidCarried} from '../../raidReports';
import {ensureWays,waysOf} from '../shared/state';
import {registerEraPart,tell} from '../shared/core';
export const FEARED={/** share of what lies in their store, each season */share:.4,/** cartloads at most */carts:3,/** who pays goes on paying for so many years, until he feels strong or is robbed again */habit:1,/** they keep this many seconds of food */keep:90,least:15,/** payments a year */times:4,/** years a robbery is remembered so well */years:1.5,/** years without pay after a broken bargain */broken:1,/** how strong the robbers must be beside those who pay */strength:.7} as const;
const F=FEARED;
/** Goods carried off in the open: they know whose people did it. */
registerRaidCarried((g,by,from)=>{
 if(by===3||from===3||from===0||by===from||g.fieldOnly)return;const l=ensureWays(g,by).feared??={},r=l[from]??={left:0,due:.5,off:0};
 if(r.paid!==undefined&&r.paid<1/F.times*1.5&&!r.off){r.off=F.broken;if(by===0)tell(g,0,`${g.tribe(from).name} paid to be left alone, and were robbed. They will not pay again soon.`);}
 r.left=F.years;
});
registerEraPart({id:'feared',
 review(g,team,years){
  const l=waysOf(g,team)?.feared;if(!l)return;
  for(const [k,r] of Object.entries(l)){const from=Number(k),t=g.tribe(from);if(!t?.alive){delete l[k];continue;}
   r.left-=years;r.off=Math.max(0,r.off-years);if(r.paid!==undefined)r.paid+=years;if(r.left<=0&&!r.off){delete l[k];continue;}
   if(r.off||r.left<=0)continue;r.due+=years*F.times;if(r.due<1)continue;
   if(societyPower(g,team,true)<societyPower(g,from,true)*F.strength){r.due=.75;continue;} // not afraid today; both are judged as they would stand if called to arms
   r.due=0;const spare=t.food*Math.max(0,1-F.keep/Math.max(F.keep,reserveSeconds(g,from))),all=Math.floor(Math.min(t.food*F.share,spare,TRADE_FOOD_RULES.maximumUnits*F.carts));if(all<F.least)continue;let n=0;
   while(n<all){const k=Math.min(all-n,TRADE_FOOD_RULES.maximumUnits),lots=planFoodWithdrawal(g,from,k);if(!lots||!commitFoodWithdrawal(g,from,lots))break;receiveFoodLots(g,team,lots);n+=k;}
   if(!n)continue;const first=r.paid===undefined;r.paid=0;r.left=Math.max(r.left,F.habit);nudgeSocietyRelation(g,from,team,{grievance:.02});
   const text=`${t.name} send ${n} food to be left alone`;tell(g,team,text);if(team===0)g.banner(first?`${text}. Rob them again and they stop`:text,first?8:4);
  }
 }});
