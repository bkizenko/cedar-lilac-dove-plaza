/** Wild stands that people look after, and why some peoples end by sowing.
 *  Whoever picks a stand and leaves enough standing, year after year, weeds it, burns the old growth and spreads its seed: it bears more. Whoever strips it loses that.
 *  Sowing is open to anyone at any time. A people that runs itself takes it up only when the wild no longer feeds it, because a field ties hands that a camp would need. */
import type {Game} from '../sim';
import type {CropKind,ResourceNode} from '../types';
import {careOf,foragersOn,past,peopleWay,standYield,yearOf} from './state';
import {yearNeed} from './ways';
import {wildPlantCapacity,wildPlantsEnabled} from '../ecology';
import {calendar,reserveSeconds} from '../settlement';
import {yearSecondsOf,yearScaleOf} from '../calendarPacing';
import {CARCASS_MEAT} from '../hunting';
import {roomForMore} from '../mind/outlook';

export const TENDING={/** a year's care from picking and sparing */care:.25,/** leave at least this share standing */spare:.3,
 /** a stand this well known gives seed that is already half understood */known:.5,/** trial work saved with a well tended stand */ease:.5,/** land a people works from home */reach:100,/** part of what grows that people really get */share:{plants:.5,fish:.3,game:.12},/** room a people wants above bare need */room:1.35,/** what a year must have brought in, against a year's eating */enough:.8,/** what a season's going out must bring, against what was eaten meanwhile, for a people that means to raise children and take in newcomers */thrive:1.6,/** share of a year before anyone can judge that */judge:.2,/** food in hand, in seconds, for one person to be spared for a trial */spare1:40} as const;
/** Called with every handful picked, by anyone. */
export function tendWhilePicking(g:Game,team:number,n:ResourceNode,got:number){
 const f=g.state.foragers;if(!f||!(got>0)||n.kind!=='forage')return;const year=yearOf(g.state),cap=Math.max(1,wildPlantCapacity(g,n)*yearScaleOf(g.state));let s=f.stands[n.id];
 if(!s||s.team!==team&&careOf(g,n)<=0)s=f.stands[n.id]={team,year:year-1,care:0,took:0};
 if(s.year!==year){s.care=Math.max(0,s.care-past(year,s.year));s.year=year;s.took=0;s.care=Math.min(1,s.care+TENDING.care);}
 s.took+=got;
 // stripped bare: the seed for next year went home too
 if(s.bare!==year&&n.amount<cap*.04&&s.took>cap*(1-TENDING.spare)){s.bare=year;s.care=Math.max(0,s.care-TENDING.care*1.5);}
}
/** How well a people knows a wild crop from the stands it keeps, 0..1. */
export function cropCare(g:Game,team:number,kind:CropKind){let best=0;const f=g.state.foragers;if(f)for(const n of g.state.forage)if(n.cropCandidate===kind&&f.stands[n.id]?.team===team)best=Math.max(best,careOf(g,n));return best;}
/** Sowing goes faster for people who already tend that plant in the wild. */
export const trialEase=(g:Game,team:number,kind:CropKind)=>1-TENDING.ease*Math.min(1,cropCare(g,team,kind)/TENDING.known);
/** Food the land round home gives a people in a year without being used up. */
export function wildSupply(g:Game,team:number){
 const h=g.campOf(team),R=TENDING.reach**2,near=(p:{x:number;z:number})=>(p.x-h.x)**2+(p.z-h.z)**2<R,S=TENDING.share,scale=yearScaleOf(g.state);let plants=0,fish=0,game=0;
 for(const n of g.state.forage)if(near(n))plants+=wildPlantCapacity(g,n)*scale*(1-.7*(n.pressure||0))*standYield(g,n);
 for(const n of g.state.fish)if(near(n))fish+=(n.maxAmt||8)*(1-.8*(n.pressure||0));
 for(const c of g.state.wildlife)if(c.hp>0&&c.species!=='bird'&&c.species!=='wolf'&&near(c))game+=CARCASS_MEAT[c.species];
 return plants*S.plants+Math.min(fish*S.fish*yearSecondsOf(g.state)/600,plants+game+260*yearSecondsOf(g.state)/600)+game*S.game;
}
/** Why a people that decides for itself should sow now, or null to go on living from the wild. */
export function reasonToSow(g:Game,team:number):string|null{
 if(!foragersOn(g)||!wildPlantsEnabled(g))return 'The land calls for it';const t=g.tribe(team);
 if(t.age>0||t.cultivated?.length||g.state.buildings.some(b=>b.team===team&&b.type==='farm'&&b.hp>0))return 'We already farm';
 if(yearNeed(g,team)*TENDING.room>wildSupply(g,team))return 'The wild no longer feeds everyone';
 if(!roomForMore(g,team))return 'Hunger can be seen coming'; // the people's own look ahead (mind/ahead.ts)
 const p=peopleWay(g,team);if(calendar(g).phase===0&&yearOf(g.state)>0&&p?.last&&reserveSeconds(g,team)<yearSecondsOf(g.state)*.2)return 'The winter was hungry';
 // a year of going out for it did not bring enough to raise more children on
 const y=p?.last;if(calendar(g).phase===0&&y&&yearNeed(g,team)*TENDING.enough>y.plants+y.fish+y.game)return 'The wild brings in too little';
 // Judged by what really came home, not by what the land could give: a small band had plenty around it and still brought in less than it ate (32 worlds, 24 December).
 const share=(g.state.time/yearSecondsOf(g.state))%1,home=p?p.now.plants+p.now.fish+p.now.game:0;if(home>0/* no record yet: nothing to judge by */&&share>=TENDING.judge&&yearNeed(g,team)*share*TENDING.thrive>home)return 'The wild brings in too little';
 return null;
}
/** One person for under a minute is little to pay against hunger to come; without that need the store must be comfortable first. */
export const trialReserve=(g:Game,team:number)=>foragersOn(g)&&!g.tribe(team).cultivated?.length?TENDING.spare1:120;
