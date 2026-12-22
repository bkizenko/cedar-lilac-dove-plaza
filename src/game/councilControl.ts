import type {Game} from './sim';
import type {BldType} from './types';
import {automaticTradeReady} from './barter';
import {defenceThreat} from './autoDefence';
import {missingAgeBuildings} from './advancement';
import {reserveSeconds} from './settlement';
import {methodDef} from './methods/defs';
import {beginMethodTrial,methodTrialIssue,trialCost} from './methods/trial';
import {isStoneCamp} from './stoneStages';
import {buildingEraIssue} from './methodGates';
import {BUILDINGS} from './constants';

const reviewed = new WeakMap<Game['state'],number>();
/** The planner proposes a site. Ordinary terrain, costs, work queues, practice and
 * building gates still decide whether it can be placed and completed. */
export function councilBuildings(g:Game, ordinary:BldType[]):BldType[]{
 const t=g.tribe(0);
 const present=new Set(g.state.buildings.filter(b=>b.team===0&&b.hp>0).map(b=>b.type));
 const needed:BldType[]=[];
 if(!present.has('hearth'))needed.push('hearth');
 if(!present.has('hut')&&!present.has('house'))needed.push('hut');
 if(!isStoneCamp(g.state)){
  needed.push(...ordinary);
  if(reserveSeconds(g,0)>=240){
   needed.push(...missingAgeBuildings(g,0).filter(type=>!present.has(type)));
   if(!present.has('townhall')&&present.has('workshop')&&present.has('warehouse')&&g.popNow(0)>=10)needed.push('townhall');
   if(!present.has('kiln')&&present.has('workshop')&&(t.copper>0||t.age>=1))needed.push('kiln');
  }
 }
 return [...new Set(needed)].filter(type=>!buildingEraIssue(g,type,0));
}

/** Read-only. The status in Village reflects paid work and unmet needs, not an invented order. */
export function councilActivity(g:Game){
 const site=g.state.buildings.find(b=>b.team===0&&b.hp>0&&!b.planPaused&&(!g.finished(b)||b.expansion||b.renovation));
 if(site)return (site.plannedCost?'Gathering supplies for ':'Working on ')+BUILDINGS[site.type].name.toLowerCase();
 if(isStoneCamp(g.state))return 'Securing a hearth and shelter';
 if(reserveSeconds(g,0)<240)return 'Securing food for the village';
 const issue=g.ageUpIssue(0);
 return issue??'Ready for the next age';
}

/** The council never writes labour focus, player selections, movement, speed or pause.
 * Unlocked hands and paid projects are run by the normal game planners. */
export function tickCouncil(g:Game){
 const s=g.state;
 if(!s.fullAutonomy||!s.autoWorkEnabled||s.ended||!g.tribe(0)?.alive||s.founding||s.placing)return;
 if((reviewed.get(s)??-1)>s.time)return;
 reviewed.set(s,s.time+12);
 const t=g.tribe(0);
 if(!isStoneCamp(s)&&!g.ageUpIssue(0)){
  g.commitAge(0,defenceThreat(g).level>=2?'army':'econ');
  return;
 }
 const o=s.routeOffer;
 if(o){
  const other=g.tribe(o.team);
  if(!other?.alive||other.hostile)g.declineRoute();
  else if(automaticTradeReady(g,o.give==='food'?o.giveAmt:0)&&
   (t[o.give]??0)>=o.giveAmt+(o.give==='wood'?44:0)&&
   (o.get==='food'?reserveSeconds(g,0)<720:(t[o.get]??0)<o.getAmt*5))g.acceptRoute();
 }
 // No scripted grants. A real practitioner needs insight, equipment and materials.
 if(!s.methods||isStoneCamp(s)||reserveSeconds(g,0)<450||s.buildings.some(b=>b.team===0&&b.hp>0&&(b.plannedCost||b.expansion||b.renovation)))return;
 const known=Object.entries(s.methods.teams['0']??{});
 if(known.some(([,m])=>m.pending))return;
 for(const [id,m] of known){
  if(m.insight<1||methodTrialIssue(g,0,id))continue;
  const d=methodDef(id),cost=d&&trialCost(d);
  if(!cost||t.wood<cost.wood+44||t.stone<cost.stone+6)continue;
  if(beginMethodTrial(g,0,id).accepted)break;
 }
}
