import type {Game} from './sim';
import type {CropKind} from './types';
import {calendar,crop,reserveSeconds} from './settlement';
import {yearSecondsOf} from './calendarPacing';
import {fieldTerrain} from './fieldTerrain';
import {habitatAt,soilQuality} from './ecology';
import {isRivalTeam} from './factions';
import {rivalDevelopmentPlan} from './rivalDevelopment';
import {rotationScore} from './farmDepth';
import {siteReachable} from './settlements/siteReach';
import {abandonedFieldSpots,autoFieldRules,FIELD_SITE_RULES} from './sitePreparation';

/** FAM4: ring radii (m) a grown Auto village's field search restarts from when the nearest ring has no dry route. */
const FAM4_FARM_BANDS=[38,46,54,62,70,78];
/** Best of several open candidate spots by the same ground measure fieldTerrain uses (habitat crop factor x soil), so a rival does not sow rock and scree. */
export function findRivalFarmSpot(g:Game,team:number,x:number,z:number){
 if(team===0&&autoFieldRules(g)){
  // BT13-1: shared-routes Auto fields only go where people can really walk (not across water or a ridge) and not where a field was just given up.
  const avoid=abandonedFieldSpots(g),found:{x:number;z:number;v:number}[]=[];
  for(let i=0;i<10;i++){
   const s=g.findOpenSpot(x,z,'farm',team);if(!s||avoid.some(a=>Math.hypot(a.x-s.x,a.z-s.z)<FIELD_SITE_RULES.avoidMetres))continue;
   found.push({...s,v:habitatAt(g,s.x,s.z).crops*(.65+soilQuality(g,s.x,s.z)*.5)});
  }
  found.sort((a,b)=>b.v-a.v);let tries=0;
  const maxTries=g.popNow(0)>=30?10:4; // POP1: past 30 residents the nearest rings are full and only about one plot in six has a dry route: try every candidate, not the best four
  for(const f of found){if(tries++>=maxTries)break;if(siteReachable(g,{x,z},f))return{x:f.x,z:f.z};}
  // FAM4: the nearest free ring (33-36 m from the hall on seed 178642132) was walled off by water or a ridge, so all ten candidates sat in one unreachable band and the village laid 14 fields for 41 people (yield 70% of a year's eating) and starved in winter; search again from farther out, band by band, taking the first dry-route plot.
  if(g.state.worldOptions?.flowFieldVersion===1&&g.state.autoWorkEnabled===true&&g.popNow(0)>=12)for(const from of FAM4_FARM_BANDS){
   for(let i=0;i<3;i++){const s=g.findOpenSpot(x,z,'farm',team,from);if(!s||avoid.some(a=>Math.hypot(a.x-s.x,a.z-s.z)<FIELD_SITE_RULES.avoidMetres))continue;if(siteReachable(g,{x,z},s))return{x:s.x,z:s.z};}
  }
  return null;
 }
 const candidates:{x:number;z:number;score:number}[]=[];
 for(let i=0;i<10;i++){
  const s=g.findOpenSpot(x,z,'farm',team);if(!s)continue;
  const v=habitatAt(g,s.x,s.z).crops*(.65+soilQuality(g,s.x,s.z)*.5);
  if(!candidates.some(p=>Math.hypot(p.x-s.x,p.z-s.z)<2))candidates.push({...s,score:v});
 }
 // A pretty field across water is not a productive field. Check dry-route
 // reach after cheap soil ranking, at most ten candidates per review.
 for(const s of candidates.sort((a,b)=>b.score-a.score))if(siteReachable(g,{x,z},s))return{x:s.x,z:s.z};
 return null;
}
const reviews=new WeakMap<Game,Map<number,number>>();
/** Learned crops and actual land shape each rival's agricultural choices.
 * No free knowledge, food or labor; standing crops are never converted. */
export function manageRivalFields(g:Game,team:number){
 if(!isRivalTeam(team)||!g.tribe(team).alive||calendar(g).phase!==0)return 0;
 let times=reviews.get(g);if(!times){times=new Map();reviews.set(g,times);}
 const due=times.get(team)||0;if(due>g.state.time&&due<=g.state.time+60)return 0;
 times.set(team,g.state.time+60);
 const fields=g.state.buildings.filter(b=>b.team===team&&b.type==='farm'&&g.finished(b));
 const known=g.tribe(team).cultivated||[],reserve=reserveSeconds(g,team),year=calendar(g).year;
 const spare=reserve>=yearSecondsOf(g.state)?Math.max(0,Math.min(Math.floor(fields.length/5),fields.length-rivalDevelopmentPlan(g,team).foodFields)):0;
 let resting=fields.filter(b=>b.fallowYear===year).length,changed=0;
 for(const b of fields.sort((a,b)=>(a.fertility??1)-(b.fertility??1))){
  const c=crop(g,b);if(c.planted>0)continue;
  if(b.fallowYear===year){
   if(reserve<600){b.fallowYear=undefined;resting--;changed++;}else continue;
  }
  if((b.fertility??1)<.65&&resting<spare){
   b.fallowYear=year;resting++;changed++;
   for(const u of g.state.units)if(u.node===b&&u.order==='gather'){u.node=null;u.order=u.carry>0?'return':'idle';u.workCheckAt=0;}
   continue;
  }
  const land=fieldTerrain(g,b);
  // Pulses conserve tired soil; tubers pay off in woodland. Food-insecure
  // communities choose immediate yield instead of sacrificing it for rotation.
  const score=(kind:CropKind)=>(kind==='tubers'?land.tubers:land.grain*(kind==='pulses'?((b.fertility??1)<.7&&reserve>900?1.2:.85):1))*rotationScore(g,b,kind);
  const best=[...known].sort((a,b)=>score(b)-score(a))[0];
  if(best&&(c.kind!==best||b.cropType!==best)){c.kind=best;b.cropType=best;changed++;}
 }
 if(changed)g.workBoard.reset();return changed;
}
