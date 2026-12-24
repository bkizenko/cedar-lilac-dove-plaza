/**
 * E2 wind and simple navigation. Pure, deterministic, derived: no save field.
 *
 * BLUF: one wind for the world, computed from the world seed, the clock, the calendar season and the current
 * weather. Every world has its own prevailing direction; the seasons swing it (a monsoon-like turn through the
 * year) and change how hard it blows (calm summers, hard winters); a slow veer and gusts vary it within a day.
 * Inside an active sea storm the wind is a gale that circles the storm centre (src/game/seaStorms.ts).
 *
 * Navigation is a polar table, not a simulator: a sail is fastest on a reach, good running, slow close-hauled,
 * and dead upwind it cannot sail at all (a sail-only hull tacks at a heavy penalty). Oars ignore the wind but
 * are slower than a drawing sail and tire the crew. A hull with both picks whichever is faster, automatically.
 *
 * Conventions: `toward` is the heading the wind blows toward in the game's facing convention
 * (atan2(dx,dz), the same as Unit.facing / Riverboat.facing). Compass bearings put north at -z, east at +x.
 * Strength is a game scale: about 0.2 calm, 1 a fresh sailing breeze, 1.5+ a gale. Not historical data.
 */
import {DEFAULT_YEAR_SECONDS} from './calendarPacing';

export const WIND_RULES=Object.freeze({
 version:1,
 /** Peak seasonal swing of the prevailing direction, radians. */seasonalSwing:.75,
 /** Season strength multipliers: spring, summer, autumn, winter (blended smoothly through the year). */season:[1,.72,1.08,1.2] as const,
 /** Slow veer: amplitude (radians) and periods (seconds). Zero at time 0. */veerA:.32,veerPeriodA:1100,veerB:.14,veerPeriodB:430,
 /** Gusts: fractional strength variation and periods (seconds). */gustA:.2,gustPeriodA:170,gustB:.08,gustPeriodB:37,
 weather:{clear:.72,rain:.92,storm:1.45,frost:.55,drought:.32,flood:1,golden:.6} as Record<string,number>,
 defaultWeather:.62,
 /** Storm gale: strength inside an active sea storm, plus intensity bonus, and the inflow angle of the circling wind. */
 galeBase:1.5,galeIntensity:.6,galeInflow:.35,
 /** Sail polar: off-wind angle in degrees (0 = head to wind, 180 = running) to a speed fraction. */
 polar:[[0,0],[40,0],[45,.5],[60,.75],[90,1],[120,1.08],[150,1.05],[180,.9]] as const,
 /** A sail-only hull caught head to wind beats back and forth: this fraction of its sailing speed made good. */tackFactor:.38,
 /** Oars on a hull that also carries sail: fraction of its sailing base pace. A rowed-only hull's base pace already is rowing. */rowFraction:.6,
 /** Extra provisions per unit share of a voyage spent rowing (rowing tires the crew). */rowingFoodExtra:.25,
 /** Fatigue a live rower gains per water metre rowed without a drawing sail. */rowFatiguePerMeter:.0004,
});

export type WindState={seed:number;time:number;weather?:string;yearLength?:number};
export type StormLike={x:number;z:number;radius:number;intensity:number;ended?:boolean};
export type Wind={toward:number;strength:number;season:number;gale:boolean};
export type PropulsionMode='sail'|'oar'|'tack';

const TAU=Math.PI*2;
const wrap=(a:number)=>{a%=TAU;return a<-Math.PI?a+TAU:a>Math.PI?a-TAU:a;};
function hash01(seed:number,salt:number){let h=(seed^Math.imul(salt+1,0x9e3779b1))>>>0;h=Math.imul(h^(h>>>16),0x85ebca6b)>>>0;h=Math.imul(h^(h>>>13),0xc2b2ae35)>>>0;return((h^(h>>>16))>>>0)/4294967296;}

/** The world's prevailing direction (toward). Matches the pre-E2 sailing wind at time 0, so early-game behaviour is unchanged. */
export function prevailingToward(seed:number){const phase=(seed>>>0)%6283/1000;return phase*.34+.28*Math.sin(phase*.61);}
/** 0..1 through the year; 0 is the first day of spring. */
export const yearFraction=(s:WindState)=>{const Y=s.yearLength&&s.yearLength>0?s.yearLength:DEFAULT_YEAR_SECONDS;return((s.time%Y)+Y)%Y/Y;};
/** Smooth seasonal strength multiplier, each season's value at its midpoint. */
export function seasonalStrength(frac:number){const S=WIND_RULES.season,x=((frac*4-.5)%4+4)%4,i=Math.floor(x)%4,k=x-Math.floor(x),t=k*k*(3-2*k);return S[i]+(S[(i+1)%4]-S[i])*t;}

/** The open-water wind now, ignoring storms. Cheap: a handful of sin calls. */
export function windNow(s:WindState):Wind{
 const R=WIND_RULES,frac=yearFraction(s),t=s.time,seedPhase=hash01(s.seed>>>0,11)*TAU;
 const toward=wrap(prevailingToward(s.seed)+R.seasonalSwing*Math.sin(TAU*frac)+R.veerA*Math.sin(TAU*t/R.veerPeriodA)+R.veerB*(Math.sin(TAU*t/R.veerPeriodB+seedPhase)-Math.sin(seedPhase)));
 const gust=1+R.gustA*Math.sin(TAU*t/R.gustPeriodA+seedPhase)+R.gustB*Math.sin(TAU*t/R.gustPeriodB+seedPhase*1.7);
 const weather=R.weather[s.weather??'']??R.defaultWeather,season=seasonalStrength(frac);
 return{toward,strength:Math.max(.05,weather*season*gust),season:Math.floor(frac*4)%4,gale:s.weather==='storm'};
}
/** The wind at a place: inside an active sea storm it is a gale circling the centre (counter-clockwise seen from above, spiralling in). */
export function windAt(s:WindState,x:number,z:number,storms?:readonly StormLike[]):Wind{
 const w=windNow(s);if(!storms?.length)return w;
 for(const st of storms){if(st.ended)continue;const dx=x-st.x,dz=z-st.z,d=Math.hypot(dx,dz);if(d>st.radius)continue;
  const inward=Math.atan2(-dx,-dz),k=1-.5*d/Math.max(1,st.radius);
  return{toward:wrap(inward+Math.PI/2-WIND_RULES.galeInflow),strength:Math.max(w.strength,(WIND_RULES.galeBase+WIND_RULES.galeIntensity*st.intensity)*k),season:w.season,gale:true};}
 return w;
}
/** Angle in radians between a heading and where the wind comes from: 0 head to wind, PI running dead downwind. */
export const offWindAngle=(heading:number,w:Pick<Wind,'toward'>)=>Math.abs(wrap(heading-(w.toward+Math.PI)));
/** Sail speed fraction for an off-wind angle (radians), linear through the polar table. 0 inside the no-go zone. */
export function sailPolar(offWind:number){const deg=Math.min(180,Math.max(0,offWind*180/Math.PI)),P=WIND_RULES.polar;
 for(let i=1;i<P.length;i++)if(deg<=P[i][0]){const[a,fa]=P[i-1],[b,fb]=P[i];return fa+(fb-fa)*(deg-a)/(b-a);}return P[P.length-1][1];}
/** How hard a sail can be driven at this strength: light airs are slow, a fresh breeze is full speed, a gale forces a reef. */
export function strengthFactor(strength:number){return strength<1.3?Math.min(1.2,.3+.7*strength):Math.max(.55,1.21-(strength-1.3)*.8);}
/** Sailing speed fraction (sail alone) for a heading in this wind. */
export const sailFactor=(heading:number,w:Wind)=>sailPolar(offWindAngle(heading,w))*strengthFactor(w.strength);

export type HullDrive={sail:boolean;oars:boolean};
export type Propulsion={mode:PropulsionMode;factor:number;sail:number;oar:number};
/** Pick sail or oar for one heading. `factor` multiplies the hull's base pace. Rowed-only hulls: 1 (their base pace is rowing). */
export function propulsion(drive:HullDrive,heading:number,w:Wind):Propulsion{
 const R=WIND_RULES;if(!drive.sail)return{mode:'oar',factor:1,sail:0,oar:1};
 const polar=sailPolar(offWindAngle(heading,w)),sf=strengthFactor(w.strength),sail=polar>0?polar*sf:0,oar=drive.oars?R.rowFraction:0,tack=R.tackFactor*sf;
 if(oar>=sail&&oar>=tack)return{mode:'oar',factor:oar,sail,oar};
 if(sail>0&&sail>=tack)return{mode:'sail',factor:sail,sail,oar};
 return{mode:'tack',factor:tack,sail,oar};
}
type P={x:number;z:number};
export type VoyageWind={factor:number;outbound:number;inbound:number;rowedShare:number;mode:PropulsionMode};
/** Time-weighted pace factor of a polyline voyage, there and back, in one wind. Pure; O(route points). */
export function voyageWind(points:readonly P[],drive:HullDrive,w:Wind):VoyageWind{
 let len=0,timeOut=0,timeIn=0,rowed=0;const modes:Record<PropulsionMode,number>={sail:0,oar:0,tack:0};
 for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i],d=Math.hypot(b.x-a.x,b.z-a.z);if(!(d>1e-6))continue;const h=Math.atan2(b.x-a.x,b.z-a.z);len+=d;
  for(const[heading,out]of[[h,true],[h+Math.PI,false]]as const){const p=propulsion(drive,heading,w),t=d/Math.max(.05,p.factor);if(out)timeOut+=t;else timeIn+=t;modes[p.mode]+=t;if(p.mode==='oar')rowed+=t;}}
 if(!(len>0))return{factor:1,outbound:1,inbound:1,rowedShare:drive.sail?0:1,mode:drive.sail?'sail':'oar'};
 const total=timeOut+timeIn,mode=(Object.keys(modes)as PropulsionMode[]).reduce((m,k)=>modes[k]>modes[m]?k:m,'sail' as PropulsionMode);
 return{factor:2*len/total,outbound:len/timeOut,inbound:len/timeIn,rowedShare:rowed/total,mode};
}

// ---- words for the HUD and panels --------------------------------------------------------------------------
const POINTS=['N','NE','E','SE','S','SW','W','NW'];
const POINT_WORDS=['north','north-east','east','south-east','south','south-west','west','north-west'];
/** Compass bearing in degrees (0 north, 90 east) of a facing-convention heading. */
export const compassOf=(heading:number)=>((180-heading*180/Math.PI)%360+360)%360;
/** Compass bearing the wind blows FROM, as sailors name it. */
export const windFromBearing=(w:Pick<Wind,'toward'>)=>(compassOf(w.toward)+180)%360;
export const compassPoint=(deg:number,words=false)=>(words?POINT_WORDS:POINTS)[Math.round(deg/45)%8];
export function windForce(strength:number){return strength<.3?'Calm':strength<.6?'Light breeze':strength<.95?'Fresh breeze':strength<1.25?'Strong wind':strength<1.5?'Near gale':'Gale';}
export const SEASON_WIND_WORDS=['spring winds','calm summer airs','autumn blows','hard winter winds'] as const;
export function windSummary(w:Wind){return`${windForce(w.strength)} from the ${compassPoint(windFromBearing(w),true)}`;}
export const modeWords:Record<PropulsionMode,string>={sail:'under sail',oar:'under oars',tack:'tacking upwind'};
/** Sailor's name for the point of sail on a heading. */
export function pointOfSail(heading:number,w:Pick<Wind,'toward'>){const d=offWindAngle(heading,w)*180/Math.PI;return d<40?'in irons':d<60?'close-hauled':d<110?'beam reach':d<155?'broad reach':'running';}
