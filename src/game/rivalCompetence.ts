/** Per-game rival competence profile. Every rival society gets five seeded abilities (economy, growth, military, expansion, diplomacy),
 * 0 (struggling) to 1 (dominant), drawn once per world from the world seed: a seed reproduces the same cast of strong and weak neighbours.
 * Most worlds (about 95%) contain at least one strong rival, because the player is always the best civ otherwise.
 *
 * The profile is only a set of multipliers on rules rivals already follow: gather and build speed, birth cadence, army size, raid appetite,
 * expansion drive and caravan cadence. It never adds goods, people, vision or combat strength, and the player never reads it directly
 * (the council shows a coarse tier only). Saves written before this existed carry no profile: every multiplier is exactly 1 there.
 * Pure and seeded: no Math.random, no clock. Types, generation, multipliers and the save validator live here; conquest lives in rivalConquest.ts. */
import {clamp01,hash32,makeRng} from './rulerCore';
import {isRivalTeam} from './factions';
import type {Game} from './sim';

export const COMPETENCE_AXES=['economy','growth','military','expansion','diplomacy'] as const;
export type CompetenceAxis=(typeof COMPETENCE_AXES)[number];
export type CompetenceProfile=Record<CompetenceAxis,number>;
export type ConquestPressure={from:number;to:number;value:number;since:number};
export type AnnexRecord={time:number;winner:number;loser:number;people:number;buildings:number};
export type RivalHerdRecord={goat:number;sheep:number;/** pigs, tamed from wild boar (populationVersion 1 worlds only); absent = none */pig?:number;nextTame:number;nextBreed:number;nextCull:number;last:number;milk:number;fodder:number;tamed:number;born:number;culled:number;/** seconds of want of grass */hungry?:number;/** part of the next beast owed to the pot */eaten?:number};
export type CompetenceState={version:1;profiles:Record<string,CompetenceProfile>;pressure?:ConquestPressure[];annexed?:AnnexRecord[];nextReview?:Record<string,number>;/** per-rival time of the next birth attempt (rivalGrowth.ts) */nextBirth?:Record<string,number>;/** per-rival herd bookkeeping (rivalHerding.ts) */herds?:Record<string,RivalHerdRecord>};
export const COMPETENCE_RULES={version:1,strongFrom:.6,dominantFrom:.78,/** chance a world with no strong rival has one promoted from its best */guaranteeChance:.9,annexedCap:16,pressureCap:8} as const;

/** Ability bands for the base draw, with weights. Within a band the base is uniform. The usual people is a little better than middling; one in ten is hopeless and one in ten brilliant.
 * In worlds with the shared Auto nobody works or multiplies faster for it (difficulty.ts): ability is how far a people looks ahead, how well it judges, and how soon it learns (mind/ahead.ts, strategy/brain.ts). */
const BANDS:readonly (readonly [lo:number,hi:number,weight:number])[]=[[.08,.28,.1],[.28,.45,.16],[.45,.62,.37],[.62,.78,.27],[.8,.94,.1]];
const WEIGHTS:Record<CompetenceAxis,number>={economy:.3,growth:.2,military:.25,expansion:.15,diplomacy:.1};
const r2=(x:number)=>Math.round(x*100)/100;
export const overallOf=(p:CompetenceProfile)=>r2(COMPETENCE_AXES.reduce((s,a)=>s+p[a]*WEIGHTS[a],0));

function drawBase(r:()=>number){let x=r()*BANDS.reduce((s,b)=>s+b[2],0);for(const b of BANDS){if(x<b[2])return b[0]+(b[1]-b[0])*r();x-=b[2];}return .4;}
/** Axes scatter around the base, with one specialty a little ahead of the rest. */
function axesFor(seed:number,base:number):CompetenceProfile{
 const r=makeRng(hash32('rival-axes',seed)),spec=Math.floor(r()*COMPETENCE_AXES.length),out={} as CompetenceProfile;
 COMPETENCE_AXES.forEach((a,i)=>{out[a]=r2(clamp01(base+(r()-.5)*.26+(i===spec?.12:0)));});
 return out;
}
/** Seeded cast for one world. `teams` are the rival team ids (stable order). Same seed and teams always give the same profiles. */
export function generateRivalProfiles(worldSeed:number,teams:readonly number[]):Record<string,CompetenceProfile>{
 const bases=teams.map(t=>drawBase(makeRng(hash32('rival-competence',worldSeed,t))));
 let profiles=teams.map((t,i)=>axesFor(hash32(worldSeed,t),bases[i]));
 const g=makeRng(hash32('rival-competence-guarantee',worldSeed)),roll=g(),lift=g();
 if(teams.length&&!profiles.some(p=>overallOf(p)>=COMPETENCE_RULES.strongFrom)&&roll<COMPETENCE_RULES.guaranteeChance){
  let best=0;profiles.forEach((p,i)=>{if(overallOf(p)>overallOf(profiles[best]))best=i;});
  // Promoted to strong, and to dominant about one time in three.
  bases[best]=lift<.25?.8+lift*.1:.64+lift*.1; // a promoted rival is about one-quarter dominant
  profiles=profiles.map((p,i)=>i===best?axesFor(hash32(worldSeed,teams[i]),bases[i]):p);
 }
 return Object.fromEntries(teams.map((t,i)=>[String(t),profiles[i]]));
}
export function enableRivalCompetence(g:Game){
 const s=g.state;if(s.rivalCompetence)return s.rivalCompetence;
 const teams=s.tribes.filter(t=>isRivalTeam(t.id)).map(t=>t.id);
 return s.rivalCompetence={version:1,profiles:generateRivalProfiles(s.seed,teams)};
}

export function rivalProfile(g:Game,team:number):CompetenceProfile|undefined{
 if(!isRivalTeam(team))return undefined;return g.state.rivalCompetence?.profiles[String(team)];
}
export type CompetenceMultipliers={econ:number;growth:number;military:number;expansion:number;trade:number};
export const NEUTRAL:CompetenceMultipliers={econ:1,growth:1,military:1,expansion:1,trade:1};
/** Axis value to rule multiplier. The ranges are guesses tuned by scripts/rival-competence-balance.mjs: x=0.3 is roughly the old uniform rival. */
export function multipliersOf(p:CompetenceProfile):CompetenceMultipliers{
 return {econ:.65+1.2*p.economy,growth:.5+2*p.growth,military:.5+1.3*p.military,expansion:.5+1.4*p.expansion,trade:.7+.9*(.5*p.diplomacy+.5*p.economy)};
}
export function rivalMultipliers(g:Game,team:number):CompetenceMultipliers{
 const p=rivalProfile(g,team);return p?multipliersOf(p):NEUTRAL;
}

export type Tier='Weak'|'Modest'|'Capable'|'Strong'|'Dominant';
export const tierOf=(x:number):Tier=>x>=COMPETENCE_RULES.dominantFrom?'Dominant':x>=COMPETENCE_RULES.strongFrom?'Strong':x>=.45?'Capable':x>=.3?'Modest':'Weak';
const WORD=['poor','poor','fair','good','great','great'] as const;
const wordOf=(x:number)=>WORD[Math.min(5,Math.floor(x*5.99))];
/** Compact readout for the neighbour card: an overall tier and a coarse word per axis. Never exact numbers. */
export function strengthReadout(g:Game,team:number):{tier:Tier;axes:Record<CompetenceAxis,string>}|undefined{
 const p=rivalProfile(g,team);if(!p)return undefined;
 return {tier:tierOf(overallOf(p)),axes:Object.fromEntries(COMPETENCE_AXES.map(a=>[a,wordOf(p[a])])) as Record<CompetenceAxis,string>};
}

/** Strict optional save field. Absent is valid (legacy world). Rejects damaged, oversized or out-of-range records. */
export function validRivalCompetence(value:unknown,tribeCount:number):boolean{
 const s=(value as {rivalCompetence?:CompetenceState}|null)?.rivalCompetence;if(s===undefined)return true;
 const fin=(v:unknown)=>typeof v==='number'&&Number.isFinite(v),team=(v:unknown)=>Number.isInteger(v)&&Number(v)>0&&Number(v)<tribeCount&&Number(v)!==3;
 if(!s||typeof s!=='object'||s.version!==1||!s.profiles||typeof s.profiles!=='object'||Array.isArray(s.profiles))return false;
 const keys=Object.keys(s.profiles);if(keys.length>tribeCount)return false;
 for(const k of keys){const p=s.profiles[k];if(!/^[1-9][0-9]*$/.test(k)||!team(Number(k))||!p||typeof p!=='object')return false;for(const a of COMPETENCE_AXES)if(!fin(p[a])||p[a]<0||p[a]>1)return false;}
 if(s.pressure!==undefined){if(!Array.isArray(s.pressure)||s.pressure.length>COMPETENCE_RULES.pressureCap)return false;for(const p of s.pressure)if(!p||!team(p.from)||!team(p.to)||p.from===p.to||!fin(p.value)||p.value<0||!fin(p.since)||p.since<0)return false;}
 if(s.annexed!==undefined){if(!Array.isArray(s.annexed)||s.annexed.length>COMPETENCE_RULES.annexedCap)return false;for(const a of s.annexed)if(!a||!fin(a.time)||a.time<0||!team(a.winner)||!team(a.loser)||a.winner===a.loser||!Number.isInteger(a.people)||a.people<0||!Number.isInteger(a.buildings)||a.buildings<0)return false;}
 if(s.nextReview!==undefined){if(!s.nextReview||typeof s.nextReview!=='object'||Array.isArray(s.nextReview))return false;const ks=Object.keys(s.nextReview);if(ks.length>tribeCount)return false;for(const k of ks)if(!team(Number(k))||!fin(s.nextReview[k]))return false;}
 if(s.nextBirth!==undefined){if(!s.nextBirth||typeof s.nextBirth!=='object'||Array.isArray(s.nextBirth))return false;const ks=Object.keys(s.nextBirth);if(ks.length>tribeCount)return false;for(const k of ks)if(!team(Number(k))||!fin(s.nextBirth[k]))return false;}
 if(s.herds!==undefined){
  if(!s.herds||typeof s.herds!=='object'||Array.isArray(s.herds))return false;const ks=Object.keys(s.herds);if(ks.length>tribeCount)return false;
  const cnt=(v:unknown)=>Number.isInteger(v)&&Number(v)>=0&&Number(v)<=2000,nn=(v:unknown)=>fin(v)&&Number(v)>=0;
  for(const k of ks){const h=s.herds[k];if(!/^[1-9][0-9]*$/.test(k)||!team(Number(k))||!h||typeof h!=='object'||Array.isArray(h))return false;
   if(!cnt(h.goat)||!cnt(h.sheep)||h.pig!==undefined&&!cnt(h.pig)||h.goat+h.sheep+(h.pig??0)>2000)return false;
   for(const f of ['nextTame','nextBreed','nextCull','last','milk','fodder'] as const)if(!nn(h[f]))return false;
   for(const f of ['tamed','born','culled'] as const)if(!Number.isInteger(h[f])||h[f]<0||h[f]>1e6)return false;}
 }
 return true;
}
