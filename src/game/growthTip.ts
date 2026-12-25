// PLAY1 (BT10-5): two plain Food/growth prompts for the alert strip, both read-only (no saved state; one WeakMap of samples per game state).
//  - growthLimit: why the village is not growing. Mirrors the player's birth gates in sim.attemptBirth (housing, 480 s ready reserve, the family food floor,
//    the children-to-adults ratio, hearth room) so the tip names the gate that actually fails, in numbers. Shown only after the head count has not risen for a while.
//  - fieldPrompt: "plant another field" when seed is in store, the fields cannot feed the village and food is not rising (manual play; Auto lays its own fields).
import {noun} from './plural';
import type {Game} from './sim';
import {isDependent,reserveSeconds,foodDemand,farmHarvestEstimate,sowingStillPays,calendar} from './settlement';
import {growthFoodNeed,birthReserveOpen} from './pantry';
import {noCouple} from './couples';
import {birthHall} from './settlements/hearthCap';
import {yearSecondsOf} from './calendarPacing';
import {FOOD_PLAN_RULES} from './foodPlan';
import {siteTip} from './siteSuggest';
import {housingFullTip,spareMaterialsTip,coldTip} from './manualTips';

export const GROWTH_TIP_RULES={/** seconds the head count must sit still (with a free bed) before the tip speaks */stallSeconds:240,/** food samples kept this far back to tell rising from falling */trendSeconds:240,sampleEvery:20,fieldSeed:4} as const;
export type GrowthLimitKind='housing'|'reserve'|'food'|'children'|'hearth'|'couple'|'none';
export type GrowthLimit={kind:GrowthLimitKind;text:string};

const articleFor=(n:number)=>/^(8|11|18)(\D|$)/.test(String(n))?'an':'a';
/** The store half of the food gate: the larder cannot hold what a birth needs (or is already full), so say to build room, then a smokehouse to keep what it holds. */
function storeAdvice(g:Game,team:number,need:number){
 const has=(type:string,fin=false)=>g.state.buildings.some(b=>b.team===team&&b.type===type&&b.hp>0&&(!fin||g.finished(b)));
 const food=g.tribe(team)?.food||0,room=g.stockCap(team);
 if(room<need||food>=room*.9)return g.state.buildings.some(b=>b.team===team&&b.type==='warehouse'&&b.hp>0&&!g.finished(b))?'A storehouse is going up: get it built. ':`Build a storehouse (Build menu): the larder only holds ${Math.round(room/10)*10}. `;
 if(has('warehouse',true)&&!has('smokehouse'))return 'A smokehouse (Build menu) keeps meat and fish from rotting. ';
 return '';
}
/** Which birth gate fails right now, in words. Same order as sim.attemptBirth. */
export function growthLimit(g:Game,team=0):GrowthLimit{
 const none:GrowthLimit={kind:'none',text:''},tr=g.tribe(team);if(!tr)return none;
 const pop=g.popNow(team),cap=g.popCap(team);
 if(pop+g.queued(team)>=cap)return {kind:'housing',text:`Housing is the limit: ${pop} of ${cap} ${noun(cap,'bed')} are taken. Build another hut or house.${siteTip(g,'hut','a hut')}`};
 const res=reserveSeconds(g,team);
 let needV:number|undefined;const needOf=()=>needV??=growthFoodNeed(g,team);
 if(!birthReserveOpen(g,team,res,tr.food,needOf))return {kind:'reserve',text:`Births wait for ${articleFor(Math.round(480/60))} ${Math.round(480/60)}-minute food reserve: the ready food lasts about ${Math.round(res/30)*30} s. Add fields or put more hands on food.`};
 const need=needOf();
 if(tr.food<need)return {kind:'food',text:`Births wait for food: families keep about ${Math.round(need/10)*10} in store before another child (the stores hold ${Math.round(tr.food/10)*10}). ${storeAdvice(g,team,need)}Plant another field or fish and forage more; stored food, not beds, is what holds growth.`};
 const fam=g.state.units.filter(u=>u.team===team&&u.hp>0&&!u.prisoner),kids=fam.filter(u=>isDependent(g,u)).length,adults=fam.length-kids;
 if(kids>=Math.ceil(adults/2))return {kind:'children',text:`Growth is waiting for the ${kids===1?'child':kids+' children'} to grow up: no new births while children are half as many as adults (${adults}). It resumes within a few minutes.`};
 {const why=noCouple(g,team);if(why)return {kind:'couple',text:why};}
 if(birthHall(g,team)===null)return {kind:'hearth',text:'Every hearth is crowded: build another hearth so a new household has a home.'};
 return none;
}
type Sample={t:number;food:number};
const samples=new WeakMap<Game['state'],{rows:Sample[];pop:number;since:number}>();
function track(g:Game){
 let s=samples.get(g.state);const now=g.state.time,pop=g.popNow(0);
 if(!s){s={rows:[],pop,since:now};samples.set(g.state,s);}
 if(pop>s.pop||now<s.since)s.since=now;s.pop=pop;
 const last=s.rows[s.rows.length-1];
 if(!last||last.t>now||now-last.t>=GROWTH_TIP_RULES.sampleEvery){if(last&&last.t>now)s.rows.length=0;s.rows.push({t:now,food:g.tribe(0)?.food??0});}
 while(s.rows.length>1&&now-s.rows[0].t>GROWTH_TIP_RULES.trendSeconds*1.5)s.rows.shift();
 return s;
}
/** Food now minus food a trend-window ago (negative: falling); null until the window is observed. */
function foodTrend(g:Game,s:ReturnType<typeof track>){
 const now=g.state.time,old=s.rows.find(r=>now-r.t<=GROWTH_TIP_RULES.trendSeconds*1.2&&now-r.t>=GROWTH_TIP_RULES.trendSeconds*.5);
 return old?(g.tribe(0)?.food??0)-old.food:null;
}
/** Fields standing, and what they should yield against a year's eating (the CROP1 numbers). */
function fieldBalance(g:Game){
 const farms=g.state.buildings.filter(b=>b.team===0&&b.type==='farm'&&b.hp>0&&g.finished(b));
 const year=foodDemand(g,0,0)*yearSecondsOf(g.state),expect=farms.reduce((n,b)=>n+farmHarvestEstimate(g,b,1,1),0);
 return {fields:farms.length,year,expect};
}
/** One-line Food/growth tips for the alert strip. Manual play gets both; Auto work gets the growth line only (it lays its own fields). */
export function growthTips(g:Game):string[]{
 if(g.state.ended||!g.tribe(0)?.alive)return [];
 const s=track(g),out:string[]=[],tr=g.tribe(0)!;
 if(g.state.autoWorkEnabled===false&&tr.cultivated?.length&&(tr.seeds||0)>=GROWTH_TIP_RULES.fieldSeed){
  const b=fieldBalance(g),trend=foodTrend(g,s),pop=g.popNow(0);
  const short=b.fields<1||b.expect<b.year*.85||b.fields<Math.ceil(pop/FOOD_PLAN_RULES.securedPeoplePerField);
  if(short&&(trend===null||trend<=0)){
   const c=calendar(g);
   out.push(`${b.fields===1?'One field':`${b.fields} fields`} cannot keep ${pop} people fed and the stores are ${trend===null?'not growing':'falling'}; ${Math.floor(tr.seeds||0)} seed baskets are in store. ${sowingStillPays(g)?'Plant another field now: Build, Food tab, Plant field (4 seed baskets).':c.phase===3?'Plant another field when spring comes: Build, Food tab, Plant field.':'It is too late to sow this year: plant another field next spring (Build, Food tab).'}`);
  }
 }
 if(g.popNow(0)<g.popCap(0)-1&&g.state.time-s.since>=GROWTH_TIP_RULES.stallSeconds){
  const l=growthLimit(g,0);if(l.kind!=='none'&&l.kind!=='housing')out.push(`Population has not grown in several minutes. ${l.text}`);
 }
 // PLAY2 (BT11b-5): manual play only; Auto lays its own homes and stores, and CLOTH2 owns Auto clothing. The housing line goes first when it applies (the spare-materials line would repeat it).
 if(g.state.autoWorkEnabled===false){
  const h=housingFullTip(g,0);if(h)out.push(h);else{const m=spareMaterialsTip(g,0);if(m)out.push(m);}
  const c=coldTip(g,0);if(c)out.push(c);
 }
 return out;
}
