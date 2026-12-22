import type {Game} from './sim';
import {foodExperienceReport} from './foodExperience';
import type {GameState} from './types';
/** Three policy knobs: food buffer, base review interval and arrival group spread.
 * Stable remains an explicit refusal of migration in the existing executor. */
export const MIGRATION_RULES={
 stable:{foodReserveSeconds:360,baseIntervalSeconds:480,groupSpread:0},
 welcome:{foodReserveSeconds:240,baseIntervalSeconds:240,groupSpread:4},
 open:{foodReserveSeconds:75,baseIntervalSeconds:55,groupSpread:7},
 eager:{foodReserveSeconds:90,baseIntervalSeconds:85,groupSpread:5},
} as const;
export function migrationSettings(policy:GameState['growthPolicy']){return MIGRATION_RULES[policy??'welcome'];}
import {reserveSeconds,foodDemand} from './settlement';
export function foodAttention(g:Game,team=0){const surplus=Math.max(0,g.tribe(team).food-foodDemand(g,team)*240);return surplus/(surplus+Math.max(120,foodDemand(g,team)*900));}

/** Attraction follows lived conditions and neighbours' experience, not an earned currency. */
export function villageAppeal(g:Game,team=0){
 const people=g.state.units.filter(u=>u.team===team&&u.hp>0);
 if(!people.length)return 0;
 const avg=(f:(u:typeof people[number])=>number)=>people.reduce((n,u)=>n+f(u),0)/people.length;
 const meals=Math.min(1,reserveSeconds(g,team)/480);
 const health=avg(u=>u.hp/u.maxHp),rest=1-avg(u=>u.fatigue||0);
 const housing=Math.max(0,Math.min(1,(g.popCap(team)-people.length)/4));
 const neighbours=g.state.tribes.filter(t=>t.id!==team&&t.id!==3&&t.alive);
 const reputation=neighbours.length?neighbours.reduce((n,t)=>n+((t.trust||0)+1)/2,0)/neighbours.length:.5;
 const danger=people.some(u=>g.state.units.some(v=>v.hp>0&&g.isFoe(team,v.team)&&Math.hypot(u.x-v.x,u.z-v.z)<30));
 return Math.max(0,Math.min(1,meals*.2+foodAttention(g,team)*.1+health*.2+rest*.15+housing*.15+reputation*.1+(danger?0:.1)+foodExperienceReport(g.tribe(team),g.state.time).appeal));
}

export function arrivalBlocker(g:Game){
 if(g.state.growthPolicy==='stable')return 'Migration is closed by policy.';
 if(g.popNow(0)>=g.popCap(0))return 'Arrivals need spare housing.';
 const seconds=migrationSettings(g.state.growthPolicy).foodReserveSeconds;
 if(reserveSeconds(g)<seconds)return 'Arrivals waiting for food security ('+Math.ceil(seconds/60)+' min ready food).';
 if(villageAppeal(g)<(g.state.growthPolicy==='eager'||g.state.growthPolicy==='open' ? .34:.44))return 'Low village appeal is discouraging migrants.';
 return 'Welcoming newcomers as safe routes and room become available.';
}
