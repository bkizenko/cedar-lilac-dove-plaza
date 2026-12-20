import {reviewEquipment,validEquipment} from './equipmentOrders';
import type {Game} from './sim';
import {beginProduction, productionIssue, PRODUCTION_RECIPES, type ProductionRecipe, type ItemKind} from './production';
import {availableInput} from './buildingStores';
import {beginClayGather,clayIssue} from './pottery';
import {hasTaskCommitment} from './workCommitments';
import {isDependent} from './settlement';
import {autoUnloadCarriers} from './cerealProcessing';

export type BatchOrder={site:number;recipe:ProductionRecipe};
export const canWaitForBatch=(issue?:string|null)=>!!issue&&/^(Carriers are loaded|Need an available empty-handed|Need [0-9]|All workplace slots|Too many unfinished)/.test(issue);
export function validOrders(q:unknown,eq?:unknown){
 if(eq!==undefined&&(!Array.isArray(eq)||eq.length>64||!eq.every(o=>o&&Number.isSafeInteger(o.site)&&validEquipment(o.kind)&&(o.reason===undefined||typeof o.reason==='string'&&o.reason.length<256))))return false;
 return q===undefined||Array.isArray(q)&&q.length<=64&&q.every(o=>o&&Number.isSafeInteger(o.site)&&typeof o.recipe==='string'&&Object.hasOwn(PRODUCTION_RECIPES,o.recipe));
}
const next=new WeakMap<Game['state'],number>();
// Unpaid requests. Only beginProduction can reserve stock or claim a worker.
export function serveBatchOrders(g:Game){
 const q=g.state.batchOrders;
 if(!q?.length&&!g.state.equipmentOrders?.length||g.state.time<(next.get(g.state)??0))return;
 next.set(g.state,g.state.time+2);
 autoUnloadCarriers(g,0);
 reviewEquipment(g);
 if(!q?.length)return;
 let supplied=false;
 for(let i=0;i<q.length;i++){
  const {site,recipe}=q[i],r=PRODUCTION_RECIPES[recipe];
  const b=g.state.buildings.find(p=>p.id===site&&p.team===0&&p.hp>0&&g.finished(p)&&p.type===r.workplace);
  if(!b){q.splice(i--,1);continue;}
  const issue=productionIssue(g,recipe,site);
  if(!issue&&beginProduction(g,recipe,site)){q.splice(i,1);return;}
  if(supplied||!canWaitForBatch(issue))continue;
  supplied=supplyRecipe(g,recipe,b,[]);
 }
}
const precursors:Partial<Record<ItemKind,ProductionRecipe[]>>={
 flint:['knapFlint'],greenware:['formClay','formClayHand'],dryWare:['dryClayCovered','dryClay'],
 charcoal:['makeCharcoal'],ironBloom:['smeltIron'],pottery:['fireClay','fireClayHand']
};
function supplyRecipe(g:Game,recipe:ProductionRecipe,b:import('./types').Building,path:ProductionRecipe[]):boolean{
 if(path.includes(recipe)||path.length>6)return false;
 const r=PRODUCTION_RECIPES[recipe];
 for(const kind of Object.keys(r.inputs) as ItemKind[]){
  if(availableInput(g,b,kind)>=(r.inputs[kind]??0))continue;
  // Output waiting for a carrier is already paid for.
  if(g.state.buildingStores?.stores.some(s=>(s.outputs[kind]??0)>0))return false;
  if(g.state.production?.projects.some(p=>p.team===0&&!['complete','lost'].includes(p.phase)&&(PRODUCTION_RECIPES[p.recipe].outputs[kind]??0)>0))return false;
  if(kind==='clay'){
   if(g.state.units.some(u=>u.team===0&&u.clayWork))return false;
   for(const d of g.state.clay?.deposits??[]){
    if(!d.surveyedBy.includes(0))continue;
    const hand=g.state.units.find(u=>u.team===0&&u.hp>0&&!u.jobLock&&!hasTaskCommitment(u)&&!clayIssue(g,u.id,d.id));
    if(hand&&beginClayGather(g,hand.id,d.id))return true;
   }
  }
  for(const step of precursors[kind]??[]){
   const sites=g.state.buildings.filter(p=>p.team===0&&p.hp>0&&p.type===PRODUCTION_RECIPES[step].workplace&&g.finished(p));
   for(const site of sites)if(!productionIssue(g,step,site.id)&&beginProduction(g,step,site.id))return true;
   for(const site of sites)if(supplyRecipe(g,step,site,[...path,recipe]))return true;
  }
 }
 return gatherForOrder(g,r.wood,r.stone??0);
}
export function gatherForOrder(g:Game,wood:number,stone:number,practice=false){
 const t=g.tribe(0);
 const hands=g.state.units.filter(u=>u.team===0&&u.type==='worker'&&u.hp>0&&!u.jobLock&&!u.prisoner&&!u.militia&&!u.emergency&&!u.recalled&&!u.carry&&(u.order==='idle'||u.order==='hold'&&!g.state.autoWorkEnabled)&&!isDependent(g,u)&&!hasTaskCommitment(u));
  const kind=t.wood<wood?'wood':t.stone<stone?'stone':null;
  const u=practice?hands.find(p=>p.haulage==="sled"):hands[0];if(!kind||!u||!practice&&g.state.units.some(p=>p.team===0&&p.hp>0&&(p.order==='gather'&&p.node&&'kind' in p.node&&p.node.kind===(kind==='wood'?'tree':kind)||p.carryType===kind&&p.carry>0)))return false;
  const nodes=kind==='wood'?g.state.trees:g.state.stones;
  const node=nodes.filter(n=>n.amount>0&&g.exploredAt(n.x,n.z)).sort((a,b)=>Math.hypot(a.x-u.x,a.z-u.z)-Math.hypot(b.x-u.x,b.z-u.z)).find(n=>g.workBoard.connected(g,u.x,u.z,n.x,n.z));
  if(!node)return false;
  const selected=g.state.units.filter(p=>p.selected);
  try{for(const p of g.state.units)p.selected=p===u;g.issueGather(node);
   if(practice&&u.node===node){u.jobLock=false;u.job=null;}
   return u.node===node;}
  finally{for(const p of g.state.units)p.selected=selected.includes(p);}
 }
