import {handsOn} from './eras/farmMachines';
import type {Game} from './sim';
import type {Building,Unit} from './types';
import {onGuardDuty} from './guardDuty';
import {calendar,isDependent} from './settlement';
import {rawCerealField,CEREAL_RULES} from './cerealRules';
import {fieldCrewSlots} from './plots';

/** The crop is still standing until farmWork removes it. Cut produce lives on
 * one worker until the real drop. Never add either to the pantry here. */
export type FieldTransit={
 field:Building; ripe:number; commodity:string; slots:number; assigned:number; releasable:number;
 loading:number; moving:number; blocked:number; firstCarrier?:Unit;
 blocker?:'route'|'storage'; blockedCarrier?:Unit;
};
export const fieldLoad=(u:Unit)=>(u.itemCargo?.grainSheaves??0)+(u.carryType==='food'?u.carry:0);
// The ordinary saved node identifies the row before the alarm and during kit return.
export function assignedField(u:Unit):Building|null{
 const b=u.node;
 return b&&'kind' in b&&b.kind==='building'&&b.type==='farm'&&b.team===u.team&&u.job==='food'&&!u.jobLock&&!u.huntOnly?b:null;
}
export function pendingDefenseField(g:Game,u:Unit,b:Building){
 return u.hp>0&&!u.prisoner&&b.team===u.team&&!onGuardDuty(g,u)&&
  (u.emergency?.fieldId===b.id||!!u.demobilizing&&assignedField(u)===b);
}
/** A parcel recovery trip owns the walk but can leave the farmer's next assignment attached. */
export function pendingFieldRecovery(g:Game,u:Unit,b:Building){
 return u.cargoRecoveryId===u.id&&u.type==='worker'&&u.hp>0&&!u.militia&&!u.prisoner&&
  assignedField(u)===b&&!onGuardDuty(g,u);
}
/** A returning farmer keeps the current field until unloading. Their next
 * assignment can be released independently of the basket still in transit. */
export function fieldCrewMember(g:Game,u:Unit,b:Building){
 return u.node===b&&u.team===b.team&&u.hp>0&&!u.prisoner&&u.type==='worker'&&!u.militia&&
   (u.order==='gather'||u.order==='return'&&u.job==='food'&&fieldLoad(u)>0)&&!isDependent(g,u)&&!onGuardDuty(g,u);
}

/** One pass over people for all fields in an open panel. No route probes,
 * inventory writes, camera checks or work-board updates on the UI thread. */
export function fieldTransit(g:Game,sites:readonly Building[]){
 const rows=new Map<number,FieldTransit>(),cal=calendar(g);
 for(const field of sites){
  if(field.type!=='farm'||field.hp<=0||!g.finished(field))continue;
  const cereal=rawCerealField(field);
  const remaining=cal.phase===2&&field.crop?.year===cal.year&&field.fallowYear!==cal.year?field.crop.remaining:0;
  rows.set(field.id,{field,ripe:remaining*(cereal?CEREAL_RULES.sheavesPerPotentialGrain:1),
   commodity:cereal?'sheaves':field.crop?.kind??field.cropType??'grain',
   slots:handsOn(g,field),assigned:0,releasable:0,loading:0,moving:0,blocked:0});
 }
 if(!rows.size)return rows;
 for(const u of g.state.units){
  if(u.hp<=0||u.prisoner)continue;
  const id=u.emergency?.fieldId??u.node?.id;
  const row=id===undefined?undefined:rows.get(id);
  if(!row||row.field.team!==u.team)continue;
  if(pendingDefenseField(g,u,row.field)||pendingFieldRecovery(g,u,row.field)){row.releasable++;continue;}
  if(row.field!==u.node)continue;
  if(!(u.order==='gather'||u.order==='return')||onGuardDuty(g,u))continue;
  if(fieldCrewMember(g,u,row.field))row.releasable++;
  if(u.order==='gather')row.assigned++;
  const load=fieldLoad(u);
  if(!load)continue;
  if(u.order==='gather'){row.loading+=load;continue;}
  const reason=u.workReason||'';
  if(reason.startsWith('No reachable store')||reason.startsWith('Finding a way off blocked ground')||reason.startsWith('Material cache full')){
   row.blocked+=load;
   if(!row.blockedCarrier){row.blockedCarrier=u;row.blocker=reason.startsWith('Material cache full')?'storage':'route';}
  }else{row.moving+=load;row.firstCarrier??=u;}
 }
 return rows;
}

const units=(n:number)=>Number(n.toFixed(2)).toLocaleString();
export function describeField(row:FieldTransit){
 const parts:string[]=[];
 if(row.ripe)parts.push(units(row.ripe)+' ripe');
 if(row.loading)parts.push(units(row.loading)+' loading');
 if(row.moving)parts.push(units(row.moving)+' on the way');
 if(row.blocked)parts.push(units(row.blocked)+(row.blocker==='storage'?' held · make room in storage':' stranded · clear a route or build a nearby storehouse'));
 return parts.length?row.commodity[0].toUpperCase()+row.commodity.slice(1)+' · '+parts.join(' · '):'';
}
/** Most urgent intervention first. Prefer a field waiting on an entire crew
 * over one already being harvested. The user can still inspect any field. */
export function priorityHarvest(rows:ReadonlyMap<number,FieldTransit>){
 let best:FieldTransit|undefined,score=0;
 for(const row of rows.values()){
  const rank=row.blocked?5:row.loading?4:row.ripe&&!row.assigned?3:row.ripe?2:row.moving?1:0;
  if(rank>score||rank&&rank===score&&best&&row.ripe>best.ripe){score=rank;best=row;}
 }
 return best;
}
