import {eraPace,guildPace} from './ages/serving';
import {steamPace} from './eras/industrial/hands';
import {workplaceBlueprint} from './workplaceTypes';
import type {Game} from './sim';
import type {Building} from './types';
import {closestHall,hallsOf,SCOPE_RADIUS} from './realm/regions';
import {innateAptitude,levelWord,masteryOf,skillAptitude,skillGenome,SKILL_SPECS,xpCap,type SkillId} from './skills';
import {recipeSkill} from './skillRuntime';
import {isWorkToolRecipe} from './workTools';

import {SETTLEMENT_CRAFTS} from './settlements/schema';
type Craft=typeof SETTLEMENT_CRAFTS[number];
export const LOCAL_CRAFT_BONUS=.08;
const workshops:Record<Craft,readonly string[]>={
 pottery:['potter','kiln'],weaving:['tailor'],smithing:['forge','ironworks'],tanning:['butcher','tanner','tailor'],
 toolmaking:['workshop'],cooking:['hearth','oven','smokehouse','grindingStone'],building:['quarry','brickworks'],
};
function craftFor(recipe:string):Craft|undefined{
 const id=recipeSkill(recipe);
 if(id&&SETTLEMENT_CRAFTS.some(c=>c===id))return id as Craft;
 if(/^castBronze/.test(recipe))return 'smithing';
 if(/^(dressStone|burnLime|fireBrick)/.test(recipe))return 'building';
 if(isWorkToolRecipe(recipe))return 'toolmaking';
}
const near=(a:Building,b:{x:number;z:number})=>Math.hypot(a.x-b.x,a.z-b.z)<=SCOPE_RADIUS;
function owner(site:Building,halls:Building[]){
 const hall=closestHall(halls,site);
 return hall&&near(hall,site)?hall:undefined;
}
/** Resident aptitudes and local workplaces change learning, never grant free
 * skill. Average over all residents so repeated recruitment cannot stack. */
function localAptitudes(g:Game,hall:Building,halls:Building[]){
 const people=g.state.units.filter(u=>u.team===hall.team&&u.hp>0&&!u.prisoner&&
   (u.homeHall!==undefined?u.homeHall===hall.id:near(hall,u)&&closestHall(halls,u)===hall));
 const sites=new Set<string>();
 for(const b of g.state.buildings)if(b.team===hall.team&&b.hp>0&&near(hall,b)&&g.finished(b)&&closestHall(halls,b)===hall)sites.add(workplaceBlueprint(b.type));
 const seed=skillGenome(g.state.seed,hall.id);
 return SETTLEMENT_CRAFTS.map(id=>{
  const resident=people.reduce((n,u)=>n+(u.skills?skillAptitude(u.skills,id):innateAptitude(skillGenome(g.state.seed,u.id),id)),0);
  const local=workshops[id].some(type=>sites.has(type))?.09:0;
  const aptitude=Math.min(1.3,innateAptitude(seed,id)*.6+(people.length?resident/people.length:1)*.4+local);
  return{id,aptitude};
 });
}
function level(g:Game,hall:Building,id:Craft){
 return masteryOf(id,hall.localPractice?.[id]?.xp??0,innateAptitude(skillGenome(g.state.seed,hall.id),id));
}
export function settlementSkillCard(g:Game,hallId:number){
 const halls=hallsOf(g,{kind:'realm'}),hall=halls.find(b=>b.id===hallId&&g.finished(b));
 if(!hall)return{natural:'',rows:[]};
 const apt=localAptitudes(g,hall,halls).sort((a,b)=>b.aptitude-a.aptitude);
 const rows=SETTLEMENT_CRAFTS.flatMap(id=>{
  const p=hall.localPractice?.[id];if(!p)return[];
  const mastery=level(g,hall,id);
  return[{id:id as SkillId,label:SKILL_SPECS[id].label,word:levelWord(mastery),pct:Math.round(100*mastery),
   bonus:Math.round(100*LOCAL_CRAFT_BONUS*mastery),batches:p.batches}];
 }).sort((a,b)=>b.pct-a.pct||b.batches-a.batches);
 return{natural:SKILL_SPECS[apt[0].id].label,rows};
}
/** Called only inside production's first successful delivery guard. The
 * originating workplace gets credit, never the carrier or receiving store. */
export function recordSettlementBatch(g:Game,team:number,workplace:number,recipe:string,seconds:number){
 if(!g.state.tribes.some(t=>t.id===team)||!Number.isFinite(seconds)||seconds<=0)return;
 const id=craftFor(recipe);if(!id)return;
 const site=g.state.buildings.find(b=>b.id===workplace&&b.team===team&&b.hp>0&&g.finished(b));
 if(!site)return;
 const halls=team===0?hallsOf(g,{kind:'realm'}):g.state.buildings.filter(b=>b.team===team&&b.type==='townhall'&&b.hp>0);
 const hall=owner(site,halls);
 if(!hall||!g.finished(hall))return;
 const apt=localAptitudes(g,hall,halls).find(a=>a.id===id)!.aptitude;
 const row=(hall.localPractice??={})[id]??={xp:0,batches:0};
 row.xp=Math.min(xpCap(id),row.xp+seconds*apt);
 row.batches=Math.min(1e9,row.batches+1);
}
/** Only active work improves. Output quantity, inputs, exposure and transit
 * stay unchanged. Production uses the same service radius as the Craft panel. */
export function settlementCraftRate(g:Game,site:Building,recipe:string){
 const guild=guildPace(g,site.team)*eraPace(g,site.team)*steamPace(g,site.team,recipe);if(site.team!==0)return guild;
 const id=craftFor(recipe);if(!id)return guild;
 const hall=owner(site,hallsOf(g,{kind:'realm'}));
 return hall?.localPractice?.[id]&&g.finished(hall)?guild*(1+LOCAL_CRAFT_BONUS*level(g,hall,id)):guild;
}
