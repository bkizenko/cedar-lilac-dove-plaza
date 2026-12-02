/** Shared personality-sensitive grievance math. Tension is saved on the tribe;
 * distance never deletes the memory of a witnessed intrusion. */
export function grievanceTemper(aggro:number,expand:number,trust:number){
 const clamp=(n:number)=>Math.max(0,Math.min(1,Number.isFinite(n)?n:0));
 const sensitivity=.65+.65*clamp(aggro)+.35*clamp(expand);
 return {sensitivity,warThreshold:.9-.18*clamp(aggro),cooling:(.0006+.0004*clamp(trust))/sensitivity};
}
export function grievanceChange(dt:number,aggro:number,expand:number,trust:number,intruders:number,overlap:number){
 const t=grievanceTemper(aggro,expand,trust);
 return Math.max(0,dt)*(intruders>0?(.006+Math.min(.018,intruders*.004))*t.sensitivity:
   Math.max(0,overlap)*.00035*t.sensitivity-t.cooling);
}
/** BF3: frontier pressure alone (gathering on claimed ground, overlapping claims) cannot start a war in a village's
 * first two game years (year 0-1): a neighbour's grievance tops out just under its war threshold, so the warnings
 * still arrive and later trespass can still provoke a war. Gathering on ground where the village's own claim is
 * at least as strong as the neighbour's is not trespass at all. */
export const FRONTIER_RULES={graceYears:2,graceMargin:.04} as const;
export function frontierGraceCap(time:number,warThreshold:number,yearSeconds=1800){return time<FRONTIER_RULES.graceYears*yearSeconds?warThreshold-FRONTIER_RULES.graceMargin:Infinity;}
