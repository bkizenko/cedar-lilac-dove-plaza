/**
 * Settlement motives (claude/DESIGN-languages-civs-settlements.md section 2.2).
 * The ids live here (a leaf module, safe for the save schema to import). Package C1 adds the definitions (defs.ts, light)
 * and the pure measures (measure.ts, reads a live Game: import it directly, it is not re-exported here).
 */
export const MOTIVE_IDS=['metal','port','land','exile','famine','defence','prestige','sacred','labour'] as const;
/** M1 metal .. M9 labour, in the order of the design's motive table. */
export type MotiveId=typeof MOTIVE_IDS[number];
export * from './defs';
