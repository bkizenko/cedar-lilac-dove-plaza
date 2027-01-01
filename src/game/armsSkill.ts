import {FIREARMS} from './arms/firearms';
import {makeReach} from './meleeKinds';
import type {Game} from './sim';
import type {Unit} from './types';
import {SKILL_SPECS,skillAgeYears,skillPerformance,levelWord,type SkillId,type SkillRecord} from './skills';
import {recordPractice} from './skillRuntime';
import {unitCombatRole} from './combatDoctrine';
import {hasShield,meetShield,SHIELD_RULES} from './arms/shields';
import {hash32} from './skills';
import {worthOf} from './arms/quality';
import {combatLevel} from './warfare';
import {toolArm} from './toolWeapons';

/** Bow, spear, blade and shield are four different things to be good at, each learned by using it. The same for every people. */
export type ArmsSkill='bow'|'spear'|'blade'|'shield'|'gunnery'|'artillery'|'unarmed';
export const ARMS_SKILLS:readonly ArmsSkill[]=['bow','spear','blade','shield','gunnery','artillery','unarmed'];
export const ARMS_RULES={
 /** practice one arrow, one blow, one blow taken on the shield is worth, in work-seconds. A real fight teaches several times what the same time at drill does, and it alone makes masters */arrow:34,blow:30,parry:30,/** a hard ride into the enemy */ride:20,
 /** what a hunter already knows of it, and what other fighting teaches */hunting:{bow:.55,spear:.4,blade:0,shield:0,gunnery:.55,artillery:0,unarmed:0} as Record<ArmsSkill,number>,general:.25,
 /** years of fighting before anyone kept count */veteran:.7,
 /** most a master adds to a blow, and turns aside with a shield */blowBonus:.25,/** a practised bowman draws a heavier bow: harder and farther */bowBlow:.4,bowReach:.3,shieldBonus:.3,/** and catches more arrows with it */shieldArrows:.15,
} as const;
const R=ARMS_RULES;let shots=0;
const performance=(u:Unit,s:SkillId)=>skillPerformance(u.skills as SkillRecord|undefined,s,skillAgeYears(u));
/** What this person fights with, as a skill; guns ask for the same eye as a bow. */
export function armsSkillOf(u:Unit):ArmsSkill{
 const role=unitCombatRole(u);if(role==='artillery'||u.type==='gunner')return 'artillery';if(u.range>=8)return role==='gun'?'gunnery':'bow';
 if(role==='spear'||role==='mounted')return 'spear';
 if(u.type==='worker')return u.militia&&u.range>1.8||toolArm(u)?.kind==='spear'?'spear':!toolArm(u)||toolArm(u)!.kind==='hands' as never?'unarmed':'blade';
 return 'blade';
}
/** 0..1: own practice first; hunting and other fighting count for part of it and never make a master. */
export function armsLevel(u:Unit,s:ArmsSkill):number{
 const own=performance(u,s),lent=Math.max(R.hunting[s]*performance(u,'hunting'),R.general*performance(u,'fighting'),R.veteran*combatLevel(u)/5);
 return Math.min(1,Math.max(own,lent)+.25*Math.min(own,lent));
}
export const learnArms=(g:Game,u:Unit,s:ArmsSkill,seconds:number)=>recordPractice(g,u,s,seconds);
export const armsBlow=(u:Unit)=>{const s=armsSkillOf(u);return(1+(s==='bow'||s==='gunnery'?R.bowBlow:R.blowBonus)*armsLevel(u,s))*(unitCombatRole(u)==='mounted'?.9+.3*performance(u,'riding'):1);};
/** How far this person can strike or shoot. */
/** Whoever has one shot and a long load keeps it for the distance at which it is worth something. */
const worthShooting=(u:Unit)=>{const f=u.firearm&&!u.bowAside?FIREARMS[u.firearm]:undefined;return f&&!f.held?(f.half+f.skill*armsLevel(u,'gunnery'))*2.1:Infinity;};
export const reachOf=(u:Unit)=>u.range>=8?Math.min(worthShooting(u),(u.lofting?1.25:1)*u.range*(1+R.bowReach*(armsSkillOf(u)==='bow'?armsLevel(u,'bow'):.5*armsLevel(u,armsSkillOf(u))))):u.range+makeReach(u);
/** A practised shield turns a blow from the front. */
export function shieldTurns(g:Game,u:Unit,frontal:boolean,arrow=false,heavy=false):number{
 if(!frontal||!hasShield(u))return 1;
 const stops=SHIELD_RULES[u.shield!.kind].stops;learnArms(g,u,'shield',R.parry);const met=meetShield(u,arrow,heavy);if(met.broke&&(u.team===0||g.visibleAt(u.x,u.z)))g.addFloater(u.x,u.y+2.4,u.z,'Shield broken','#e7c08a');
 const skill=armsLevel(u,'shield');
 // An arrow sticks in the shield or finds the gap beside it; there is nothing between.
 if(arrow)return hash32(u.id,Math.round(g.state.time*100),shots=(shots+1)%997)/4294967296<(stops+R.shieldArrows*skill)*worthOf(u,'shield')?0:1;
 return met.past/(1+R.shieldBonus*skill);
}
/** One line for the person's card, what they are good at first: "Bow skilled · Spear practised". Beginners show only their best. */
export function armsLine(u:Unit):string{
 const all=ARMS_SKILLS.map(s=>({s,m:armsLevel(u,s)})).filter(x=>x.m>=.05).sort((a,b)=>b.m-a.m),good=all.filter(x=>x.m>=.15);
 const own=all.find(x=>x.s===armsSkillOf(u));
 return (good.length?good:own?[own]:all.slice(0,1)).map(x=>`${SKILL_SPECS[x.s].label} ${levelWord(x.m)}`).join(' · ');
}
