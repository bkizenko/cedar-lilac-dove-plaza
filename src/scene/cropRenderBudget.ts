/** Presentation only. Near shoots stay individually modelled while older or
 * numerous fields use lighter row segments. Soil/furrows and harvest state are
 * never culled by this budget, and it cannot change planting, yield or saves. */
export type CropQuality='low'|'med'|'high';
export const CROP_RENDER_BUDGET=Object.freeze({
 low:{full:640,low:1500,weeds:300},
 med:{full:1600,low:3200,weeds:900},
 high:{full:3200,low:4992,weeds:1800},
});
export type CropDemand={id:number;sites:number;tier:0|1};
export type CropAdmission={tier:0|1;count:number};
/** Demand is nearest-first. Assign whole fields to the full tier until that
 * quota is reached; then share the lower-detail quota proportionally across
 * all remaining visible fields, rather than dropping everything but the first
 * few fields. Exactly bounded and deterministic (largest remainder in order). */
export function admitCropDetails(demand:readonly CropDemand[],quality:CropQuality){
 const budget=CROP_RENDER_BUDGET[quality],out=new Map<number,CropAdmission>();
 let full=budget.full,lowTotal=0;
 const lower:{id:number;want:number}[]=[];
 for(const f of demand){const n=Math.max(0,Math.floor(f.sites));if(!n)continue;
  if(f.tier===0&&n<=full){out.set(f.id,{tier:0,count:n});full-=n;}
  else{const want=Math.ceil(n/2);lower.push({id:f.id,want});lowTotal+=want;}
 }
 if(lowTotal<=budget.low){for(const f of lower)out.set(f.id,{tier:1,count:f.want});return out;}
 // Reserve one segment for every field when possible; with more fields than
 // slots the nearest fields retain one and the rest retain their soil rows.
 const floor=Math.min(lower.length,budget.low);let remaining=budget.low-floor;
 const denom=lowTotal-lower.length,remainders:{id:number;fraction:number;index:number}[]=[];
 for(let i=0;i<lower.length;i++){const f=lower[i],base=i<floor?1:0;
  const share=denom&&base?(f.want-1)*remaining/denom:0,count=base+Math.floor(share);
  out.set(f.id,{tier:1,count});if(count<f.want)remainders.push({id:f.id,fraction:share-Math.floor(share),index:i});
 }
 const assigned=lower.reduce((n,f)=>n+out.get(f.id)!.count,0);let extra=budget.low-assigned;
 remainders.sort((a,b)=>b.fraction-a.fraction||a.index-b.index);
 for(const r of remainders){if(extra<=0)break;out.get(r.id)!.count++;extra--;}
 return out;
}
/** Even samples across the whole surveyed field, not a truncated first edge.
 * Identity is stable for unchanged count. */
export function cropSampleIndex(index:number,count:number,sites:number){return Math.min(sites-1,Math.floor((index+.5)*sites/count));}
