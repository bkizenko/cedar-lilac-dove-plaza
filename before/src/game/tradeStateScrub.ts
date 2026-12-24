// SAVE2: transient coastal/sea/trade records must never block a whole save.
// validCoastalTradeState (and its five sub-validators) are strict about cross references (actor unit, boat, ids, coordinates). A record that
// goes stale in live play (a voyage whose boat was wrecked, an actor who died at sea, a point drifted past the world edge) used to make the
// entire snapshot invalid, so autosave refused every minute while the last good save went stale. This runs on a SNAPSHOT or LOADED COPY (never the
// live state): a record the validator cannot accept is dropped, units' dangling back-references are cleared, and a genuinely malformed ROOT
// (wrong version, non-array lists, bad scalars) is left untouched so it is still rejected as corruption.
import {validCoastalCommissionState} from './coastalCommission';
import {validSeaExplorationState} from './seaExploration';
import {validDroppedCargoState} from './stolenCargo';
import {validTradeNeedsState,validTradeQuote,type TradeOffer} from './tradeNeeds';
import {validSeaStormState} from './seaStorms';
import {validCoastalTradeState} from './coastalTrade';
import {heldItems} from './traderInteraction';

type Any=any;
interface System{name:string;valid:(s:Any)=>boolean;root?:string;lists:string[];unitField?:string;idsOf?:(list:Any[],key:string)=>Set<number>;keep?:(u:Any)=>boolean}
const ids=(f:(r:Any)=>number)=>(list:Any[])=>new Set<number>(list.map(f));
const SYSTEMS:System[]=[
  {name:'coastalCommissions',valid:validCoastalCommissionState,lists:['coastalCommissions'],unitField:'coastalCommissionId',idsOf:ids(r=>r.id)},
  {name:'seaExploration',valid:validSeaExplorationState,root:'seaExploration',lists:['voyages'],unitField:'seaExplorationId',idsOf:ids(r=>r.id)},
  {name:'droppedCargo',valid:validDroppedCargoState,root:'droppedCargo',lists:['trips','parcels','marks','rest'],unitField:'cargoRecoveryId',idsOf:(l,k)=>k==='trips'?new Set<number>(l.map(t=>t.unitId)):new Set<number>(),keep:u=>u.tradeCargoPending===undefined||(u.tradeCargoPending===true&&u.hp<=0&&!!heldItems(u))},
  {name:'tradeNeeds',valid:validTradeNeedsState,root:'tradeNeeds',lists:['offers','receipts','cooldowns'],unitField:'tradeNeedsId',idsOf:ids(r=>r.id)},
  {name:'seaStorms',valid:validSeaStormState,root:'seaStorms',lists:['storms']},
  {name:'coastalVoyages',valid:validCoastalTradeState,lists:['coastalVoyages'],unitField:'coastalVoyageId',idsOf:ids(r=>r.id)},
];
export const scrubReport:{dropped:string[]}={dropped:[]};
/** Mutates `s` (a snapshot/loaded copy whose units are already copies): replaces invalid lists with the accepted records. Returns the dropped record count. */
export function scrubTradeState(s:Any):number{
  if(!s||typeof s!=='object'||!Array.isArray(s.units))return 0;
  let total=0;
  for(const sys of SYSTEMS){
    try{
      if(sys.valid(s))continue;
      if(sys.root&&s[sys.root]===undefined){for(const u of s.units){if(sys.unitField&&u[sys.unitField]!==undefined)u[sys.unitField]=undefined;if(sys.keep&&!sys.keep(u))u.tradeCargoPending=undefined;}continue;}   // no record at all: every back-reference is dangling
      const parent=sys.root?s[sys.root]:s;
      const absent=!sys.root&&sys.lists.filter(k=>s[k]===undefined);
      if(!parent||typeof parent!=='object'||sys.lists.some(k=>!Array.isArray(parent[k])&&!(absent&&absent.includes(k))))continue;   // malformed root: genuine corruption, still rejected
      // A corrupt price is not a stale reference. Dropping the offer could also
      // discard reserved goods. Leave it intact for the strict trade validator.
      if(sys.name==='tradeNeeds'&&parent.offers.some((o:TradeOffer)=>o&&!validTradeQuote(o)))continue;
      const view=(accepted:Record<string,Any[]>,unitsKept:Any[])=>{const p=sys.root?{...parent,...accepted}:accepted;return {...s,...(sys.root?{[sys.root]:p}:p),units:unitsKept};};
      const unitsFor=(accepted:Record<string,Any[]>)=>{const keepIds=sys.unitField&&sys.idsOf?sys.idsOf(accepted[sys.lists[0]],sys.lists[0]):undefined;
        return s.units.map((u:Any)=>{let c=u;if(sys.unitField&&u[sys.unitField]!==undefined&&!keepIds!.has(u[sys.unitField])){c={...c};c[sys.unitField]=undefined;}if(sys.keep&&!sys.keep(u)){c={...c};c.tradeCargoPending=undefined;}return c;});};
      const accepted:Record<string,Any[]>={};for(const k of sys.lists)accepted[k]=[];
      if(!sys.valid(view(accepted,unitsFor(accepted))))continue;                                      // not repairable by dropping records
      let dropped=0;
      for(const k of sys.lists){for(const rec of parent[k]||[]){accepted[k].push(rec);if(!sys.valid(view(accepted,unitsFor(accepted)))){accepted[k].pop();dropped++;}}}
      // Never discard committed goods to make an invalid cargo mirror pass.
      if(sys.name==='tradeNeeds'&&parent.offers.some((o:TradeOffer)=>
        o&&!accepted.offers.includes(o)&&(o.reserved||o.lines?.length||o.paid)))continue;
      const finalUnits=unitsFor(accepted);
      s.units.forEach((u:Any,i:number)=>{if(finalUnits[i]!==u){if(sys.unitField&&u[sys.unitField]!==undefined&&finalUnits[i][sys.unitField]===undefined)u[sys.unitField]=undefined;if(sys.keep&&finalUnits[i].tradeCargoPending===undefined&&u.tradeCargoPending!==undefined)u.tradeCargoPending=undefined;}});
      if(sys.root)s[sys.root]={...parent,...accepted};else for(const k of sys.lists)if(!(absent&&absent.includes(k)&&!accepted[k].length))s[k]=accepted[k];
      if(dropped){total+=dropped;scrubReport.dropped.push(`${sys.name}:${dropped}`);if(scrubReport.dropped.length>50)scrubReport.dropped.shift();}
    }catch{/* a validator that throws on this shape means the root is malformed: leave it for the real validation to reject */}
  }
  return total;
}
