import {BYPRODUCT_KINDS} from '../game/inventoryVolume';
type Report={materialCapacityLiters:number;materialParkedLiters:number;materialReservedLiters:number;seedReserve:{packedLiters:number};materials:{kind:string;name:string;packedLiters:number}[]};
/** Largest consumers of covered material space first, as a share of capacity, so a full store is explained.
 * Straw and chaff are open by-product heaps and never count against the cap, so they are left out. */
export function storageFillers(report:Report):string{
 const cap=Math.max(1,report.materialCapacityLiters),rows=report.materials.filter(m=>!(BYPRODUCT_KINDS as readonly string[]).includes(m.kind)).map(m=>({name:m.name,l:m.packedLiters})).filter(r=>r.l>0);
 if(report.seedReserve.packedLiters>0)rows.push({name:'Seed reserve',l:report.seedReserve.packedLiters});
 if(report.materialParkedLiters>0)rows.push({name:'Parked inputs',l:report.materialParkedLiters});
 if(report.materialReservedLiters>0)rows.push({name:'Reserved outputs',l:report.materialReservedLiters});
 rows.sort((a,b)=>b.l-a.l);
 return rows.length?rows.slice(0,5).map(r=>`${r.name} ${Math.round(r.l/cap*100)}%`).join(' · '):'nothing yet';
}
