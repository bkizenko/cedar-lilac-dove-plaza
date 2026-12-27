import {isArmorRecipe} from './armorRules';
import {hideStation} from './hidePreparation';
import {foodGuardHolds} from './foodGuard';
import type {Building} from './types';
import {matchesWorkplace} from './workplaceTypes';
import {reviewEquipment,validEquipment} from './equipmentOrders';
import type {Game} from './sim';
import {beginFarmToolRepair,farmToolCondition,farmToolRepairIssue} from './farmTools';
import {foodInventory} from './pantry';
import {resumeProduction,beginProduction, productionIssue, PRODUCTION_RECIPES, type ProductionRecipe, type ItemKind} from './production';
import {availableInput,ownsLiveBufferSite} from './buildingStores';
import {beginClayGather,clayIssue,planClay} from './pottery';
import {beginFibreGather,fibreGatherIssue,FIBRE_RULES,surveyFibre} from './fibre';
import {availableToPlanner,hasTaskCommitment} from './workCommitments';
import {isDependent} from './settlement';
import {autoUnloadCarriers} from './cerealProcessing';

export type Plan={mode:'batches'|'reserve'|'continuous';amount:number;priority:number};
export type BatchOrder={site:number;recipe:ProductionRecipe;plan?:Plan;armorFor?:number};
export const validPlan=(p:any):p is Plan=>!!p&&['batches','reserve','continuous'].includes(p.mode)&&Number.isSafeInteger(p.amount)&&p.amount>0&&p.amount<=9999&&[0,1,2].includes(p.priority);
export function stockForOrder(g:Game,recipe:ProductionRecipe){
 const r=PRODUCTION_RECIPES[recipe],t=g.tribe(0);
 const food=Object.keys(r.foodOutputs).find(k=>(r.foodOutputs as Record<string,number>)[k]>0) as keyof typeof r.foodOutputs|undefined;
 const item=Object.keys(r.outputs)[0] as ItemKind;
 if(!food&&!item)return null;
 let n=food?(foodInventory(t)[food]??0):item==='copperMetal'?t.copper:item==='ironMetal'?t.iron:item==='paddedArmor'?(g.state.armor?.assets??[]).filter(a=>a.team===0&&a.condition>0&&['cache','ground'].includes(a.holder.kind)).length:t.items?.[item]??0;
 // Goods awaiting collection or staged as inputs have already left the central
 // inventory. Count them once, before paying for another reserve batch.
 if(!food&&item)for(const store of g.state.buildingStores?.stores??[]){
  if(ownsLiveBufferSite(g,store.id,0))
   n+=(store.inputs[item]??0)+(store.outputs[item]??0);
 }
 for(const p of g.state.production?.projects??[]){
  if(p.team!==0||p.phase==='lost'||p.phase==='complete')continue;
  const spec=PRODUCTION_RECIPES[p.recipe];n+=(food?spec.foodOutputs[food]:spec.outputs[item])??0;
 }
 return n;
}
export const canWaitForBatch=(issue?:string|null)=>!!issue&&/^(Carriers are loaded|Need an available empty-handed|Need [0-9]|All workplace slots|Wet weather|Below freezing|Material storage is full|Too many unfinished)/.test(issue);
export function validOrders(q:unknown,eq?:unknown){
 if(eq!==undefined&&(!Array.isArray(eq)||eq.length>64||!eq.every(o=>o&&Number.isSafeInteger(o.site)&&validEquipment(o.kind)&&(o.reason===undefined||typeof o.reason==='string'&&o.reason.length<256))))return false;
 return q===undefined||Array.isArray(q)&&q.length<=64&&q.every(o=>o&&Number.isSafeInteger(o.site)&&(o.plan===undefined||validPlan(o.plan))&&typeof o.recipe==='string'&&Object.hasOwn(PRODUCTION_RECIPES,o.recipe)&&(o.armorFor===undefined||isArmorRecipe(o.recipe)&&o.plan===undefined&&Number.isSafeInteger(o.armorFor)&&o.armorFor>0));
}
const upkeep=new WeakMap<Game['state'],number>();
function reviewUpkeep(g:Game){
 if(g.state.time<(upkeep.get(g.state)??0))return;
 upkeep.set(g.state,g.state.time+8);
 for(const p of g.state.production?.projects??[]){
  if(p.team===0&&p.pauseCause!=='manual'&&(p.phase==='stored'||p.phase==='paused')&&resumeProduction(g,p.id))break;
 }
 for(const u of g.state.units){
  if(u.team===0&&u.hp>0&&u.farmTool&&!u.farmToolWork&&!u.jobLock&&farmToolCondition(u)<=.25&&!farmToolRepairIssue(g,u.id)){
   beginFarmToolRepair(g,u.id);break;
  }
 }
}
const next=new WeakMap<Game['state'],number>();
// Unpaid requests. Only beginProduction can reserve stock or claim a worker.
export function serveBatchOrders(g:Game){
 reviewUpkeep(g);
 const q=g.state.batchOrders;
 if(!q?.length&&!g.state.equipmentOrders?.length||g.state.time<(next.get(g.state)??0))return;
 next.set(g.state,g.state.time+2);
 autoUnloadCarriers(g,0);
 reviewEquipment(g);
 if(!q?.length)return;
 q.sort((a,b)=>(b.plan?.priority??1)-(a.plan?.priority??1));
 let supplied=false;
 for(let i=0;i<q.length;i++){
  const {site,recipe}=q[i],r=PRODUCTION_RECIPES[recipe];
  const b=g.state.buildings.find(p=>p.id===site&&p.team===0&&p.hp>0&&g.finished(p)&&matchesWorkplace(p.type,r.workplace));
  if(!b){q.splice(i--,1);continue;}
  const plan=q[i].plan;
  if(plan?.mode==='reserve'&&(stockForOrder(g,recipe)??Infinity)>=plan.amount)continue;
  const pending=g.state.production?.projects.find(p=>p.team===0&&p.workplace===site&&p.pauseCause!=='manual'&&(p.phase==='stored'||p.phase==='paused'));
  if(pending&&resumeProduction(g,pending.id))return;
  const hides=recipe==='tanHide'||recipe==='drySkin';
  const hand=hides?hideHand(g,b):undefined;
  if(hides&&!hand)continue;
  const issue=productionIssue(g,recipe,site,hand?.id);
  if(!issue&&beginProduction(g,recipe,site,hand?.id)){
   const [started]=q.splice(i,1);
   if(plan&&(plan.mode!=='batches'||--plan.amount>0))q.push(started);
   return;
  }
  if(supplied||!canWaitForBatch(issue))continue;
  // enough is fetched for the whole order, by several people, not one armful for each batch
  hauls=Math.min(6,plan?.mode==='batches'?plan.amount:1);
  try{supplied=supplyRecipe(g,recipe,b,[]);}finally{hauls=1;}
 }
}
// An order to process hides never sends anyone hunting or takes a food
// gatherer, a posted hand or a committed worker away from their assignment.
function hideHand(g:Game,b:Building){
 const candidates=g.state.units.filter(u=>u.team===0&&u.type==='worker'&&u.hp>0&&!u.selected&&!u.foodRole&&u.job!=='food'&&
  !u.militia&&!u.prisoner&&!isDependent(g,u)&&availableToPlanner(u)&&!foodGuardHolds(g,u)&&
  (u.order==='idle'||u.order==='hold'||u.order==='gather'));
 candidates.sort((a,c)=>Math.hypot(a.x-b.x,a.z-b.z)-Math.hypot(c.x-b.x,c.z-b.z)||a.id-c.id);
 return candidates.find(u=>g.interactionSpot(u,b));
}
const precursors:Partial<Record<ItemKind,ProductionRecipe[]>>={
 cleanHide:['fleshHide'],tannin:['extractTannin'],driedSkin:['drySkin'],leather:['tanHide'],
 cloth:['weaveCloth'],yarn:['spinYarn','spinYarnHand'],cordage:['twistCordage','twistCordageHand'],
 flint:['knapFlint'],greenware:['formClay','formClayHand'],dryWare:['dryClayCovered','dryClay'],
 charcoal:['makeCharcoal'],ironBloom:['smeltIron'],ironMetal:['consolidateIron'],pottery:['fireClay','fireClayHand'],
 copperMetal:['smeltCopper'],tin:['smeltTin'],bronze:['castBronze']
};
let hauls=1;
function supplyRecipe(g:Game,recipe:ProductionRecipe,b:Building,path:ProductionRecipe[]):boolean{
 if(path.includes(recipe)||path.length>6)return false;
 const r=PRODUCTION_RECIPES[recipe];
 // Some older recipes still quote copper separately from their item inputs.
 const requirements=r.copper?{...r.inputs,copperMetal:(r.inputs.copperMetal??0)+r.copper}:r.inputs;
 for(const kind of Object.keys(requirements) as ItemKind[]){
  if(availableInput(g,b,kind)>=(requirements[kind]??0))continue;
  // Only stock at an owned site can arrive through this society's carriers.
  if(g.state.buildingStores?.stores.some(s=>(s.outputs[kind]??0)>0&&ownsLiveBufferSite(g,s.id,b.team)))return false;
  if(g.state.production?.projects.some(p=>p.team===0&&!['complete','lost'].includes(p.phase)&&(PRODUCTION_RECIPES[p.recipe].outputs[kind]??0)>0))return false;
  if(kind==='plantFibre'){
   // Use a surveyed, surviving source. Never redirect an assigned resident.
   if(g.state.units.filter(u=>u.team===0&&u.fibreWork).length>=hauls)return false;
   const worker=g.state.units.find(u=>u.team===0&&u.type==='worker'&&u.hp>0&&!u.jobLock&&!u.prisoner&&!u.militia&&!u.emergency&&!u.carry&&!u.buildOrder&&!isDependent(g,u)&&!hasTaskCommitment(u)&&availableToPlanner(u)&&!foodGuardHolds(g,u));
   if(!worker)return false;
   if(!(g.state.fibre?.patches??[]).some(p=>p.knownTeams.includes(0)&&p.remaining>=FIBRE_RULES.batch))surveyFibre(g,worker.id,true);
   const patches=(g.state.fibre?.patches??[]).filter(p=>p.knownTeams.includes(0)&&p.remaining>=FIBRE_RULES.batch);
   patches.sort((a,c)=>Math.hypot(a.x-worker.x,a.z-worker.z)-Math.hypot(c.x-worker.x,c.z-worker.z));
   for(const p of patches)if(!fibreGatherIssue(g,worker.id,p.id)&&beginFibreGather(g,worker.id,p.id))return true;
  }
  if(kind==='clay'){
   if(hauls>1&&g.state.units.filter(u=>u.team===0&&u.clayWork).length<hauls){
    const banks=(g.state.clay?.deposits??[]).filter(d=>d.surveyedBy.includes(0)&&d.remaining>0);
    for(const u of g.state.units){if(u.team!==0||u.type!=='worker'||u.hp<=0||u.prisoner||u.militia||u.carry||u.clayWork||isDependent(g,u)||!availableToPlanner(u)||foodGuardHolds(g,u))continue;
     const bank=banks.filter(d=>!clayIssue(g,u.id,d.id)).sort((a,c)=>Math.hypot(a.x-u.x,a.z-u.z)-Math.hypot(c.x-u.x,c.z-u.z))[0];
     if(bank&&beginClayGather(g,u.id,bank.id))return true;}
   }
   const {person,deposit,action}=planClay(g,undefined,true);
   if(action&&person&&deposit&&!person.clayWork&&beginClayGather(g,person.id,deposit.id))return true;
  }
  if(kind==='cleanHide'||kind==='tannin'){
   const site=hideStation(g,b,'butcher'),step=precursors[kind]?.[0],hand=site&&hideHand(g,site);
   // Wait for supplies before fleshing a perishable hide. Recheck all costs
   // when each stage begins. Tannin left over from an earlier batch is reused.
   if(recipe==='tanHide'){
    const bark=availableInput(g,b,'tannin')<(r.inputs.tannin??0)?PRODUCTION_RECIPES.extractTannin:undefined;
    if((g.tribe(0).survival?.waterLiters??0)<r.water+(bark?.water??0)||g.tribe(0).wood<(bark?.wood??0))return false;
   }
   return !!(site&&hand&&step&&!productionIssue(g,step,site.id,hand.id)&&beginProduction(g,step,site.id,hand.id));
  }
  for(const step of precursors[kind]??[]){
   const sites=g.state.buildings.filter(p=>p.team===0&&p.hp>0&&matchesWorkplace(p.type,PRODUCTION_RECIPES[step].workplace)&&g.finished(p));
   const waiting:Building[]=[];
   for(const site of sites){
    const issue=productionIssue(g,step,site.id);
    if(!issue&&beginProduction(g,step,site.id))return true;
    // Do not prepare supplies for a prerequisite the society cannot yet make.
    if(canWaitForBatch(issue))waiting.push(site);
   }
   for(const site of waiting)if(supplyRecipe(g,step,site,[...path,recipe]))return true;
  }
 }
 return gatherForOrder(g,r.wood,r.stone??0);
}
export function gatherForOrder(g:Game,wood:number,stone:number,practice=false,automatic=false){
 const t=g.tribe(0);
 const hands=g.state.units.filter(u=>(!automatic||!u.selected&&!u.foodRole&&availableToPlanner(u))&&u.team===0&&u.type==='worker'&&u.hp>0&&!u.jobLock&&!u.prisoner&&!u.militia&&!u.emergency&&!u.recalled&&!u.carry&&(u.order==='idle'||u.order==='hold'&&!g.state.autoWorkEnabled)&&!isDependent(g,u)&&!hasTaskCommitment(u));
  const kind=t.wood<wood?'wood':t.stone<stone?'stone':null;
  const u=practice?hands.find(p=>p.haulage==="sled"):hands[0];if(!kind||!u||!practice&&g.state.units.some(p=>p.team===0&&p.hp>0&&(p.order==='gather'&&p.node&&'kind' in p.node&&p.node.kind===(kind==='wood'?'tree':kind)||p.carryType===kind&&p.carry>0)))return false;
  const nodes=kind==='wood'?g.state.trees:g.state.stones;
  const node=nodes.filter(n=>n.amount>0&&g.exploredAt(n.x,n.z)).sort((a,b)=>Math.hypot(a.x-u.x,a.z-u.z)-Math.hypot(b.x-u.x,b.z-u.z)).find(n=>g.workBoard.connected(g,u.x,u.z,n.x,n.z));
  if(!node)return false;
  const selected=g.state.units.filter(p=>p.selected);
  try{for(const p of g.state.units)p.selected=p===u;g.issueGather(node);
   if((practice||automatic)&&u.node===node){u.jobLock=false;u.job=null;}
   return u.node===node;}
  finally{for(const p of g.state.units)p.selected=selected.includes(p);}
 }
