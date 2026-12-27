import {mulberry32} from './rng';
/** Pure formation geometry. Slots are spacing only: unit collision radii are never touched here. */
export type FormationKind='line'|'wedge'|'shieldWall'|'phalanx'|'loose'|'column';
/** The shapes to fight in. A column is only for the road. */
export const FORMATION_KINDS:readonly FormationKind[]=['line','wedge','shieldWall','phalanx','loose'];
export type FormationProfile={name:string;spacing:number;ranks:number;/** offense multiplier at full cohesion */offense:number;/** damage taken from each attacker class at full cohesion */takenMelee:number;takenRanged:number;takenMounted:number;/** travel pace at full cohesion */pace:number;/** cohesion a ragged group still keeps */floor:number};
/** Spacing is centre to centre in metres; the widest unit radius is 0.9 (cavalry), so 1.6 never overlaps two foot soldiers. */
export const FORMATION_PROFILES:Record<FormationKind,FormationProfile>={
 line:{name:'Line',spacing:2,ranks:2,offense:1,takenMelee:1,takenRanged:1,takenMounted:.95,pace:1,floor:.25},
 wedge:{name:'Wedge',spacing:2.2,ranks:6,offense:1.25,takenMelee:1,takenRanged:1.1,takenMounted:1,pace:.9,floor:.2},
 shieldWall:{name:'Shield wall',spacing:1.6,ranks:3,offense:1,takenMelee:.72,takenRanged:.5,takenMounted:.75,pace:.68,floor:.3},
 phalanx:{name:'Phalanx',spacing:1.6,ranks:4,offense:1.22,takenMelee:.62,takenRanged:.85,takenMounted:.5,pace:.62,floor:.2},
 loose:{name:'Open order',spacing:3.6,ranks:3,offense:.85,takenMelee:1.35,takenRanged:.7,takenMounted:1.2,pace:1.35,floor:.45},
 column:{name:'Column',spacing:1.7,ranks:12,offense:.75,takenMelee:1.3,takenRanged:1.25,takenMounted:1.45,pace:1.4,floor:.3},
};
export const FORMATION_RULES={version:1,maximumGroups:24,maximumMembers:48,minimumMembers:4,tickSeconds:1,commanderRadiusMeters:14,commanderCohesion:.18,veteranXp:60,veteranCohesion:.08,startMorale:.8,casualtyMorale:.07,wavering:.25,minimumSpacingMeters:1.45,shooterGapMeters:4} as const;
/** One word for the player: how fast people in this shape march. */
/** Room between riders, next to people on foot. */
export const HORSE_ROOM=1.5;
export const paceWord=(pace:number)=>pace<.8?'Slow':pace<1.05?'Steady':'Fast';
export type Slot={ox:number;oz:number};
/** Local frame: +oz is the way the group faces, +ox is to its right. Slots come out front-rank first. */
export function formationSlots(kind:FormationKind,count:number,seed=0):Slot[]{
 const n=Math.max(0,Math.min(FORMATION_RULES.maximumMembers,Math.floor(count))),p=FORMATION_PROFILES[kind],s=p.spacing,out:Slot[]=[];
 if(!n)return out;
 if(kind==='wedge'){
  for(let row=0;out.length<n;row++)for(let i=0;i<=row&&out.length<n;i++)out.push({ox:(i-row/2)*s,oz:-row*s*.9});
 }else if(kind==='column'){
  const cols=n<8?2:4;for(let i=0;i<n;i++)out.push({ox:(i%cols-(cols-1)/2)*s,oz:-Math.floor(i/cols)*s});
 }else if(kind==='loose'){
  const rand=mulberry32((seed>>>0)^0x9e3779b9),cols=Math.max(2,Math.ceil(Math.sqrt(n*1.6)));
  for(let i=0;i<n;i++){const c=i%cols,r=Math.floor(i/cols);out.push({ox:(c-(cols-1)/2)*s+(rand()-.5)*s*.28,oz:-r*s*.9+(rand()-.5)*s*.28});}
 }else{
  const ranks=Math.min(p.ranks,Math.max(1,Math.ceil(n/(kind==='phalanx'?7:12)))),cols=Math.ceil(n/ranks);
  for(let i=0;i<n;i++){const r=Math.floor(i/cols),c=i%cols,inRank=Math.min(cols,n-r*cols);out.push({ox:(c-(inRank-1)/2)*s,oz:-r*s*1.05});}
 }
 return out.sort((a,b)=>b.oz-a.oz||Math.abs(a.ox)-Math.abs(b.ox)||a.ox-b.ox);
}
/** A company of foot and shooters keeps two bodies with clear ground between them: foot in front in the chosen shape, shooters in a line behind. */
export function companySlots(kind:FormationKind,foot:number,shooters:number,seed=0,/** horses need more room */room=1):Slot[]{
 if(room!==1)return companySlots(kind,foot,shooters,seed).map(o=>({ox:o.ox*room,oz:o.oz*room}));
 if(!foot||!shooters)return formationSlots(kind,foot+shooters,seed);
 const front=formationSlots(kind,foot,seed),deep=Math.min(...front.map(s=>s.oz))-(kind==='column'?FORMATION_PROFILES.column.spacing:FORMATION_RULES.shooterGapMeters);
 return [...front,...formationSlots(kind==='loose'||kind==='column'?kind:'line',shooters,seed+1).map(s=>({ox:s.ox,oz:s.oz+deep}))];
}
/** Local slot to world offset for a group facing `facing` (radians, atan2(dx,dz) like Unit.facing). */
export function rotateSlot(slot:Slot,facing:number):Slot{
 const fx=Math.sin(facing),fz=Math.cos(facing);
 return {ox:fx*slot.oz+fz*slot.ox,oz:fz*slot.oz-fx*slot.ox};
}
export function minimumSlotGap(slots:readonly Slot[]){
 let best=Infinity;for(let i=0;i<slots.length;i++)for(let j=i+1;j<slots.length;j++)best=Math.min(best,Math.hypot(slots[i].ox-slots[j].ox,slots[i].oz-slots[j].oz));
 return best;
}
/** Per-kind effect, eased by cohesion so a broken group gets only part of the benefit or penalty. */
export const eased=(value:number,cohesion:number)=>1+(value-1)*Math.max(0,Math.min(1,cohesion));
export function validFormationKind(k:unknown):k is FormationKind{return typeof k==='string'&&((FORMATION_KINDS as readonly string[]).includes(k)||k==='column');}

/** How well somebody keeps this shape: what they have practised in it, or half of what drill in general has given them. A phalanx is little use to people who have never stood in one. */
export type Practised={discipline?:number;ranks?:Partial<Record<FormationKind,number>>};
export const PRACTICE={/** seconds in unbroken ranks until it is second nature */seconds:900,/** in a fight and on the drill ground they learn so much faster */hard:3} as const;
export const practiceIn=(u:Practised,kind:FormationKind)=>Math.min(1,Math.max(u.ranks?.[kind]??0,.5*(u.discipline??0)));
export const keepsShape=(u:Practised,kind:FormationKind)=>kind==='phalanx'?.15+.85*practiceIn(u,kind):1; // the plain shapes anybody can take; practice makes them cover one another (ranksCover)
