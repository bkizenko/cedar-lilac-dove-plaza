/** One rule for every society (Auto, rivals, rulers): when goods are plentiful, the buildings that matter are rebuilt in better materials.
 *  1. Homes that have reached the height timber can stand are faced in dressed stone, so they can go on up; then the stores and the hall, because
 *     stone does not burn and the year's food lies there.
 *  2. A hall or a workplace built in an older way is rebuilt when the people know better: stronger, slower to burn, and a hall holds more.
 *  Never while food is short, an enemy is near, or another such work is open. */
import type {Game} from './sim';
import type {Building} from './types';
import {ERA_UPGRADE_RULES,eraUpgradeIssue,homeStoreys,maxHomeStoreys} from './buildingFabric';
import {houseWallLimits} from './homeFloors';
import {beginEraUpgrade} from './housing';
import {MASONRY_RULES,faceBuilding,masonryAgeIssue} from './masonry';
import {beginProduction,productionIssue,type ProductionRecipe} from './production';
import {reserveSeconds} from './settlement';
export const BETTER_WALLS=Object.freeze({/** seconds of ready food first */reserve:600,/** logs and stone left after the work */keepWood:60,keepStone:30,/** stone in store before any is cut for facing */spareStone:60,foeMetres:90});
const R=BETTER_WALLS,FIRST=['townhall','barracks','forge','workshop','smokehouse','potter','kiln','market','temple'];
/** What dressed stone is wanted for next, or null. */
export function wantsFacing(g:Game,team:number):Building|null{
 if(!g.state.forces||masonryAgeIssue(g,team,'dressStone'))return null;
 const age=g.tribe(team).age,rank=(b:Building)=>b.type==='house'?maxHomeStoreys(age)>houseWallLimits.timberFrame&&homeStoreys(b)>=houseWallLimits.timberFrame?0:9:b.type==='warehouse'?1:b.type==='townhall'?2:9;
 return g.state.buildings.filter(b=>b.team===team&&b.hp>0&&!b.faced&&!b.renovation&&!b.repair&&g.finished(b)&&rank(b)<9).sort((a,b)=>rank(a)-rank(b)||a.id-b.id)[0]??null;
}
export function planBetterWalls(g:Game,team:number):boolean{
 const t=g.tribe(team);if(!t?.alive||t.age<1||g.state.ended||reserveSeconds(g,team)<R.reserve)return false;
 const own=g.state.buildings.filter(b=>b.team===team&&b.hp>0);
 if(own.some(b=>b.renovation||!g.finished(b)&&!b.planPaused))return false;
 const home=g.campOf(team);if(g.state.units.some(u=>u.hp>0&&g.isFoe(team,u.team)&&u.type!=='worker'&&Math.hypot(u.x-home.x,u.z-home.z)<R.foeMetres))return false;
 const face=wantsFacing(g,team);
 if(face){
  if(faceBuilding(g,team,face.id).accepted){if(team===0)g.banner(face.type==='house'?'A home is faced in stone: it can be raised higher and will not burn':face.type==='warehouse'?'A storehouse is faced in stone: it will not burn':'The town hall is faced in stone: it will not burn',4);return true;}
  if((t.stone||0)>=R.spareStone&&!g.state.production?.projects.some(p=>p.team===team&&(p.recipe==='dressStone'||p.recipe==='burnLime')&&p.phase!=='complete'&&p.phase!=='lost')){
   const cut=(recipe:ProductionRecipe,type:string)=>{for(const b of own)if(b.type===type&&g.finished(b)&&!productionIssue(g,recipe,b.id)&&beginProduction(g,recipe,b.id))return true;return false;};
   if((t.items?.dressedStone||0)<MASONRY_RULES.faceDressed?cut('dressStone','quarry'):(t.items?.lime||0)<MASONRY_RULES.faceLime&&cut('burnLime','kiln'))return true;
  }
 }
 const q=ERA_UPGRADE_RULES.rebuild;if((t.wood||0)<q.wood+R.keepWood||(t.stone||0)<q.stone+R.keepStone)return false;
 for(const type of FIRST)for(const b of own)if(b.type===type&&!eraUpgradeIssue(g,b.id,'rebuild',undefined,team)&&beginEraUpgrade(g,b.id,'rebuild',undefined,team).accepted)return true;
 return false;
}
