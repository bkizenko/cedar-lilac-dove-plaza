import {breadFirst} from './firstYears';
import {reserveSeconds} from './settlement.ts';
import {doing} from './strategy/state';
import {posture} from './fieldIntel';
import {materialBladeDamage,weaponDamage} from './weaponGrades';
import {journeyPermit,spendRaidClaim} from './rulersRuntime';
import {raidGate,militaryBonus} from './societyRuntime';
import {planRivalPairRaid,dispatchPairRaid,isSocietyPeaceMessengerFor} from './rivalActivity';
import {AGE_STAT,UNITS} from './constants';
import {beginWeaponWork} from './warfare';
import {BRONZE_RULES,bronzeAgeIssue} from './bronze';
import {resolveGate} from './extensions';
import {unitEraIssue} from './methodGates';
import {unitItemShortfall,spendUnitItems} from './lateAgeRules';
import {planFoodWithdrawal,commitFoodWithdrawal} from './tradeFood';
import {beginProduction,productionIssue} from './production';
import type {Game} from './sim';
import {rivalDifficulty} from './difficulty';
import type {Building,Unit} from './types';
import {rivalKnows} from './rivalDevelopment';
import {issueGun} from './arms/issueGun';
import {hasTaskCommitment} from './workCommitments';
import {invasionArmyBonus} from './rivalInvasion';

const distance=(a:{x:number;z:number},b:{x:number;z:number})=>Math.hypot(a.x-b.x,a.z-b.z);
const adult=(g:Game,u:Unit)=>u.maturesAt===undefined||u.maturesAt<=g.state.time;
const armed=(u:Unit)=>u.militia||!['worker','leader'].includes(u.type);
const strength=(u:Unit)=>Math.max(.2,u.dmg/10)*Math.min(1,u.hp/Math.max(1,u.maxHp));
/** Hard and above raise armies faster than raw aggression: 1 at Normal and below, 1.64 at Hard, 3.6 at Apocalypse. */
export const rivalArmyScale=(g:Game,team:number)=>{const a=rivalDifficulty(g,team).aggression;return a<=1?a:1+(a-1)*1.6;};
/** However warlike, a people that is in no war keeps two of three grown hands at work. */
export const PEACE_SHARE=.34;
/** With this many seconds of food in store that many of the grown people stand at arms, whatever their ruler is like. */
export const FED_ARMY={food:900,share:.3} as const;
export function rivalMilitaryTarget(g:Game,team:number){
 const t=g.tribe(team),pop=g.state.units.filter(u=>u.team===team&&u.hp>0&&adult(g,u)).length;
 // Equipment and training still cost real goods and take an existing adult out of work.
 const base=Math.min(Math.max(0,pop-4),Math.ceil(Math.max(Math.min(3+t.age*2,Math.max(6,Math.ceil(pop*.24))),Math.ceil(pop*(.12+.14*t.aggro+.06*t.tension)),/* a well-fed people keeps a big army */reserveSeconds(g,team)>=FED_ARMY.food?Math.ceil(pop*FED_ARMY.share):0)*rivalArmyScale(g,team))+militaryBonus(g,team),Math.max(6,Math.ceil(pop*PEACE_SHARE)));
 // War footing (rivalInvasion.ts): a society preparing or fighting a campaign arms a larger share of its adults, still keeping two at work.
 return Math.max(base,Math.min(Math.max(0,pop-2),invasionArmyBonus(g,team)));
}
export const OPERATION_RULES={militaryReadinessHealthRatio:.6,minFoodSeconds:180,/** seconds of eating left after a man is given heavy armour */keepFed:700,guardFraction:.06,raidFraction:.3,localDefenseRadius:55,maxTargets:8,minUtility:1,travelCostPerMeter:.01,defenseWeight:7,/** a mark this many times stronger than the party is left alone */tooStrong:2,nightBonus:.4};
export type RaidMetrics={reward:number;grievance:number;travelCost:number;defenseCost:number;structureCost:number;nightBonus:number;observedDefenders:number;power:number;guards:number};
export type RivalRaidPlan={target:Building;fighters:Unit[];utility:number;reason:string;metrics:RaidMetrics};
function freeWorker(g:Game,u:Unit){return u.hp>=u.maxHp*OPERATION_RULES.militaryReadinessHealthRatio&&u.type==='worker'&&!u.militia&&adult(g,u)&&!hasTaskCommitment(u)&&u.carry===0&&!u.jobLock&&!u.buildOrder&&!u.trade&&!u.tributeJourney&&!u.expedition&&!u.scout&&!u.visit&&!u.foundingJourney&&!u.envoy&&!u.emergency&&!u.recalled&&u.drill==null&&['idle','gather'].includes(u.order);}
/** Armour is not bought with the winter's bread: what the town eats until help can come from the fields stays in the store. */
const foodToSpare=(g:Game,team:number,cost:number)=>reserveSeconds(g,team)*(1-cost/Math.max(cost,g.tribe(team).food))>=OPERATION_RULES.keepFed/Math.max(1,rivalDifficulty(g,team).aggression);
/** Heavy spear infantry at the rival's age: a hoplite (Iron) or pikeman (Classical) is an existing adult kitted from real iron, food and timber at a finished barracks. */
export function heavyEquip(g:Game,team:number,u:Unit,stores:Building[]):boolean{
 const t=g.tribe(team);if(!stores.some(b=>b.type==='barracks'))return false;
 if(riflemanEquip(g,team,u))return true; // ladder E: the Industrial rifle line comes first when rifles and powder are in store
 // RP1: a rival with a methods record is gated by the unit's method; otherwise the age rule as before
 const open=(k:'hoplite'|'pikeman',age:number)=>{const m=resolveGate(g,team,`unit:${k}`);return m===undefined?t.age>=age:m===null;};
 const kind=open('pikeman',3)?'pikeman':open('hoplite',2)?'hoplite':null;if(!kind)return false;
 const d=UNITS[kind];
 const need=d.iron??0;
 if(t.iron<need+4||t.wood<d.wood+20)return false;
 if(!foodToSpare(g,team,d.food))return false;
 const lots=planFoodWithdrawal(g,team,d.food);if(!lots)return false;
 if(!commitFoodWithdrawal(g,team,lots))return false;
 t.iron-=need;t.wood-=d.wood;u.type=kind;u.militia=true;u.range=d.range;u.dmg=weaponDamage('spearman',t.age)*(d.dmg/UNITS.spearman.dmg);u.rof=d.rof;
 u.workReason=`Trained as a ${d.name.toLowerCase()} from real iron — ready to defend`;return true;
}
/** A rival that holds tin and copper and has a finished forge casts bronze, then bronze blades, through the ordinary paid production path. */
export function rivalCastBronze(g:Game,team:number):boolean{
 const t=g.tribe(team);if(bronzeAgeIssue(g,team,'castBronze')!==null)return false; // RP1: the recipe's method when the rival has a record, else the age rule
 const forge=g.state.buildings.find(b=>b.team===team&&b.type==='forge'&&b.hp>0&&g.finished(b));if(!forge)return false;
 if(g.state.production?.projects.some(p=>p.team===team&&['castBronze','castBronzeBlades'].includes(p.recipe)&&!['complete','lost'].includes(p.phase)))return false;
 const recipe=(t.items?.bronze||0)>=BRONZE_RULES.bladeBronze?'castBronzeBlades':(t.items?.tin||0)>=BRONZE_RULES.alloyTin&&t.copper>=BRONZE_RULES.alloyCopper?'castBronze':null;if(!recipe)return false;
 const maker=g.state.units.find(u=>freeWorker(g,u)&&u.team===team&&distance(u,forge)<24);if(!maker)return false;
 if(productionIssue(g,recipe,forge.id,maker.id))return false;
 return beginProduction(g,recipe,forge.id,maker.id);
}
/** Make finite weapons, then equip existing adults; never spawn a soldier. */
export function prepareRivalDefense(g:Game,team:number,reserve:number){
 const t=g.tribe(team);if(breadFirst(g,team))return false;
 if(reserve<450/Math.max(1,rivalDifficulty(g,team).aggression))return false;
 const armedCount=g.state.units.filter(u=>u.team===team&&u.hp>0&&armed(u)&&u.type!=='leader').length;
 if(armedCount>=rivalMilitaryTarget(g,team))return false;
 const stores=g.state.buildings.filter(b=>b.team===team&&g.finished(b)&&['townhall','warehouse','barracks'].includes(b.type));
 const u=g.state.units.find(u=>u.team===team&&freeWorker(g,u)&&stores.some(b=>distance(b,u)<20));
 if(u&&heavyEquip(g,team,u,stores))return true;
 if(u&&issueGun(g,u)){u.workReason='Has a rifle and stands ready';return true;}
 const material=(t.items?.ironBlade||0)>0?'ironBlade':(t.items?.bronzeBlade||0)>0?'bronzeBlade':null;
 if(u&&material){
  t.items![material]!--;const d=UNITS.swordsman;u.militia=true;u.bladeMaterial=material;u.range=d.range;u.dmg=materialBladeDamage(t.age,material);u.rof=d.rof;
  u.workReason='Equipped resident with a '+(material==='ironBlade'?'iron sword':'bronze-edged blade')+' — working and ready to defend';return true;
 }
 if(t.age>=2&&t.iron>=10&&(t.items?.charcoal||0)>0&&!g.state.production?.projects.some(p=>p.team===team&&p.recipe==='forgeIronSwords'&&!['complete','lost'].includes(p.phase))){
  const forge=g.state.buildings.find(b=>b.team===team&&b.type==='forge'&&g.finished(b));const maker=forge&&g.state.units.find(v=>v.team===team&&freeWorker(g,v)&&distance(v,forge)<35);
  if(forge&&maker&&!productionIssue(g,'forgeIronSwords',forge.id,maker.id)&&beginProduction(g,'forgeIronSwords',forge.id,maker.id))return true;
 }
 if(rivalCastBronze(g,team))return true;
 if(u&&(t.spears>0||t.bows>0||(t.blades||0)>0)){
  const kind=t.spears>0?'spearman':t.bows>0?'archer':'swordsman';
  if(kind==='spearman')t.spears--;else if(kind==='archer')t.bows--;else t.blades!--;
  const d=UNITS[kind];u.militia=true;u.range=d.range;u.dmg=weaponDamage(kind,t.age);u.rof=d.rof;
  u.workReason='Equipped resident — working and ready to defend';return true;
 }
 if(t.spears+t.bows+(t.blades||0)>=rivalMilitaryTarget(g,team)-armedCount)return false;
 // A live job whose maker was pulled off the bench (order no longer 'hold') can never progress; pause it so the paid materials are resumed below instead of blocking every later weapon.
 for(const p of g.state.units)if(p.team===team&&p.weaponWork&&!p.weaponWork.paused&&(p.hp<=0||p.order!=='hold'))p.weaponWork.paused=true;
 if(t.wood<26||t.stone<5||g.state.units.some(u=>u.team===team&&u.hp>0&&u.weaponWork&&!u.weaponWork.paused))return false;
 if(t.age>=1&&t.copper>=6&&doing(g.state,team,'arm')&&beginWeaponWork(g,'blade',team))return true; // what the copper was wanted for
 return beginWeaponWork(g,t.aggro>.65?'spear':'bow',team);
}
/** Value known, reachable opportunities against local observed opposition.
 * No remote inventory inspection, global defender count, new troops or free cargo. */
export function planRivalRaid(g:Game,team:number,reserve:number):RivalRaidPlan|null{
 const gate=raidGate(g,team); // society decision layer: only a raid plan strikes, and only its named target
 if(gate&&!gate.allow)return null;
 return planRivalPairRaid(g,team,reserve,gate?.target);
}
export function rivalOperationIntent(g:Game,team:number,reserve:number):'recover'|'trade'|'defend'|'raid'{
 const t=g.tribe(team);
 if(g.state.time<(t.recoveryUntil||0))return 'recover';
 const home=g.campOf(team);
 if(g.state.units.some(u=>u.hp>0&&!isSocietyPeaceMessengerFor(g,u,team)&&g.isFoe(team,u.team)&&distance(u,home)<55))return 'defend';
 if(reserve<OPERATION_RULES.minFoodSeconds)return 'trade';
 if(planRivalRaid(g,team,reserve))return 'raid';
 if(posture(g,team)==='trader'||t.ally||g.state.time<(t.compactUntil||0))return 'trade';
 return reserve<450?'trade':'defend';
}
/** Commit only actual available adults. Guards and productive residents stay home. */
export function dispatchRivalOperation(g:Game,team:number,reserve:number){
 const t=g.tribe(team);
 if(t.lastRaid>0||rivalOperationIntent(g,team,reserve)!=='raid')return false;
 const plan=planRivalRaid(g,team,reserve);if(!plan)return false;
 const permit=journeyPermit(g,team,'raid',plan.target.team);if(permit&&!permit.allow)return false; // rulers: a state needs a claim to strike a peaceful neighbour
 const result=dispatchPairRaid(g,team,reserve,plan.target.team);if(!result.accepted)return false;
 if(permit)spendRaidClaim(g,team,plan.target.team);
 // Relations change only when the actual force reaches hostile territory/contact.
 t.lastRaid=(360+Math.random()*180)/rivalDifficulty(g,team).aggression;t.recoveryUntil=g.state.time+t.lastRaid;
 // Dispatch is not contact with the player. The force may raid another
 // society, turn back, or never reach the village; movement alone emits no alarm.
 return true;
}

/** LATE1 parity: in a ladder E world a rival at the Industrial Age (or with the rifle drill method working) kits an existing adult as a rifleman
 * from the same paid goods the player pays: food, timber, iron and the item kit (rifles and powder). Nothing is granted.
 * LATE2: the same rule for a field gun (one gun in store, powder, food, timber, iron): one gun crew for every four rifle-bearers kept. */
function riflemanEquip(g:Game,team:number,u:Unit):boolean{
 const t=g.tribe(team);if(g.state.ladderE!==1)return false;
 const mine=g.state.units.filter(x=>x.team===team&&x.hp>0),guns=mine.filter(x=>x.type==='fieldGun').length,riflemen=mine.filter(x=>x.type==='rifleman').length;
 const kinds:('tank'|'fieldGun'|'rifleman')[]=[...(g.state.ladderG===1?['tank' as const]:[]),...(guns*4<riflemen+1?['fieldGun','rifleman'] as const:['rifleman','fieldGun'] as const)];
 for(const kind of kinds){
  if(unitEraIssue(g,kind,team))continue;
  const d=UNITS[kind];if(t.iron<(d.iron??0)+4||t.wood<d.wood+20||unitItemShortfall(g,team,kind))continue;
  const lots=planFoodWithdrawal(g,team,d.food);if(!lots||!commitFoodWithdrawal(g,team,lots))continue;
  t.iron-=d.iron??0;t.wood-=d.wood;spendUnitItems(g,team,kind);
  u.type=kind;u.militia=true;if(kind==='tank'){u.maxHp=d.hp;u.hp=d.hp;u.speed=d.speed;u.r=d.r;}u.range=d.range;u.dmg=d.dmg*AGE_STAT[Math.min(AGE_STAT.length-1,t.age)];u.rof=d.rof;
  u.workReason=kind==='tank'?'Drives a tank: ready to defend while there is fuel':kind==='fieldGun'?'Crews a field gun from a real gun, powder and iron — ready to defend':'Trained as a rifleman from real rifles, powder and iron — ready to defend';return true;
 }
 return false;
}
