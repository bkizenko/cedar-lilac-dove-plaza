import {isStoneCamp} from '../game/stoneStages';
/** "Next three things" for the first hour of a village: shelter, a food store, first neighbour contact. Pure; reads
 * finished buildings, game time, difficulty and whether a neighbour's settlement is known. No scripted resources. */
type B={type:string;team:number;hp:number};
export const FIRST_HOUR_SECONDS=3600;
const EXPERT=new Set(['hard','survival','apocalypse']);
/** Live village facts for the first-ten-minutes steps: someone has gathered, and a child has been born here. */
export type FirstSteps={gathered:boolean;child:boolean};
/** At most this many steps show at once, so the strip stays small on a phone. */
export const FIRST_GOALS_SHOWN=3;
// Keep the destination with its check. Wording and the order of visible goals can change independently.
export type FirstBuild='hut'|'hearth'|'warehouse';
export type FirstGoal={action:'work'|'auto'|'raid'|'explore'|'family'|'camp'|FirstBuild;label:string;classic:string};
export function firstHourGuide(s:{time:number;difficulty?:string;buildings:readonly B[];stoneCampVersion?:1;tribes:readonly {id:number;age?:number;stoneStage?:number}[];foragers?:{peoples:Record<string,{home?:1;camped?:1}>};tutorial?:{active?:boolean};raiderLife?:{loot:number};/** a town that stood at the start of a later age */age?:number;autoWorkEnabled?:boolean},finished:(b:B)=>boolean,met:(team:number)=>boolean,steps?:FirstSteps):FirstGoal[]{
 if(s.time>FIRST_HOUR_SECONDS||EXPERT.has(s.difficulty??'normal')||s.tutorial?.active)return [];
 const has=(types:string[])=>s.buildings.some(b=>b.team===0&&b.hp>0&&types.includes(b.type)&&finished(b));
 const out:FirstGoal[]=[];
 if(s.raiderLife){ // those who live by raiding look for a town, not for a place to build
  if(!s.tribes.some(t=>t.id!==0&&t.id!==3&&met(t.id)))return [{action:'explore',label:'Send a scout · X',classic:'Find a town — send a scout'}];
  return s.raiderLife.loot>0?[]:[{action:'raid',label:'Raid a town',classic:'Raid a town and carry its goods home'}];
 }
 if(steps&&!steps.gathered&&!s.buildings.some(b=>b.team===0&&b.hp>0&&b.type!=='townhall'&&finished(b)))out.push({action:'work',label:'Gather food and wood',classic:'Collect food and wood — select people, right-click a bush or tree'});
 // A grown town at the start of a later age: everybody waits for a word.
 if(steps&&!steps.gathered&&(s.age??0)>=1&&!s.autoWorkEnabled&&has(['townhall'])&&has(['house'])){out.push({action:'work',label:'Send people for food and wood',classic:'Send people for food and wood'},{action:'auto',label:'Or: Auto work, they find work',classic:'Turn on Auto work: people find their own work'});}
 if(isStoneCamp(s)){
  // The fire first: raw food feeds nobody until it is cooked, and a camp starves beside a full heap.
  if(!has(['hearth']))out.push({action:'hearth',label:'Build a hearth',classic:'Build a cooking hearth for warmth and meals'});
  if(!has(['hut']))out.push({action:'hut',label:'Build a shelter',classic:'Build a shelter — choose Hut in Build'});
 }else{
  if(!has(['hut','house']))out.push({action:'hut',label:'Build a shelter',classic:'Build a first shelter — Build › Village'});
  if(!has(['warehouse']))out.push({action:'warehouse',label:'Build a storehouse',classic:'Build a storehouse so food keeps — Build › Village'});
 }
 const mine=s.foragers?.peoples[0];if(mine?.home&&!mine.camped)out.push({action:'camp',label:'Camp by far food',classic:'Send a camp to far food — Village › Camp'});
 if(!s.tribes.some(t=>t.id!==0&&met(t.id)))out.push({action:'explore',label:'Send a scout · X',classic:'Find a neighbour — explore or send a scout'});
 if(steps&&!steps.child)out.push({action:'family',label:'Make room for a family',classic:'Raise a first child — a sheltered, fed couple at the hearth'});
 return out.slice(0,FIRST_GOALS_SHOWN);
}
export function firstHourGoals(...args:Parameters<typeof firstHourGuide>):string[]{
 return firstHourGuide(...args).map(goal=>goal.classic);
}
/** Real state behind the extra steps; a step done once stays done for that village. */
const seen=new WeakMap<object,FirstSteps>();
export function firstSteps(state:object,units:readonly {team:number;hp:number;carry?:number;order?:string;parents?:readonly number[]}[]):FirstSteps{
 const prev=seen.get(state)??{gathered:false,child:false};
 const now={gathered:prev.gathered||units.some(u=>u.team===0&&u.hp>0&&((u.carry||0)>0||u.order==='gather')),child:prev.child||units.some(u=>u.team===0&&!!u.parents?.length)};
 seen.set(state,now);return now;
}
