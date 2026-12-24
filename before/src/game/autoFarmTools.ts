/** Auto gives the people who work the fields the best tools the stores can pay for, a few at a time. Every people alike.
 *  Copper beyond what the next building and a small reserve need goes into hoes and sickles instead of lying in the store. */
import {mayLeave} from './autoWorth';
import type {Game} from './sim';
import {perPeople,sharedAuto} from './autoScope';
import {FARM_TOOLS,beginFarmToolWork,farmToolRequirement,type FarmToolKind} from './farmTools';
import {isDependent,reserveSeconds} from './settlement';
import {availableToPlanner} from './workCommitments';
import {constructionDemand} from './construction';
export const AUTO_TOOLS={every:12,atOnce:4,/** grown people who ought to have one */share:.6,food:60,keep:{wood:40,stone:12,copper:12,iron:12}} as const;
const next=perPeople(),ORDER=['ironTools','copperTools','stoneHoe'] as const;
export function tickAutoFarmTools(g:Game,team=0):number{
 const s=g.state;if((team===0?!s.autoWorkEnabled||s.founding:!sharedAuto(g,team))||s.ended||!next.due(s,team,AUTO_TOOLS.every))return 0;
 const t=g.tribe(team);if(!t?.alive||!mayLeave(g,team,AUTO_TOOLS.food,1,40)||!s.buildings.some(b=>b.team===team&&b.type==='farm'&&b.hp>0&&g.finished(b)))return 0;
 const grown=s.units.filter(u=>u.team===team&&u.hp>0&&u.type==='worker'&&!u.militia&&!u.prisoner&&!isDependent(g,u));
 let room=Math.max(AUTO_TOOLS.atOnce,Math.floor(grown.length/40))-grown.filter(u=>u.farmToolWork&&!u.farmToolWork.paused).length,made=0;if(room<=0)return 0;
 const want=Math.ceil(grown.length*AUTO_TOOLS.share),worth=(k?:string)=>k?FARM_TOOLS[k as FarmToolKind].cultivation:0;
 for(const kind of ORDER){
  if(farmToolRequirement(g,kind,team))continue;const spec=FARM_TOOLS[kind],rich=()=>(['wood','stone','copper','iron'] as const).every(k=>!(spec[k]>0)||(t[k]||0)-spec[k]>=AUTO_TOOLS.keep[k]&&!(k!=='wood'&&constructionDemand(g,team,k)));
  let have=grown.filter(u=>worth(u.farmTool)>=spec.cultivation||u.farmToolWork?.kind===kind).length;
  const hands=grown.filter(u=>availableToPlanner(u)&&!u.farmToolWork&&!u.productionProjectId&&worth(u.farmTool)<spec.cultivation).sort((a,b)=>Number(b.profession==='farming')-Number(a.profession==='farming')||worth(a.farmTool)-worth(b.farmTool)||a.id-b.id);
  for(const u of hands){if(room<=0||have>=want||!rich())break;if(g.quietly(()=>beginFarmToolWork(g,kind,team,undefined,u.id))){room--;have++;made++;}}
  if(room<=0)break;
 }
 return made;
}
