/** The lessons, in order. What each one says and points at is in src/ui/tutorial/guide.ts; what ends it is in tutorial.ts.
 * Somebody who has never played anything must get through: one thing at a time, done by doing it. */
export type LessonId='look'|'closer'|'home'|'pick'|'food'|'wood'|'roof'|'fire'|'store'|'alone'|'faster'|'winter'|'horn'|'end';
export const LESSONS:readonly LessonId[]=['look','closer','home','pick','food','wood','roof','fire','store','alone','faster','winter','horn','end'];
