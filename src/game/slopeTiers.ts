/** Graded slope model (replaces the single pass/fail tolerance in siteSlope.ts for saves that carry `state.slopeModel==='graded'`).
 *  Pure and deterministic: no random numbers or clocks, no imports from the sim. All numbers are DESIGN VALUES (see docs/SLOPE_MODEL.md).
 *  Four tiers by mean slope AND by fall across the footprint, tolerances per building class, a foundation that will be built,
 *  and a bill of real goods (wood, stone) plus extra worker-seconds. Nothing is teleported: the extra goods are spent like any other cost. */
import {ageBuildingDef} from './ages/table';
import type {BldType} from './types';
import {validTerraceRecord,validSiteTags,type TerraceRecord} from './terraceRecord';
import type {Bearing} from './forces/rules';

export type SlopeTier='level'|'moderate'|'steep'|'severe';
export type SlopeClass='dwelling'|'shelter'|'light'|'workshop'|'storage'|'civic'|'wonder'|'tower'|'field'|'dock'|'exempt';
/** none: bare ground; pad: levelled cut-and-fill pad with a kerb; terrace: stepped terrace with a drystone retaining wall;
 *  stilts: post platform; dugout: cut into the slope; outcrop: footing keyed into bare rock; strips: terraced field strips. */
export type FoundationKind='none'|'pad'|'terrace'|'stilts'|'dugout'|'outcrop'|'strips';
export type SiteGround={rockName?:string;hardness?:number;soilDepthMeters?:number;landformTag?:string}|null|undefined;
/** `terrace` and `tags` exist only on terrain-model v2 saves (terraceFarming.ts, slopeNuance.ts); both optional and validated. */
/** `bearing` exists only in forces-layer games (state.forces, F2): the ground class, the footing it required, and whether that footing was laid.
 *  Records without it (every older save) validate exactly as before. */
export type SiteRecord={v:1;tier:SlopeTier;foundation:FoundationKind;slope:number;fall:number;extraWork:number;wood:number;stone:number;terrace?:TerraceRecord;tags?:string[];bearing?:BearingRecord};

export const SLOPE_MODEL_VERSION=1;
export const SLOPE_COLOURS:Record<SlopeTier,string>={level:'#4caf50',moderate:'#e0a020',steep:'#e0701c',severe:'#c0392b'};
export const SLOPE_TIERS:readonly SlopeTier[]=['level','moderate','steep','severe'];
export const SLOPE_FOUNDATIONS:readonly FoundationKind[]=['none','pad','terrace','stilts','dugout','outcrop','strips'];

/** Per class: mean-slope ceilings (degrees) of level / moderate / steep; fall scale k; largest footprint (m2) allowed on a steep
 *  tier; severe-tier exception. */
type Profile={level:number;moderate:number;steep:number;fallK:number;steepMaxArea:number;severe?:'light'|'dugout'|'outcrop'};
export const CLASS_PROFILES:Record<Exclude<SlopeClass,'exempt'>,Profile>={
 dwelling:{level:5,moderate:15,steep:25,fallK:1,steepMaxArea:70,severe:'dugout'},
 shelter:{level:5,moderate:14,steep:22,fallK:1,steepMaxArea:40},
 light:{level:6,moderate:16,steep:28,fallK:1.2,steepMaxArea:24,severe:'light'},
 workshop:{level:4,moderate:15,steep:26,fallK:1.4,steepMaxArea:160},
 storage:{level:3,moderate:14,steep:23,fallK:1.3,steepMaxArea:400},
 civic:{level:3,moderate:12,steep:20,fallK:1.1,steepMaxArea:320},
 wonder:{level:2,moderate:10,steep:17,fallK:1,steepMaxArea:1600},
 tower:{level:5,moderate:14,steep:25,fallK:1,steepMaxArea:36,severe:'outcrop'},
 field:{level:5,moderate:14,steep:40,fallK:3,steepMaxArea:400},
 dock:{level:4,moderate:10,steep:18,fallK:.6,steepMaxArea:60},
};
/** Fall across the footprint (metres, scaled by the class k and by footprint size beyond a 5.4 m hut): level / moderate / steep ceilings. */
export const FALL_LIMITS=[.5,1.8,3.5] as const;
/** A ledge steeper than this between neighbouring samples is a cliff face: severe whatever the mean says. */
export const SEVERE_FROM_STEP_DEGREES=50;

const CLASS_OF:Partial<Record<BldType,SlopeClass>>={
 hut:'dwelling',house:'dwelling',
 dryrack:'light',
 fibreWorkshop:'shelter',potter:'shelter',tailor:'shelter',tanner:'shelter',butcher:'shelter',grindingStone:'shelter',hearth:'shelter',smokehouse:'shelter',
 kiln:'workshop',oven:'workshop',forge:'workshop',workshop:'workshop',barracks:'workshop',stables:'workshop',windmill:'workshop',
 warehouse:'storage',threshingFloor:'storage',trainingGround:'storage',well:'storage',cistern:'storage',greatCistern:'storage',
 townhall:'civic',temple:'civic',market:'civic',university:'civic',keep:'civic',
 watchtower:'tower',farm:'field',dock:'dock',
};
export function slopeClassOf(type:BldType|string):SlopeClass{return /^wonder/.test(type)?'wonder':CLASS_OF[type as BldType]??ageBuildingDef(type)?.slope??'exempt';}
/** Fire and kiln work never goes on a post platform. */
const FIRE=new Set<string>(['kiln','oven','forge','smokehouse','hearth','potter']);

/** Walking cost by slope (render/sim neutral, no save state). Index = walk-cost class of a cell: 1 level, 2 moderate, 3 steep, 4 severe (the steepest tier).
 *  Class boundaries are the dwelling profile's moderate (15) and steep (25) ceilings, then a further 10 degrees to the steepest class (35+, a face people scramble), because coarse 4 m cells read steeper than a footprint survey. The severe class is not walled off (a cliff
 *  cell is already blocked by the walk grid) but costs so much that any reasonable detour wins, so people go around steep hills instead of straight up. */
export const WALK_SLOPE_COST=[0,1,2,3.5,9] as const; // seconds against level ground, up, down and along averaged, from climbPace below
export function walkSlopeClass(slopeDeg:number):1|2|3|4{const p=CLASS_PROFILES.dwelling;return slopeDeg<p.moderate?1:slopeDeg<p.steep?2:slopeDeg<p.steep+10?3:4;}
/** Pace on a slope. Tobler's hiking function (W. Tobler, "Three presentations on geographical analysis and modeling", NCGIA Technical Report 93-1, 1993; checked against
 *  GPS tracks in arXiv:2303.16065): speed = 6 km/h * exp(-3.5 * |rise/run + 0.05|). Taken against its own level speed, so level ground is exactly 1, a gentle descent is the
 *  fastest walking there is, and steep ground is slow both ways. The energy a walker spends agrees: least at one in ten downhill, five times the level cost at two in ten up
 *  (Minetti et al., J Appl Physiol 93:1039, 2002). Nobody stops dead on a slope that can be climbed: below `minimumPace` it is hands and feet. */
export const CLIMB_RULES={steepness:3.5,best:-.05,minimumPace:.2,/** uphill, a full load costs this share more for each one in one of slope, beyond what it costs on the level: the load carriage equation of Pandolf et al. (1977) solved for pace at 250-350 W with a quarter of body weight gives .8-1 at one in ten */loadUphill:1,/** a path trodden bare has firm footing, kicked steps and easy turns: this share of what a slope takes is given back (our own judgement) */trodden:.4,/** a road is cut into the slope: a level tread, turns where it is steep, a kerb below. Most of what the slope takes is given back (our own judgement) */cut:.7,/** wheels, sleds and beasts of burden have to be held back downhill, so little of the gain is theirs */heldBack:.25,fatigueFrom:.15,fatiguePerSecond:.006} as const;
const LEVEL=Math.exp(CLIMB_RULES.steepness*CLIMB_RULES.best);
export function climbPace(grade:number){const R=CLIMB_RULES;return grade===0?1:Math.max(R.minimumPace,Math.exp(-R.steepness*Math.abs(grade-R.best))/LEVEL);}
/** What a load on the back does to that on the way up. */
export function loadedClimb(grade:number,load:number){return grade>0&&load>0?1/(1+CLIMB_RULES.loadUphill*Math.min(.5,grade)*Math.min(1.5,load)):1;}
/** The same step on a worn path (wear 0..1). */
export const onPath=(pace:number,wear:number)=>pace<1&&wear>0?pace+(1-pace)*CLIMB_RULES.trodden*Math.min(1,wear):pace;
/** The same step on a road cut into the slope. */
export const onCut=(pace:number)=>pace<1?pace+(1-pace)*CLIMB_RULES.cut:pace;
export function climbFatigueRate(grade:number){const R=CLIMB_RULES;return grade>R.fatigueFrom?(grade-R.fatigueFrom)*R.fatiguePerSecond/.35:0;}

export type SiteSurvey={meanSlopeDeg:number;maxStepDeg:number;fall:number;min:number;max:number;samples:number;area:number;extent:number;downhill:{x:number;z:number}};
export const SURVEY_RULES={sampleStepMetres:1.5,minGrid:2,maxGrid:8} as const;
const deg=(rise:number)=>Math.atan(rise)*180/Math.PI;
/** Survey a footprint on a bounded grid. `water` (optional) clamps submerged bank to the water surface so docks only count the dry slope. */
export function surveySite(height:(x:number,z:number)=>number,x:number,z:number,w:number,d:number,water?:(x:number,z:number)=>number):SiteSurvey{
 const R=SURVEY_RULES,nx=Math.max(R.minGrid,Math.min(R.maxGrid,Math.ceil(w/R.sampleStepMetres))),nz=Math.max(R.minGrid,Math.min(R.maxGrid,Math.ceil(d/R.sampleStepMetres))),sx=w/nx,sz=d/nz;
 const h:number[][]=[];let lo=Infinity,hi=-Infinity;
 for(let iz=0;iz<=nz;iz++){const row:number[]=[];for(let ix=0;ix<=nx;ix++){const px=x-w/2+sx*ix,pz=z-d/2+sz*iz;let v=height(px,pz);if(water)v=Math.max(v,water(px,pz));row.push(v);lo=Math.min(lo,v);hi=Math.max(hi,v);}h.push(row);}
 let step=0,sum=0,gxs=0,gzs=0;
 for(let iz=0;iz<=nz;iz++)for(let ix=0;ix<=nx;ix++){if(ix<nx)step=Math.max(step,Math.abs(h[iz][ix+1]-h[iz][ix])/sx);if(iz<nz)step=Math.max(step,Math.abs(h[iz+1][ix]-h[iz][ix])/sz);}
 for(let iz=0;iz<nz;iz++)for(let ix=0;ix<nx;ix++){const gx=((h[iz][ix+1]+h[iz+1][ix+1])-(h[iz][ix]+h[iz+1][ix]))/(2*sx),gz=((h[iz+1][ix]+h[iz+1][ix+1])-(h[iz][ix]+h[iz][ix+1]))/(2*sz);sum+=deg(Math.hypot(gx,gz));gxs+=gx;gzs+=gz;}
 const cells=nx*nz,gl=Math.hypot(gxs,gzs);
 return{meanSlopeDeg:sum/cells,maxStepDeg:deg(step),fall:hi-lo,min:lo,max:hi,samples:(nx+1)*(nz+1),area:w*d,extent:Math.max(w,d),downhill:gl>1e-9?{x:-gxs/gl,z:-gzs/gl}:{x:0,z:1}};
}

export type GroundKind='rock'|'soft-rock'|'unstable'|'plain';
/** Geology/soil reading used for cost and stability only (all fields optional; no geology means 'plain'). */
export function groundKind(g:SiteGround):GroundKind{
 if(!g)return'plain';const hard=g.hardness??0,soil=g.soilDepthMeters??1,tag=g.landformTag??'';
 if(g.rockName==='shale'||g.rockName==='sediment')return'unstable';
 const exposed=soil<=.8||/^(cliff|escarpment|crag|exposed|basalt)/.test(tag);
 if(hard>=.8&&exposed)return'rock';
 if(hard>=.25&&exposed)return'soft-rock';
 return'plain';
}
/** Rock our people can cut with antler, stone and fire: sandstone, limestone, tuff. Granite and basalt are too hard to dig out. */
export const isDiggableRock=(g:SiteGround)=>groundKind(g)==='soft-rock';
/** Hard bedrock outcrop: cheaper drystone (quarried on the spot), a footing for a tower. */
export const isHardRock=(g:SiteGround)=>groundKind(g)==='rock';
/** Any exposed bedrock a tower can be footed on. */
export const isOutcrop=(g:SiteGround)=>{const k=groundKind(g);return k==='rock'||k==='soft-rock';};

export const COST_RULES={stoneUnitsPerM3:4,woodUnitsPerMetreOfPost:.6,earthSecondsPerM3:.5,wallSecondsPerM3:1.5,steepSlowdown:1.25} as const;
type Bill={wood:number;stone:number;work:number};
const bill=(wood:number,stone:number,work:number):Bill=>({wood:Math.max(0,Math.ceil(wood-1e-9)),stone:Math.max(0,Math.ceil(stone-1e-9)),work:Math.round(work*10)/10});
/** Cost of one foundation kind for a footprint w x d with fall F (metres). Geology scales stone and labour. */
export function foundationBill(kind:FoundationKind,w:number,d:number,fall:number,ground:GroundKind='plain',hardness=0):Bill{
 const R=COST_RULES,A=w*d,L=(w+d)/2,rockStone=ground==='rock'?.6:1,earth=ground==='rock'?1.25:1,slip=ground==='unstable'?1.25:1;
 if(kind==='none')return bill(0,0,0);
 if(kind==='pad'){const V=A*fall/4,kerbH=fall/2+.15,Vk=L*kerbH*.3;return bill(L/2.5,Vk*R.stoneUnitsPerM3*rockStone*slip,V*R.earthSecondsPerM3*earth*slip+Vk*R.wallSecondsPerM3);}
 if(kind==='terrace'){const V=A*fall/3,Lw=L*1.15,H=fall*.6+.35,T=.45+.12*H,Vw=Lw*H*T;return bill(Lw/3,Vw*R.stoneUnitsPerM3*rockStone*slip,V*R.earthSecondsPerM3*earth*slip+Vw*R.wallSecondsPerM3*slip);}
 if(kind==='stilts'){const n=(Math.ceil(w/2.7)+1)*(Math.ceil(d/2.7)+1),len=fall/2+.9,brace=1+.35*fall;return bill(n*len*R.woodUnitsPerMetreOfPost*1.3*brace*slip,n*.25,n*(1.5+len*.5)*brace*slip*.5);}
 if(kind==='dugout'){const V=A*Math.min(fall+.8,2.4)/2;return bill(6+w/2,w*1.2,V*(.3+1*hardness));}
 if(kind==='outcrop')return bill(2,A*.1*rockStone,A*.5*(1+hardness));
 const n=Math.max(1,Math.ceil(fall/.7)),Vs=n*L*.5*.4,walled=fall>1.8;
 return bill(0,walled?Vs*R.stoneUnitsPerM3*rockStone*slip:0,A*fall/4*R.earthSecondsPerM3*.8*earth+(walled?Vs*R.wallSecondsPerM3:0));
}

export type SiteAssessment={
 model:'graded';type:string;slopeClass:SlopeClass;tier:SlopeTier;foundation:FoundationKind;ok:boolean;issue:string|null;
 label:string;detail:string;colour:string;meanSlopeDeg:number;maxStepDeg:number;fall:number;area:number;
 extraWood:number;extraStone:number;extraWork:number;workPct:number;ground:GroundKind;downhill:{x:number;z:number};
 /** terrain-model v2 only (siteAssessmentV2.ts) */terrace?:TerraceRecord;tags?:string[];shelfHint?:string;
 /** forces layer only (applyBearing): ground bearing, the footing it calls for, and its share of the extra goods and labour */bearing?:BearingQuote;
 /** aisledVersion worlds: the span is wider than the roof the builders can raise, so the hall stands on rows of interior posts (forces/buildings.ts aisleQuote) */aisle?:{rows:number;posts:number;wood:number;work:number;span:number;bay:number;cap:number;method:string;floorLoss:number};
};
/** `adjust` reshapes the survey before tiering (a natural shelf is credited, terrain-model v2); `billScale` multiplies the foundation bill (a shelf is half built, a hollow costs more drainage). */
/** `flood`: the site is on a marsh or a low bank beside water, where people historically built on piles (pile dwellings, lake houses). */
export type AssessOptions={flood?:boolean;ground?:SiteGround;water?:(x:number,z:number)=>number;baseWork?:number;adjust?:(s:SiteSurvey)=>SiteSurvey;billScale?:{wood:number;stone:number;work:number}};
const r1=(n:number)=>Math.round(n*10)/10;
/** Tier of a survey for a class: slope and fall, the worse wins; a ledge steeper than 50 degrees is severe. Loose ground lowers the ceilings 15%. */
export function tierFor(cls:Exclude<SlopeClass,'exempt'>,s:SiteSurvey,kind:GroundKind='plain'):SlopeTier{
 const p=CLASS_PROFILES[cls],soften=kind==='unstable'?.85:1,slope=Math.round(s.meanSlopeDeg*100)/100,k=p.fallK*Math.max(1,s.extent/5.4);
 const bySlope=slope<p.level*soften?0:slope<p.moderate*soften?1:slope<p.steep*soften?2:3;
 const byFall=s.fall<FALL_LIMITS[0]*k?0:s.fall<FALL_LIMITS[1]*k?1:s.fall<FALL_LIMITS[2]*k?2:3;
 return SLOPE_TIERS[Math.max(bySlope,byFall,s.maxStepDeg>SEVERE_FROM_STEP_DEGREES?3:0)];
}
const TIER_WORD:Record<SlopeTier,string>={level:'Level site',moderate:'Needs levelling',steep:'Terrace and wall',severe:'Too steep'};
const KIND_WORD:Record<FoundationKind,string>={none:'Level site',pad:'Needs levelling',terrace:'Terrace and wall',stilts:'Low posts',dugout:'Cut into the slope',outcrop:'Footing on the outcrop',strips:'Terraced strips'};
/** Is the footprint on a marsh or a low bank beside water (pile-dwelling country)? `wetland` is the ecological province; otherwise any ground within 3 m of the footprint that lies less than 0.6 m above the water. */
export function floodSite(height:(x:number,z:number)=>number,water:(x:number,z:number)=>number,x:number,z:number,w:number,d:number,wetland=false){
 if(wetland)return true;const r=Math.max(w,d)/2+3;
 for(let i=0;i<8;i++){const a=i/8*Math.PI*2,px=x+Math.cos(a)*r,pz=z+Math.sin(a)*r;if(height(px,pz)-water(px,pz)<.6)return true;}
 return false;
}
const FOUNDATION_TEXT:Record<FoundationKind,string>={none:'bare ground',pad:'levelled pad with a kerb',terrace:'stepped terrace and drystone retaining wall',stilts:'low posts, knee high',dugout:'dugout cut into the slope',outcrop:'footing keyed into the rock',strips:'terraced field strips'};
export const foundationText=(k:FoundationKind)=>FOUNDATION_TEXT[k];
/** Classes that historically stand on piles where the ground floods: dwellings and light shelters, never fire or kiln work, never civic stone. */
export const pileDwellingClass=(cls:string,type:string)=>(cls==='dwelling'||cls==='light'||cls==='shelter')&&!FIRE.has(type);
function candidates(cls:Exclude<SlopeClass,'exempt'>,tier:SlopeTier,type:string,s:SiteSurvey,g:SiteGround,flood=false):FoundationKind[]{
 const p=CLASS_PROFILES[cls];
 // pile dwellings stand on posts on a marsh or low bank whatever the tilt; everywhere else a level site is bare ground
 if(flood&&pileDwellingClass(cls,type)&&tier!=='severe')return['stilts'];
 if(tier==='level')return['none'];
 if(cls==='field')return tier==='severe'?[]:['strips'];
 if(cls==='dock')return['stilts'];
 if(tier==='moderate')return['pad'];
 if(tier==='steep'){
  if(cls==='light')return['terrace'];
  const out:FoundationKind[]=['terrace'];
  // dry hillsides are always cut and walled: nobody lives or stores food on tall poles
  if(cls==='dwelling'&&isDiggableRock(g)&&s.meanSlopeDeg>=10)out.push('dugout');
  if(cls==='tower'&&isOutcrop(g))out.push('outcrop');
  return out;
 }
 // severe: only the three exceptions
 if(p.severe==='light')return s.meanSlopeDeg<=35&&s.maxStepDeg<=60?['terrace']:[];
 if(p.severe==='dugout')return isDiggableRock(g)&&s.meanSlopeDeg<=50?['dugout']:[];
 if(p.severe==='outcrop')return isOutcrop(g)&&s.meanSlopeDeg<=55?['outcrop']:[];
 return[];
}
const score=(b:Bill)=>b.wood+b.stone+b.work/4;
/** Assess a site: tier, foundation, goods and labour. Class 'exempt' types (walls, bridges, camps...) are returned level and free. */
export function assessSite(height:(x:number,z:number)=>number,type:BldType|string,x:number,z:number,w:number,d:number,opts:AssessOptions={}):SiteAssessment{
 const cls=slopeClassOf(type),s0=surveySite(height,x,z,w,d,cls==='dock'?opts.water:undefined),s=opts.adjust?opts.adjust(s0):s0,gk=groundKind(opts.ground),hardness=opts.ground?.hardness??0;
 const base:SiteAssessment={model:'graded',type,slopeClass:cls,tier:'level',foundation:'none',ok:true,issue:null,label:TIER_WORD.level,detail:'',colour:SLOPE_COLOURS.level,meanSlopeDeg:r1(s.meanSlopeDeg),maxStepDeg:r1(s.maxStepDeg),fall:Math.round(s.fall*100)/100,area:w*d,extraWood:0,extraStone:0,extraWork:0,workPct:0,ground:gk,downhill:s.downhill};
 if(cls==='exempt')return base;
 const p=CLASS_PROFILES[cls],tier=tierFor(cls,s,gk);
 base.tier=tier;base.colour=SLOPE_COLOURS[tier];
 const label=`${base.meanSlopeDeg.toFixed(0)}° mean slope, ${base.fall.toFixed(1)} m fall`;
 const refuse=(why:string):SiteAssessment=>({...base,ok:false,issue:`Too steep for ${why}`,label:TIER_WORD.severe,tier:'severe',colour:SLOPE_COLOURS.severe,detail:why});
 if(tier==='level'&&!(opts.flood&&pileDwellingClass(cls,type))){base.detail=`${label} · no extra work`;return base;}
 if((tier==='steep'||tier==='severe')&&base.area>p.steepMaxArea&&cls!=='field')return refuse(`a building this large (${label}) — choose a smaller footprint or gentler ground`);
 const options=candidates(cls,tier,type,s,opts.ground,!!opts.flood);
 if(!options.length)return refuse(`this building (${label}) — pick a gentler slope${cls==='dwelling'&&tier==='severe'?' or soft rock to dig into':''}`);
 const bs=opts.billScale,scaled=(b:Bill):Bill=>bs?bill(b.wood*bs.wood,b.stone*bs.stone,b.work*bs.work):b;
 let best=options[0],bestBill=scaled(foundationBill(best,w,d,s.fall,gk,hardness));
 for(const k of options.slice(1)){const b=scaled(foundationBill(k,w,d,s.fall,gk,hardness));if(score(b)<score(bestBill)){best=k;bestBill=b;}}
 const slow=tier==='steep'||tier==='severe'?COST_RULES.steepSlowdown:1,work=r1(bestBill.work*slow);
 base.foundation=best;base.extraWood=bestBill.wood;base.extraStone=bestBill.stone;base.extraWork=work;base.workPct=Math.round(work/Math.max(1,opts.baseWork??16)*100);
 const extras=[bestBill.wood?`+${bestBill.wood} wood`:'',bestBill.stone?`+${bestBill.stone} stone`:'',`+${base.workPct}% labour time`].filter(Boolean).join(' · ');
 base.label=best==='stilts'&&tier!=='steep'&&tier!=='severe'?'Pile dwelling on wet ground':tier==='moderate'?(cls==='field'?KIND_WORD.strips:TIER_WORD.moderate):KIND_WORD[best];
 base.detail=`${label} · ${FOUNDATION_TEXT[best]} · ${extras}${gk==='rock'?' · quarried on site':gk==='unstable'?' · loose ground, deeper footings':''}`;
 return base;
}
/** Compact record stored on a building (optional save field). Level sites store nothing. */
export function siteRecord(a:SiteAssessment):SiteRecord|undefined{
 const footed=a.bearing&&a.bearing.need!=='none'&&a.bearing.need!=='refuse'?a.bearing:undefined;
 if(!a.ok||(a.tier==='level'&&!a.terrace&&a.foundation==='none'&&!footed))return undefined;
 const r:SiteRecord={v:1,tier:a.tier==='level'&&!footed?'moderate':a.tier,foundation:a.foundation,slope:a.meanSlopeDeg,fall:a.fall,extraWork:a.extraWork,wood:a.extraWood,stone:a.extraStone};
 if(a.terrace)r.terrace=a.terrace;if(a.tags?.length)r.tags=a.tags;
 if(footed)r.bearing={c:footed.c,need:footed.need as BearingNeed,laid:footed.laid};
 return r;
}
export function validSiteRecord(r:unknown):r is SiteRecord{
 const o=r as SiteRecord|null;if(!o||typeof o!=='object'||o.v!==1)return false;
 const n=(v:unknown,max:number)=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=max;
 const footed=o.bearing!==undefined;
 if(footed&&!validBearingRecord(o.bearing))return false;
 return SLOPE_TIERS.includes(o.tier)&&(o.tier!=='level'||footed)&&SLOPE_FOUNDATIONS.includes(o.foundation)&&(o.foundation!=='none'||footed)&&n(o.slope,90)&&n(o.fall,200)&&n(o.extraWork,1e6)&&n(o.wood,1e5)&&n(o.stone,1e5)&&(o.terrace===undefined||validTerraceRecord(o.terrace))&&(o.tags===undefined||validSiteTags(o.tags));
}

/* ---------------------------------------------------------------------------------------------------------------------------
 * F2 (claude/DESIGN-forces-layer.md section 3.2): foundations on soft ground. Forces-layer games only; callers outside the layer never
 * call applyBearing, so the graded model above is unchanged for every other game. Pure: the ground class and the deep-foundation gate are
 * passed in (forces/foundations.ts reads them from the game).
 * ------------------------------------------------------------------------------------------------------------------------- */
export type WeightClass='light'|'medium'|'heavy';
/** What the ground demands: nothing, a stone strip footing, driven piles (or a raft), or refusal (wet ground under heavy stone). */
export type BearingFooting='none'|'footing'|'piles'|'refuse';
export type BearingNeed='footing'|'piles';
/** Stored on Building.site only when a footing was called for. `laid:false` = skipped by choice: the building settles (Strained, faster wear)
 *  until a retrofit lays it. `retro` = a paid retrofit repair is under way. */
export type BearingRecord={c:Bearing;need:BearingNeed;laid:boolean;retro?:true};
export type BearingQuote={c:Bearing;weight:WeightClass;need:BearingFooting;laid:boolean;/** satisfied by the slope foundation already chosen (post platform on wet ground) */byFoundation:boolean;wood:number;stone:number;work:number;cause:string|null};
export const BEARINGS:readonly Bearing[]=Object.freeze(['rock','firm','soft','wet']);
/** Design values (tune here). Table rows are bearing, columns weight class. */
export const BEARING_RULES=Object.freeze({
 table:Object.freeze({
  rock:Object.freeze({light:'none',medium:'none',heavy:'none'}),
  firm:Object.freeze({light:'none',medium:'none',heavy:'footing'}),
  soft:Object.freeze({light:'none',medium:'footing',heavy:'piles'}),
  wet:Object.freeze({light:'piles',medium:'piles',heavy:'refuse'}),
 }) as Readonly<Record<Bearing,Readonly<Record<WeightClass,BearingFooting>>>>,
 /** heavy work keyed into bedrock: the slope foundation's stone and labour cost this fraction */rockDiscount:.85,
 /** stone strip footing, per metre of half-perimeter (w+d) */footingStonePerMetre:.8,footingWorkPerMetre:1.5,
 /** driven piles on this grid spacing (metres), each this much timber and labour */pileSpacing:2,pileWood:1.2,pileWork:3,
 /** condition wear multiplier while a skipped footing lets the building settle (section 3.4: Strained = wear x2) */settleWear:2,
 /** a retrofit footing costs this multiple of laying it at placement, in goods and labour */retrofitPremium:1.6,
});
const WEIGHT_OF:Partial<Record<SlopeClass,WeightClass>>={light:'light',shelter:'light',workshop:'medium',storage:'medium',civic:'heavy',wonder:'heavy',tower:'heavy'};
/** Weight class for the bearing table. Huts are light, houses medium; fields, docks and exempt structures have no bearing rule (null). */
export function weightClassOf(type:BldType|string):WeightClass|null{
 if(type==='townhall')return 'medium'; // Timber hall, with the civic hillside limits.
 const cls=slopeClassOf(type);if(cls==='dwelling')return type==='hut'?'light':'medium';return WEIGHT_OF[cls]??null;
}
/** Required footing for a ground class and weight; `deep` = a deep-foundation method works, which turns wet-ground refusal into piles. */
export function requiredFooting(b:Bearing,w:WeightClass,deep=false):BearingFooting{const need=BEARING_RULES.table[b][w];return need==='refuse'&&deep?'piles':need;}
/** Goods and labour to lay a bearing footing under a w x d footprint (whole goods, labour in seconds). */
export function bearingBill(need:BearingFooting,w:number,d:number):Bill{
 const R=BEARING_RULES;
 if(need==='footing')return bill(0,(w+d)*R.footingStonePerMetre,(w+d)*R.footingWorkPerMetre);
 if(need==='piles'){const n=(Math.ceil(w/R.pileSpacing)+1)*(Math.ceil(d/R.pileSpacing)+1);return bill(n*R.pileWood,0,n*R.pileWork);}
 return bill(0,0,0);
}
/** Retrofit quote for a skipped footing: the placement bill times the premium. */
export function retrofitBill(need:BearingNeed,w:number,d:number):Bill{const b=bearingBill(need,w,d),p=BEARING_RULES.retrofitPremium;return bill(b.wood*p,b.stone*p,b.work*p);}
const BEARING_WORD:Record<Bearing,string>={rock:'Bedrock',firm:'Firm ground',soft:'Soft ground',wet:'Wet ground'};
const NEED_TEXT:Record<BearingNeed,string>={footing:'a stone footing',piles:'driven piles'};
/** The one cause line for a settling building ("Soft ground: no stone footing, settling"). */
export const settleCause=(r:Pick<BearingRecord,'c'|'need'>)=>`${BEARING_WORD[r.c]}: no ${r.need==='footing'?'stone footing':'piles'}, settling`;
export type BearingOptions={bearing:Bearing;/** a deep-foundation method works (wet ground under heavy stone becomes piles) */deep?:boolean;/** build without the footing on purpose (FD6): Strained, settles */skip?:boolean;/** labour seconds of the building itself, for the labour percentage (assessSite's baseWork) */baseWork?:number};
/** Layer the bearing rule over a slope assessment. Returns a new assessment; the input is not changed. Exempt, field and dock types and
 *  refused sites pass through. The footing's goods and labour are added to the assessment's extras (so they are charged like the slope bill). */
export function applyBearing(a:SiteAssessment,w:number,d:number,o:BearingOptions):SiteAssessment{
 const weight=weightClassOf(a.type);if(!weight||!a.ok)return a;
 const c=o.bearing,need=requiredFooting(c,weight,!!o.deep),out:SiteAssessment={...a};
 const q:BearingQuote={c,weight,need,laid:true,byFoundation:false,wood:0,stone:0,work:0,cause:null};out.bearing=q;
 if(need==='refuse'){
  const why=`${BEARING_WORD[c]}: a heavy ${weight==='heavy'?'stone ':''}building sinks here without deep foundations — learn pile bents (trestle bridges) or choose firmer ground`;
  return{...out,ok:false,issue:why,label:'Ground too wet',tier:'severe',colour:SLOPE_COLOURS.severe,detail:why};
 }
 if(need==='none'){
  if(c==='rock'&&weight==='heavy'&&(a.extraStone||a.extraWork)){
   const R=BEARING_RULES.rockDiscount,stone=Math.max(0,Math.floor(a.extraStone*R+1e-9)),work=r1(a.extraWork*R);
   q.stone=stone-a.extraStone;q.work=r1(work-a.extraWork);out.extraStone=stone;out.extraWork=work;
   out.workPct=a.extraWork>0?Math.round(a.workPct*work/a.extraWork):a.workPct;
   out.detail=`${a.detail} · bedrock: footing keyed into rock, cheaper`;
  }
  return out;
 }
 if(need==='piles'&&a.foundation==='stilts'){q.byFoundation=true;out.detail=`${a.detail} · ${BEARING_WORD[c].toLowerCase()}: the posts stand on driven piles`;return out;}
 const b=bearingBill(need,w,d),baseWork=o.baseWork??(a.extraWork>0&&a.workPct>0?a.extraWork/a.workPct*100:0);
 q.wood=b.wood;q.stone=b.stone;q.work=b.work;
 if(o.skip){
  q.laid=false;q.cause=settleCause({c,need});
  out.label=`Strained · ${a.label}`;out.colour=SLOPE_COLOURS.moderate;
  out.detail=`${a.detail} · ${q.cause}: wears faster · to improve: retrofit ${NEED_TEXT[need]} later (+${Math.round((BEARING_RULES.retrofitPremium-1)*100)}% cost) or lay it now`;
  return out;
 }
 out.extraWood=a.extraWood+b.wood;out.extraStone=a.extraStone+b.stone;out.extraWork=r1(a.extraWork+b.work);
 if(baseWork>0)out.workPct=Math.round(out.extraWork/Math.max(1,baseWork)*100);
 const goods=[b.wood?`+${b.wood} wood`:'',b.stone?`+${b.stone} stone`:'',`+${b.work}s labour`].filter(Boolean).join(' · ');
 out.detail=`${a.detail?`${a.detail.replace(' · no extra work','')} · `:''}${BEARING_WORD[c].toLowerCase()}: ${NEED_TEXT[need]} (${goods})`;
 if(a.tier==='level'&&a.foundation==='none')out.label=need==='footing'?'Stone footing':'Driven piles';
 return out;
}
export function validBearingRecord(r:unknown):r is BearingRecord{
 const o=r as BearingRecord|null;if(!o||typeof o!=='object'||Array.isArray(o))return false;
 if(Object.keys(o).some(k=>!['c','need','laid','retro'].includes(k)))return false;
 return BEARINGS.includes(o.c)&&(o.need==='footing'||o.need==='piles')&&typeof o.laid==='boolean'&&(o.retro===undefined||o.retro===true&&!o.laid);
}
/** A building that settles: a footing was required and skipped. Stays Strained until retrofitted (the stress cue reads this). */
export const settling=(r:SiteRecord|undefined|null)=>!!r?.bearing&&!r.bearing.laid;
