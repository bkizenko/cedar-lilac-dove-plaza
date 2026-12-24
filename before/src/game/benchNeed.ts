/** When is a second workshop of the same kind worth its timber? Only when the benches that stand cannot get through the real queue in time.
 *  One shelter holds several batches at once (production.productionSlots), so one sewing shelter clothes a village; pure arithmetic shared by the clothing,
 *  wool and town planners. */
export const BENCH_RULES={/** walking to the stores, laying out and carrying the piece back */handlingSeconds:45,/** share of the time a bench is really staffed (nights, meals, harvest) */staffed:.6} as const;
/** Batches one shelter finishes within `windowSeconds`. */
export const batchesPerBench=(workSeconds:number,slots:number,windowSeconds:number)=>Math.max(1,Math.floor(slots*windowSeconds*BENCH_RULES.staffed/(workSeconds+BENCH_RULES.handlingSeconds)));
/** Shelters needed to finish `batches` within the window; at least one when there is anything to do. */
export const benchesNeeded=(batches:number,workSeconds:number,slots:number,windowSeconds:number)=>batches<=0?0:Math.ceil(batches/batchesPerBench(workSeconds,slots,windowSeconds));
