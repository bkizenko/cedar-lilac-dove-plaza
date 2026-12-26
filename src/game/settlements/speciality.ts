/**
 * Hall specialities (DESIGN-languages-civs-settlements.md section 6.2 "Specialisation"). One per tracked hall (the capital stays general), so
 * more halls means more specialities. A speciality is a TIME multiplier on one skill family for work done within the hall's reach, on the
 * pattern of village tradition in skillRuntime.ts townBonus. It never adds goods: inputs and outputs of every task are unchanged.
 * Read from HallRecord.speciality (a family id or a skill id), else from the hall's realm StewardPolicy.speciality when that is a skill id.
 * Leaf-safe: imported by skillRuntime.ts, so it imports only types and leaf data.
 */
import type {Game} from '../sim';
import type {Unit} from '../types';
import {SKILL_IDS,type SkillId} from '../skills';

export const SKILL_FAMILIES={
 fields:['farming','herding'],wilds:['hunting','fishing','foraging'],timber:['woodcutting','shipwright'],stone:['mining','building'],
 crafts:['pottery','weaving','tanning','toolmaking'],metal:['smithing'],hearth:['cooking','healing'],roads:['hauling','trading','sailing'],
} as const satisfies Record<string,readonly SkillId[]>;
export type SpecialityId=keyof typeof SKILL_FAMILIES;
export const SPECIALITY_IDS=Object.keys(SKILL_FAMILIES) as SpecialityId[];
export const SPECIALITY_LABELS:Record<SpecialityId,string>={fields:'Fields and herds',wilds:'Hunting, fishing and foraging',timber:'Timber and boats',stone:'Stone and building',
 crafts:'Crafts',metal:'Metalwork',hearth:'Hearth and healing',roads:'Roads and trade'};
export const SPECIALITY_RULES={timeMultiplier:1.15,reachMeters:85,cacheSeconds:1,/** most a town gains by many years of the same work, unasked */grownBy:.1,/** What one trade in one town gains on top, age by age (Stone to Solar). Smith's pin makers of the 1770s made 4,800 pins each where a man alone made under 20: over 240 times, for one
  * trade divided into 18 steps, and he saw much less of it on farms. Whole towns get a small part of that: the shape is from history, the amounts are game units. */byAge:[0,.15,.3,.5,.7,1.2,3,4,5,6,7]} as const;
/** How far each kind of work can be divided. */
const DIVIDES:Record<SpecialityId,number>={crafts:1,metal:1,stone:.6,timber:.6,roads:.6,hearth:.35,fields:.35,wilds:.1};
export const ageGain=(g:Game,team:number,f:SpecialityId)=>(SPECIALITY_RULES.byAge[Math.min(SPECIALITY_RULES.byAge.length-1,g.tribe(team)?.age??0)])*DIVIDES[f];

/** The family a stored speciality names: a family id, or the family of a skill id. Undefined for anything else. */
export function specialityFamily(v:unknown):SpecialityId|undefined{
 if(typeof v!=='string')return undefined;if((SPECIALITY_IDS as string[]).includes(v))return v as SpecialityId;
 if(!(SKILL_IDS as readonly string[]).includes(v))return undefined;
 return SPECIALITY_IDS.find(f=>(SKILL_FAMILIES[f] as readonly string[]).includes(v));
}
export const familyOfSkill=(s:SkillId):SpecialityId|undefined=>SPECIALITY_IDS.find(f=>(SKILL_FAMILIES[f] as readonly string[]).includes(s));

type Spot={x:number;z:number;family:SpecialityId};
const cache=new WeakMap<Game,{at:number;rev:unknown;spots:Spot[]}>();
/** Halls with a speciality, as points (cached per game second). */
export function specialitySpots(g:Game):Spot[]{
 const st=g.state.settlements;if(!st)return[];
 const now=g.state.time,c=cache.get(g);if(c&&c.rev===st&&now>=c.at&&now-c.at<SPECIALITY_RULES.cacheSeconds)return c.spots;
 const spots:Spot[]=[];
 for(const h of st.halls){
  if(h.intent||h.stage==='breakaway')continue;
  const pol=g.state.realm?.policies?.find(p=>p.scope.kind==='village'&&p.scope.hallId===h.hall)?.speciality;
  const family=specialityFamily(h.speciality)??specialityFamily(pol);if(!family)continue;
  const b=g.state.buildings.find(x=>x.id===h.hall&&x.type==='townhall'&&x.team===0&&x.hp>0&&g.finished(x));if(b)spots.push({x:b.x,z:b.z,family});
 }
 cache.set(g,{at:now,rev:st,spots});return spots;
}
/** Time multiplier for one person doing one skill: 1.15 inside a hall that specialises in the skill's family, else 1. Never stacks. */
export function specialityMul(g:Game,u:Pick<Unit,'team'|'x'|'z'>&{homeHall?:number},skill:SkillId):number{
 const t=u.homeHall===undefined?undefined:g.state.wealth?.towns[String(u.homeHall)],known=t&&t.family===familyOfSkill(skill)?1+(SPECIALITY_RULES.grownBy+ageGain(g,u.team,familyOfSkill(skill)!))*t.grown:1; // what the town has long been good at (src/game/wealth/lean.ts), for every people
 if(u.team!==0||!g.state.settlements)return known;
 const fam=familyOfSkill(skill);if(!fam)return 1;
 for(const s of specialitySpots(g))if(s.family===fam&&Math.hypot(s.x-u.x,s.z-u.z)<=SPECIALITY_RULES.reachMeters)return SPECIALITY_RULES.timeMultiplier+ageGain(g,0,fam);
 return known;
}
/** Sets (or clears with null) a hall's speciality. The capital has none; one per hall. */
export function setHallSpeciality(g:Game,hall:number,family:SpecialityId|SkillId|null):{ok:boolean;reason:string}{
 const st=g.state.settlements;if(!st)return{ok:false,reason:'Settlement records are off in this game'};
 if(hall===st.capital)return{ok:false,reason:'The capital stays general: specialities belong to the other halls'};
 const rec=st.halls.find(h=>h.hall===hall);if(!rec)return{ok:false,reason:'Not one of your tracked halls'};
 if(family===null){delete rec.speciality;cache.delete(g);return{ok:true,reason:'Speciality cleared'};}
 const f=specialityFamily(family);if(!f)return{ok:false,reason:'Unknown speciality'};
 rec.speciality=f;cache.delete(g);return{ok:true,reason:`${SPECIALITY_LABELS[f]}: work of this kind near the hall goes ${Math.round((SPECIALITY_RULES.timeMultiplier+ageGain(g,0,f)-1)*100)}% faster`};
}
/** The speciality the ground suggests at a spot: metal and stone (M1), water and boats (M2), fields, woodland. */
export function suggestSpeciality(g:Game,spot:{x:number;z:number}):SpecialityId{
 const R=SPECIALITY_RULES.reachMeters,near=(n:{x:number;z:number;amount?:number})=>(n.amount??1)>0&&Math.hypot(n.x-spot.x,n.z-spot.z)<=R;
 const metal=[...g.state.copper,...g.state.iron,...(g.state.lodes??[])].filter(near).length,stone=g.state.stones.filter(near).length,trees=g.state.trees.filter(near).length,fish=g.state.fish.filter(near).length;
 const farms=g.state.buildings.filter(b=>b.team===0&&b.type==='farm'&&near(b)).length;
 const scores:[SpecialityId,number][]=[['metal',metal*3],['stone',stone*1.5],['wilds',fish*1.2],['fields',farms*2],['timber',trees*.4]];
 scores.sort((a,b)=>b[1]-a[1]);return scores[0][1]>0?scores[0][0]:'fields';
}
