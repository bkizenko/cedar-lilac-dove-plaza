/** FAM5: graded stock-aware safeguards for shared-routes (flowFieldVersion 1) worlds. Runtime switches only (nothing saved): tests flip them to prove each rule matters.
 *  births   - births slow in proportion when stored food is under the eating projected until the next expected harvest
 *  backfill - hunting, fishing and foraging are offered above routine work when stored food is under BACKFILL_DAYS days of eating
 *  collapse - empty larder + falling population: every adult takes food work (see foodGuard.ts) */
import {simulationDaySeconds} from './calendarPacing';
export const FAM5_SAFEGUARDS={births:true,backfill:true,collapse:true};
/** (b) stock under this many days of eating at the current population triggers the backfill. */
export const BACKFILL_DAYS=14;
export const BACKFILL_SECONDS=BACKFILL_DAYS*simulationDaySeconds;
/** Work-board urgency for food tasks while the backfill holds: above routine wood and stone (<=185 with bonuses), below construction (235). */
export const BACKFILL_URGENCY=170;
