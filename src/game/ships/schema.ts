/**
 * Sectional ship types (P0 seam; claude/DESIGN-discovery-and-empire-abstraction.md section 3.2).
 * P5 owns derivation, plans, yard builds and copying. A boat without planId keeps its hullClass
 * and behaves exactly as before.
 */
import type {ItemStock} from '../production';
import type {PortWork} from '../navalClasses';

export const SHIP_SLOTS=['keel','shell','propulsion','rig','steering','deck','hold','fighting','fittings'] as const;
export type Slot=typeof SHIP_SLOTS[number];
export type HullMedium='water'|'underwater'|'orbit';
export type SectionDef={
 id:string;slot:Slot;name:string;
 /** a MethodDef id that must be 'working' */
 method:string;
 lengthM:number;beamM:number;draftM:number;
 hp:number;seats:number;crew:number;cargo:number;
 /** multipliers */speed:number;seaworthiness:number;
 cost:{wood:number;stone:number;cordage:number;copper:number;items?:ItemStock};
 workSeconds:number;yard:PortWork[];
 maxPerHull:number;
};
export type HullPlan={id:string;name:string;sections:string[];medium:HullMedium;
 origin:{team:number;at:number;designerId:number;copiedFrom?:{team:number;planId:string}};
 record:{launched:number;returnedLoaded:number;lost:number}};
export type HullBuild={planId:string;dockId:number;index:number;progress:number;builderIds:number[];
 paid:ItemStock&{wood:number;stone:number;copper:number};phase:'laying'|'building'|'fitting'|'trial'|'paused'};
export const SHIP_RULES={version:1,maxPlanIdLength:64} as const;
/** Shape check for Riverboat.planId. Reference checks against saved plans belong to P5. */
export const validPlanId=(id:unknown):id is string=>typeof id==='string'&&id.length>0&&id.length<=SHIP_RULES.maxPlanIdLength&&/^[a-zA-Z][\w.\-]*$/.test(id);
