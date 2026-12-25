import type {Game} from './sim';
import type {Unit} from './types';
import {UNITS} from './constants';
import {WORK_TOOLS,wearWorkTool,type UnitWorkTools,type WorkToolClass,type WorkToolTier} from './workTools';
import {skillAgeYears,skillPerformance,type SkillId,type SkillRecord} from './skills';

/** Anyone who has to fight without a weapon fights with what is in their hands. A work tool is worse than a real weapon of the
 * same metal, better than fists, better still in practised hands, and it wears with every blow. Nothing is conjured: the axe,
 * pick, hoe or fishing spear is the one this person really holds; the working knife goes with the trade that uses one daily. */
export type ToolArm={name:string;kind:'axe'|'pick'|'hoe'|'sickle'|'spear'|'knife'|'mallet'|'stick'|'stone'|'hands';/** blow before strength, age and practice; a trained spearman is 12, a copper blade 16 */damage:number;/** metres added to an arm's length */reach:number;/** share of a shield's cover it ignores */bite:number;skill?:SkillId;cls?:WorkToolClass;farm?:true};
export const BARE_HANDS:ToolArm={name:'Bare hands',kind:'hands',damage:UNITS.worker.dmg,reach:0,bite:0};
/** Edge and weight of the material, against a stone tool. */
export const TOOL_MATERIAL:Record<WorkToolTier|'steel',number>={bone:.88,stone:1,flint:1.08,copper:1.14,bronze:1.38,iron:1.46,steel:1.58};
export const TOOL_ARM_RULES={axe:7.2,pick:6.6,hoe:5.6,sickle:5.8,fishingSpear:7.4,huntingSpear:8,knife:5.2,mallet:5.4,/** whatever lay about */stick:5,stone:4.8,stickReach:.35,
 spearReach:.6,longHaft:.15,pickBite:.35,axeBite:.15,/** most a master of the matching trade adds */practice:.25,/** seconds of ordinary work one blow costs the tool */wearPerBlow:4} as const;
type Holder=Pick<Unit,'type'|'range'|'farmTool'|'farmToolCondition'>&{workTools?:UnitWorkTools;huntOnly?:boolean;profession?:SkillId;militia?:boolean;emergency?:Unit['emergency']};
const farmToolCondition=(u:Holder)=>u.farmTool?u.farmToolCondition??1:0;
/** Someone issued a real weapon does not swing a tool. A paid early spearman keeps the worker's name but has a spear's reach. */
const unarmed=(u:Holder)=>u.type==='worker'&&u.range<=UNITS.worker.range+.01;
const KNIFE_TRADES:ReadonlySet<string>=new Set(['tanning','cooking','hunting','weaving']);
const knifeMetal=(age:number):WorkToolTier|'steel'=>age>=4?'steel':age>=3?'iron':age>=2?'bronze':age>=1?'copper':'flint';
/** What the player has put in this person's hand, by kind. Only while the player moves them; never saved. */
const chosen=new WeakMap<object,string>();
export const chooseTool=(u:object,kind:string|null)=>{if(kind)chosen.set(u,kind);else chosen.delete(u);};
/** The thing in the hand: what was chosen, else the best thing to fight with among what this person holds. */
export function toolArm(u:Holder,age=0):ToolArm|null{const l=toolArms(u,age),want=chosen.get(u);return(want!==undefined?l.find(a=>a.kind===want):undefined)??l[0]??null;}
export const heldTool=toolArm;
/** Everything they could fight with, the best first, bare hands among them. */
export function toolArms(u:Holder,age=0):ToolArm[]{
 if(!unarmed(u))return[];
 const R=TOOL_ARM_RULES,M=TOOL_MATERIAL,out:ToolArm[]=[BARE_HANDS],w=u.workTools;
 if(w?.axe&&w.axe.left>0)out.push({name:WORK_TOOLS[w.axe.id].name,kind:'axe',damage:R.axe*M[WORK_TOOLS[w.axe.id].tier],reach:R.longHaft,bite:R.axeBite,skill:'woodcutting',cls:'axe'});
 if(w?.pickaxe&&w.pickaxe.left>0)out.push({name:WORK_TOOLS[w.pickaxe.id].name,kind:'pick',damage:R.pick*M[WORK_TOOLS[w.pickaxe.id].tier],reach:R.longHaft,bite:R.pickBite,skill:'mining',cls:'pickaxe'});
 if(w?.fishing&&w.fishing.left>0&&w.fishing.id==='fishingSpear')out.push({name:'Fishing spear',kind:'spear',damage:R.fishingSpear*M.bone,reach:R.spearReach,bite:0,skill:'fishing',cls:'fishing'});
 if(u.farmTool&&farmToolCondition(u)>0){
  if(u.farmTool==='stoneHoe')out.push({name:'Stone hoe',kind:'hoe',damage:R.hoe,reach:R.longHaft,bite:0,skill:'farming',farm:true});
  else if(u.farmTool!=='woodenArd')out.push({name:u.farmTool==='ironTools'?'Iron sickle':'Copper sickle',kind:'sickle',damage:R.sickle*M[u.farmTool==='ironTools'?'iron':'copper'],reach:0,bite:0,skill:'farming',farm:true});
 }
 if(u.huntOnly)out.push({name:'Hunting spear',kind:'spear',damage:R.huntingSpear*M[age>=3?'iron':age>=2?'bronze':age>=1?'copper':'flint'],reach:R.spearReach,bite:0,skill:'hunting'});
 if(u.profession&&KNIFE_TRADES.has(u.profession))out.push({name:'Working knife',kind:'knife',damage:R.knife*M[knifeMetal(age)],reach:0,bite:0,skill:u.profession});
 if(u.profession==='building')out.push({name:'Builder\'s mallet',kind:'mallet',damage:R.mallet,reach:0,bite:.1,skill:'building'});
 const grab=u.emergency?.grab;if(grab==='stick')out.push({name:'Stick',kind:'stick',damage:R.stick,reach:R.stickReach,bite:0});else if(grab==='stone')out.push({name:'Stone',kind:'stone',damage:R.stone,reach:0,bite:0});
 return out.sort((a,b)=>b.damage-a.damage);
}
const armOf=(g:Game,u:Unit)=>toolArm(u as Holder,g.tribe(u.team)?.age??0);
/** How much harder this person hits than with fists: the tool, and how well they know it. 1 for anyone with a real weapon. */
export function toolBlow(g:Game,u:Unit):number{
 const a=armOf(g,u);if(!a||a.kind==='hands')return 1;
 return a.damage/BARE_HANDS.damage*toolSkill(g,u);
}
/** What practice with that tool adds, 1 and up. */
export function toolSkill(g:Game,u:Unit):number{
 const a=armOf(g,u);if(!a)return 1;
 const known=a.skill?Math.max(0,Math.min(1,skillPerformance(u.skills as SkillRecord|undefined,a.skill,skillAgeYears(u)))):0;
 return 1+TOOL_ARM_RULES.practice*known;
}
export const toolReach=(u:Unit)=>u.type==='worker'?toolArm(u as Holder)?.reach??0:0;
export const toolBite=(u:Unit)=>u.type==='worker'?toolArm(u as Holder)?.bite??0:0;
/** Every blow is hard use. */
export function wearToolArm(g:Game,u:Unit,wearFarm:(u:Unit,seconds:number)=>unknown){
 const a=armOf(g,u);if(!a||a.kind==='hands')return;
 if(a.cls)wearWorkTool(g,u,a.cls,TOOL_ARM_RULES.wearPerBlow);
 else if(a.farm)wearFarm(u,TOOL_ARM_RULES.wearPerBlow);
}
/** What to show in the hand, and how it is swung. */
export function toolSwing(u:unknown):{item:'axe'|'pick'|'hoe'|'spear'|'hammer';weapon:'blade'|'spear'}|null{
 const a=toolArm(u as Holder);if(!a||a.kind==='hands'||a.kind==='knife'||a.kind==='stone')return null;
 return a.kind==='stick'?{item:'spear',weapon:'blade'}:a.kind==='spear'?{item:'spear',weapon:'spear'}:{item:a.kind==='axe'?'axe':a.kind==='pick'?'pick':a.kind==='mallet'?'hammer':'hoe',weapon:'blade'};
}
