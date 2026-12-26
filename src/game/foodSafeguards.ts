/** FAM5: graded stock-aware safeguards for shared-routes (flowFieldVersion 1) worlds. Runtime switches only (nothing saved): tests flip them to prove each rule matters.
 *  births   - births slow in proportion when stored food is under the eating projected until the next expected harvest
 *  backfill - hunting, fishing and foraging are offered above routine work when stored food is under BACKFILL_DAYS days of eating
 *  collapse - empty larder + falling population: every adult takes food work (see foodGuard.ts) */
import {simulationDaySeconds} from './calendarPacing';
export const FAM5_SAFEGUARDS={births:true,backfill:true,collapse:true};
/** (b) stock under this many days of eating at the current population triggers the backfill. */
export const BACKFILL_DAYS=20;
export const BACKFILL_SECONDS=BACKFILL_DAYS*simulationDaySeconds;
/** Work-board urgency for food tasks while the backfill holds: above routine wood and stone (<=185 with bonuses), below construction (235). */
export const BACKFILL_URGENCY=170;

/** FAM6: why the village ate more than it harvested (seed 178642132, pop 50+). Runtime switches only (nothing saved).
 *  cropMix - raw grain needs a cook (18 s per 4 grain, plus water and wood) while tubers and pulses are eaten as they come in; with half the fields on grain the stores filled with raw grain nobody had
 *            time to cook, ready food ran out and the emergency ration burned raw grain at 10 units per unit of nourishment. Auto limits grain to GRAIN_FIELD_SHARE of the fields (more once a mill and an oven stand). */
/** FAM9 holdHearthsWhenUrgent: laying a hearth pulls builders off cooking and delays it ~10 s+. In Auto shared-routes worlds, hearths beyond the floor (autoHearthCap base) wait while ready reserve is under HOLD_RESERVE and a finished hearth has a free cook slot; they are laid when the reserve is healthy or every hearth is occupied. */
export const FAM9_RULES={holdHearthsWhenUrgent:true};export const FAM9_HOLD_RESERVE=240;
export const FAM6_RULES={cropMix:true,cookWood:true,yieldShare:true,cookSlots:true,ration:true,births:true};
/** FAM6 cookWood: every batch at a hearth burns wood. With stored wood under COOK_WOOD_FLOOR and raw food waiting (at least COOK_RAW_WAITING), the nearest tree gets COOK_WOOD_SLOTS hands above every food task: the backfill (170) and the thin-larder tier (180-320) had sent all 51 residents to hunt and fish for 900 s while wood sat at 1 and 480 fish rotted uncooked. */
export const COOK_WOOD_FLOOR=40,COOK_RAW_WAITING=8,COOK_WOOD_SLOTS=2;
export const GRAIN_FIELD_SHARE=.25,GRAIN_FIELD_SHARE_MILLED=.5;
/** FAM6 yieldShare: the planner stopped laying fields at 1.15 times a year's eating on the ideal estimate (every plot sown and tended in time, no loss), yet the same village ran dry in Y3: the harvest is eaten for 1.0-1.4 years
 * before the next one (growing population, drought appetite x1.4), a share goes to rot and to the cooks' limit, and late-sown plots ripen part-way. Shared-routes Auto worlds ask for this share instead. */
export const GROWN_YIELD_SHARE=1.5;
/** FAM6 ration: nourishment per unit of raw food eaten as the last resort (was .1) in shared-routes Auto villages. */
export const FAM6_RAW_RATION=.35;
/** FAM6 births: with the ready reserve at or above FAM6_BIRTH_RESERVE seconds the birth round opens on the family food floor alone (no 2x larder test) and FAM5's coverage never slows it below FAM6_BIRTH_FLOOR: pop sat at 56-60 for 900 s at 450 s of reserve because food (1025) stood just under the floor (1051) and the 480 s line. */
export const FAM6_BIRTH_RESERVE=300,FAM6_BIRTH_FLOOR=.6;
/* FAM6 tried lowering the raw-fish backlog gate (60 to 25 per site): fishing intake halved (recv 178 vs 382 per 150 s) and food sat at 0 for 182 s instead of 37, so it was dropped. */

/** FAM13 releasePockets: Auto-laid hearths, smokehouses and palisades seal small pockets of walkable ground around the hall with people inside (seed 178642132 t7350: 12 of 63 residents, 8 of them idle with "No known reachable work" while 19 fields wanted hands; the fields were in another walk region). In Auto shared-routes worlds, an idle resident who has stood POCKET_SECONDS in a region of at most POCKET_CELLS cells that does not reach the hall is moved to the nearest open ground that does. */
export const FAM13_RULES={releasePockets:true};export const POCKET_CELLS=400,POCKET_SECONDS=20,POCKET_REVIEW=5;
/** A hamlet takes its chance on 300 s. A town has less wild food to fall back on for each mouth, so its families wait for a fuller larder, up to the old 480 s line. */
export const birthLarder=(people:number)=>FAM6_BIRTH_RESERVE+Math.min(180,Math.max(0,people-40)*3);
