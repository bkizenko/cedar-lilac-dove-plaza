import {campaignDeaths} from './campaignHistory';
import {recordLoss,type FatalCause} from './losses';
/** DEATH1: say why a villager died. Needs (hunger, thirst, cold, illness) kill quietly; the player only saw "Hunger takes a villager" or nothing.
 *  Pure read at the moment hp reaches 0, once per body, team 0 only. Picks the need furthest past its grace period. */
import type {Game} from './sim';
import type {Unit} from './types';
import {SURVIVAL_RULES} from './survivalNeeds';
export const DEATH_RULES={hungerGraceSeconds:60,hungerFatalSeconds:160} as const;
export type DeathCause='thirst'|'cold'|'hunger'|'illness'|'other';
const noted=new WeakSet<Unit>();
/** A snapshot retains bodies after death. A new object identity must not create a second loss. */
export function restoreReportedDeaths(units:Unit[],previous?:Unit[]){
 const known=previous&&new Set(previous.filter(u=>noted.has(u)).map(u=>u.id));
 for(const u of units)if(u.hp<=0&&u.team===0&&(!known||known.has(u.id)))noted.add(u);
}
export function deathCauseOf(u:Unit):DeathCause{
 const R=SURVIVAL_RULES;
 const score:Record<Exclude<DeathCause,'other'>,number>={
  thirst:Math.max(0,(u.thirstSeconds??0)-R.thirstGraceSeconds)/R.thirstFatalExposureSeconds,
  cold:Math.max(0,(u.coldSeconds??0)-R.coldGraceSeconds)/R.coldFatalExposureSeconds,
  hunger:Math.max(0,(u.hunger??0)-DEATH_RULES.hungerGraceSeconds)/DEATH_RULES.hungerFatalSeconds,
  illness:u.sickUntil?.1:0};
 let best:DeathCause='other',top=.02;
 for(const k of Object.keys(score) as (keyof typeof score)[])if(score[k]>top){top=score[k];best=k;}
 return best;
}
const FIX:Record<Exclude<DeathCause,'other'>,string>={
 thirst:'water ran short: put people on carrying water; far from a river, dig a well',
 cold:'cold got them: light a hearth with wood in store, make clothes, build huts',
 hunger:'they went hungry: raw grain, fish and meat do not count as meals until cooked or milled, so build a hearth (and oven or grinding stone)',
 illness:'illness: crowding, foul water or too many animals; build housing and keep water clean'};
/** Call once per tick before dead units are dropped. Returns the banner text, or null. */
export function reportDeaths(g:Game):string|null{
 const dead=g.state.units.filter(u=>u.hp<=0&&u.team===0&&u.type!=='leader'&&!noted.has(u));
 if(!dead.length)return null;
 const by=new Map<FatalCause,number>();
 for(const u of dead){noted.add(u);const c=recordLoss(g.state,u);campaignDeaths(g.state,c);if(u.type!=='worker')continue;by.set(c,(by.get(c)||0)+1);}
 let text:string|null=null;
 for(const [c,n] of by){if(c==='other'||c==='age'||c==='combat'||c==='unrest'||c==='wildlife')continue;text=`${n===1?'A villager died':`${n} villagers died`}: ${FIX[c]}`;break;}
 return text;
}
