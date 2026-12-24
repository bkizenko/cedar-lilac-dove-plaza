import type {Game} from './sim';
import type {Unit} from './types';
import {SKILL_SPECS,skillAgeYears,skillPerformance,levelWord,type SkillId,type SkillRecord} from './skills';
import {recordPractice} from './skillRuntime';
import {unitCombatRole} from './combatDoctrine';
import {SHIELD_BEARERS} from './combatCounters';
import {combatLevel} from './warfare';
import {toolArm} from './toolWeapons';

/** Bow, spear, blade and shield are four different things to be good at, each learned by using it. The same for every people. */
export type ArmsSkill='bow'|'spear'|'blade'|'shield';
export const ARMS_SKILLS:readonly ArmsSkill[]=['bow','spear','blade','shield'];
export const ARMS_RULES={
 /** practice one arrow, one blow, one blow taken on the shield is worth, in work-seconds */arrow:14,blow:12,parry:12,
 /** what a hunter already knows of it, and what other fighting teaches */hunting:{bow:.55,spear:.4,blade:0,shield:0} as Record<ArmsSkill,number>,general:.25,
 /** years of fighting before anyone kept count */veteran:.7,
 /** most a master adds to a blow, and turns aside with a shield */blowBonus:.25,shieldBonus:.3,
} as const;
const R=ARMS_RULES;
const performance=(u:Unit,s:SkillId)=>skillPerformance(u.skills as SkillRecord|undefined,s,skillAgeYears(u));
/** What this person fights with, as a skill; guns ask for the same eye as a bow. */
export function armsSkillOf(u:Unit):ArmsSkill{
 if(u.range>=8)return 'bow';
 const role=unitCombatRole(u);if(role==='spear'||role==='mounted')return 'spear';
 if(u.type==='worker')return u.militia&&u.range>1.8||toolArm(u)?.kind==='spear'?'spear':'blade';
 return 'blade';
}
/** 0..1: own practice first; hunting and other fighting count for part of it and never make a master. */
export function armsLevel(u:Unit,s:ArmsSkill):number{
 const own=performance(u,s),lent=Math.max(R.hunting[s]*performance(u,'hunting'),R.general*performance(u,'fighting'),R.veteran*combatLevel(u)/5);
 return Math.min(1,Math.max(own,lent)+.25*Math.min(own,lent));
}
export const learnArms=(g:Game,u:Unit,s:ArmsSkill,seconds:number)=>recordPractice(g,u,s,seconds);
export const armsBlow=(u:Unit)=>1+R.blowBonus*armsLevel(u,armsSkillOf(u));
/** A practised shield turns a blow from the front. */
export function shieldTurns(g:Game,u:Unit,frontal:boolean):number{
 if(!frontal||!SHIELD_BEARERS.has(u.type))return 1;
 learnArms(g,u,'shield',R.parry);return 1/(1+R.shieldBonus*armsLevel(u,'shield'));
}
/** One line for the person's card, what they are good at first: "Bow skilled · Spear practised". Beginners show only their best. */
export function armsLine(u:Unit):string{
 const all=ARMS_SKILLS.map(s=>({s,m:armsLevel(u,s)})).filter(x=>x.m>=.05).sort((a,b)=>b.m-a.m),good=all.filter(x=>x.m>=.15);
 const own=all.find(x=>x.s===armsSkillOf(u));
 return (good.length?good:own?[own]:all.slice(0,1)).map(x=>`${SKILL_SPECS[x.s].label} ${levelWord(x.m)}`).join(' · ');
}
