/** Requisition finite armor using the ordinary production and physical custody
 * systems. Waiting orders never reserve a worker's time or strip another wearer. */
import type {Game} from './sim';
import type {Unit} from './types';
import {armorEquipIssue,equipArmor,swapArmor,wornArmor,type ArmorAsset} from './armor';
import {armourWorth} from './armourWorth';
import {supplyDrops,supplyApproach} from './campAnchor';
import {connectedForUnit} from './waterTravel';
import {hasTaskCommitment} from './workCommitments';
import {isDependent} from './settlement';
import {onGuardDuty} from './guardDuty';
import {matchesWorkplace} from './workplaceTypes';
import {PRODUCTION_RECIPES,ITEM_NAMES,productionIssue,type ItemKind} from './production';
import {availableInput} from './buildingStores';
import {ARMOR_MAKES,ARMOR_RECIPES,isArmorRecipe,type ArmorRecipe} from './armorRules';

const next=new WeakMap<Game['state'],number>();
/** He wears something, and this is clearly the better piece for him. */
const better=(g:Game,u:Unit,a:ArmorAsset)=>{const w=wornArmor(g,u);return !w||armourWorth(g,u,a.kind)*a.condition>armourWorth(g,u,w.kind)*w.condition+.04;};
const put=(g:Game,u:Unit,id:number)=>wornArmor(g,u)?swapArmor(g,u.id,id):equipArmor(g,u.id,id).accepted;
const issueFor=(g:Game,u:Unit,id:number)=>{const issue=armorEquipIssue(g,u.id,id);return wornArmor(g,u)&&issue==='Put away the current armor first'?null:issue;};
const reply=(accepted:boolean,reason:string)=>({accepted,reason});
const gap=(a:{x:number;z:number},b:{x:number;z:number})=>Math.hypot(a.x-b.x,a.z-b.z);
function validPerson(g:Game,u:Unit){return u.hp>0&&!u.prisoner&&!isDependent(g,u)&&u.enslavedFrom===undefined;}
function canCollect(g:Game,u:Unit){
 return validPerson(g,u)&&!u.emergency&&!u.resting&&!u.recalled&&!u.expedition&&!u.visit&&!u.trade&&!u.foundingJourney&&!u.scout&&!u.envoy&&!u.tributeJourney&&!u.boat&&!u.buildOrder&&!u.constructionQueue&&!onGuardDuty(g,u)&&u.drill==null&&!u.target&&u.carry===0&&!Object.values(u.itemCargo||{}).some(n=>n>0)&&!hasTaskCommitment(u,'armorCollectId')&&['idle','hold','gather'].includes(u.order)&&(!u.jobLock||u.order==='hold');
}
function spare(g:Game,a:ArmorAsset,team:number){
 return a.team===team&&a.condition>0&&(a.holder.kind==='cache'||a.holder.kind==='ground')&&!g.state.units.some(u=>u.armorRepair?.armorId===a.id);
}
function approach(g:Game,u:Unit,a:ArmorAsset){
 const h=a.holder;if(h.kind==='cache'){
  const drop=supplyDrops(g,u.team).find(d=>gap(d,h)<.01&&(d.kind==='camp'?h.buildingId===undefined:d.id===h.buildingId));
  const p=drop&&supplyApproach(g,u,drop);return p&&connectedForUnit(g,u,p.x,p.z)?p:null;
 }
 if(h.kind!=='ground'||!g.visibleAt(h.x,h.z)&&u.team===0)return null;
 for(const r of [0,.8,1.4])for(let i=0;i<(r?12:1);i++){const angle=i*Math.PI/6,p={x:h.x+Math.cos(angle)*r,z:h.z+Math.sin(angle)*r};if(g.walkable(p.x,p.z)&&connectedForUnit(g,u,p.x,p.z))return p;}
 return null;
}
/** The best armour this people can make now, and where; if nothing can be paid for yet, cloth or hide is waited for. */
export function armorMakers(g:Game,u:Unit){
 const places=(r:ArmorRecipe)=>g.state.buildings.filter(b=>b.team===u.team&&b.hp>0&&g.finished(b)&&matchesWorkplace(b.type,PRODUCTION_RECIPES[r].workplace)).sort((a,b)=>gap(a,u)-gap(b,u)||a.id-b.id);
 const now=[...ARMOR_RECIPES].sort((a,b)=>armourWorth(g,u,ARMOR_MAKES[b].kind)-armourWorth(g,u,ARMOR_MAKES[a].kind)).flatMap(r=>{const l=places(r).filter(b=>!productionIssue(g,r,b.id,undefined,false,undefined,true));return l.length?[{recipe:r,places:l}]:[];})[0];
 return now??{recipe:'sewPaddedArmor' as ArmorRecipe,places:places('sewPaddedArmor')};
}
const tailors=(g:Game,u:Unit)=>armorMakers(g,u).places;
function removeUnpaid(g:Game,id:number){
 const q=g.state.batchOrders;if(!q)return;
 for(let i=q.length-1;i>=0;i--)if(q[i].armorFor===id)q.splice(i,1);
}
export function releaseArmorCollection(g:Game,u:Unit,reason?:string){
 if(u.armorCollectId===undefined)return;
 delete u.armorCollectId;
 if(u.order==='hold'&&!u.emergency&&!u.resting){u.jobLock=false;u.order='idle';u.workCheckAt=0;}
 if(reason)u.workReason=reason;
 g.invalidateRoute(u);
}
function complete(g:Game,u:Unit){
 releaseArmorCollection(g,u,'Armor equipped');delete u.armorRequested;removeUnpaid(g,u.id);
}
/** An explicit command is idempotent and supports the entire selected group. */
export function requestArmor(g:Game,team:number,ids:readonly number[],cancel=false){
 if(g.state.ended)return reply(false,'Campaign has ended');
 const people=g.state.units.filter(u=>u.team===team&&ids.includes(u.id)&&validPerson(g,u));
 if(!people.length)return reply(false,'Select free living adults');
 let n=0;
 for(const u of people){
  if(cancel){if(!u.armorRequested)continue;complete(g,u);u.workReason='Armor request cancelled';n++;continue;}
  if(wornArmor(g,u)||u.armorRequested)continue;
  u.armorRequested=true;n++;
 }
 if(!n)return reply(false,cancel?'No armor requests to cancel':'Everyone selected is already equipped or waiting for armor');
 next.delete(g.state);
 return reply(true,cancel?'Cancelled '+n+' unpaid armor request'+(n===1?'':'s'):'Armor requested for '+n+' resident'+(n===1?'':'s')+' — they collect it when free');
}
/** Very cheap while no requests are pending; all expensive work is bounded to
 * periodic reviews. Actual existing spare armor and paid batches count first. */
export function reviewArmorRequests(g:Game){
 if(g.state.time<(next.get(g.state)??-1))return;
 next.set(g.state,g.state.time+2);
 const people=g.state.units.filter(u=>u.armorRequested||u.armorCollectId!==undefined);
 const requests=people.filter(u=>u.armorRequested&&validPerson(g,u)&&(!wornArmor(g,u)||(g.state.armor?.assets??[]).some(a=>spare(g,a,u.team)&&better(g,u,a))));
 const ids=new Set(requests.filter(u=>u.team===0).map(u=>u.id));
 const q=g.state.batchOrders;
 if(q)for(let i=q.length-1;i>=0;i--)if(q[i].armorFor!==undefined&&!ids.has(q[i].armorFor!))q.splice(i,1);
 for(const u of people)if(!requests.includes(u))complete(g,u);
 if(!requests.length)return;
 // A raid, new orders or rest can take precedence even if the actor AI has not
 // reached its collection hook yet. Release the claim for another free adult.
 for(const u of requests)if(u.armorCollectId!==undefined&&!canCollect(g,u))releaseArmorCollection(g,u,'Armor request waiting');
 const taken=new Set(requests.flatMap(u=>u.armorCollectId===undefined?[]:[u.armorCollectId]));
 for(const u of requests){
  if(u.armorCollectId!==undefined||!canCollect(g,u))continue;
  const candidates=(g.state.armor?.assets??[]).filter(a=>spare(g,a,u.team)&&!taken.has(a.id)&&better(g,u,a)).sort((a,b)=>armourWorth(g,u,b.kind)*b.condition-armourWorth(g,u,a.kind)*a.condition||gap(a.holder,u)-gap(b.holder,u)||a.id-b.id);
  for(const a of candidates){
   if(!issueFor(g,u,a.id)&&put(g,u,a.id)){complete(g,u);taken.add(a.id);break;}
   if(!approach(g,u,a))continue;
   g.interruptMission(u);u.armorCollectId=a.id;u.order='hold';u.jobLock=true;u.job=null;u.node=null;u.target=null;u.workReason='Walking to collect armor';g.invalidateRoute(u);taken.add(a.id);break;
  }
 }
 // Player orders use the existing unpaid batch queue and its actual precursor
 // procurement. Rival decision-makers can use the same collection primitive
 // and their existing production logic; do not run a second rival planner.
 const outstanding=requests.filter(u=>u.team===0&&u.armorRequested&&!wornArmor(g,u));
 const assets=(g.state.armor?.assets??[]).filter(a=>spare(g,a,0)).length;
 const active=(g.state.production?.projects??[]).filter(p=>p.team===0&&isArmorRecipe(p.recipe)&&!['complete','lost'].includes(p.phase)).length;
 const queued=(g.state.batchOrders??[]).filter(o=>isArmorRecipe(o.recipe)&&g.state.buildings.some(b=>b.id===o.site&&b.team===0&&g.finished(b)&&b.hp>0)).reduce((n,o)=>n+(o.plan?.mode==='batches'?o.plan.amount:1),0);
 if(outstanding.length<=assets+active+queued)return;
 const orders=g.state.batchOrders??=[];if(orders.length>=64)return;
 const recipient=outstanding.find(u=>u.armorCollectId===undefined&&!orders.some(o=>o.armorFor===u.id)&&tailors(g,u).length);
 const tailor=recipient&&tailors(g,recipient).find(b=>!!g.interactionSpot(recipient,b));if(!recipient||!tailor)return;
 orders.push({site:tailor.id,recipe:armorMakers(g,recipient).recipe,armorFor:recipient.id});
}
export function armorRequestAI(g:Game,u:Unit,dt:number){
 const id=u.armorCollectId;if(id===undefined)return false;
 if(!u.armorRequested||!canCollect(g,u)||u.order!=='hold'){releaseArmorCollection(g,u,'Armor request waiting');return false;}
 const a=g.state.armor?.assets.find(a=>a.id===id);
 if(a&&!better(g,u,a)){complete(g,u);return false;}
 if(!a||!spare(g,a,u.team)){releaseArmorCollection(g,u,'Armor no longer available — waiting');return false;}
 if(!issueFor(g,u,id)&&put(g,u,id)){complete(g,u);return true;}
 const p=approach(g,u,a);if(!p){releaseArmorCollection(g,u,'No reachable armor entrance — waiting');return false;}
 u.tx=p.x;u.tz=p.z;g.steer(u,dt);u.workReason='Walking to collect armor';return true;
}
export function armorRequestStatus(g:Game,u:Unit){
 if(!u.armorRequested)return null;
 if(u.armorCollectId!==undefined)return 'Collecting armor';
 if(!canCollect(g,u))return 'Waiting until free';
 const available=(g.state.armor?.assets??[]).some(a=>spare(g,a,u.team));
 if(available)return 'Waiting for an available reachable piece';
 if(g.state.production?.projects.some(p=>p.team===u.team&&isArmorRecipe(p.recipe)&&!['complete','lost'].includes(p.phase)))return 'Armor being made';
 const b=tailors(g,u)[0];if(!b)return 'Build a tailor or clothing shelter';
 for(const [kind,n] of Object.entries(PRODUCTION_RECIPES[armorMakers(g,u).recipe].inputs) as [string,number][])if(availableInput(g,b,kind as ItemKind)<n)return 'Waiting for '+n+' '+ITEM_NAMES[kind as ItemKind];
 return 'Armor queued for production';
}
