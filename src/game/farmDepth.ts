/**
 * FARM1 farming depth (claude/MASTER-BACKLOG-RECONCILED.md ECO-19: crop rotation, fallow, manure, pests, crop diversity; ECO-18 labour).
 *
 * Optional saved state `state.farmDepth`, created by the new-game option farmDepthVersion 1. Absent = off: every hook below
 * returns at once (yield factor 1, storage factor 1, no counters), so default games and old saves are bit-identical.
 * Player fields only (team 0); rival fields keep their existing rules.
 *
 * What it adds, all by seams in extensions.ts (settlement.ts and pantry.ts only call the seams):
 * - Rotation and pests: a field sown with the same crop again builds pests (-yield); another crop, or a rest year, clears them.
 *   Once the rotation practice is known, a pulse crop or a rest year also feeds the next crop (+yield) and pests build slower.
 * - Fallow: the existing fallowYear rest still restores soil; the fallowing practice adds a little more and clears pests.
 * - Manure and compost: the village's penned animals drop manure, harvests leave compost; once manuring is known the heaps
 *   are spread each spring on the poorest fields first (one unit per plot), lifting that year's yield and soil.
 * - Tilling and ploughing, tied to farmTools.ts: sowing by hand scratches the soil, a hoe or ard tills it, an ard behind a
 *   trained draft animal ploughs it, and ploughing deep needs the ploughing practice. Quality is the share of sowing work done each way.
 * - Weather risk: growing-season drought, waterlogging (forces layer wet level when state.forces exists, else the weather row)
 *   and spring frost cost yield; irrigation halves drought loss; golden weather adds a little.
 * - Seed: per crop, saved seed improves harvest by harvest once seed saving is known; a failed crop spoils the seed corn.
 * - Granary: stored grain, pulses and tubers lose more in damp weather and to vermin; granary care (dry floors, raised bins) cuts it.
 * Orchards and vineyards already exist (vineyards.ts); this package adds nothing there.
 *
 * Unlocks are learned by practice: in a methods game the rows in methods/defs-farming.ts (evidence counters 'farm:<key>') must
 * be working; without state.methods the same practice counters alone must reach the same amounts (FARM_UNLOCKS). Nothing opens by age.
 * Deterministic: no Math.random, no wall clock. Hard caps on every list.
 */
import type {Game} from './sim';
import type {Building,CropKind,GameState,Unit} from './types';
import {registerTickHook,registerFarmYieldModifier,registerCropYearHook,registerFarmWorkHook,registerStorageLossModifier,registerCounterReader,registerStateSanitizer} from './extensions';
import {calendar,cropGrowSeconds} from './settlement';
import {plotArea} from './plots';
import {yearSecondsOf} from './calendarPacing';
import {weatherFactors,isSaturated} from './forces/weather';
import {methodWorking} from './methods/state';
import {draftTractionReady,farmToolRate} from './farmTools';
import {irrigationYield} from './irrigation';

export const FARM_DEPTH_RULES=Object.freeze({
 version:1,maxFields:512,maxHeap:240,checkSeconds:10,maxLog:6,
 /** manure units per animal per game year; compost units per plot per ripened harvest */manurePerAnimalYear:.5,compostPerHarvest:.2,
 /** same crop again adds this much pest (halved once rotation is known); a different crop or a rest year removes pestRelief */pestStep:.25,pestStepKnown:.12,pestRelief:.6,pestYield:.2,
 /** extra yield after a pulse crop or a rest year, once rotation is known */nitrogen:.08,
 /** extra soil from a rest year once fallowing is known */fallowSoil:.04,
 /** yield gained at full manure dose; soil gained per full dose */manureYield:.15,manureSoil:.05,
 /** sowing quality by tool: bare hands, hoe or any tool, ard with trained draft animal, ard ploughing deep (ploughing known) */tillBare:.3,tillTool:.6,tillArd:.75,tillPlough:1,tillSpan:.2,
 /** weather: yield lost at a full growing season of drought, waterlogging, and per full spring of frost; gained under golden weather */dryLoss:.6,dryCap:.3,wetLoss:.4,wetCap:.2,frostLoss:1.5,frostCap:.25,goldLoss:.1,goldCap:.06,
 /** seed quality range and per-harvest steps */seedMin:.92,seedMax:1.12,seedStep:.02,seedBlight:.03,seedFailure:.03,
 /** storage: vermin and damp add to the spoilage rate; granary care keeps this share of it */vermin:.2,damp:.6,careKeeps:.25,
 yieldMin:.4,yieldMax:1.5,
});
export type FarmDepthKind=CropKind|'fallow';
export type FieldRecord={
 /** last years' crops, newest last, at most 3 */hist:FarmDepthKind[];
 /** 0..1 pest build-up from repeating a crop */pest:number;
 /** 0..1 pulse or rest-year feed for this year's crop (counts only once rotation is known) */nitro:number;
 /** 0..1 manure dose spread this year */manure:number;
 /** year the heaps were last spread on this field */spreadYear:number;
 /** sowing work seconds and quality-weighted seconds this year */tillW:number;tillS:number;
 /** growing-season stress seconds this year */dry:number;wet:number;frost:number;gold:number;
};
export type FarmDepthCounters={harvests:number;failed:number;fallow:number;/** distinct crops harvested */kinds:CropKind[];/** sowing seconds behind a trained draft animal with an ard */ploughed:number;spread:number;badYears:number};
export type FarmDepthState={version:1;fields:Record<string,FieldRecord>;manure:number;compost:number;seed:Partial<Record<CropKind,number>>;counters:FarmDepthCounters;nextCheckAt:number;lastAt:number;log:string[]};
export const emptyFarmDepthState=():FarmDepthState=>({version:1,fields:{},manure:0,compost:0,seed:{},counters:{harvests:0,failed:0,fallow:0,kinds:[],ploughed:0,spread:0,badYears:0},nextCheckAt:0,lastAt:0,log:[]});
export const farmDepthEnabled=(s:Pick<GameState,'farmDepth'>)=>s.farmDepth!==undefined;
export function ensureFarmDepthState(s:GameState){s.farmDepth??=emptyFarmDepthState();return s.farmDepth;}

/** Practices. id = the method row (methods/defs-farming.ts); counters = what a game without state.methods must reach instead. */
export const FARM_UNLOCKS={
 'field.rotation':{name:'Rotating crops',counters:{harvests:4,kinds:2}},
 'field.fallowing':{name:'Resting fields',counters:{fallow:2}},
 'field.manuring':{name:'Spreading manure and compost',counters:{harvests:3,pen:1}},
 'field.ploughing':{name:'Ploughing deep',counters:{ploughed:120}},
 'field.seedSaving':{name:'Saving the best seed',counters:{harvests:5}},
 'food.granaryCare':{name:'Dry granary care',counters:{harvests:6,store:1}},
} as const;
export type FarmPractice=keyof typeof FARM_UNLOCKS;

const finite=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v);
const c01=(v:number)=>Number.isFinite(v)?Math.max(0,Math.min(1,v)):0;
const isField=(g:Game,b:Building)=>b.team===0&&b.type==='farm'&&b.hp>0&&g.finished(b);
const kindOf=(b:Building,k?:string):CropKind=>(k||b.cropType||'grain') as CropKind;

/** Value of one practice counter ('farm:<key>'); 'pen' and 'store' read finished buildings. Unknown keys read 0. */
export function farmCounter(g:Game,team:number,key:string):number{
 const d=g.state.farmDepth;if(!d||team!==0)return 0;const c=d.counters;
 switch(key){
  case'harvests':return c.harvests;case'failed':return c.failed;case'fallow':return c.fallow;case'kinds':return c.kinds.length;case'ploughed':return Math.floor(c.ploughed);
  case'spread':return c.spread;case'badYears':return c.badYears;
  case'pen':return g.state.buildings.filter(b=>b.team===0&&b.type==='pen'&&b.hp>0&&g.finished(b)).length;
  case'store':return g.state.buildings.filter(b=>b.team===0&&b.type==='warehouse'&&b.hp>0&&g.finished(b)).length;
  default:return 0;
 }
}
/** True when the practice is known: the method works (methods game) or the practice counters are met (no state.methods). Never by age. */
export function practiceKnown(g:Game,team:number,id:FarmPractice):boolean{
 if(!g.state.farmDepth||team!==0)return false;
 if(g.state.methods)return methodWorking(g,team,id);
 const need=FARM_UNLOCKS[id].counters as Record<string,number>;
 return Object.keys(need).every(k=>farmCounter(g,team,k)>=need[k]);
}

const blankField=():FieldRecord=>({hist:[],pest:0,nitro:0,manure:0,spreadYear:-1,tillW:0,tillS:0,dry:0,wet:0,frost:0,gold:0});
function fieldRec(d:FarmDepthState,id:number):FieldRecord|undefined{
 const k=String(id);return d.fields[k]??(Object.keys(d.fields).length<FARM_DEPTH_RULES.maxFields?(d.fields[k]=blankField()):undefined);
}
function note(d:FarmDepthState,text:string){d.log.push(text);while(d.log.length>FARM_DEPTH_RULES.maxLog)d.log.shift();}

/** Tool quality of one sowing step, from the real farmTools rows. */
export function sowingQuality(g:Game,u:Unit,ploughing:boolean):number{
 const R=FARM_DEPTH_RULES;if(!u.farmTool||(u.farmToolCondition??1)<=0)return R.tillBare;
 if(u.farmTool==='woodenArd'&&draftTractionReady(u)&&farmToolRate(u,0)>1)return ploughing?R.tillPlough:R.tillArd;
 return R.tillTool;
}

/** Yield factor parts for one field, pure. Shown by the field view and multiplied into farmHarvestEstimate. */
export function fieldFactors(g:Game,b:Building,kind:string){
 const d=g.state.farmDepth,R=FARM_DEPTH_RULES,one={rotation:1,manure:1,tillage:1,weather:1,seed:1,total:1};
 if(!d||!isField(g,b))return one;
 const r=d.fields[String(b.id)];
 const known=practiceKnown(g,0,'field.rotation'),rotation=1-R.pestYield*(r?.pest??0)+(known?R.nitrogen*(r?.nitro??0):0);
 const manure=1+R.manureYield*(r?.manure??0);
 const q=r&&r.tillW>0?r.tillS/r.tillW:R.tillTool,tillage=1+R.tillSpan*(q-R.tillTool);
 const grow=Math.max(1,cropGrowSeconds(g)),irrigated=irrigationYield(g,b)>1;
 const weather=1-Math.min(R.dryCap,(r?.dry??0)/grow*R.dryLoss*(irrigated?.5:1))-Math.min(R.wetCap,(r?.wet??0)/grow*R.wetLoss)-Math.min(R.frostCap,(r?.frost??0)/grow*R.frostLoss)+Math.min(R.goldCap,(r?.gold??0)/grow*R.goldLoss);
 const seed=d.seed[kindOf(b,kind)]??1;
 const total=Math.max(R.yieldMin,Math.min(R.yieldMax,rotation*manure*tillage*weather*seed));
 return{rotation,manure,tillage,weather,seed,total};
}

/* ---------- hooks ---------- */
function onYieldFactor(g:Game,b:Building,kind:string):number{
 if(!g.state.farmDepth||b.team!==0)return 1;return fieldFactors(g,b,kind).total;
}
function onCropYear(g:Game,b:Building,prev:{year:number;planted:number;kind?:string;remaining:number;ripened:boolean}){
 const d=g.state.farmDepth;if(!d||!isField(g,b))return;
 const r=fieldRec(d,b.id);if(!r)return;const R=FARM_DEPTH_RULES,c=d.counters;
 const sown=prev.planted>0&&b.fallowYear!==prev.year,kind=kindOf(b,prev.kind),before=r.hist[r.hist.length-1];
 const f=fieldFactors(g,b,kind); // the finished year's factors, before they reset
 const known=practiceKnown(g,0,'field.rotation');
 if(sown){
  r.pest=c01(before===kind?r.pest+(known?R.pestStepKnown:R.pestStep):r.pest-R.pestRelief);
  r.nitro=0;
  if(prev.ripened){
   c.harvests++;if(!c.kinds.includes(kind)&&c.kinds.length<3)c.kinds.push(kind);
   d.compost=Math.min(R.maxHeap,d.compost+R.compostPerHarvest*plotArea(b));
   const q=d.seed[kind]??1,saving=practiceKnown(g,0,'field.seedSaving');
   d.seed[kind]=Math.max(R.seedMin,Math.min(R.seedMax,q+(f.weather<.85?-R.seedBlight:saving?R.seedStep:0)));
   if(f.weather<.85){c.badYears++;note(d,`A hard season cut the ${kind} harvest on field ${b.id}`);}
  }else{c.failed++;d.seed[kind]=Math.max(R.seedMin,(d.seed[kind]??1)-R.seedFailure);note(d,`The ${kind} on field ${b.id} failed; seed corn was lost`);}
  if(kind==='pulses')r.nitro=1;
 }else{
  c.fallow++;r.pest=0;r.nitro=1;
  if(practiceKnown(g,0,'field.fallowing'))b.fertility=Math.max(.5,Math.min(1,(b.fertility??1)+R.fallowSoil));
 }
 r.hist.push(sown?kind:'fallow');while(r.hist.length>3)r.hist.shift();
 r.manure=0;r.tillW=0;r.tillS=0;r.dry=0;r.wet=0;r.frost=0;r.gold=0;
}
function onFarmWork(g:Game,u:Unit,b:Building,phase:number,dt:number,sowing:boolean){
 const d=g.state.farmDepth;if(!d||!sowing||b.team!==0||!(dt>0))return;
 const r=fieldRec(d,b.id);if(!r)return;
 const q=sowingQuality(g,u,practiceKnown(g,0,'field.ploughing'));
 r.tillW+=dt;r.tillS+=dt*q;
 if(u.farmTool==='woodenArd'&&draftTractionReady(u)&&farmToolRate(u,0)>1)d.counters.ploughed+=dt;
}
function onStorageLoss(g:Game,team:number,kind:string):number{
 const d=g.state.farmDepth;if(!d||team!==0||(kind!=='grain'&&kind!=='pulses'&&kind!=='tubers'))return 1;
 const R=FARM_DEPTH_RULES,wet=g.state.forces?(isSaturated(g.state.forces.wet)?g.state.forces.wet:g.state.forces.wet*.5):weatherFactors(g.state.weather).wet*.5;
 const extra=R.vermin+R.damp*c01(wet),care=practiceKnown(g,0,'food.granaryCare');
 return 1+extra*(care?R.careKeeps:1);
}

/** Heaps and stress, every checkSeconds. */
export function tickFarmDepth(g:Game,force=false){
 const d=g.state.farmDepth;if(!d)return;
 if(!force&&g.state.time<d.nextCheckAt)return;
 const R=FARM_DEPTH_RULES,dt=Math.max(0,Math.min(120,g.state.time-d.lastAt));d.lastAt=g.state.time;d.nextCheckAt=g.state.time+R.checkSeconds;
 if(!(dt>0))return;
 const cal=calendar(g),Y=yearSecondsOf(g.state);
 // manure from penned animals
 let animals=0;for(const a of g.state.livestock??[])if(a.team===0&&a.hp>0)animals++;
 d.manure=Math.min(R.maxHeap,d.manure+animals*R.manurePerAnimalYear*dt/Y);
 const fields=g.state.buildings.filter(b=>isField(g,b));
 // spring spreading, poorest soil first
 if(cal.phase===0&&practiceKnown(g,0,'field.manuring')&&d.manure+d.compost>=.5){
  const todo=fields.filter(b=>(d.fields[String(b.id)]?.spreadYear??-1)!==cal.year).sort((a,b)=>(a.fertility??1)-(b.fertility??1)||a.id-b.id);
  for(const b of todo){
   const area=Math.max(.0001,plotArea(b)),have=d.manure+d.compost;if(have<=.0001)break;
   const dose=Math.min(1,have/area),amount=dose*area,r=fieldRec(d,b.id);if(!r)continue;
   const fromManure=Math.min(d.manure,amount);d.manure-=fromManure;d.compost=Math.max(0,d.compost-(amount-fromManure));
   r.manure=c01(dose);r.spreadYear=cal.year;d.counters.spread++;
   b.fertility=Math.max(.5,Math.min(1,(b.fertility??1)+R.manureSoil*dose));
  }
 }
 // growing-season stress
 if(cal.phase===1||cal.phase===2){
  const f=weatherFactors(g.state.weather),wet=g.state.forces?(isSaturated(g.state.forces.wet)?1:0):(f.wet>=.5?.5:0);
  for(const b of fields){
   const c=b.crop;if(!c||c.year!==cal.year||c.planted<=0||c.ripened)continue;
   const r=fieldRec(d,b.id);if(!r)continue;
   r.dry+=dt*f.dry;r.wet+=dt*wet;
   if(g.state.weather==='frost'&&cal.phase===1)r.frost+=dt;
   if(g.state.weather==='golden')r.gold+=dt;
  }
 }
}

/** Read-only summary for the village panel and tests. */
export function farmDepthView(g:Game){
 const d=g.state.farmDepth;if(!d)return null;
 const practices=(Object.keys(FARM_UNLOCKS) as FarmPractice[]).map(id=>({id,name:FARM_UNLOCKS[id].name,known:practiceKnown(g,0,id)}));
 return{manure:Math.round(d.manure*10)/10,compost:Math.round(d.compost*10)/10,seed:{...d.seed},counters:{...d.counters,kinds:[...d.counters.kinds]},practices,log:[...d.log],
  fields:g.state.buildings.filter(b=>isField(g,b)).map(b=>({id:b.id,hist:[...(d.fields[String(b.id)]?.hist??[])],...fieldFactors(g,b,kindOf(b))}))};
}

/** Repairs state.farmDepth in place: non-object dropped, records clamped, unknown fields dropped, lists capped. Never throws, never rejects a save. */
export function sanitizeFarmDepthState(s:GameState){
 const raw=(s as {farmDepth?:unknown}).farmDepth;if(raw===undefined)return;
 if(!raw||typeof raw!=='object'||Array.isArray(raw)){delete s.farmDepth;return;}
 const o=raw as Record<string,unknown>,R=FARM_DEPTH_RULES,out=emptyFarmDepthState(),KINDS=['grain','pulses','tubers'];
 const ids=new Set(s.buildings.filter(b=>b.type==='farm').map(b=>String(b.id)));
 if(o.fields&&typeof o.fields==='object'&&!Array.isArray(o.fields)){
  let n=0;for(const[k,v]of Object.entries(o.fields as Record<string,unknown>)){
   if(n>=R.maxFields||!ids.has(k)||!v||typeof v!=='object')continue;const f=v as Record<string,unknown>;
   out.fields[k]={hist:Array.isArray(f.hist)?(f.hist as unknown[]).filter((h):h is FarmDepthKind=>h==='fallow'||KINDS.includes(h as string)).slice(-3):[],
    pest:c01(f.pest as number),nitro:c01(f.nitro as number),manure:c01(f.manure as number),spreadYear:Number.isSafeInteger(f.spreadYear)?f.spreadYear as number:-1,
    tillW:finite(f.tillW)?Math.max(0,f.tillW):0,tillS:finite(f.tillS)?Math.max(0,Math.min(f.tillW as number||0,f.tillS)):0,
    dry:finite(f.dry)?Math.max(0,f.dry):0,wet:finite(f.wet)?Math.max(0,f.wet):0,frost:finite(f.frost)?Math.max(0,f.frost):0,gold:finite(f.gold)?Math.max(0,f.gold):0};
   n++;
  }
 }
 out.manure=finite(o.manure)?Math.max(0,Math.min(R.maxHeap,o.manure)):0;out.compost=finite(o.compost)?Math.max(0,Math.min(R.maxHeap,o.compost)):0;
 if(o.seed&&typeof o.seed==='object')for(const k of KINDS){const v=(o.seed as Record<string,unknown>)[k];if(finite(v))out.seed[k as CropKind]=Math.max(R.seedMin,Math.min(R.seedMax,v));}
 const c=(o.counters&&typeof o.counters==='object'?o.counters:{}) as Record<string,unknown>,n0=(v:unknown)=>finite(v)?Math.max(0,Math.min(1e9,v)):0;
 out.counters={harvests:Math.floor(n0(c.harvests)),failed:Math.floor(n0(c.failed)),fallow:Math.floor(n0(c.fallow)),ploughed:n0(c.ploughed),spread:Math.floor(n0(c.spread)),badYears:Math.floor(n0(c.badYears)),
  kinds:Array.isArray(c.kinds)?[...new Set((c.kinds as unknown[]).filter(k=>KINDS.includes(k as string)))].slice(0,3) as CropKind[]:[]};
 out.nextCheckAt=finite(o.nextCheckAt)?Math.max(0,o.nextCheckAt):0;out.lastAt=finite(o.lastAt)?Math.max(0,o.lastAt):0;
 out.log=Array.isArray(o.log)?(o.log as unknown[]).filter((t):t is string=>typeof t==='string').map(t=>t.slice(0,120)).slice(-R.maxLog):[];
 s.farmDepth=out;
}

registerTickHook('farmDepth:tick',g=>{if(g.state.farmDepth)tickFarmDepth(g);});
registerFarmYieldModifier('farmDepth:yield',onYieldFactor);
registerCropYearHook('farmDepth:year',onCropYear);
registerFarmWorkHook('farmDepth:work',onFarmWork);
registerStorageLossModifier('farmDepth:storage',onStorageLoss);
registerCounterReader('farm',farmCounter);
registerStateSanitizer('farmDepth:schema',sanitizeFarmDepthState);
