/**
 * SHP2 legacy plans: every existing hull class (boatClasses.ts BOAT_CLASSES) and ship design (navalClasses.ts
 * SHIP_DESIGNS) written as a plan of sections (claude/DESIGN-discovery-and-empire-abstraction.md 3.2 compatibility rule).
 *
 * - A legacy hull class is one section (stage A of design section 3.6: one hull made whole at a dock bench).
 * - A legacy ship design is its base hull section plus one fit section that adds the fighting terms, the hold, the
 *   minimum crew and the rest of the commission's goods and work, and re-lines the envelope (envelope:'replace').
 *
 * Read-only reference data: not offered by the yard, not a valid saved hull plan. The numbers are written out (not
 * generated from the old tables) so scripts/ships-derive-legacy.test.mjs is a real check that deriveHull reproduces
 * today's seats, hit points, speed, wear, carrying room, cost, work, envelope and fighting terms.
 * Cargo is in the carried-load units of carriedLoad.ts: an old hull carries 5 per seat (boatCargoUnitsPerSeat).
 */
import type {SectionDef,HullMedium} from './schema';
import type {BaseHull} from '../navalClasses';

const S=(d:SectionDef)=>d;
const hull=(id:BaseHull,name:string,lengthM:number,beamM:number,hp:number,seats:number,speed:number,wood:number,stone:number,cordage:number,workSeconds:number,wear:number)=>
 S({id:`legacy.hull.${id}`,slot:'keel',name,method:'hull.dugout',lengthM,beamM,draftM:.3,hp,seats,crew:0,cargo:seats*5,hold:0,speed,seaworthiness:1,
  cost:{wood,stone,cordage,copper:0},workSeconds,yard:[],maxPerHull:1,wear});
type Fit={id:string;name:string;method:string;role:NonNullable<SectionDef['role']>;lengthM:number;beamM:number;armour:number;ram:number;boarding:number;missiles:number;hold:number;crew:number;
 cost:{wood:number;stone:number;cordage:number;copper:number};workSeconds:number;yard:SectionDef['yard']};
const fit=(f:Fit)=>S({id:`legacy.fit.${f.id}`,slot:f.role==='hauler'?'hold':'fighting',name:f.name,method:f.method,lengthM:f.lengthM,beamM:f.beamM,draftM:0,envelope:'replace',
 hp:0,seats:0,crew:f.crew,cargo:0,hold:f.hold,speed:1,seaworthiness:1,armour:f.armour,ram:f.ram,boarding:f.boarding,missiles:f.missiles,role:f.role,
 cost:f.cost,workSeconds:f.workSeconds,yard:f.yard,maxPerHull:1});

export const LEGACY_SECTION_DEFS:Readonly<Record<string,SectionDef>>=Object.freeze(Object.fromEntries([
 hull('riverboat','River ferry hull',6.6,2.7,300,5,1,40,4,0,150,0),
 hull('scoutCanoe','Lashed scout canoe hull',4.9,2.1,180,2,1.18,24,2,4,100,.008),
 hull('freightPunt','Braced freight punt hull',5.9,2.8,420,8,.82,64,6,8,240,.004),
 // Fit sections: the commission's goods and work beyond its base hull's own.
 fit({id:'warCanoe',name:'War canoe fit',method:'hull.dugout',role:'raider',lengthM:5.2,beamM:1.8,armour:1.2,ram:0,boarding:.7,missiles:.8,hold:4,crew:2,cost:{wood:2,stone:0,cordage:2,copper:0},workSeconds:10,yard:[]}),
 fit({id:'riverPatrol',name:'River patrol fit',method:'hull.dugout',role:'patrol',lengthM:6.8,beamM:2.8,armour:1,ram:.2,boarding:.8,missiles:1.2,hold:8,crew:3,cost:{wood:6,stone:1,cordage:4,copper:0},workSeconds:20,yard:['breakwater']}),
 fit({id:'longship',name:'Longship fit',method:'hull.plankedHull',role:'boarder',lengthM:6.4,beamM:2.4,armour:.95,ram:.25,boarding:1.3,missiles:.8,hold:10,crew:5,cost:{wood:20,stone:0,cordage:8,copper:0},workSeconds:20,yard:['breakwater','slipway']}),
 fit({id:'galley',name:'Ram galley fit',method:'hull.plankedHull',role:'rammer',lengthM:7.4,beamM:2.3,armour:.85,ram:1.3,boarding:.6,missiles:.7,hold:6,crew:6,cost:{wood:66,stone:4,cordage:14,copper:10},workSeconds:140,yard:['breakwater','slipway','drydock']}),
 fit({id:'sunCog',name:'Sea cog fit',method:'hull.cog',role:'hauler',lengthM:11.5,beamM:4.2,armour:.9,ram:0,boarding:.35,missiles:.3,hold:90,crew:5,cost:{wood:126,stone:8,cordage:26,copper:0},workSeconds:220,yard:['breakwater','slipway','drydock']}),
 fit({id:'greatGalley',name:'Great galley fit',method:'hull.merchantHull',role:'rammer',lengthM:13,beamM:3,armour:.75,ram:1.7,boarding:.8,missiles:.9,hold:10,crew:8,cost:{wood:176,stone:18,cordage:32,copper:30},workSeconds:320,yard:['breakwater','slipway','drydock','lighthouse','navalStores']}),
 fit({id:'knarr',name:'Cargo knarr fit',method:'hull.merchantHull',role:'hauler',lengthM:6.6,beamM:3.1,armour:1,ram:0,boarding:.3,missiles:.2,hold:44,crew:3,cost:{wood:36,stone:2,cordage:10,copper:0},workSeconds:60,yard:['breakwater','slipway']}),
].map(d=>[d.id,d])));

export type LegacyPlan={id:string;name:string;sections:readonly string[];medium:HullMedium;baseHull:BaseHull;source:{table:'BOAT_CLASSES'|'SHIP_DESIGNS';id:string}};
const boat=(id:BaseHull,name:string):LegacyPlan=>({id:`legacy.${id}`,name,sections:[`legacy.hull.${id}`],medium:'water',baseHull:id,source:{table:'BOAT_CLASSES',id}});
const design=(id:string,name:string,base:BaseHull):LegacyPlan=>({id:`legacy.${id}`,name,sections:[`legacy.hull.${base}`,`legacy.fit.${id}`],medium:'water',baseHull:base,source:{table:'SHIP_DESIGNS',id}});
export const LEGACY_PLANS:Readonly<Record<string,LegacyPlan>>=Object.freeze(Object.fromEntries([
 boat('riverboat','River ferry'),boat('scoutCanoe','Lashed scout canoe'),boat('freightPunt','Braced freight punt'),
 design('warCanoe','War canoe','scoutCanoe'),design('riverPatrol','River patrol boat','riverboat'),design('longship','Longship','freightPunt'),
 design('galley','Ram galley','freightPunt'),design('sunCog','Sea cog','freightPunt'),design('greatGalley','Great galley','freightPunt'),design('knarr','Cargo knarr','freightPunt'),
].map(p=>[p.id,p])));
export const legacyPlan=(id:string)=>Object.hasOwn(LEGACY_PLANS,id)?LEGACY_PLANS[id]:undefined;
