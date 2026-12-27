import type {Game} from './sim';
import type {Building} from './types';
import {FARM_TOOLS,farmToolWorkplace,farmToolRequirement} from './farmTools';
import {HAULAGE,WHEEL_PRACTICE,haulageRequirement} from './haulage';
import {WEAPONS,weaponBenchFactor} from './warfare';
import {gatherForOrder} from './batchOrders';
import {availableInput,ownsLiveBufferSite} from './buildingStores';
import {IRON_METALLURGY_RULES as IRON} from './ironMetallurgyRules';
import {ironOreEnabled} from './ironMetallurgy';
import {beginProduction,productionIssue} from './production';

export type Equipment=keyof typeof FARM_TOOLS|Exclude<keyof typeof HAULAGE,'pack'>|keyof typeof WEAPONS;
export type EquipmentOrder={site:number;kind:Equipment;reason?:string;/** made again and again until it is stopped */repeat?:1};
export const validEquipment=(v:unknown):v is Equipment=>typeof v==='string'&&v!=='pack'&&[FARM_TOOLS,WEAPONS,HAULAGE].some(t=>Object.hasOwn(t,v));

/** The forge can make the iron from a delivered bloom or from ore. Show
 * the same material route the order will take, including fuel for both heats. */
function ironToolInputs(g:Game,b:Building){
 if(g.tribe(0).iron>=FARM_TOOLS.ironTools.iron||!ironOreEnabled(g,0))return;
 const bloom=availableInput(g,b,'ironBloom')>=IRON.bloomPerBatch;
 const fuel=IRON.forgingCharcoalPerBatch+(bloom?0:IRON.smeltingCharcoalPerBatch);
 const material=bloom?`${IRON.bloomPerBatch} iron bloom`:`${IRON.orePerBatch} iron ore`;
 return {bloom,fuel,label:`${material} + ${fuel} charcoal`,seconds:IRON.forgeWorkSeconds+(bloom?0:IRON.smeltWorkSeconds)};
}

/** Keep the unpaid tool request in place. Each paid heat owns its own real
 * project and delivery, so cancelling the request cannot unspend inputs. */
function supplyToolIron(g:Game,b:Building){
 const inputs=ironToolInputs(g,b);
 if(!inputs)return 'Needs iron · adopt iron ore processing in Knowledge to smelt here';
 const active=g.state.production?.projects.find(p=>p.team===0&&p.phase!=='complete'&&p.phase!=='lost'&&
  (p.recipe==='consolidateIron'||!inputs.bloom&&p.recipe==='smeltIron'));
 if(active){
  if(active.phase==='paused')return `Resume the iron batch at forge #${active.workplace}`;
  return active.blockedReason|| (active.phase==='returning'?'Bringing the iron batch home':active.recipe==='smeltIron'?'Smelting iron ore':'Forging iron from bloom');
 }
 if(!inputs.bloom){
  if(g.state.buildingStores?.stores.some(s=>(s.outputs.ironBloom??0)>0&&ownsLiveBufferSite(g,s.id,b.team)))return 'Waiting for iron bloom pickup';
  if(availableInput(g,b,'ironOre')<IRON.orePerBatch)return `Need ${FARM_TOOLS.ironTools.iron} iron or ${inputs.label}`;
 }
 if(availableInput(g,b,'charcoal')<inputs.fuel)return `Need ${inputs.fuel} charcoal for the iron`;
 const recipe=inputs.bloom?'consolidateIron':'smeltIron';
 const issue=productionIssue(g,recipe,b.id);
 if(issue)return issue;
 if(!beginProduction(g,recipe,b.id))return 'Waiting for the forge';
 return null;
}
export function equipmentAt(g:Game,b:Building){
 const rows:{kind:Equipment;name:string;wood:number;stone:number;copper:number;iron:number;ironInputs?:string;seconds:number;issue:string|null}[]=[];
 for(const k of Object.keys(FARM_TOOLS) as (keyof typeof FARM_TOOLS)[]){
  if(!farmToolWorkplace(k,b.type,!!g.tribe(0).copperExperiment))continue;
  const f=FARM_TOOLS[k];
  const inputs=k==='ironTools'?ironToolInputs(g,b):undefined;
  rows.push({...f,kind:k,ironInputs:inputs?.label,seconds:f.seconds*(['townhall','hearth'].includes(b.type)?2:1)+(inputs?.seconds??0),issue:farmToolRequirement(g,k)});
 }
 for(const k of ['sled','cart','canoe'] as const){
  if(k==='canoe'?b.type!=='dock':b.type!=='workshop'&&!(k==='sled'&&b.type==='townhall'))continue;
  const f=HAULAGE[k];
  rows.push({...f,kind:k,copper:0,iron:0,seconds:f.seconds*(b.type==='townhall'?2:1),issue:haulageRequirement(g,k)});
 }
 for(const k of ['spear','bow','arrows','shield','blade'] as const){
  if(k==='blade'?b.type!=='forge':!['townhall','barracks','workshop','hearth'].includes(b.type))continue;
  const f=WEAPONS[k];rows.push({...f,kind:k,seconds:f.seconds*weaponBenchFactor(k,b.type),issue:g.tribe(0).age<f.age?'Requires Bronze Age':null});
 }
 return rows;
}
export function orderEquipment(g:Game,site:number,kind:Equipment,cancel=false,repeat?:boolean){
 const b=g.state.buildings.find(p=>p.id===site&&p.hp>0&&p.team===0&&g.finished(p));
 const row=b&&equipmentAt(g,b).find(r=>r.kind===kind);
 if(!row)return {accepted:false,reason:'Workplace unavailable'};
 const q=g.state.equipmentOrders??=[];
 const steady=q.findIndex(o=>o.site===site&&o.kind===kind&&o.repeat);
 if(repeat===false){if(steady<0)return {accepted:false,reason:'Not running'};q.splice(steady,1);return {accepted:true,reason:'Stopped'};}
 if(repeat&&steady>=0)return {accepted:true,reason:'Already running'};
 if(cancel){const single=q.findIndex(o=>o.site===site&&o.kind===kind&&!o.repeat),i=single<0?steady:single;if(i<0)return {accepted:false,reason:'Already started'};q.splice(i,1);return {accepted:true,reason:'Cancelled'};}
 if(row.issue&&kind!=='cart')return {accepted:false,reason:row.issue};
 if(q.length>=64)return {accepted:false,reason:'Order list full'};
 q.push({site,kind,...(repeat?{repeat:1 as const}:{})});return {accepted:true,reason:repeat?'Made until you stop it':'Queued'};
}
export function reviewEquipment(g:Game){
 const q=g.state.equipmentOrders;if(!q?.length)return;
 const t=g.tribe(0);
 for(const o of [...q]){
  const b=g.state.buildings.find(p=>p.id===o.site&&p.hp>0&&p.team===0&&g.finished(p));
  const r=b&&equipmentAt(g,b).find(r=>r.kind===o.kind);
  if(!b||!r){q.splice(q.indexOf(o),1);continue;}
  if(o.kind==='cart'&&(g.state.cartUpgradeRequests?.some(r=>r.team===0)||g.state.units.some(u=>u.team===0&&u.hp>0&&u.haulageWork?.kind==='cart'))){o.reason='Next handcart';continue;}
  const needsSled=o.kind==='cart'&&!g.state.units.some(u=>u.team===0&&u.hp>0&&u.haulage==='sled');
  if(needsSled&&g.state.units.some(u=>u.team===0&&u.hp>0&&u.haulageWork?.kind==='sled')){o.reason='Making sled';continue;}
  if(r.issue&&!needsSled){
   o.reason=r.issue;
   if(o.kind==='cart'){
    const n=t.haulagePractice??0;
    const sled=g.state.units.find(u=>u.team===0&&u.hp>0&&u.haulage==='sled'&&!u.jobLock&&u.order==='gather');
    if(sled&&sled.carry>=WHEEL_PRACTICE-n){
     sled.order='return';sled.node=null;sled.job=null;g.invalidateRoute(sled);
    }
    const moving=sled||g.state.units.some(u=>u.hp>0&&u.team===0&&u.haulage==='sled'&&u.order==='return')||
      gatherForOrder(g,t.wood+1,0,true)||gatherForOrder(g,0,t.stone+1,true);
    o.reason=moving?'Sled deliveries · '+n+'/'+WHEEL_PRACTICE:'Waiting for sled and reachable wood or stone';
   }
   continue;
  }
  const cost=needsSled?{...HAULAGE.sled,copper:0,iron:0}:r;
  if(t.wood<cost.wood||t.stone<cost.stone){o.reason=t.wood<cost.wood?'Gathering logs':'Gathering stone';gatherForOrder(g,cost.wood,cost.stone);continue;}
  if(o.kind==='ironTools'&&t.iron<cost.iron){
   const issue=supplyToolIron(g,b);
   o.reason=issue?.slice(0,255)??'Making iron for the tools';
   if(!issue)return;
   continue;
  }
  if(t.copper<cost.copper||t.iron<cost.iron){o.reason=t.copper<cost.copper?'Needs copper':'Needs iron';continue;}
  const k=needsSled?'sled':o.kind;
  const ok=k==='cart'||k==='canoe'||k==='sled'?g.craftHaulage(k,o.site):
   k==='bow'||k==='spear'||k==='blade'||k==='arrows'||k==='shield'?g.craftWeapon(k,o.site):g.craftFarmTool(k,o.site);
  if(ok&&!needsSled){q.splice(q.indexOf(o),1);if(o.repeat){delete o.reason;q.push(o);}}
  else o.reason=ok?'Making sled':'Waiting for worker';
  if(!ok){q.splice(q.indexOf(o),1);q.push(o);}
  return;
 }
}
