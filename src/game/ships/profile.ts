/**
 * SHP2: derived hull stats into the sim. Pure, no Game.
 *
 * A boat carries planId only in a shipsVersion game (the yard sets it at launch). boatClass(b) in boatClasses.ts asks
 * planBoatProfile(b.planId) first, so seats, hit points, pace, wear, service cost and the art envelope of a sectional
 * hull come from its sections; vesselLoad uses its derived carrying room; designOfBoat (navalFleet.ts) fights it on its
 * derived armour, ram, boarding, missiles and minimum crew. A boat without planId, or with a planId that is not a yard
 * plan, keeps its hullClass profile exactly as before.
 */
import type {ShipDesign,BaseHull} from '../navalClasses';
import {deriveHull,planCost,planWorkSeconds,planTemplate,sectionDef,type DerivedHull} from './sections';
import {legacyPlan} from './legacy';

/** The fields of a BOAT_CLASSES row that the sim reads, plus carrying room and draft. */
export type BoatProfile={name:string;length:number;beam:number;seats:number;maxHp:number;speed:number;wood:number;stone:number;cordage:number;seconds:number;
 waterMeters:number;deliveredGoods:number;loadedMeters:number;wearPerMeter:number;/** carried-load units beyond the passengers */cargo?:number;draftM?:number};

export function profileFromSections(name:string,sections:readonly string[]):BoatProfile{
 const d=deriveHull(sections),c=planCost({sections});
 return {name,length:d.lengthM,beam:d.beamM,seats:d.seats,maxHp:d.hp,speed:d.speed,wood:c.wood,stone:c.stone,cordage:c.items.cordage||0,seconds:planWorkSeconds({sections}),
  waterMeters:0,deliveredGoods:0,loadedMeters:0,wearPerMeter:d.wearPerMeter,cargo:d.cargo,draftM:d.draftM};
}
export function designFromSections(id:string,name:string,baseHull:BaseHull,sections:readonly string[],requires:ShipDesign['requires']=[]):ShipDesign{
 const d:DerivedHull=deriveHull(sections),c=planCost({sections});
 return {id,name,role:d.role,baseHull,length:d.lengthM,beam:d.beamM,armour:d.armour,ram:d.ram,boarding:d.boarding,missiles:d.missiles,hold:d.hold,minimumCrew:d.minimumCrew,
  requires,cost:{wood:c.wood,stone:c.stone,cordage:c.items.cordage||0,copper:c.copper},workSeconds:planWorkSeconds({sections})};
}

const profiles=new Map<string,BoatProfile>(),designs=new Map<string,ShipDesign>();
/** Profile of a yard plan (PLAN_TEMPLATES) by id; undefined for anything else. Cached: plans are fixed data. */
export function planBoatProfile(planId:unknown):BoatProfile|undefined{
 if(typeof planId!=='string')return undefined;const hit=profiles.get(planId);if(hit)return hit;
 const p=planTemplate(planId);if(!p)return undefined;const out=Object.freeze(profileFromSections(p.name,p.sections));profiles.set(planId,out);return out;
}
/** Fighting design of a yard plan's hull (no commission record needed). undefined for anything else. */
export function planShipDesign(planId:unknown):ShipDesign|undefined{
 if(typeof planId!=='string')return undefined;const hit=designs.get(planId);if(hit)return hit;
 const p=planTemplate(planId);if(!p)return undefined;const out=Object.freeze(designFromSections(`plan:${p.id}`,p.name,p.baseHull,p.sections));designs.set(planId,out);return out;
}
/** Carried-load capacity of a yard-plan hull with this many seats (passengers plus derived cargo); undefined otherwise. */
export function planVesselCapacity(planId:unknown,seats:number,passengerUnits:number):number|undefined{
 const p=planBoatProfile(planId);return p?seats*passengerUnits+(p.cargo??0):undefined;
}
/** Legacy plans as the old tables' rows (read model for the ships-derive-legacy test and the ship card). */
export function legacyProfile(id:string):BoatProfile|undefined{const p=legacyPlan(id);return p?profileFromSections(p.name,p.sections):undefined;}
export function legacyDesign(id:string):ShipDesign|undefined{const p=legacyPlan(id);if(!p||p.source.table!=='SHIP_DESIGNS')return undefined;
 return designFromSections(p.source.id,p.name,p.baseHull,p.sections,[...(sectionDef(p.sections.at(-1)!)?.yard??[])]);}
