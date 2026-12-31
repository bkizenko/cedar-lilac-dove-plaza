/** What a people is like, as far as it shows in what it does: how warlike, and how careful. Half is the people itself (seeded, for good), half whoever rules it now, so a new ruler changes them.
 *  Most are middling; some are far out on either side. Pure reading, nothing is saved. */
import type {Game} from './sim';
import {villagePersonality} from './villagePersonality';
import {rulerOf} from './rulersRuntime';
export type Temper={/** 0 peaceable .. 1 fierce: how many stand at arms, and at what odds they go to war */bold:number;/** 0 careless .. 1 careful: how much they sow and store beyond need, and how they arm against a threat */wary:number};
const clamp=(n:number)=>Math.max(0,Math.min(1,n));
const known=new WeakMap<Game['state'],{at:number;by:Map<number,Temper>}>();
export function temperOf(g:Game,team:number):Temper{
 let k=known.get(g.state);if(!k||g.state.time<k.at||g.state.time-k.at>30)known.set(g.state,k={at:g.state.time,by:new Map()});const had=k.by.get(team);if(had)return had;
 const p=villagePersonality(g,team),born={bold:(p.boldness-.6)/.8,wary:(p.caution-.8)/.4},r=rulerOf(g,team)?.ruler?.traits;
 const ruler:Temper=r?{bold:clamp(.5+((r.boldness-50)*.4+(r.ambition-50)*.35+(r.cruelty-50)*.25+(r.pride-50)*.15-(r.prudence-50)*.35-(r.mercy-50)*.2)/55),wary:clamp(.5+((r.prudence-50)*.6+(r.paranoia-50)*.4-(r.boldness-50)*.25)/50)}:born;
 const t={bold:clamp(.5*born.bold+.5*ruler.bold),wary:clamp(.5*born.wary+.5*ruler.wary)};k.by.set(team,t);return t;
}
/** Those who stand at arms in peace, as a share of the grown people. The surplus feeds them: a rich people can keep many, a hungry one few, and only a warlike one makes the most of it. */
export const ARMS_SHARE={least:.08,bold:.26,threat:.14,surplus:.14,most:.5,/** seconds of food in store: nothing to spare, and plenty */bare:300,rich:1500,/** below this the army shrinks */hungry:.6} as const;
export function armsShare(t:Temper,/** seconds of food in store */food:number,/** 0..1 */threat:number):number{
 const A=ARMS_SHARE,spare=clamp((food-A.bare)/(A.rich-A.bare)),share=A.least+A.bold*t.bold+A.threat*threat*(.5+.5*t.wary)+A.surplus*spare*(.4+.8*t.bold);return Math.min(A.most,share*(food<A.bare?A.hungry:1));
}
/** Odds a people asks for before it marches, more or less than the usual. */
export const boldOdds=(t:Temper)=>(.5-t.bold)*.7;
