import {FORMATION_PROFILES,eased,type FormationKind} from './formations';
/** One counter table for every people and every age. Each term is a plain multiplier with a reason a player can read and learn.
 * They come from how people really fought: reach against horses, shields against arrows, a run-up against loose foot,
 * shot against packed ranks, the high ground, the open flank, and many hands around one man. */
export type CombatRole='civilian'|'spear'|'blade'|'archer'|'gun'|'artillery'|'skirmisher'|'mounted'|'commander'|'warden';
export const ROLE_OF:Record<string,CombatRole>={worker:'civilian',spearman:'spear',swordsman:'blade',archer:'archer',arquebusier:'gun',rifleman:'gun',gunner:'civilian',fieldGun:'artillery',tank:'artillery',ranger:'skirmisher',hoplite:'spear',pikeman:'spear',cavalry:'mounted',leader:'commander',warden:'warden'};
export const roleOfType=(type:string):CombatRole=>ROLE_OF[type]||'civilian';
/** Fighters who carry a shield as part of their kit. */
export const SHIELD_BEARERS:ReadonlySet<string>=new Set(['swordsman','hoplite','warden']);
export type CombatFacts={role:CombatRole;speed:number;armoured:boolean;/** attacks from range this hit */ranged:boolean;formation?:FormationKind;cohesion:number;morale:number;advancing:boolean;
 /** Carries a shield. */shield?:boolean;/** Weapon outreaches a horse and rider. */longReach?:boolean;/** Share of a shield's cover the weapon ignores: picks and axes. */bite?:number;/** Broken and running: no guard, no shield, no ranks. */routed?:boolean};
/** What the ground and the moment add to one blow; every field is optional and absent means nothing special. */
export type StrikeFacts={/** friends close behind the striker in the ranks, 0 to 3 */backed?:number;/** the target has a neighbour at each shoulder */shoulders?:boolean;/** first men of a wedge going forward */tip?:boolean;/** came at a run on foot, and not onto set spears */rush?:boolean;/** struck from beside or behind the front of the whole company */flank?:boolean;/** a shooter with friends holding the ground in front */covered?:boolean;side?:'front'|'side'|'rear';/** metres the attacker stands above the target */height?:number;/** enemies already in reach of the target */around?:number;/** the attacker arrived at a run */charge?:boolean;/** how heavy that run is, 1 as a rule */weight?:number;/** friends of the target packed within arm's length */packed?:number;/** metres between the two */distance?:number};
export const COUNTER_RULES={
 /** Per-hit total stays inside this band however many terms stack. */
 floor:.3,ceiling:3,
 spearVsMounted:1.7,pikeVsMounted:2,formedSpearsBreakCharge:.65,mountedVsFoot:1.4,
 mountedVsRanged:1.9,mountedVsCivilian:1.5,charge:1.7,
 bladeVsSpear:1.35,footVsShooters:1.4,spearVsShooters:1.3,lightPointVsShield:.65,pikeOutreach:1.15,
 rangedVsUnarmoured:1.5,rangedVsMounted:1.1,rangedVsArmoured:.75,rangedVsShield:.6,closeShooting:.8,coveredShooting:1.7,
 skirmisherVsSlowHeavy:1.25,slowHeavySpeedRatio:.9,
 shotVsShield:1.6,shotVsPacked:1.5,shotVsLoose:.8,
 cannonVsPacked:1.6,cannonVsLoose:.6,cannonVsHorse:.55,cannonClose:.4,cannonCloseMeters:6,packedAt:2,looseAt:0,
 backedEach:.07,shoulders:.84,tip:1.3,rush:1.35,flankBlow:1.6,sideBlow:1.25,rearBlow:1.6,heightPerMeter:.06,heightLimit:.25,aroundFrom:3,aroundEach:.12,aroundLimit:1.36,
 /** Morale and cohesion band. */
 moraleLow:.8,moraleHigh:1.05,
} as const;
export type Matchup={multiplier:number;reasons:string[]};
const heavy=(f:CombatFacts)=>f.role==='blade'||f.role==='warden'||f.armoured&&f.speed<5;
const shooter=(f:CombatFacts)=>f.role==='archer'||f.role==='skirmisher'||f.role==='gun'||f.role==='artillery';
const pct=(m:number)=>`×${m.toFixed(2)}`;
/** Role-versus-role terms plus the moment of the blow; formation and nerve terms live in formationModifier. */
export function counterMatchup(a:CombatFacts,d:CombatFacts,s:StrikeFacts={}):Matchup{
 const R=COUNTER_RULES,reasons:string[]=[];let m=1;
 const add=(factor:number,why:string)=>{m*=factor;reasons.push(`${why} ${pct(factor)}`);};
 const front=!d.routed&&(s.side===undefined||s.side==='front');
 if(a.ranged){
  const cannon=a.role==='artillery',gun=a.role==='gun';
  if(cannon){
   if(s.distance!==undefined&&s.distance<R.cannonCloseMeters)add(R.cannonClose,'Too close for the gun crew');
   if((s.packed??0)>=R.packedAt&&d.role!=='mounted')add(R.cannonVsPacked,'Cannon fire into packed ranks');
   else if(d.role==='mounted')add(R.cannonVsHorse,'Horses are hard to hit with a cannon');
   else if(s.packed!==undefined&&s.packed<=R.looseAt)add(R.cannonVsLoose,'Cannon fire at scattered men');
  }else if(gun){
   if(d.shield||d.armoured)add(R.shotVsShield,'Shot goes through shields and armour');
   if((s.packed??0)>=R.packedAt)add(R.shotVsPacked,'Volleys into packed ranks');
   else if(s.packed!==undefined&&s.packed<=R.looseAt)add(R.shotVsLoose,'Shots at scattered men');
  }else{
   if(d.shield&&front)add(R.rangedVsShield,'Shields stop arrows');
   else if(d.armoured)add(R.rangedVsArmoured,'Arrows glance off armour');
   else if(d.role==='mounted')add(R.rangedVsMounted,'Arrows at horses');
   else add(R.rangedVsUnarmoured,'Arrows against unshielded foes');
   if(s.distance!==undefined&&s.distance<3)add(R.closeShooting,'Too close to shoot well');
  }
 }else{
  if(a.role==='spear'&&d.role==='mounted')add(a.longReach?R.pikeVsMounted:R.spearVsMounted,'Spears against cavalry');
  if(a.role==='mounted'&&d.role==='spear'&&d.formation&&d.cohesion>=.5&&front)add(eased(R.formedSpearsBreakCharge,d.cohesion),'Formed spears break the charge');
  else if(a.role==='mounted'&&s.charge)add(1+(R.charge-1)*(s.weight??1),'Charge at a run');
  if(a.role==='mounted'&&(d.role==='blade'||d.role==='warden'))add(R.mountedVsFoot,'Riders strike down at men on foot');
  if(a.role==='mounted'&&shooter(d))add(R.mountedVsRanged,'Riders run down shooters');
  if(a.role==='mounted'&&d.role==='civilian')add(R.mountedVsCivilian,'Riders among townsfolk');
  if((a.role==='blade'||a.role==='warden')&&d.role==='spear')add(R.bladeVsSpear,'Swords get inside the spears');
  if((a.role==='blade'||a.role==='warden')&&shooter(d))add(R.footVsShooters,'Shooters caught hand to hand');
  if(a.role==='spear'&&shooter(d))add(R.spearVsShooters,'Shooters caught hand to hand');
  if(a.longReach&&a.role==='spear'&&!d.longReach&&!shooter(d)&&d.role!=='mounted'&&front&&(s.side==='front'||s.side===undefined))add(R.pikeOutreach,'Pikes strike first');
  if((a.role==='civilian'||a.role==='spear'&&!a.shield&&!a.longReach)&&d.shield&&front)add(R.lightPointVsShield+(1-R.lightPointVsShield)*(a.bite??0),'Shields turn light weapons');
 }
 if(!a.ranged){
  if(s.rush)add(R.rush,'Came at a run');if(s.tip)add(R.tip,'Point of the wedge');if(s.backed&&!d.routed)add(1+R.backedEach*s.backed,'Ranks behind push on');
  if(s.shoulders&&front&&!s.flank)add(R.shoulders,'Shoulder to shoulder');
 }
 if(a.ranged&&a.role!=='artillery'&&s.covered)add(R.coveredShooting,'Shooting from behind a line');
 if(a.role==='skirmisher'&&heavy(d)&&d.speed<=a.speed*R.slowHeavySpeedRatio)add(R.skirmisherVsSlowHeavy,'Skirmisher outpaces a slow heavy foe');
 if(s.flank&&!a.ranged)add(R.flankBlow,'Taken in the flank');
 else if(s.side==='side')add(R.sideBlow,'Hit from the side');
 if(s.side==='rear'&&!(s.flank&&!a.ranged))add(R.rearBlow,'Hit from behind');
 if(s.height!==undefined&&Math.abs(s.height)>=1){const h=Math.max(-R.heightLimit,Math.min(R.heightLimit,s.height*R.heightPerMeter));add(1+h,h>0?'Higher ground':'Fighting uphill');}
 if(!a.ranged&&(s.around??0)>=R.aroundFrom)add(Math.min(R.aroundLimit,1+R.aroundEach*((s.around??0)-R.aroundFrom+1)),'Many against one');
 return {multiplier:m,reasons};
}
/** Cohesion/formation/morale terms for one hit, from the attacker's group and the target's group. */
export function formationModifier(a:CombatFacts,d:CombatFacts,mounted:boolean,strike:StrikeFacts={}):Matchup{
 const R=COUNTER_RULES,reasons:string[]=[];let m=1;
 const add=(factor:number,why:string)=>{if(Math.abs(factor-1)<.005)return;m*=factor;reasons.push(`${why} ${pct(factor)}`);};
 if(a.formation){
  const p=FORMATION_PROFILES[a.formation],off=a.formation==='wedge'&&!a.advancing?1:p.offense;
  add(eased(off,a.cohesion),`${p.name} offense (${Math.round(a.cohesion*100)}% cohesion)`);
 }
 const moraleOf=(f:CombatFacts)=>R.moraleLow+(R.moraleHigh-R.moraleLow)*Math.max(0,Math.min(1,f.morale));
 if(a.formation)add(moraleOf(a),a.morale<.25?'Wavering morale':'Morale');
 // Ranks protect the front of a group, not its back, and not men who have broken.
 if(d.formation&&!d.routed&&strike.side!=='rear'&&!(strike.flank&&!a.ranged)){
  const p=FORMATION_PROFILES[d.formation],held=a.ranged?p.takenRanged:mounted?p.takenMounted:p.takenMelee,
   // A wedge driven at a run goes between the shields.
   base=!a.ranged&&a.formation==='wedge'&&a.advancing?1+(held-1)*(1-a.cohesion):held;
  add(eased(base,d.cohesion),`${p.name} ${a.ranged?'against arrows':mounted?'against riders':'in melee'} (${Math.round(d.cohesion*100)}% cohesion)`);
  if(d.morale<.25)add(1.1,'Wavering defenders');
 }
 return {multiplier:m,reasons};
}
export function combinedMatchup(a:CombatFacts,d:CombatFacts,use:{counters:boolean;formations:boolean}={counters:true,formations:true},strike:StrikeFacts={}):Matchup{
 const c=use.counters?counterMatchup(a,d,strike):{multiplier:1,reasons:[]},f=use.formations?formationModifier(a,d,a.role==='mounted',strike):{multiplier:1,reasons:[]};
 const total=Math.max(COUNTER_RULES.floor,Math.min(COUNTER_RULES.ceiling,c.multiplier*f.multiplier));
 return {multiplier:total,reasons:[...c.reasons,...f.reasons]};
}
