import type {Game} from './sim';
import{inheritedBoatProof}from'./inheritedKnowledge';
import{planBoatProfile,type BoatProfile}from'./ships/profile';
/** Advisory overall render envelopes in metres, including fixed outriggers.
 * Conservative rounded bounds of current meshes, not hull-waterline dimensions.
 * These fields do not change navigation clearance, seats, load, speed or cost. */
export const BOAT_CLASSES={
 riverboat:{name:'River ferry',length:6.6,beam:2.7,seats:5,maxHp:300,speed:1,wood:40,stone:4,cordage:0,seconds:150,waterMeters:0,deliveredGoods:0,loadedMeters:0,wearPerMeter:0},
 scoutCanoe:{name:'Lashed scout canoe',length:4.9,beam:2.1,seats:2,maxHp:180,speed:1.18,wood:24,stone:2,cordage:4,seconds:100,waterMeters:80,deliveredGoods:8,loadedMeters:0,wearPerMeter:.008},
 freightPunt:{name:'Braced freight punt',length:5.9,beam:2.8,seats:8,maxHp:420,speed:.82,wood:64,stone:6,cordage:8,seconds:240,waterMeters:0,deliveredGoods:40,loadedMeters:300,wearPerMeter:.004},
}as const;
/** A rowed hull's pace over a walker's. Water carries the load, so a boat moves its hold faster than people move their backs. */
export const BOAT_STRIDE=2.1;
export type BoatClass=keyof typeof BOAT_CLASSES;
export type NewBoatClass=Exclude<BoatClass,'riverboat'>;
export const BOAT_PRACTICE_RULES={minimumCargoWaterMeters:20,loadedFraction:.2,maximumCounter:1e9,limpHpFraction:.25,minimumConditionSpeed:.65,serviceWorkSeconds:60,serviceMooringMeters:18,serviceCostFraction:.4}as const;
/** planId (SHP2, optional): a service order for a sectional hull, priced on its plan's profile. */
export type HullOrder={version:1;class:NewBoatClass;mode:'build'|'service';boatId?:number;startHp?:number;paid:{wood:number;stone:number;cordage:number};planId?:string};
/** A sectional hull (planId of a yard plan, SHP2) sails on its derived profile; every other boat on its class row. */
export const boatClass=(b:{hullClass?:NewBoatClass;planId?:string}):BoatProfile=>planBoatProfile(b.planId)??BOAT_CLASSES[b.hullClass??'riverboat'];
export function boatClassIssue(g:Game,kind:BoatClass,team=0){if(kind==='riverboat')return null;const own=g.tribe(team).boatPractice,inherited=inheritedBoatProof(g.state,team),p={waterMeters:Math.max(own?.waterMeters||0,inherited.waterMeters),loadedMeters:Math.max(own?.loadedMeters||0,inherited.loadedMeters),deliveredGoods:Math.max(own?.deliveredGoods||0,inherited.deliveredGoods),built:{scoutCanoe:Math.max(inherited.built.scoutCanoe||0,own?.built.scoutCanoe||0),freightPunt:Math.max(inherited.built.freightPunt||0,own?.built.freightPunt||0)},proven:{...inherited.proven,...own?.proven}},s=BOAT_CLASSES[kind];if((p?.waterMeters??0)<s.waterMeters)return`Row ${s.waterMeters} real water metres (${Math.floor(p?.waterMeters??0)} recorded)`;if((p?.loadedMeters??0)<s.loadedMeters)return`Row ${s.loadedMeters} loaded water metres (${Math.floor(p?.loadedMeters??0)} recorded)`;if((p?.deliveredGoods??0)<s.deliveredGoods)return`Deliver ${s.deliveredGoods} real waterborne goods to stores (${Math.floor(p?.deliveredGoods??0)} delivered)`;const built=p?.built[kind]??0;if(built>0&&!p?.proven[kind]&&g.state.boats?.some(b=>b.team===team&&b.hullClass===kind&&b.hp>0))return'Demonstrate the existing prototype with a real waterborne delivery before adopting another hull';return null;}
export function validHullOrder(work:{vessel?:unknown;duration?:unknown;hullOrder?:unknown}){const q=work.hullOrder;if(q===undefined)return true;if(!q||typeof q!=='object'||!work.vessel)return false;const h=q as HullOrder;if(h.version!==1||!['scoutCanoe','freightPunt'].includes(h.class)||!['build','service'].includes(h.mode)||!h.paid||typeof h.paid!=='object')return false;if(h.planId!==undefined&&(h.mode!=='service'||!planBoatProfile(h.planId)))return false;const s:BoatProfile=planBoatProfile(h.planId)??BOAT_CLASSES[h.class];if(h.mode==='build')return h.boatId===undefined&&h.startHp===undefined&&work.duration===s.seconds&&h.paid.wood===s.wood&&h.paid.stone===s.stone&&h.paid.cordage===s.cordage;return Number.isSafeInteger(h.boatId)&&h.boatId!>0&&typeof h.startHp==='number'&&Number.isFinite(h.startHp)&&h.startHp>0&&h.startHp<s.maxHp&&work.duration===BOAT_PRACTICE_RULES.serviceWorkSeconds&&h.paid.wood===Math.max(1,Math.ceil(s.wood*(1-h.startHp/s.maxHp)*BOAT_PRACTICE_RULES.serviceCostFraction))&&h.paid.stone===0&&h.paid.cordage===Math.max(1,Math.ceil(s.cordage*(1-h.startHp/s.maxHp)*BOAT_PRACTICE_RULES.serviceCostFraction));}

export function boatServiceProject(g:Game,id:number){return g.state.haulageProjects?.find(p=>p.work.hullOrder?.mode==='service'&&p.work.hullOrder.boatId===id);}
/** A boat that carries a planId (shipsVersion games) is checked loosely here; sanitizeBoatPlanIds then sets its seats and
 * hit points to its plan's profile, or drops the planId and restores its class row. Without planId: exactly as before. */
export function validBoatClassState(b:{hullClass?:unknown;capacity?:unknown;hp?:unknown;planId?:unknown}){if(b.hullClass!==undefined&&!['scoutCanoe','freightPunt'].includes(String(b.hullClass)))return false;const fin=typeof b.hp==='number'&&Number.isFinite(b.hp)&&b.hp>=0;if(b.planId!==undefined)return fin&&Number.isSafeInteger(b.capacity)&&(b.capacity as number)>=1&&(b.capacity as number)<=64&&(b.hp as number)<=10000;const s=BOAT_CLASSES[b.hullClass as NewBoatClass??'riverboat'];return b.capacity===s.seats&&fin&&(b.hp as number)<=s.maxHp;}

/** Select only useful, earned and actually affordable capacity. No recipe inputs
 * are synthesized for rivals lacking a fibre/cordage supply. */
export function chooseBoatClass(g:Game,team:number,requiredSeats=1):NewBoatClass|undefined{const t=g.tribe(team);for(const kind of ['scoutCanoe','freightPunt']as const){const s=BOAT_CLASSES[kind];if(s.seats<requiredSeats||kind==='freightPunt'&&requiredSeats<=5||boatClassIssue(g,kind,team))continue;if(t.wood>=s.wood&&t.stone>=s.stone&&(t.items?.cordage??0)>=s.cordage)return kind;}return undefined;}
