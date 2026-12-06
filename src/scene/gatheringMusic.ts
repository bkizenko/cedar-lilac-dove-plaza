/** Gathering music: pure generator and unlock rules. No WebAudio, no game state, no clock, no unseeded randomness.
 *  Every society's gatherings (a camp fire, a hearth, a hall, a market, a temple, a university) make their own music, seeded from the
 *  world seed, the society and the place, and it drifts as game time passes. What a society can play is earned: it starts with clapping and
 *  a hand drum at the camp fire and gains a hum, a bone pipe, a lyre, a chorus, hall instruments and a consort only as its real
 *  institutions (finished buildings) and age exist. The chosen people's language stock biases scale and rhythm.
 *  Audio never touches the sim RNG: everything here is a function of its arguments (hashSeed/seededRandom from buildingParts). */
import {hashSeed,seededRandom} from './buildingParts';
import {attenuation,panFor,zoomFactor,type Recipe} from './audioMix';

const clamp=(v:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,v));
const r3=(v:number)=>Math.round(v*1000)/1000;
const mod=(a:number,n:number)=>((a%n)+n)%n;

// ---------------------------------------------------------------- instruments and unlocks
export type Instrument='clap'|'drum'|'hum'|'bonePipe'|'lyre'|'choir'|'fiddle'|'lute'|'bells'|'horn'|'viol'|'recorder';
export type Role='rhythm'|'lead'|'bed'|'colour';
/** `level` = the unlock level that brings it in; `minAge` = the earliest age it is era-true; `oct` = semitone offset above the society's root. */
export const INSTRUMENTS:Record<Instrument,{level:number;minAge:number;role:Role;oct:number}>={
 clap:{level:0,minAge:0,role:'rhythm',oct:0},drum:{level:0,minAge:0,role:'rhythm',oct:0},
 hum:{level:1,minAge:0,role:'lead',oct:12},bonePipe:{level:2,minAge:0,role:'lead',oct:24},lyre:{level:3,minAge:1,role:'lead',oct:12},
 choir:{level:4,minAge:3,role:'lead',oct:12},fiddle:{level:5,minAge:4,role:'lead',oct:24},lute:{level:5,minAge:4,role:'lead',oct:12},
 bells:{level:5,minAge:4,role:'colour',oct:36},horn:{level:5,minAge:4,role:'colour',oct:0},viol:{level:6,minAge:5,role:'lead',oct:12},recorder:{level:6,minAge:5,role:'lead',oct:24},
};
export type LevelRule={id:string;label:string;/** earliest age */age:number;/** at least one of these finished buildings; empty = none needed */any:readonly string[];gives:readonly Instrument[]};
export const CRAFT_BUILDINGS=['butcher','tanner','tailor','dryrack','fibreWorkshop','potter','workshop','smokehouse'] as const;
export const LEVEL_RULES:readonly LevelRule[]=[
 {id:'rhythm',label:'Clapping and a hand drum at the camp fire',age:0,any:[],gives:['clap','drum']},
 {id:'voice',label:'Humming round a built hearth',age:0,any:['hearth','townhall'],gives:['hum']},
 {id:'pipe',label:'A bone pipe, once craft work (hides, bone, clay, cloth) is done in the village',age:0,any:CRAFT_BUILDINGS,gives:['bonePipe']},
 {id:'lyre',label:'A lyre, from the Bronze Age with a workshop, forge or kiln',age:1,any:['workshop','forge','kiln'],gives:['lyre']},
 {id:'choir',label:'A chorus, from the Classical Age with a market or temple',age:3,any:['temple','market'],gives:['choir']},
 {id:'hall',label:'Hall music (fiddle, lute, bells, horn), from the Medieval Age with a market, temple or keep',age:4,any:['market','temple','keep'],gives:['fiddle','lute','bells','horn']},
 {id:'consort',label:'A consort of viols and recorders, from the Renaissance with a university',age:5,any:['university'],gives:['viol','recorder']},
];
export const MAX_LEVEL=LEVEL_RULES.length-1;
export type SocietyFacts={age:number;/** types of this society's finished, standing buildings */built:ReadonlySet<string>|readonly string[]};
const has=(b:ReadonlySet<string>|readonly string[],t:string)=>Array.isArray(b)?(b as readonly string[]).includes(t):(b as ReadonlySet<string>).has(t);
/** Highest level whose rule, and every rule before it, is met. Level 0 is always open: any society with a fire can clap and drum. */
export function unlockedLevel(f:SocietyFacts):number{
 let lv=0;
 for(let k=1;k<LEVEL_RULES.length;k++){const r=LEVEL_RULES[k];if(f.age<r.age||(r.any.length>0&&!r.any.some(t=>has(f.built,t))))break;lv=k;}
 return lv;
}
/** Instruments a society may play at this level and age (cumulative, and never before their era). */
export function instrumentsAt(level:number,age:number):Instrument[]{
 const out:Instrument[]=[];for(let k=0;k<=Math.min(MAX_LEVEL,Math.max(0,level));k++)for(const i of LEVEL_RULES[k].gives)if(age>=INSTRUMENTS[i].minAge)out.push(i);return out;
}
/** What the next unlock needs, for a one-line hint (null at the top). */
export function nextUnlock(f:SocietyFacts):string|null{const lv=unlockedLevel(f);return lv>=MAX_LEVEL?null:LEVEL_RULES[lv+1].label;}

// ---------------------------------------------------------------- scale (language stock and era)
export type ScaleDef={name:string;intervals:readonly number[]};
/** One mode family per sound stock (peoples.ts STOCKS order: river, upland, coast, steppe, forest, desert, island; 7..9 are outland stocks). */
export const STOCK_SCALES:readonly ScaleDef[]=[
 {name:'dorian',intervals:[0,2,3,5,7,9,10]},{name:'mixolydian',intervals:[0,2,4,5,7,9,10]},{name:'aeolian',intervals:[0,2,3,5,7,8,10]},
 {name:'minor pentatonic ladder',intervals:[0,3,5,7,10,12,15]},{name:'ionian',intervals:[0,2,4,5,7,9,11]},{name:'phrygian dominant',intervals:[0,1,4,5,7,8,10]},{name:'lydian',intervals:[0,2,4,6,7,9,11]},
 {name:'harmonic minor',intervals:[0,2,3,5,7,8,11]},{name:'double harmonic',intervals:[0,1,4,5,7,8,11]},{name:'whole-tone leaning',intervals:[0,2,4,6,8,9,10]},
];
/** Indices kept from the seven degrees: four notes in the Stone Age, five in the Bronze Age, then the full scale. */
export const ERA_DEGREES:readonly (readonly number[])[]=[[0,2,3,4],[0,1,2,4,5],[0,1,2,3,4,5,6]];
export type EraScale={root:number;name:string;intervals:readonly number[]};
export function eraScale(seed:number,stock:number,age:number):EraScale{
 const s=STOCK_SCALES[mod(Math.floor(stock),STOCK_SCALES.length)],keep=ERA_DEGREES[age<1?0:age<2?1:2];
 const root=43+Math.floor(seededRandom(hashSeed(seed,'root'))()*8);
 return {root,name:s.name,intervals:keep.map(i=>s.intervals[i])};
}
export function degreeToMidi(sc:EraScale,deg:number,octaveSemis=0):number{
 const n=sc.intervals.length,oct=Math.floor(deg/n);return sc.root+octaveSemis+12*oct+sc.intervals[mod(deg,n)];
}

// ---------------------------------------------------------------- rhythm (bar of eighth-note steps)
/** Grouping of one bar by sound stock: river 4/4, upland 6/8, coast 3/4, steppe 8 as 3+3+2, forest 4/4, desert 7/8, island 5/8; outland stocks 7/8, 8 as 2+3+3, and 4+4. */
export const STOCK_METER:readonly (readonly number[])[]=[[2,2,2,2],[3,3],[2,2,2],[3,3,2],[2,2,2,2],[2,2,3],[3,2],[3,2,2],[2,3,3],[4,4]];
export type Rhythm={steps:number;grouping:readonly number[];drum:number[];clap:number[];fill:number[]};
export function generateRhythm(seed:number,stock:number,level:number):Rhythm{
 const g=STOCK_METER[mod(Math.floor(stock),STOCK_METER.length)],steps=g.reduce((a,b)=>a+b,0),r=seededRandom(hashSeed(seed,'rhythm'));
 const starts:number[]=[];let p=0;for(const n of g){starts.push(p);p+=n;}
 const drum=[0],clap:number[]=[];
 for(let i=1;i<starts.length;i++){clap.push(starts[i]);if(i%2===1||r()<.35)drum.push(starts[i]);}
 // practice: later levels add ghost hits off the group starts
 if(level>=1)for(let s=0;s<steps;s++)if(!starts.includes(s)&&r()<.12+.03*Math.min(level,4))(r()<.5?drum:clap).push(s);
 const fill=[steps-2,steps-1].filter(s=>!drum.includes(s));
 return {steps,grouping:g,drum:[...new Set(drum)].sort((a,b)=>a-b),clap:[...new Set(clap)].sort((a,b)=>a-b),fill};
}

// ---------------------------------------------------------------- melody
export type MNote={step:number;deg:number;len:number};
export type Melody=MNote[][];// four bars
export const PHRASE_BARS=4;
/** A bar's onsets: every group start, and sometimes a split inside a group. */
function barOnsets(r:()=>number,rh:Rhythm,busy:number):number[]{
 const out:number[]=[];let p=0;for(const n of rh.grouping){out.push(p);if(n>=3&&r()<busy)out.push(p+n-1-Math.floor(r()*(n-2)));else if(n===2&&r()<busy*.5)out.push(p+1);p+=n;}
 return [...new Set(out)].sort((a,b)=>a-b);
}
const stepDeg=(r:()=>number)=>[-2,-1,-1,0,1,1,1,2][Math.floor(r()*8)];
export function generateMelody(seed:number,degreeCount:number,rh:Rhythm,busy=.4):Melody{
 const r=seededRandom(hashSeed(seed,'melody')),hi=degreeCount+1;
 const bar=(start:number):{notes:MNote[];end:number}=>{
  const on=barOnsets(r,rh,busy),notes:MNote[]=[];let d=start;
  on.forEach((s,k)=>{d=clamp(d+stepDeg(r),-1,hi);const nxt=on[k+1]??rh.steps;if(r()<.12&&k>0)return;notes.push({step:s,deg:d,len:nxt-s});});
  if(!notes.length)notes.push({step:0,deg:start,len:rh.steps});return {notes,end:notes[notes.length-1].deg};
 };
 const A=bar(Math.floor(degreeCount/2)),A2=bar(A.end),B=bar(A2.end),C=bar(B.end);
 // A A' B A'': the first bar returns, the last cadences on the root
 const first=A.notes.map(n=>({...n})),closing=first.map(n=>({...n}));closing[closing.length-1].deg=0;
 const second=A.notes.map((n,i)=>i===A.notes.length-1?{...n,deg:clamp(n.deg+(r()<.5?1:-1),-1,hi)}:{...n});
 void A2;void C;
 return [first,second,B.notes,closing];
}
/** Tune drift: a few notes move by a degree or two. Deterministic in (melody, seed). */
export function mutateMelody(m:Melody,seed:number,degreeCount:number,notes=2):Melody{
 const r=seededRandom(hashSeed(seed,'mutate')),out=m.map(b=>b.map(n=>({...n}))),hi=degreeCount+1;
 for(let k=0;k<notes;k++){const bi=Math.floor(r()*out.length),b=out[bi];if(!b.length)continue;const ni=Math.floor(r()*b.length);if(bi===out.length-1&&ni===b.length-1)continue;b[ni].deg=clamp(b[ni].deg+(r()<.5?-1:1)*(1+Math.floor(r()*2)),-1,hi);}
 return out;
}

// ---------------------------------------------------------------- songs
export const EPOCH_SECONDS=300;
export const EPOCH_CAP=48;
export type SongParams={/** world seed */seed:number;team:number;/** the gathering's stable id */site:string;/** language stock 0..9 */stock:number;age:number;level:number;/** game seconds */time:number};
export type Song={bpm:number;stepSec:number;steps:number;grouping:readonly number[];scale:EraScale;rhythm:Rhythm;melody:Melody;lead:Instrument|null;instruments:Instrument[];level:number;epoch:number;restBars:number};
export const epochOf=(time:number)=>Math.max(0,Math.floor((Number.isFinite(time)?time:0)/EPOCH_SECONDS));
export function songFor(p:SongParams):Song{
 const epoch=epochOf(p.time),society=hashSeed(p.seed,'music',p.team),site=hashSeed(society,p.site);
 const scale=eraScale(society,p.stock,p.age),n=scale.intervals.length,rhythm=generateRhythm(society,p.stock,p.level);
 // the society's family tune, varied once for this place, then drifting a little every epoch
 let melody=mutateMelody(generateMelody(society,n,rhythm,.25+.05*Math.min(p.level,6)),site,n,2);
 let bpm=68+Math.floor(seededRandom(hashSeed(society,'bpm'))()*34);
 const e=Math.min(epoch,EPOCH_CAP);
 for(let k=1;k<=e;k++){melody=mutateMelody(melody,hashSeed(site,'epoch',k),n,1+(k%2));const d=seededRandom(hashSeed(site,'tempo',k))()-.5;bpm=clamp(bpm+d*4,60,112);}
 const instruments=instrumentsAt(p.level,p.age),leads=instruments.filter(i=>INSTRUMENTS[i].role==='lead');
 let lead:Instrument|null=null;
 if(leads.length){
  // newer instruments are favoured; the lead can change from one epoch to the next
  const cand=leads.length>1?leads.filter(i=>i!=='hum'):leads,w=cand.map((_,i)=>1+i),tot=w.reduce((a,b)=>a+b,0);let x=seededRandom(hashSeed(site,'lead',epoch))()*tot;
  lead=cand[0];for(let i=0;i<cand.length;i++){x-=w[i];if(x<=0){lead=cand[i];break;}}
 }
 return {bpm:r3(bpm),stepSec:r3(60/bpm/2),steps:rhythm.steps,grouping:rhythm.grouping,scale,rhythm,melody,lead,instruments,level:p.level,epoch,restBars:3+Math.floor(seededRandom(hashSeed(site,'rest'))()*3)};
}
/** Songs of 8 bars then a short rest (people stop singing); the rest bars still carry a soft drum so the fire never goes dead. */
export const SONG_BARS=8;
export const isRestBar=(s:Song,bar:number)=>mod(bar,SONG_BARS+s.restBars)>=SONG_BARS;
export type NoteEvent={step:number;inst:Instrument;midi:number;len:number;vel:number};
/** Every note of one bar. Deterministic in (song, bar). */
export function barEvents(s:Song,bar:number):NoteEvent[]{
 const out:NoteEvent[]=[],has_=(i:Instrument)=>s.instruments.includes(i),b=mod(bar,SONG_BARS+s.restBars),rest=b>=SONG_BARS,sc=s.scale,rh=s.rhythm,n=sc.intervals.length;
 const midi=(deg:number,inst:Instrument)=>degreeToMidi(sc,deg,INSTRUMENTS[inst].oct);
 const rb=seededRandom(hashSeed(sc.root,s.bpm,bar,'bar'));
 // rhythm: always available at a fire
 for(const st of rh.drum)out.push({step:st,inst:'drum',midi:0,len:1,vel:r3((st===0?.95:.7)*(rest?.4:1))});
 if(!rest){for(const st of rh.clap)out.push({step:st,inst:'clap',midi:0,len:.5,vel:.6});}
 if(!rest&&b%4===3)for(const st of rh.fill)out.push({step:st,inst:'drum',midi:0,len:1,vel:r3(.5+rb()*.2)});
 if(rest)return out.sort((a,c)=>a.step-c.step);
 const melodyBar=s.melody[b%PHRASE_BARS]??[];
 // hum: a held root and fifth under everything once there is a hearth; it carries the tune when nothing else can
 if(has_('hum')){
  if(s.lead==='hum'||s.lead===null)for(const m of melodyBar)out.push({step:m.step,inst:'hum',midi:midi(m.deg,'hum'),len:m.len,vel:.8});
  else out.push({step:0,inst:'hum',midi:midi(b%2?Math.min(4,n-1):0,'hum')-12,len:s.steps,vel:.4});
 }
 if(s.lead&&s.lead!=='hum'){const inst=s.lead;for(const m of melodyBar)out.push({step:m.step,inst,midi:midi(m.deg,inst),len:Math.max(1,m.len),vel:r3(.7+rb()*.2)});}
 // plucked support from a lyre or lute that is not leading: chord tones on each group start
 for(const pl of ['lyre','lute'] as const)if(has_(pl)&&s.lead!==pl){let st=0;s.grouping.forEach((g,gi)=>{if(gi%2===0)out.push({step:st,inst:pl,midi:midi([0,2,4][gi%3]%n,pl)-12,len:g,vel:.45});st+=g;});}
 if(has_('choir')&&b%2===0){out.push({step:0,inst:'choir',midi:midi(0,'choir')-12,len:s.steps*2,vel:.5},{step:0,inst:'choir',midi:midi(Math.min(4,n-1),'choir')-12,len:s.steps*2,vel:.4});}
 if(has_('bells')&&b%PHRASE_BARS===0)out.push({step:0,inst:'bells',midi:midi(Math.min(4,n-1),'bells'),len:s.steps*2,vel:.5});
 if(has_('horn')&&b===0)out.push({step:0,inst:'horn',midi:midi(0,'horn')-12,len:s.steps,vel:.5});
 return out.sort((a,c)=>a.step-c.step);
}

// ---------------------------------------------------------------- synthesis recipes (consumed by ProceduralAudio.play)
export function instrumentRecipe(inst:Instrument,midi:number,durSec:number,vel:number):Recipe{
 const f=440*Math.pow(2,(midi-69)/12),v=clamp(vel,0,1),d=Math.max(.12,durSec);
 switch(inst){
  case 'clap':return [{wave:'noise',f0:0,filter:'bandpass',fc:1500,q:1.2,atk:.001,dur:.05,gain:.5*v},{wave:'noise',f0:0,filter:'bandpass',fc:2600,q:2,at:.014,atk:.001,dur:.04,gain:.25*v}];
  case 'drum':return [{wave:'sine',f0:150,f1:68,atk:.002,dur:.28,gain:.85*v},{wave:'noise',f0:0,filter:'lowpass',fc:700,atk:.002,dur:.06,gain:.3*v}];
  case 'hum':return [{wave:'sawtooth',f0:f,filter:'bandpass',fc:520,q:2.5,atk:.18,dur:d,gain:.3*v,vib:{hz:4.8,cents:12}},{wave:'sine',f0:f,atk:.2,dur:d,gain:.22*v}];
  case 'bonePipe':return [{wave:'sine',f0:f,atk:.05,dur:d,gain:.4*v,vib:{hz:5,cents:7}},{wave:'sine',f0:f*2,atk:.06,dur:d*.8,gain:.05*v},{wave:'noise',f0:0,filter:'bandpass',fc:f*2,q:3,atk:.04,dur:d,gain:.09*v}];
  case 'recorder':return [{wave:'sine',f0:f,atk:.03,dur:d,gain:.4*v,vib:{hz:5.2,cents:5}},{wave:'triangle',f0:f*2,atk:.04,dur:d*.7,gain:.04*v},{wave:'noise',f0:0,filter:'bandpass',fc:f*2.5,q:4,atk:.03,dur:d,gain:.05*v}];
  case 'lyre':return [{wave:'triangle',f0:f,atk:.003,dur:Math.min(d+.6,1.8),gain:.45*v},{wave:'sine',f0:f*2.01,atk:.002,dur:.5,gain:.1*v},{wave:'noise',f0:0,filter:'bandpass',fc:f*3,q:2,atk:.001,dur:.02,gain:.1*v}];
  case 'lute':return [{wave:'triangle',f0:f,atk:.004,dur:Math.min(d+.6,2.2),gain:.5*v},{wave:'sawtooth',f0:f*2,filter:'lowpass',fc:2400,atk:.002,dur:.35,gain:.12*v},{wave:'noise',f0:0,filter:'bandpass',fc:f*3,q:2,atk:.001,dur:.03,gain:.15*v}];
  case 'choir':return [{wave:'sawtooth',f0:f,filter:'bandpass',fc:700,q:4,atk:.5,dur:d,gain:.2*v,vib:{hz:5,cents:9}},{wave:'sawtooth',f0:f*1.006,filter:'bandpass',fc:1100,q:4,atk:.55,dur:d,gain:.14*v}];
  case 'fiddle':return [{wave:'sawtooth',f0:f,filter:'lowpass',fc:2200,atk:.06,dur:d,gain:.2*v,vib:{hz:5.5,cents:14}},{wave:'sawtooth',f0:f*1.004,filter:'lowpass',fc:1800,atk:.07,dur:d,gain:.12*v}];
  case 'viol':return [{wave:'sawtooth',f0:f,filter:'lowpass',fc:1500,atk:.25,dur:d,gain:.18*v,vib:{hz:4.5,cents:8}},{wave:'sawtooth',f0:f*1.005,filter:'lowpass',fc:1300,atk:.3,dur:d,gain:.12*v}];
  case 'horn':return [{wave:'sawtooth',f0:f,filter:'lowpass',fc:650,atk:.4,dur:d,gain:.3*v},{wave:'sawtooth',f0:f*1.003,filter:'lowpass',fc:600,atk:.4,dur:d,gain:.2*v}];
  case 'bells':return [1,2.76,5.4].map((m,i)=>({wave:'sine' as const,f0:f*m,atk:.003,dur:Math.min(d,3.5)/(i+1),gain:.2*v/(i+1)}));
 }
}

// ---------------------------------------------------------------- gatherings: which places make music, how loud near the camera
export const GATHER_TYPES=['hearth','townhall','temple','market','university'] as const;
export const FIRE_TYPES=['hearth','townhall'] as const;
export const GATHER_MIN=.2;
export type GatherBuilding={id:number|string;team:number;type:string;x:number;z:number};
export type GatherPerson={team:number;x:number;z:number};
export type GatherCamp={team:number;x:number;z:number};
export type GatheringSite={key:string;team:number;x:number;z:number;strength:number;level:number;stock:number;age:number;kind:'camp'|'fire'|'hall'};
/** 1 in the evening and early night, ramping up from 16:00 and down to 03:00, 0 in the working day. */
export function eveningFactor(hour:number):number{
 const h=mod(Number.isFinite(hour)?hour:12,24);
 if(h>=19||h<1)return 1;if(h>=16)return r3((h-16)/3);if(h<3)return r3((3-h)/2);return 0;
}
export type GatherInput={buildings:readonly GatherBuilding[];camps:readonly GatherCamp[];people:readonly GatherPerson[];hour:number;ageOf:(team:number)=>number;stockOf:(team:number)=>number;
 /** camera look point and the range beyond which a place is not worth considering */cam:{x:number;z:number};range:number};
/** All gathering places within range, for every society. A society with no built fire still has its camp fire. Pure and read-only. */
export function collectGatherings(inp:GatherInput):GatheringSite[]{
 const built=new Map<number,Set<string>>();
 for(const b of inp.buildings){let s=built.get(b.team);if(!s){s=new Set();built.set(b.team,s);}s.add(b.type);}
 const eve=eveningFactor(inp.hour),out:GatheringSite[]=[],level=(t:number)=>unlockedLevel({age:inp.ageOf(t),built:built.get(t)??[]});
 const near=(x:number,z:number,team:number)=>{let n=0;for(const p of inp.people)if(p.team===team&&Math.hypot(p.x-x,p.z-z)<=14)n++;return n;};
 const push=(key:string,team:number,x:number,z:number,kind:GatheringSite['kind'])=>{
  if(Math.hypot(x-inp.cam.x,z-inp.cam.z)>inp.range)return;
  const strength=r3(clamp(.7*eve+.6*Math.min(1,near(x,z,team)/5),0,1));if(strength<GATHER_MIN)return;
  out.push({key,team,x,z,strength,level:level(team),stock:inp.stockOf(team),age:inp.ageOf(team),kind});
 };
 for(const b of inp.buildings)if((GATHER_TYPES as readonly string[]).includes(b.type))push(`b${b.id}`,b.team,b.x,b.z,(FIRE_TYPES as readonly string[]).includes(b.type)?'fire':'hall');
 for(const c of inp.camps){const t=built.get(c.team);if(!t||!FIRE_TYPES.some(f=>t.has(f)))push(`camp${c.team}`,c.team,c.x,c.z,'camp');}
 return out;
}
/** Spatial law for a gathering: inverse-distance to 85 m, thinned as the camera pulls back. */
export const GATHER_SPATIAL={ref:10,max:85,rolloff:1.2} as const;
export function gatheringGain(dx:number,dz:number,camDist:number,yaw:number,strength:number){
 const dist=Math.hypot(dx,dz);return {gain:r3(attenuation(dist,GATHER_SPATIAL)*zoomFactor(camDist)*clamp(strength,0,1)),pan:panFor(dx,dz,yaw),dist};
}
export type AudibleSite={site:GatheringSite;gain:number;pan:number};
/** The few loudest gatherings at the camera; the rest cost nothing. */
export function audibleSites(sites:readonly GatheringSite[],cam:{x:number;z:number;yaw:number;dist:number},max=3,floor=.02):AudibleSite[]{
 const out:AudibleSite[]=[];
 for(const s of sites){const g=gatheringGain(s.x-cam.x,s.z-cam.z,cam.dist,cam.yaw,s.strength);if(g.gain>=floor)out.push({site:s,gain:g.gain,pan:g.pan});}
 return out.sort((a,b)=>b.gain-a.gain||(a.site.key<b.site.key?-1:1)).slice(0,max);
}
