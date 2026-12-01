/**
 * Settlement motives (claude/DESIGN-languages-civs-settlements.md section 2.2).
 * L0 seam: ids only. Package C1 adds the definitions and pure measures (motives/defs.ts, motives/measure.ts).
 */
export const MOTIVE_IDS=['metal','port','land','exile','famine','defence','prestige','sacred','labour'] as const;
/** M1 metal .. M9 labour, in the order of the design's motive table. */
export type MotiveId=typeof MOTIVE_IDS[number];
