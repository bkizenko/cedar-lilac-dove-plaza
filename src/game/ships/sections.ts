/**
 * SHP1 sectional design data (claude/DESIGN-discovery-and-empire-abstraction.md 3.2 and 3.6 stage B). Pure data, no Game.
 * A plan is an ordered list of sections: the keel is laid first on a slipway, the shell and decks are built on it, and the
 * propulsion, rig and steering are fitted last. Each section has its own goods and its own work seconds and names the
 * method that must be working before it can be built (methods/defs.ts and methods/defs-ships.ts).
 *
 * deriveHull is pure. SHP2: a launched sectional hull sails on its derived stats (ships/profile.ts feeds boatClass,
 * vesselLoad and designOfBoat); its baseHull class only picks the art and the practice record.
 * Cargo is in carried-load units (carriedLoad.ts; an old hull carries 5 per seat).
 */
import type {SectionDef,Slot,HullMedium} from './schema';
import type {NewBoatClass} from '../boatClasses';
import type {NavalRole} from '../navalClasses';
import {LEGACY_SECTION_DEFS} from './legacy';
import {HULL_SECTIONS,SHIP_PLANS} from './hulls';

export const SLOT_NAMES:Readonly<Record<Slot,string>>={keel:'Keel',shell:'Shell',propulsion:'Propulsion',rig:'Rig',steering:'Steering',deck:'Deck',hold:'Hold',fighting:'Fighting',fittings:'Fittings'};
const S=(d:SectionDef)=>d;
export const SECTION_DEFS:Readonly<Record<string,SectionDef>>=Object.freeze({
 'keel.timber':S({id:'keel.timber',slot:'keel',name:'Timber keel',method:'hull.keelOnSlipway',lengthM:6.5,beamM:.4,draftM:.5,hp:100,seats:0,crew:0,cargo:0,speed:1,seaworthiness:1.1,cost:{wood:18,stone:0,cordage:0,copper:0},workSeconds:60,yard:['slipway'],maxPerHull:1}),
 'shell.plank':S({id:'shell.plank',slot:'shell',name:'Planked strakes',method:'hull.plankedHull',lengthM:0,beamM:2.4,draftM:.3,hp:110,seats:2,crew:0,cargo:10,speed:1,seaworthiness:1,wear:.002,cost:{wood:24,stone:0,cordage:4,copper:0},workSeconds:70,yard:[],maxPerHull:2}),
 'deck.planked':S({id:'deck.planked',slot:'deck',name:'Planked deck',method:'hull.deckBeams',lengthM:0,beamM:0,draftM:0,hp:40,seats:2,crew:0,cargo:4,speed:1,seaworthiness:1.15,boarding:.1,cost:{wood:20,stone:0,cordage:2,copper:0},workSeconds:60,yard:['slipway'],maxPerHull:1}),
 'hold.decked':S({id:'hold.decked',slot:'hold',name:'Decked hold',method:'hull.deckBeams',lengthM:0,beamM:0,draftM:.2,hp:20,seats:0,crew:0,cargo:40,speed:.95,seaworthiness:1,cost:{wood:16,stone:0,cordage:2,copper:0},workSeconds:50,yard:[],maxPerHull:1}),
 'propulsion.oars':S({id:'propulsion.oars',slot:'propulsion',name:'Oar benches',method:'hull.dugout',lengthM:0,beamM:0,draftM:0,hp:10,seats:4,crew:2,cargo:0,speed:1.1,seaworthiness:1,boarding:.2,cost:{wood:8,stone:0,cordage:2,copper:0},workSeconds:40,yard:[],maxPerHull:1}),
 'rig.squareSail':S({id:'rig.squareSail',slot:'rig',name:'Mast and square sail',method:'rig.sail',lengthM:0,beamM:0,draftM:0,hp:10,seats:0,crew:1,cargo:0,speed:1.25,seaworthiness:1,cost:{wood:10,stone:0,cordage:6,copper:0,items:{cloth:3}},workSeconds:50,yard:[],maxPerHull:1}),
 'steering.oar':S({id:'steering.oar',slot:'steering',name:'Steering oar',method:'hull.plankedHull',lengthM:0,beamM:0,draftM:0,hp:0,seats:0,crew:1,cargo:0,speed:1,seaworthiness:1.05,cost:{wood:4,stone:0,cordage:1,copper:0},workSeconds:20,yard:[],maxPerHull:1}),
 ...HULL_SECTIONS,
 ...LEGACY_SECTION_DEFS,
});
export const sectionDef=(id:string)=>Object.hasOwn(SECTION_DEFS,id)?SECTION_DEFS[id]:undefined;

/** Fixed plans the yard proposes (no free-form designer, design section 6). baseHull = the existing class it sails as in SHP1. */
export type PlanTemplate={id:string;name:string;sections:readonly string[];medium:HullMedium;baseHull:NewBoatClass;note:string;/** drawing it borrows, and how much larger */art?:string;scale?:number;/** built to fight */war?:true;/** coal for one voyage */fuel?:number;/** what her engines eat, if not coal */burns?:'motorFuel'|'fuelRod'};
export const PLAN_TEMPLATES:Readonly<Record<string,PlanTemplate>>=Object.freeze({
 ...SHIP_PLANS,
 plankBoat:{id:'plankBoat',name:'Planked rowing boat',sections:['keel.timber','shell.plank','propulsion.oars','steering.oar'],medium:'water',baseHull:'freightPunt',note:'Keel on the slipway, one run of strakes, oar benches and a steering oar'},
 sailTrader:{id:'sailTrader',name:'Decked sailing trader',sections:['keel.timber','shell.plank','shell.plank','deck.planked','hold.decked','rig.squareSail','steering.oar'],medium:'water',baseHull:'freightPunt',note:'Two runs of strakes, a deck over a closed hold, a mast and square sail'},
});
export const planTemplate=(id:string)=>Object.hasOwn(PLAN_TEMPLATES,id)?PLAN_TEMPLATES[id]:undefined;

/** Build phase of a section, from its slot: the keel is laid, the body is built, the gear is fitted. */
export const slotPhase=(slot:Slot):'laying'|'building'|'fitting'=>slot==='keel'?'laying':slot==='propulsion'||slot==='rig'||slot==='steering'||slot==='fittings'?'fitting':'building';

export type SectionCost={wood:number;stone:number;copper:number;iron:number;items:Record<string,number>};
/** Goods a section takes from the stores (cordage is an item). */
export function sectionCost(d:SectionDef):SectionCost{
 const items:Record<string,number>={};if(d.cost.cordage)items.cordage=d.cost.cordage;
 for(const[k,n]of Object.entries(d.cost.items??{}))if(n)items[k]=(items[k]||0)+n;
 return{wood:d.cost.wood,stone:d.cost.stone,copper:d.cost.copper,iron:d.cost.iron??0,items};
}
/** Sum of every section's goods: what a finished hull of this plan has been paid. */
export function planCost(p:Pick<PlanTemplate,'sections'>):SectionCost{
 const out:SectionCost={wood:0,stone:0,copper:0,iron:0,items:{}};
 for(const id of p.sections){const d=sectionDef(id);if(!d)continue;const c=sectionCost(d);out.wood+=c.wood;out.stone+=c.stone;out.copper+=c.copper;out.iron+=c.iron;for(const[k,n]of Object.entries(c.items))out.items[k]=(out.items[k]||0)+n;}
 return out;
}
export const planWorkSeconds=(p:Pick<PlanTemplate,'sections'>)=>p.sections.reduce((n,id)=>n+(sectionDef(id)?.workSeconds??0),0);

export type DerivedHull={lengthM:number;beamM:number;draftM:number;hp:number;seats:number;crew:number;cargo:number;speed:number;seaworthiness:number;
 /** SHP2 */wearPerMeter:number;armour:number;ram:number;boarding:number;missiles:number;hold:number;minimumCrew:number;role:NavalRole};
/** Pure: what the joined sections add up to. Length and beam are the largest section's (a section with envelope 'replace'
 * re-lines them); draft, hit points, seats, crew, cargo, hold and the fighting terms add; speed, seaworthiness and armour
 * multiply; wear adds and is divided by seaworthiness. Role: the last section that names one, else read from the terms. */
export function deriveHull(sections:readonly string[]):DerivedHull{
 const out:DerivedHull={lengthM:0,beamM:0,draftM:0,hp:0,seats:0,crew:0,cargo:0,speed:1,seaworthiness:1,wearPerMeter:0,armour:1,ram:0,boarding:0,missiles:0,hold:0,minimumCrew:1,role:'hauler'};
 let wear=0,role:NavalRole|undefined;
 for(const id of sections){const d=sectionDef(id);if(!d)continue;
  if(d.envelope==='replace'){out.lengthM=d.lengthM;out.beamM=d.beamM;}else{out.lengthM=Math.max(out.lengthM,d.lengthM);out.beamM=Math.max(out.beamM,d.beamM);}
  out.draftM+=d.draftM;out.hp+=d.hp;out.seats+=d.seats;out.crew+=d.crew;out.cargo+=d.cargo;out.speed*=d.speed;out.seaworthiness*=d.seaworthiness;
  out.armour*=d.armour??1;out.ram+=d.ram??0;out.boarding+=d.boarding??0;out.missiles+=d.missiles??0;out.hold+=d.hold??d.cargo;wear+=d.wear??0;if(d.role)role=d.role;}
 out.wearPerMeter=out.seaworthiness>0?wear/out.seaworthiness:wear;out.minimumCrew=Math.max(1,out.crew);
 out.role=role??(out.ram>=1?'rammer':out.boarding>=1?'boarder':out.missiles>=1?'patrol':'hauler');
 return out;
}
/** Plan shape problems (unknown sections, more than maxPerHull, keel not first). Empty = sound. */
export function planProblems(p:Pick<PlanTemplate,'id'|'sections'>):string[]{
 const out:string[]=[],n=new Map<string,number>();
 for(const id of p.sections){const d=sectionDef(id);if(!d){out.push(`${p.id}: unknown section ${id}`);continue;}n.set(id,(n.get(id)||0)+1);if(n.get(id)!>d.maxPerHull)out.push(`${p.id}: too many ${id}`);}
 if(sectionDef(p.sections[0]??'')?.slot!=='keel')out.push(`${p.id}: the keel must be laid first`);
 return out;
}
