/** Short interface sounds for witnessed events. Never schedule one from a read of the history list.
 * The score stays on its own bus. Times here use the audio clock, even at 8x simulation speed. */
import type { Recipe } from "../scene/audioMix";

export type MomentKind = "ordinary" | "discovery" | "major" | "urgent";
const gap: Record<MomentKind, number> = { ordinary: 9, discovery: 4, major: 5, urgent: 3 };
const priority: Record<MomentKind, number> = { ordinary: 0, discovery: 1, major: 2, urgent: 3 };

/** Separate from the generic horn and bell cooldowns. An alarm can interrupt a find. */
export class MomentGate {
  private last: Partial<Record<MomentKind, number>> = {};
  private until = 0;
  private rank = -1;

  admit(kind: MomentKind, now: number) {
    if (now < this.until && priority[kind] <= this.rank) return false;
    if (now - (this.last[kind] ?? -Infinity) < gap[kind]) return false;
    this.last[kind] = now;
    this.rank = priority[kind];
    this.until = now + (kind === "ordinary" ? .5 : 1.65);
    return true;
  }
}

/** Original "Far bank" call. A4-D5-E5, with A5 answering on historical milestones.
 * Short wood resonance in early settlements. A second ringing partial and lower
 * answering string color the same intervals as the town develops. */
export function momentRecipe(kind: MomentKind, age: number): Recipe {
  if (kind === "ordinary") return [
    {wave:"sine", f0:380, f1:285, atk:.002, dur:.13, gain:.082},
    {wave:"noise", f0:0, filter:"bandpass", fc:1700, q:2, atk:.001, dur:.043, gain:.08}
  ];
  if (kind === "urgent") {
    const pulse: Recipe = [];
    for (const at of [0, .23]) {
      pulse.push(
        {wave:"sine", at, f0:196, f1:98, atk:.006, dur:.31, gain:.34},
        {wave:"triangle", at, f0:392, f1:294, atk:.012, dur:.24, gain:.14},
        {wave:"noise", at, f0:0, filter:"bandpass", fc:920, q:1.3, atk:.003, dur:.092, gain:.19}
      );
    }
    return pulse;
  }
  const notes = kind === "major" ? [440, 587.33, 659.26, 880] : [440, 587.33, 659.26];
  const phrase: Recipe = [];
  notes.forEach((hz, i) => {
    const at = [0, .158, .39, .755][i];
    const sustain = i === notes.length - 1 ? .87 : .49;
    const gain = [.16, .126, .176, .133][i];
    phrase.push(
      {wave:"sine", at, f0:hz, atk:.008, dur:sustain, gain},
      {wave:"sine", at, f0:hz*2.98, atk:.003, dur:.098, gain:gain*.24},
      {wave:"noise", at, f0:0, filter:"bandpass", fc:hz*2, q:2, atk:.002, dur:.042, gain:.048}
    );
    if (age >= 2) phrase.push({wave:"sine", at, f0:hz*2.003, atk:.012, dur:sustain*.76, gain:gain*.19});
  });
  if (age >= 4) phrase.push({wave:"triangle", at:.04, f0:220, filter:"lowpass", fc:650, atk:.096, dur:1.32, gain:.102});
  return phrase;
}
