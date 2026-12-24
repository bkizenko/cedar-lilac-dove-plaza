/** Silver that leans on quicksilver, and quicksilver that ruins whoever makes it (docs/eras/renaissance.md).
 *  Pay well and few are bitter; force turns and the coin is saved but the people are not. Too much coin at home, and everything costs more. */
import type {Game} from '../../sim';
import {registerProductionPracticeHook,registerTickHook} from '../../extensions';
import {deposit,drawGround} from '../../ladder/ground';
import {planFoodWithdrawal,commitFoodWithdrawal} from '../../tradeFood';
import {yearSecondsOf} from '../../calendarPacing';
import {registerPeace} from '../hooks';
import {setTerm,termOn} from '../state';
import {lifeEvent} from '../../communities';
import {markFatal} from '../../losses';
export const SILVER={/** strength lost for good with each load roasted */ruin:.12,weak:.45,sick:90,forcedCalm:7,/** coins a head that a people can use */ease:5,/** and this many more doubles prices */glut:10,dearCalm:4} as const;
registerProductionPracticeHook('modern:quicksilver',(g,ev)=>{
 if(ev.recipe!=='roastPaid'&&ev.recipe!=='roastForced')return;const u=g.state.units.find(u=>u.id===ev.makerId);
 if(u){const full=u.maxHp;u.maxHp=Math.max(12,u.maxHp*(1-SILVER.ruin));u.hp=Math.min(u.maxHp,u.hp-full*.1);u.sickUntil=g.state.time+SILVER.sick;
  if(u.hp<=0){u.hp=0;markFatal(u,'illness');lifeEvent(g,ev.team,`${u.name??'A worker'} died of the quicksilver works`,u.x,u.z);}}
 if(ev.recipe==='roastForced')setTerm(g.state,'forced:'+ev.team,yearSecondsOf(g.state)/2);
});
/** A people that runs its own silver yard digs its own lode, by food-fed labour, and what is dug is gone from the ground. */
export function digSilver(g:Game){
 for(const t of g.state.tribes){if(t.id===0||t.id===3||!t.alive)continue;const i=t.items??={};if((i.silverLeadOre??0)>=12||t.food<320||!deposit(g,t.id,'silverLead')||!g.state.buildings.some(b=>b.team===t.id&&b.type==='silverYard'&&b.hp>0&&g.finished(b)))continue;
  const lots=planFoodWithdrawal(g,t.id,8);if(!lots||!commitFoodWithdrawal(g,t.id,lots))continue;i.silverLeadOre=(i.silverLeadOre??0)+12;drawGround(g,t.id,'silverLead',12);}
}
const at=new WeakMap<Game,number>();
registerTickHook('modern:silver',g=>{const w=Math.floor(g.state.time/300);if(at.get(g)===w)return;at.set(g,w);digSilver(g);});
/** 0 where coin is scarce, 1 where there is so much that prices have doubled. */
export function dearness(g:Game,team:number):number{const c=g.tribe(team)?.items?.coins??0;if(c<40)return 0;return Math.max(0,Math.min(1,(c/Math.max(1,g.popNow(team))-SILVER.ease)/SILVER.glut));}
registerPeace('modern:forced',(g,team)=>termOn(g.state,'forced:'+team)?{calm:-SILVER.forcedCalm,why:'People are forced into the quicksilver works'}:null);
registerPeace('modern:dear',(g,team)=>{const d=dearness(g,team);return d>.2?{calm:-SILVER.dearCalm*d,why:'Coin is so common that everything costs more'}:null;});
