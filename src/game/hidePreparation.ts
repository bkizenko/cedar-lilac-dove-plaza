import type {Game} from './sim';
import type {Building} from './types';
import type {EngineDispatchCommand} from './engineDispatch';
import {hideReserveIssue} from './clothingGuide';
import {availableInput} from './buildingStores';
import {PRODUCTION_RECIPES,productionEnabled} from './production';
import {closestHall,SCOPE_RADIUS} from './realm/hallGeometry';

export const hideFinishes=['drySkin','tanHide'] as const;
export type HideFinish=typeof hideFinishes[number];

/** Keep the work within one settlement, including pre-hall camps. */
export function hideStation(g:Game,from:Building,type:'butcher'|'dryrack'|'tanner'){
 const halls=g.state.buildings.filter(b=>b.team===0&&b.type==='townhall'&&b.hp>0);
 const distance=(a:Building,b:Building)=>Math.hypot(a.x-b.x,a.z-b.z);
 function district(b:Building){
  const h=closestHall(halls,b);
  return h&&distance(b,h)<=SCOPE_RADIUS?h.id:null;
 }
 const owner=district(from);
 let best:Building|undefined,nearest=Infinity;
 for(const b of g.state.buildings){
  if(b.type!==type||b.team!==0||!g.finished(b)||district(b)!==owner)continue;
  const d=distance(b,from);
  if(owner===null&&d>SCOPE_RADIUS)continue;
  if(d<nearest||d===nearest&&best&&b.id<best.id){best=b;nearest=d;}
 }
 return best;
}

/** The final order occupies one existing batch slot. Its intermediate work
 * uses the ordinary shared stores and the same admission checks as hand work. */
export function hidePreparation(g:Game,yard:Building,recipe:HideFinish){
 const leather=recipe==='tanHide',label=leather?'Tan leather':'Dry skin',t=g.tribe(0);
 const site=hideStation(g,yard,leather?'tanner':'dryrack');
 const spec=PRODUCTION_RECIPES[recipe],bark=PRODUCTION_RECIPES.extractTannin;
 const ready=(t.items?.cleanHide??0)>0;
 const needsBark=leather&&(site?availableInput(g,site,'tannin'):t.items?.tannin??0)<(spec.inputs.tannin??0);
 const logs=spec.wood+(needsBark?bark.wood:0),water=spec.water+(needsBark?bark.water:0);
 const cost=[ready?'1 cleaned hide':'1 raw hide',leather&&!needsBark&&'1 tannin',logs&&logs+' log',water&&water+' L water'].filter(Boolean).join(' · ');
 const queued=!!site&&g.state.batchOrders?.some(o=>o.site===site.id&&o.recipe===recipe);
 const working=!!site&&g.state.production?.projects.some(p=>p.workplace===site.id&&p.recipe===recipe&&p.team===0&&p.phase!=='lost'&&p.phase!=='complete');
 const issue=!g.finished(yard)||yard.team!==0||yard.type!=='butcher'?'Finish a butcher and skin yard.':
  !site?leather?'Build a tanning yard nearby.':'Build a drying rack nearby.':
  working?'In progress':queued?'Queued':!productionEnabled(g,0)?'Finish a hearth.':
  !ready&&!(t.items?.rawHide??0)?'Hunt for a hide.':
  !ready&&hideReserveIssue(g,0,'fleshHide')?'Hides reserved for warm clothing.':
  t.wood<logs?'Needs a log for tannin.':(t.survival?.waterLiters??0)<water?'Gather water first.':null;
 // A finite plan prevents a two-slot rack from taking a second hide. Never
 // replace a player's existing standing order to fulfill a shortcut.
 const command:EngineDispatchCommand|null=site&&!issue?
  {kind:'begin-production',workplaceId:site.id,recipe,plan:{mode:'batches',amount:1,priority:1}}:null;
 return {label,issue,cost,command};
}
