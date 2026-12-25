/**
 * H1 injuries and healers (claude/MASTER-BACKLOG-RECONCILED.md PPL-09).
 *
 * Optional saved state `state.injuries`, created by the new-game option injuriesVersion 1. Absent = off: the tick hook returns at
 * once, so old saves and default games are unchanged (SAVE_VERSION stays 17).
 *
 * PAR1: every society is observed and every society's adults tend its own wounded (the player and each rival tribe; raiders, team 3, are war
 * parties with no stores and are left out). Rivals follow the same rules with the simple policy 'any free adult nearby tends the wound'; their
 * supplies and counters live in state.injuries.teams[team]. Only the player's events reach the village log and life feed.
 *
 * Nothing here touches a damage source. The tick OBSERVES the societies: a sudden fall in hit points (combat, the D2 fire
 * hurt, anything else) or a low-hp spell from cold, thirst or hunger opens a Wound on that person, labelled by the best-fitting
 * cause. Building collapse (forces layer) is the one source applied here: people inside or beside a building that collapsed since
 * the last check may be hurt, never killed (hp stays at 1 or above).
 *
 * Care is a skill learned by practice (skills.ts 'healing', no research): any healthy adult nearby can tend a wound, the person with
 * the most healing practice is preferred, and each tending banks healing practice for the tender. Care needs supplies kept in the
 * state: herbs (gathered by the healer), poultices (two herbs), bandages (one real cloth from the society stock makes three).
 * Without supplies a healer can only clean the wound. Care, food, rest and a roof shorten the healing and lower infection.
 *
 * How long (healSpan): a light wound days, a middling one about a season, a grave one up to two, and never longer, whatever else goes on.
 * A dirty wound left alone may go septic: healing stops while it lasts, hit points drain to a floor, and one nobody ever tended can kill.
 * Now and then a grave wound leaves a limp or a lost hand (Unit.lame): slower for good at walking or at handwork, and still at work.
 * The skills model only mirrors the open wound; until 2026-12-24 every wound also added a permanent mark there, so after four or five
 * old wounds a healthy person was shown as "still recovering" for life. healRules marks a state whose old marks have been cleared.
 *
 * Deterministic (hash of seed, unit, time; no Math.random, no wall clock). Hard caps on every list.
 */
import {hospitalCare} from './ages/serving';
import type {Game} from './sim';
import type {GameState,Unit} from './types';
import {registerTickHook,registerStateSanitizer} from './extensions';
import {skillsEnabled,unitRecord,ensureRecord,recordPractice,unitSkillSpeed} from './skillRuntime';
import {entryMastery,levelWord} from './skills';
import {isDependent} from './settlement';
import {isRivalTeam} from './factions';
import {lifeEvent} from './communities';
import {recentAnimalHit} from './megafauna';
import {seasonSecondsOf,simulationDaySeconds} from './calendarPacing';
import {SURVIVAL_RULES} from './survivalNeeds';
import {markFatal} from './losses';

export const INJURY_CAUSES=['combat','fire','collapse','cold','hunger','illness','accident','animal'] as const;
export type InjuryCause=typeof INJURY_CAUSES[number];
export const INJURY_RULES=Object.freeze({
 version:1,checkSeconds:5,maxElapsed:30,maxWounds:64,maxRivalWounds:96,maxTeams:32,
 /** a single-interval hp loss of this share of max hp opens a wound */minDrop:.08,/** low-hp spell: below this share of max hp with cold, hunger or illness opens a wound */lowHp:.5,
 hostileMetres:25,fireMetres:24,fireRecentSeconds:40,coldSeconds:60,
 /** collapse: reach beyond the footprint, chance a person in reach is hurt, share of max hp lost (range) */collapseMetres:3,collapseChance:.55,collapseShare:[.12,.4] as readonly number[],
 /** untended healing in seasons: a scratch, and what the gravest wound adds; no wound outlives maxSeasons. Long years do not stretch it past seasonCap seconds a season */healSeasons:[.12,1.88] as readonly number[],healCurve:1.25,maxSeasons:2,seasonCap:450,/** care multipliers (none, cleaned, bandaged, poulticed) */careMul:[1,1.25,2,3] as readonly number[],/** resting or under a roof; short of food, water or warmth */restMul:1.25,wantMul:.6,hpRegen:.004,/** Boris 12-20: hit points came back only through tending, so an untended or unattended person stayed hurt for seasons. Share of max hp per second for anyone fed, warm, watered, not sick and not septic (about 14 minutes empty to full) */naturalRegen:.0012,
 /** tending: healer reach, seconds of tending a wound needs at speed 1 */reach:45,tendSeconds:20,
 /** infection: only for untreated wounds at or above this severity, after this long, odds per check (a quarter if cleaned) */infectSeverity:.45,infectAfter:90,infectOdds:.22,infectDrainPerSecond:.0006,infectFloor:.2,/** seasons an infection lasts when no poultice draws it; share who die of it untended, by grave or lesser wound */infectSeasons:.35,infectDeath:[.08,.25] as readonly number[],
 /** a lasting limp or lost hand: only from wounds this grave; share when tended, untended, once septic */lastingSeverity:.7,lastingOdds:[.02,.06,.12] as readonly number[],/** walking with a limp, handwork with one hand */limpPace:.82,handWork:.75,
 /** supplies: seconds per herb at healer mastery 0, caps, herbs per poultice, bandages per cloth, mastery needed to mix a poultice */herbSeconds:90,maxHerbs:12,maxPoultices:6,maxBandages:12,herbsPerPoultice:2,bandagesPerCloth:3,poulticeMastery:.08,
 maxLog:24,
});
const R=INJURY_RULES;
export type Wound={u:number;cause:InjuryCause;/** remaining severity 0..1 */sev:number;/** severity when opened */sev0:number;at:number;
 /** 0 none, 1 cleaned, 2 bandaged, 3 poulticed */care:0|1|2|3;/** tending progress in seconds (at speed 1) */tend:number;healer?:number;infected?:true;/** when it went septic; kept after it is drawn */septicAt?:number};
export type InjuryStats={wounded:number;treated:number;healed:number;infected:number;scarred:number;byCause:Partial<Record<InjuryCause,number>>};
/** One society's kit and counters. Team 0's bank is the state itself. */
export type InjuryBank={supplies:{herbs:number;poultices:number;bandages:number};herbAt:number;stats:InjuryStats};
export type InjuryState=InjuryBank&{version:1;nextCheckAt:number;lastAt:number;/** 2: marks left by the old rule are cleared */healRules?:2;/** last seen hp per unit id (every observed society) */seen:Record<string,number>;wounds:Wound[];
 /** banks of the other societies, by team */teams?:Record<string,InjuryBank>;log:{at:number;text:string}[]};
const emptyBank=():InjuryBank=>({supplies:{herbs:0,poultices:0,bandages:0},herbAt:0,stats:{wounded:0,treated:0,healed:0,infected:0,scarred:0,byCause:{}}});
export const emptyInjuryState=(time=0):InjuryState=>({version:1,healRules:2,nextCheckAt:0,lastAt:time,seen:{},wounds:[],...emptyBank(),log:[]});
/** A society's bank: team 0 is the state itself; others are made on first use (capped at maxTeams). */
export function injuryBank(s:InjuryState,team:number,make=false):InjuryBank|undefined{
 if(team===0)return s;const k=String(team);if(s.teams?.[k])return s.teams[k];
 if(!make||Object.keys(s.teams??{}).length>=R.maxTeams)return undefined;return (s.teams??={})[k]=emptyBank();
}
export const injuriesEnabled=(s:Pick<GameState,'injuries'>)=>s.injuries!==undefined;
export function ensureInjuriesState(s:GameState){s.injuries??=emptyInjuryState(s.time||0);return s.injuries;}

const clamp=(n:number,a=0,b=1)=>Math.max(a,Math.min(b,n));
const hash=(a:number,b:number,c=0)=>{let h=(Math.imul(a|0,374761393)^Math.imul((b|0)+7,668265263)^Math.imul((c|0)+53,0xc2b2ae35))>>>0;h=Math.imul(h^(h>>>13),1274126177)>>>0;return((h^(h>>>16))>>>0)/4294967296;};
const NAMES:Record<InjuryCause,string>={combat:'a battle wound',fire:'burns',collapse:'a fall in a collapse',cold:'frostbite and chill',hunger:'weakness from hunger and thirst',illness:'a weakened frame after fever',accident:'an injury',animal:'a mauling by a wild animal'};
const nameOf=(u:Unit)=>u.name||`Resident ${u.id}`;
function note(g:Game,s:InjuryState,team:number,text:string,loud=false){if(team!==0)return;s.log.push({at:g.state.time,text});while(s.log.length>R.maxLog)s.log.shift();if(loud)lifeEvent(g,0,text);}
const inScope=(u:Unit)=>(u.team===0||isRivalTeam(u.team))&&u.hp>0&&!u.prisoner&&!u.visit&&!u.boat;

/** Best-fitting cause for a hit-point loss with no source attached. */
export function inferCause(g:Game,u:Unit):InjuryCause{
 if(g.state.megafauna&&recentAnimalHit(g,u.id))return 'animal'; // FAUNA1: a charging animal's blow
 const f=g.state.fires;
 if(f){
  for(const b of f.burning)if(Math.hypot(b.x-u.x,b.z-u.z)<=R.fireMetres)return 'fire';
  for(const e of f.log)if(e.team===u.team&&e.x!==undefined&&e.z!==undefined&&g.state.time-e.endedAt<=R.fireRecentSeconds&&Math.hypot(e.x-u.x,e.z-u.z)<=R.fireMetres)return 'fire';
 }
 for(const o of g.state.units){if(o.team===u.team||o.hp<=0||o.prisoner||o===u)continue;if(Math.hypot(o.x-u.x,o.z-u.z)<=R.hostileMetres)return 'combat';}
 if((u.coldSeconds||0)>R.coldSeconds)return 'cold';
 if((u.hunger||0)>=10||(u.thirstSeconds||0)>0)return 'hunger';
 if(u.sickUntil&&u.sickUntil>g.state.time)return 'illness';
 return 'accident';
}
const scarOf=(u:Unit)=>u.lame?.12:0;
/** Seconds an untended wound of this gravity takes to close: days, a season, at most two. */
export function healSpan(g:Pick<Game,'state'>,sev0:number){const[a,b]=R.healSeasons;return Math.min(R.seasonCap,seasonSecondsOf(g.state))*Math.min(R.maxSeasons,a+b*Math.pow(clamp(sev0),R.healCurve));}
/** Seconds left at the present pace, for the person's card. */
export function woundLeft(g:Game,w:Wound){const u=unitOf(g,w.u);return !u?0:Math.max(0,Math.min((w.sev-.02)/w.sev0*healSpan(g,w.sev0)/pace(g,u,w),w.at+R.maxSeasons*Math.min(R.seasonCap,seasonSecondsOf(g.state))-g.state.time));}
/** Past the grace in which want does no harm yet: these are losing hit points, so nothing mends. */
const failing=(u:Unit)=>(u.hunger||0)>=60||(u.thirstSeconds||0)>SURVIVAL_RULES.thirstGraceSeconds||(u.coldSeconds||0)>SURVIVAL_RULES.coldGraceSeconds;
const wanting=(g:Game,u:Unit)=>(u.hunger||0)>=10||(u.thirstSeconds||0)>0||(u.coldSeconds||0)>0||(u.sickUntil??0)>g.state.time;
const rests=(u:Unit)=>!!u.resting||u.shelterId!==undefined;
function pace(g:Game,u:Unit,w:Wound){return R.careMul[w.care]*hospitalCare(g,u.team)*(rests(u)?R.restMul:1)*(wanting(g,u)?R.wantMul:1);}
function openWound(g:Game,s:InjuryState,u:Unit,cause:InjuryCause,sev:number,mine?:number){
 const had=s.wounds.find(w=>w.u===u.id);
 if(had){if(sev>had.sev){had.sev=Math.min(1,sev);had.sev0=Math.max(had.sev0,had.sev);}return;}
 const own=mine??s.wounds.filter(w=>woundTeam(g,w)===0).length;
 if(u.team===0?own>=R.maxWounds:s.wounds.length-own>=R.maxRivalWounds)return;
 const bank=injuryBank(s,u.team,true);if(!bank)return;
 sev=clamp(sev,.1,1);s.wounds.push({u:u.id,cause,sev,sev0:sev,at:g.state.time,care:0,tend:0});
 bank.stats.wounded++;bank.stats.byCause[cause]=(bank.stats.byCause[cause]||0)+1;
 if(skillsEnabled(g))ensureRecord(g,u).inj=[sev,scarOf(u)];
 if(sev>=.4)note(g,s,u.team,`${nameOf(u)} is hurt: ${NAMES[cause]}${sev>=.7?' (serious)':''}`,true);
}
/** Unit lookup by id: the map built for this check, else a scan (callers outside the tick). */
let by:Map<number,Unit>|null=null;
const unitOf=(g:Game,id:number)=>by?.get(id)??g.state.units.find(u=>u.id===id);
/** Team of the person a wound belongs to (0 when the person is gone). */
const woundTeam=(g:Game,w:Wound)=>unitOf(g,w.u)?.team??0;
/** Healing mastery 0..1 of a person (0 without a skill record or practice). */
export function healingMastery(g:Game,u:Unit){const r=skillsEnabled(g)?unitRecord(u):undefined;return r?entryMastery(r,'healing'):0;}
const woundOf=(s:InjuryState,id:number)=>s.wounds.find(w=>w.u===id);
/** Ordinary adults of the player society who can tend someone: healthy, free, not carrying a serious wound of their own. */
function carers(g:Game,s:InjuryState,team=0){
 const out:{u:Unit;m:number}[]=[];
 for(const u of g.state.units){if(u.team!==team||!inScope(u)||u.type!=='worker'||isDependent(g,u)||u.expedition||(u.sickUntil&&u.sickUntil>g.state.time)||u.pregnantUntil!==undefined&&u.pregnantUntil>g.state.time)continue;
  const w=woundOf(s,u.id);if(w&&w.sev>.3)continue;out.push({u,m:healingMastery(g,u)});}
 return out;
}
function collapses(g:Game,s:InjuryState,prev:number){
 for(const b of g.state.buildings){
  const st=b.stress;if(!st||(b.team!==0&&!isRivalTeam(b.team))||st.state!=='collapsed'||!(st.since>prev)||st.since>g.state.time)continue;
  const half=(b.w+b.d)/4+R.collapseMetres;
  for(const u of g.state.units){
   if(u.team!==b.team||!inScope(u))continue;const inside=u.shelterId===b.id;if(!inside&&Math.hypot(u.x-b.x,u.z-b.z)>half)continue;
   if(!inside&&hash(g.state.seed|0,u.id,b.id)>=R.collapseChance)continue;
   const share=R.collapseShare[0]+(R.collapseShare[1]-R.collapseShare[0])*hash(g.state.seed|0,u.id,b.id+1);
   const before=u.hp;u.hp=Math.max(1,u.hp-u.maxHp*share);if(u.hp<before){s.seen[u.id]=u.hp;openWound(g,s,u,'collapse',share*2.2);}
  }
 }
}
function detect(g:Game,s:InjuryState){
 for(const u of g.state.units){
  if(!inScope(u))continue;const prev=s.seen[u.id];if(woundOf(s,u.id))continue;
  const drop=prev===undefined?0:prev-u.hp;
  if(drop>=R.minDrop*u.maxHp){openWound(g,s,u,inferCause(g,u),Math.max(drop/u.maxHp*3,1-u.hp/u.maxHp));continue;}
  if(drop>0&&u.hp<=R.lowHp*u.maxHp){const c=inferCause(g,u);if(c==='cold'||c==='hunger'||c==='illness')openWound(g,s,u,c,1-u.hp/u.maxHp);}
 }
}
function stockSupplies(g:Game,s:InjuryState,team:number,dt:number,hurt:boolean,cs:{u:Unit;m:number}[]){
 const bank=injuryBank(s,team,cs.length>0);if(!bank)return;
 const S=bank.supplies;let best=0;for(const c of cs)best=Math.max(best,c.m);
 // herbs: a kit is kept while there is any carer; gathering is brisker when someone is hurt and with practice
 if(cs.length&&(hurt||S.herbs<3)&&S.herbs<R.maxHerbs&&g.state.weather!=='storm'){bank.herbAt+=dt*(1+best*2)*(hurt?1:.5);while(bank.herbAt>=R.herbSeconds&&S.herbs<R.maxHerbs){bank.herbAt-=R.herbSeconds;S.herbs++;}}
 if(S.herbs>=R.herbsPerPoultice&&best>=R.poulticeMastery&&S.poultices<R.maxPoultices){S.herbs-=R.herbsPerPoultice;S.poultices++;}
 const items=g.tribe(team)?.items;
 if(hurt&&S.bandages<2&&items&&(items.cloth||0)>=1&&S.bandages+R.bandagesPerCloth<=R.maxBandages){items.cloth!-=1;S.bandages+=R.bandagesPerCloth;}
}
function treat(g:Game,s:InjuryState,dt:number,csBy:Map<number,{u:Unit;m:number}[]>){
 const busy=new Set<number>();
 for(const w of s.wounds){
  if(w.care>=3&&!w.infected)continue;
  const p=unitOf(g,w.u);if(!p||p.hp<=0)continue;const cs=csBy.get(p.team);if(!cs)continue;
  let best:{u:Unit;m:number;d:number}|null=null;
  for(const c of cs){if(c.u.id===w.u||busy.has(c.u.id))continue;const d=Math.hypot(c.u.x-p.x,c.u.z-p.z);if(d>R.reach)continue;
   if(!best||c.m>best.m+1e-9||Math.abs(c.m-best.m)<=1e-9&&(d<best.d-1e-9||Math.abs(d-best.d)<=1e-9&&c.u.id<best.u.id))best={...c,d};}
  if(!best)continue;
  busy.add(best.u.id);w.healer=best.u.id;recordPractice(g,best.u,'healing',dt);
  w.tend+=dt*(skillsEnabled(g)?unitSkillSpeed(g,best.u,'healing'):1);
  if(w.tend<R.tendSeconds)continue;w.tend=0;
  const bank=injuryBank(s,p.team,true);if(!bank)continue;const S=bank.supplies;let level:0|1|2|3=1;
  if(S.poultices>=1&&(w.sev>.3||w.infected)){S.poultices--;level=3;}else if(S.bandages>=1&&!w.infected&&w.care<2){S.bandages--;level=2;}
  if(level>w.care){w.care=level;bank.stats.treated++;}
  if(level===3&&w.infected){w.infected=undefined;note(g,s,p.team,`${nameOf(p)}'s wound is drawn clean with a poultice`);}
 }
}
/** Everyone mends slowly on their own, slower while cold, hungry, dry or sick; tending (recover) speeds it up. A septic wound, or want that already costs hit points, blocks it.
 *  Until 2026-12-24 a single second of chill stopped it, so in a cold season nobody mended at all. */
function naturalRegen(g:Game,s:InjuryState|undefined,dt:number){
 const septic=new Set(s?.wounds.filter(w=>w.infected).map(w=>w.u));
 for(const u of g.state.units){
  if(!inScope(u)||u.hp<=0||u.hp>=u.maxHp||septic.has(u.id)||failing(u))continue;
  u.hp=Math.min(u.maxHp,u.hp+u.maxHp*R.naturalRegen*dt*(wanting(g,u)?R.wantMul:1)*(rests(u)?R.restMul:1));
  if(u.workReason==='Badly hurt — resting'&&u.hp>=u.maxHp*.5)u.workReason='Healed — ready again';
 }
}
function recover(g:Game,s:InjuryState,dt:number){
 const keep:Wound[]=[],now=g.state.time,season=Math.min(R.seasonCap,seasonSecondsOf(g.state)),seed=g.state.seed|0;
 for(const w of s.wounds){
  const u=unitOf(g,w.u);if(!u||u.hp<=0)continue;const bank=injuryBank(s,u.team,true);if(!bank)continue;
  if(!w.infected&&w.septicAt===undefined&&w.care<2&&w.sev>=R.infectSeverity&&now-w.at>=R.infectAfter&&hash(seed,w.u,Math.floor(now/60)+Math.floor(w.at))<R.infectOdds*(w.care===1?.25:1)*(dt/60)*12){
   w.infected=true;w.septicAt=now;bank.stats.infected++;note(g,s,u.team,`${nameOf(u)}'s wound has gone septic`,true);}
  if(w.infected){
   w.septicAt??=now;
   if(u.hp>u.maxHp*R.infectFloor)u.hp=Math.max(u.maxHp*R.infectFloor,u.hp-u.maxHp*R.infectDrainPerSecond*dt);
   if(now-w.septicAt>=R.infectSeasons*season){
    // The fever has run its course. Whoever was never tended at all may not live through it.
    if(w.care===0&&hash(seed,w.u,Math.floor(w.at)+3)<R.infectDeath[w.sev0>=R.lastingSeverity?1:0]){u.hp=0;markFatal(u,'illness');note(g,s,u.team,`${nameOf(u)} died of a septic wound nobody had tended`,true);continue;}
    w.infected=undefined;}
  }else{
   if(w.care>=1&&!failing(u))u.hp=Math.min(u.maxHp,u.hp+u.maxHp*R.hpRegen*dt*(R.careMul[w.care]-1)*(wanting(g,u)?R.wantMul:1));
   w.sev=Math.max(0,w.sev-w.sev0*dt/healSpan(g,w.sev0)*pace(g,u,w));
  }
  const rec=skillsEnabled(g)?unitRecord(u):undefined;
  if(w.sev>.02&&now-w.at<R.maxSeasons*season){keep.push(w);if(rec)rec.inj=[w.sev,scarOf(u)];continue;}
  bank.stats.healed++;
  const lasting=!u.lame&&w.sev0>=R.lastingSeverity&&(w.cause==='combat'||w.cause==='collapse'||w.cause==='animal'||w.cause==='accident')&&hash(seed,w.u,Math.floor(w.at)+11)<R.lastingOdds[w.septicAt!==undefined?2:w.care>=1?0:1];
  if(lasting){u.lame=hash(seed,w.u,Math.floor(w.at)+17)<.75?'leg':'hand';bank.stats.scarred++;}
  if(rec)rec.inj=lasting||u.lame?[0,scarOf(u)]:undefined;
  if(lasting)note(g,s,u.team,`${nameOf(u)} is healed, ${u.lame==='leg'?'but will always limp':'but lost the use of a hand'}`,true);
  else if(w.sev0>=.4)note(g,s,u.team,`${nameOf(u)} has recovered from ${NAMES[w.cause]}${w.care>=2?', well cared for':w.care===0?', slowly and alone':''}`,true);
 }
 s.wounds=keep;
}
/** Marks the old rule left on people for life. Only an open wound or a real lasting injury counts from here on. */
function clearOldMarks(g:Game,s:InjuryState){
 s.healRules=2;for(const w of s.wounds)if(w.infected&&w.septicAt===undefined)w.septicAt=w.at;
 for(const u of g.state.units){const r=unitRecord(u);if(r?.inj){const w=woundOf(s,u.id);r.inj=w||u.lame?[w?.sev??0,scarOf(u)]:undefined;}}
}
const mendedAt=new WeakMap<Game,number>();
export function tickInjuries(g:Game,_dt:number){
 const s=g.state.injuries;if(!s||s.version!==1){const last=mendedAt.get(g)??g.state.time;if(g.state.time-last>=R.checkSeconds||last>g.state.time||!mendedAt.has(g)){mendedAt.set(g,g.state.time);naturalRegen(g,undefined,clamp(g.state.time-last,0,R.maxElapsed));}return;} // a world without wounds still mends
 if(g.state.time<s.nextCheckAt)return;
 if(s.healRules!==2)clearOldMarks(g,s);
 const prev=s.lastAt,dt=clamp(g.state.time-prev,0,R.maxElapsed);s.nextCheckAt=g.state.time+R.checkSeconds;s.lastAt=g.state.time;
 by=new Map(g.state.units.map(u=>[u.id,u]));
 try{
  collapses(g,s,prev);detect(g,s);
  // one pass: the carers of each society, and which societies have someone hurt
  const csBy=new Map<number,{u:Unit;m:number}[]>(),hurtTeams=new Set<number>();
  for(const w of s.wounds)hurtTeams.add(woundTeam(g,w));
  const teams=new Set<number>();for(const u of g.state.units)if(inScope(u))teams.add(u.team);
  for(const t of [...teams].sort((a,b)=>a-b))csBy.set(t,carers(g,s,t));
  for(const[t,cs]of csBy)stockSupplies(g,s,t,dt,hurtTeams.has(t),cs);
  treat(g,s,dt,csBy);recover(g,s,dt);
  naturalRegen(g,s,dt);
  const seen:Record<string,number>={};for(const u of g.state.units)if(inScope(u))seen[u.id]=u.hp;s.seen=seen;
 }finally{by=null;}
}
/** Read model for any card: null when the option is off. */
export type InjuryView={open:{id:number;name:string;cause:string;severity:number;care:string;infected:boolean;healer?:string}[];supplies:InjuryState['supplies'];healers:{id:number;name:string;word:string}[];stats:InjuryStats};
const CARE=['none','cleaned','bandaged','poulticed'];
export function injuryView(g:Game,team=0):InjuryView|null{
 const s=g.state.injuries;if(!s)return null;const by=new Map(g.state.units.map(u=>[u.id,u])),bank=injuryBank(s,team)??emptyBank();
 const healers=carers(g,s,team).filter(c=>c.m>=.05).sort((a,b)=>b.m-a.m||a.u.id-b.u.id).slice(0,5).map(c=>({id:c.u.id,name:nameOf(c.u),word:levelWord(c.m)}));
 return{open:s.wounds.filter(w=>by.get(w.u)?.team===team).map(w=>({id:w.u,name:by.get(w.u)?nameOf(by.get(w.u)!):`Resident ${w.u}`,cause:NAMES[w.cause],severity:w.sev,care:CARE[w.care],infected:!!w.infected,healer:w.healer!==undefined&&by.get(w.healer)?nameOf(by.get(w.healer)!):undefined})),supplies:{...bank.supplies},healers,stats:{...bank.stats,byCause:{...bank.stats.byCause}}};
}
/** What a person's card says about their body, in a few words; nothing for the healthy. */
export function bodyNote(g:Game,u:Unit):string|undefined{
 const w=g.state.injuries&&woundOf(g.state.injuries,u.id);
 if(w){const days=Math.max(1,Math.round(woundLeft(g,w)/simulationDaySeconds));return `${w.sev0<.4?'Light':w.sev0<.7?'Bad':'Grave'} wound${w.infected?', septic':''}: ${NAMES[w.cause].replace(/^an? /,'')}, ${w.infected?'needs a poultice':`about ${days} ${days===1?'day':'days'} to heal`}`;}
 return u.lame==='leg'?'Walks with a limp':u.lame==='hand'?'Lost the use of a hand':undefined;
}
/** A lasting injury slows only what it touches. */
export const lamePace=(u:Pick<Unit,'lame'>)=>u.lame==='leg'?R.limpPace:1;
export const lameWork=(u:Pick<Unit,'lame'>)=>u.lame==='hand'?R.handWork:1;
export function sanitizeInjuries(s:GameState){
 const raw=(s as {injuries?:unknown}).injuries;if(raw===undefined)return;
 const fin=(n:unknown,lo=0,hi=1e9):n is number=>typeof n==='number'&&Number.isFinite(n)&&n>=lo&&n<=hi;
 if(!raw||typeof raw!=='object'||(raw as {version?:unknown}).version!==1){delete (s as {injuries?:unknown}).injuries;return;}
 const r=raw as Record<string,unknown>,ids=new Set((s.units||[]).map(u=>u.id));
 const wounds:Wound[]=[];
 if(Array.isArray(r.wounds))for(const x of r.wounds as Record<string,unknown>[]){
  if(!x||typeof x!=='object'||!Number.isInteger(x.u)||!ids.has(x.u as number)||!(INJURY_CAUSES as readonly string[]).includes(x.cause as string)||!fin(x.sev,0,1)||!fin(x.sev0,0,1)||!fin(x.at)||!fin(x.tend,0,1e6))continue;
  if(wounds.some(w=>w.u===x.u))continue;
  wounds.push({u:x.u as number,cause:x.cause as InjuryCause,sev:x.sev,sev0:Math.max(x.sev,x.sev0),at:x.at,care:([0,1,2,3] as number[]).includes(x.care as number)?x.care as 0|1|2|3:0,tend:x.tend,
   ...(x.healer!==undefined&&Number.isInteger(x.healer)?{healer:x.healer as number}:{}),...(x.infected===true?{infected:true as const}:{}),...(fin(x.septicAt)?{septicAt:x.septicAt}:{})});
  if(wounds.length>=R.maxWounds+R.maxRivalWounds)break;}
 const seen:Record<string,number>={};if(r.seen&&typeof r.seen==='object')for(const[k,v]of Object.entries(r.seen as Record<string,unknown>)){if(ids.has(Number(k))&&fin(v,0,1e6))seen[k]=v;}
 const cap=(v:unknown,hi:number)=>fin(v,0,hi)?Math.floor(v):0;
 const bankOf=(o:unknown):InjuryBank=>{
  const r=(o&&typeof o==='object'?o:{}) as Record<string,unknown>,sp=(r.supplies&&typeof r.supplies==='object'?r.supplies:{}) as Record<string,unknown>;
  const st=(r.stats&&typeof r.stats==='object'?r.stats:{}) as Record<string,unknown>,bc:Partial<Record<InjuryCause,number>>={};
  if(st.byCause&&typeof st.byCause==='object')for(const c of INJURY_CAUSES){const v=(st.byCause as Record<string,unknown>)[c];if(fin(v,0,1e9))bc[c]=Math.floor(v);}
  return{supplies:{herbs:cap(sp.herbs,R.maxHerbs),poultices:cap(sp.poultices,R.maxPoultices),bandages:cap(sp.bandages,R.maxBandages)},herbAt:fin(r.herbAt,0,1e6)?r.herbAt:0,
   stats:{wounded:cap(st.wounded,1e9),treated:cap(st.treated,1e9),healed:cap(st.healed,1e9),infected:cap(st.infected,1e9),scarred:cap(st.scarred,1e9),byCause:bc}};
 };
 const log:{at:number;text:string}[]=[];if(Array.isArray(r.log))for(const e of r.log as Record<string,unknown>[]){if(e&&fin(e.at)&&typeof e.text==='string')log.push({at:e.at,text:e.text.slice(0,200)});}
 const out:InjuryState={version:1,...(r.healRules===2?{healRules:2 as const}:{}),nextCheckAt:fin(r.nextCheckAt)?r.nextCheckAt:0,lastAt:fin(r.lastAt)?r.lastAt:0,seen,wounds,...bankOf(r),log:log.slice(-R.maxLog)};
 if(r.teams&&typeof r.teams==='object'&&!Array.isArray(r.teams)){
  const nt=Array.isArray(s.tribes)?s.tribes.length:0;let n=0;
  for(const[k,v]of Object.entries(r.teams as Record<string,unknown>)){const t=Number(k);if(n>=R.maxTeams||!Number.isInteger(t)||t<=0||String(t)!==k||(nt>0&&t>=nt)||!v||typeof v!=='object')continue;(out.teams??={})[k]=bankOf(v);n++;}
 }
 (s as {injuries?:InjuryState}).injuries=out;
}
registerTickHook('injuries:tick',tickInjuries);
registerStateSanitizer('injuries:schema',sanitizeInjuries);
