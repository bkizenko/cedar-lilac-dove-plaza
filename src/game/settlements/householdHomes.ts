import type {Game} from '../sim';
import type {Building,Unit} from '../types';
import {buildingHousingPlaces} from '../buildingFabric';
import {lodgings} from '../tallBuildings';
import {closestHall,SCOPE_RADIUS} from '../realm/hallGeometry';

export type HomeDwelling={building:number;hall:number};
export const HOME_DWELLING_RULES={maximumNewGroupsPerReview:96} as const;
export function validHomeDwelling(raw:unknown){
 if(raw===undefined)return true;const d=raw as HomeDwelling;
 return !!d&&Number.isSafeInteger(d.building)&&d.building>0&&Number.isSafeInteger(d.hall)&&d.hall>0;
}
export const dwellingType=(b:Pick<Building,'type'|'storeys'|'lodging'>)=>['hut','house','townhall','keep'].includes(b.type)||lodgings(b)>0;
export const dwellingCapacity=(b:Building)=>dwellingType(b)?buildingHousingPlaces(b):0;
export const currentDwelling=(u:Pick<Unit,'homeHall'|'homeDwelling'>)=>u.homeDwelling?.hall===u.homeHall?u.homeDwelling?.building:undefined;
const near=(a:{x:number;z:number},b:{x:number;z:number})=>Math.hypot(a.x-b.x,a.z-b.z);
const resident=(u:Unit)=>u.hp>0&&u.team!==3&&!u.prisoner;
const dependent=(g:Game,u:Unit)=>u.maturesAt!==undefined&&u.maturesAt>g.state.time;
const present=(u:Unit,hall:Building)=>near(u,hall)<=SCOPE_RADIUS&&!u.foundingJourney&&!u.boat&&!u.expedition&&!u.scout&&!u.envoy&&!u.visit;
/** A potential resident's explicit home remains while temporarily out gathering,
 * scouting or trading. Unarrived migrants cannot reserve a new physical house. */
export function reconcileHouseholdHomes(g:Game){
 if(!g.state.settlements)return;
 const hallById=new Map<number,Building>(),hallsByTeam=new Map<number,Building[]>();
 for(const b of g.state.buildings)if(b.type==='townhall'&&b.team!==3&&g.finished(b)){
  hallById.set(b.id,b);const list=hallsByTeam.get(b.team)??[];list.push(b);hallsByTeam.set(b.team,list);
 }
 const homes=new Map<number,{b:Building;hall:number;room:number}>(),byHall=new Map<number,Building[]>();
 for(const b of g.state.buildings){
  if(!g.finished(b)||!dwellingType(b))continue;const room=dwellingCapacity(b);if(!room)continue;
  const hall=b.type==='townhall'?hallById.get(b.id):closestHall(hallsByTeam.get(b.team)??[],b);
  if(!hall||near(hall,b)>SCOPE_RADIUS)continue;
  homes.set(b.id,{b,hall:hall.id,room});const list=byHall.get(hall.id)??[];list.push(b);byHall.set(hall.id,list);
 }
 const local=new Map<number,Unit[]>(),prior=new Map<number,number>();
 for(const u of g.state.units){
  const hall=u.homeHall===undefined?undefined:hallById.get(u.homeHall);
  const dwelling=currentDwelling(u),home=dwelling===undefined?undefined:homes.get(dwelling);
  if(!resident(u)||!hall||hall.team!==u.team){if(u.homeDwelling)delete u.homeDwelling;continue;}
  const valid=!!home&&home.hall===hall.id&&home.b.team===u.team;
  if(valid)prior.set(u.id,dwelling!);else if(u.homeDwelling)delete u.homeDwelling;
  const list=local.get(hall.id)??[];list.push(u);local.set(hall.id,list);
 }
 let budget=HOME_DWELLING_RULES.maximumNewGroupsPerReview;
 for(const [hallId,people] of local){
  const buildings=byHall.get(hallId)??[],byId=new Map(people.map(u=>[u.id,u])),root=new Map(people.map(u=>[u.id,u.id]));
  const find=(id:number):number=>{let r=id;while(root.get(r)!==r)r=root.get(r)!;while(root.get(id)!==id){const next=root.get(id)!;root.set(id,r);id=next;}return r;};
  const join=(a:number,b:number)=>{const x=find(a),y=find(b);if(x!==y)root.set(Math.max(x,y),Math.min(x,y));};
  for(const u of people)if(dependent(g,u))for(const id of u.parents??[])if(byId.has(id))join(u.id,id);
  const groups=new Map<number,Unit[]>();for(const u of people){const r=find(u.id),list=groups.get(r)??[];list.push(u);groups.set(r,list);}
  const together=(group:Unit[])=>{const first=prior.get(group[0].id);return first!==undefined&&group.every(u=>prior.get(u.id)===first)?first:undefined;};
  const ordered=[...groups.entries()].sort((a,b)=>Number(together(b[1])!==undefined)-Number(together(a[1])!==undefined)||b[1].length-a[1].length||a[0]-b[0]);
  for(const [,group] of ordered){
   const old=together(group),existing=old===undefined?undefined:homes.get(old);
   if(existing&&existing.room>=group.length){existing.room-=group.length;continue;}
   // A new baby or rebuilt/lost home may require moving the entire family.
   // Existing reservations are only honored while actual capacity permits it.
   const hall=hallById.get(hallId)!,stillHere=group.filter(u=>present(u,hall));
   const allArrived=group.every(u=>prior.has(u.id)||stillHere.includes(u));
   if(budget>0&&allArrived&&stillHere.length){
    const leader=stillHere.find(u=>!dependent(g,u))??stillHere[0],votes=new Map<number,number>();
    for(const u of group){const p=prior.get(u.id);if(p!==undefined)votes.set(p,(votes.get(p)??0)+1);}
    const candidates=buildings.filter(b=>homes.get(b.id)!.room>=group.length).sort((a,b)=>
     (votes.get(b.id)??0)-(votes.get(a.id)??0)||near(leader,a)-near(leader,b)||a.id-b.id);
    if(candidates.length)budget--;
    const next=candidates.slice(0,8).find(b=>!!g.interactionSpot(leader,b)&&stillHere.every(u=>u===leader||!!g.interactionSpot(u,b)));
    if(next){
     homes.get(next.id)!.room-=group.length;for(const u of group)u.homeDwelling={building:next.id,hall:hallId};
     continue;
    }
   }
   // Do not retain a room that would overfill the structure or manufacture
   // shelter for people still on the road. Ordinary emergency shelter remains.
   for(const u of group){
    const existingId=prior.get(u.id),home=existingId===undefined?undefined:homes.get(existingId);
    if(home&&home.room>0){home.room--;continue;}
    delete u.homeDwelling;
   }
  }
 }
}
/** Read only, for selected building details: reserved bed is not a person
 * inside. Both counts come from actual living actor identities. */
export function dwellingOccupancy(units:readonly Unit[],b:Building){
 const living=units.filter(u=>resident(u)&&u.team===b.team),assigned=living.filter(u=>currentDwelling(u)===b.id);
 return{assigned:assigned.length,inside:living.filter(u=>u.shelterId===b.id).length,capacity:dwellingCapacity(b)};
}
