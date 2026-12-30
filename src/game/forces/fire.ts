/**
 * D1 village fire (claude/DESIGN-forces-layer.md section 5.3; backlog BLD-08, WLD-10, MIL-11 building part).
 * Optional saved state `state.fires`, created by the new-game option fireVersion 1 (which also turns the forces layer on, because a
 * burned building becomes a F3 ruin). Absent = no fire: the tick hook returns at once and old saves and default games are unchanged.
 *
 * Model (building scale, no per-cell grid):
 *  - Ignition always has a named cause: 'hearth' (a fire workplace in dry, windy weather; a worker nearby cuts the chance),
 *    'lightning' (a storm strikes an exposed flammable building), 'raid' (igniteBuilding, called by war code; not wired to AI yet).
 *  - Burning advances on a coarse check (FIRE_RULES.checkSeconds), never per frame. Burn time depends on wall material.
 *    A burning building loses hp steadily, so it can be seen and saved; at full progress it becomes a ruin (partial salvage).
 *  - Spread goes from a burning building to neighbours within reach, strongly downwind and almost never upwind, scaled by the
 *    target's material, fuel dryness (weatherFactors) and gap. Stone and dressed stone do not take fire from embers.
 *  - Remedies: spacing, firebreaks (queueFirebreak: a cleared patch that blocks spread across it), water (a river or the sea on the
 *    line blocks it), wells and cisterns near a burning building slow its burn, rain douses it (saved, damaged), stone walls.
 *  - Rebuild: the ruin uses the existing F3 ruin flow (clear and rebuild, salvage already credited).
 * Deterministic: seeded hashing, no Math.random, no wall clock. Hard caps on every list.
 */
import {snowing,snowLies} from '../snow';
import {bellHelp} from '../ages/serving';
import {rebuiltTimes} from '../homeFloors';
import type {Game} from '../sim';
import type {Building,GameState} from '../types';
import {BUILDINGS} from '../constants';
import {windHere,exposure} from './wind';
import {weatherFactors} from './weather';
import {storeysOf,wallMaterial,collapseStructure,type WallMaterial} from './buildings';
import {emptyForcesState} from './schema';
import {fireHooks,setFireExtrasSanitizer,fireExtrasSanitizer} from './fireRegistry';
import {burnFactor,catchFactor} from './fireSoak';
import {bucketFactor,catchHigh,hearthsAbove,sparkFactor} from '../townDensity';

export const FIRE_RULES=Object.freeze({
 version:1,checkSeconds:6,
 /** burn time in sim seconds from ignition to ruin, by wall material, at no wind and no water */
 burnSeconds:{wattle:170,timberFrame:280,rubbleStone:420,dressedStone:900} satisfies Record<WallMaterial,number>,
 /** how readily a material takes fire from embers (0 = never) */
 flammability:{wattle:1,timberFrame:.65,rubbleStone:0,dressedStone:0} satisfies Record<WallMaterial,number>,
 /** a burning building's burn rate is multiplied by 1 + this * wind strength */windBurn:.35,
 /** spread starts once progress reaches this */spreadFrom:.2,
 /** metres of clear gap an ember crosses at no wind; downwind reach is longer */reachMetres:3.5,windReach:2.5,
 /** per-check chance scale for one spread attempt */spreadChance:.35,
 /** wind strength is clamped here for spread chance */windChanceCap:1.6,
 /** fuel dryness (weatherFactors.dry) and wind needed before a fire workplace can ignite */dryMin:.5,windMin:.3,
 /** per-check ignition chance of one fire workplace: base * dry * wind; times tendedMul when a worker is near */hearthChance:.0006,tendedMul:.02,tendedMetres:12,
 /** buildings that can start a fire on their own */sources:['hearth','kiln','forge','smelter','bloomery','bakery','smokehouse','charcoalKiln'] as readonly string[],
 /** lightning: per-check chance in a storm, only on a building at or above this site exposure */lightningChance:.008,lightningExposure:.35,
 /** rain and storm (weatherFactors.wet at or above) douse a fire that has burned at least this long */douseWet:.6,douseDelaySeconds:30,
 /** hp is cut to maxHp*(1-hpLoss*progress) while burning */hpLoss:.9,
 /** salvage multiplier on top of STRUCTURE_RULES.salvageFraction: fire leaves less than a collapse */salvageScale:.5,
 /** water stores slow a burn by this fraction each, within waterReachMetres, combined (never above maxSuppression) */
 water:{well:.3,cistern:.45,greatCistern:.55,fountainHouse:.45} as Record<string,number>,waterReachMetres:16,maxSuppression:.8,
 /** firebreak: wood cost, clear radius, seconds until the cleared ground works, cap */breakWood:4,breakRadius:3.5,breakWorkSeconds:25,maximumBreaks:24,
 /** drought dries wells to this share */droughtWells:.5,
 maximumBurning:64,maximumLog:32,
});
export type FireCause='hearth'|'lightning'|'raid';
export type Burn={id:number;bid:number;type:string;cause:FireCause;startedAt:number;progress:number;x:number;z:number;team:number};
export type FireBreak={id:number;x:number;z:number;r:number;team:number;readyAt:number};
export type FireEnd={id:number;bid:number;type:string;cause:FireCause;startedAt:number;endedAt:number;outcome:'ruin'|'doused'|'saved';team?:number;x?:number;z?:number;lost?:number;hurt?:number};
/** D2 optional parts, all absent in a plain D1 fire state: steward switch, disaster events, counters. */
export type FireState={version:1;nextCheckAt:number;index:number;burning:Burn[];breaks:FireBreak[];log:FireEnd[];
 events?:import('./fireDisasters').Disaster[];
 /** player village steward: build firebreaks and wells itself, rebuild after fire (AI tribes always do) */steward?:boolean;stewardAt?:number;
 hurt?:number;lostGoods?:number;
 /** FIRE2 (new-game option fireStrategyVersion 1): water chains, soaked buildings; absent = the plain D1 fire */strategy?:1;chains?:import('./fireStrategy').Chain[];soak?:Record<string,number>};
/** Extension points for fireResponse.ts (goods and injuries, banners). Empty by default: D1 behaviour is unchanged. */
export {fireHooks};
const fin=(n:unknown,lo=0,hi=1e9)=>typeof n==='number'&&Number.isFinite(n)&&n>=lo&&n<=hi;

export const emptyFireState=():FireState=>({version:1,nextCheckAt:0,index:0,burning:[],breaks:[],log:[]});
/** Switch fire on for a game (idempotent). Also switches the forces layer on. */
export function ensureFireState(s:GameState){s.fires??=emptyFireState();(s as {forces?:unknown}).forces??=emptyForcesState();return s.fires;}
export const fireEnabled=(s:Pick<GameState,'fires'>)=>s.fires!==undefined;
const root=(g:Game)=>g.state.fires;

function unit(seed:number,a:number,b:number,c=0){let h=(seed^Math.imul(a+1,0x9e3779b1)^Math.imul(b+7,0x85ebca6b)^Math.imul(c+13,0xc2b2ae35))>>>0;h=Math.imul(h^(h>>>15),0x2c1b3c6d)>>>0;h=Math.imul(h^(h>>>12),0x297a2d39)>>>0;return((h^(h>>>15))>>>0)/4294967296;}
const half=(b:Pick<Building,'w'|'d'>)=>(b.w+b.d)/4;
const standing=(g:Game,b:Building)=>b.hp>0&&g.finished(b)&&b.stress?.state!=='collapsed';
export const isBurning=(g:Game,id:number)=>!!root(g)?.burning.some(f=>f.bid===id);
export const burningBuildings=(g:Game)=>(root(g)?.burning||[]).slice();
/** Thick logs standing in damp earth char but seldom catch: a stockade is not thatch. (Counted as wattle, a closed ring carried one fire right round a town.) A torch can still burn a section. */
const STAKES=.05;
/** Seconds from the first flame to the ruin: by what it is made of, how much ground it covers and how tall it stands. A hut of 6 by 6 metres is the measure. */
export const burnTime=(b:Pick<Building,'type'|'w'|'d'>&{faced?:boolean;fabric?:Building['fabric'];storeys?:number})=>FIRE_RULES.burnSeconds[wallMaterial(b)]*Math.max(.6,Math.min(3.2,Math.sqrt(b.w*b.d/36)*(1+.3*(storeysOf(b)-1))));
/** How readily this building takes fire from embers: material flammability. */
/** A building rebuilt on stone lower walls catches less readily than bare timber or thatch. */
export const REBUILT_CATCHES=.7;
export const flammability=(b:Pick<Building,'type'>&{faced?:boolean;fabric?:Building['fabric']})=>(b.type==='palisade'||b.type==='gate')&&!b.faced?STAKES:Math.max(FIRE_RULES.flammability[wallMaterial(b)],ROOFED.has(b.type)?WITHIN:0)*(rebuiltTimes(b)>0?REBUILT_CATCHES:1);
/** Stone walls, but timber in the roof and wood, cloth and goods within: sparks from a neighbour seldom take, a torch carried in does. Vaults of bare stone and concrete are left out. */
const ROOFED:ReadonlySet<string>=new Set(['temple','monastery','university','library','theatre','mint','bathhouse','bellTower','armoury','countingHouse','exchange','cottonMill','ironworks','steelworks','machineShop','weaponsLab','arsenal','refinery','armourWorks','mercuryWorks','observatory','growHouse','keep']);
const WITHIN=.16;
/** Does a torch held to it set it alight? Thatch and timber houses, yes, and stone ones with a timber roof; a wall of rooted logs has to be beaten down. */
export const takesTorch=(b:Pick<Building,'type'>&{faced?:boolean})=>flammability(b)>=.3||ROOFED.has(b.type);
/** Slowdown (0..maxSuppression) from finished water stores within reach of a point. */
export function suppression(g:Game,x:number,z:number,team?:number){
 let keep=1;for(const w of g.state.buildings){const s0=FIRE_RULES.water[w.type];if(!s0||!standing(g,w)||(team!==undefined&&w.team!==team))continue;
  const s=g.state.weather==='drought'&&w.type==='well'?s0*FIRE_RULES.droughtWells:s0;
  if(Math.hypot(w.x-x,w.z-z)<=FIRE_RULES.waterReachMetres)keep*=1-s;}
 keep*=1-bellHelp(g,x,z,team);
 return Math.min(FIRE_RULES.maxSuppression,1-keep);
}
const segCircle=(ax:number,az:number,bx:number,bz:number,c:{x:number;z:number;r:number})=>{
 const dx=bx-ax,dz=bz-az,l=dx*dx+dz*dz,t=l<1e-9?0:Math.max(0,Math.min(1,((c.x-ax)*dx+(c.z-az)*dz)/l));return Math.hypot(ax+dx*t-c.x,az+dz*t-c.z)<=c.r;};
/** True when a cleared firebreak or open water lies on the line from a to b. Breaks only count once their work is done. */
export function blockedLine(g:Game,a:{x:number;z:number},b:{x:number;z:number}){
 const f=root(g);if(f)for(const k of f.breaks)if(g.state.time>=k.readyAt&&segCircle(a.x,a.z,b.x,b.z,k))return 'firebreak';
 for(const t of [.25,.5,.75]){const x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t;if(g.height(x,z)<g.waterAt(x,z))return 'water';}
 return null;
}

/** Start a fire in a finished, standing building. Returns the burn or null (not on, already burning, not flammable by cause, capped). */
export function igniteBuilding(g:Game,b:Building,cause:FireCause,force=false){
 const f=root(g);if(!f||!standing(g,b)||isBurning(g,b.id)||f.burning.length>=FIRE_RULES.maximumBurning)return null;
 if(!force&&flammability(b)<=0)return null;
 const burn:Burn={id:g.id(),bid:b.id,type:b.type,cause,startedAt:g.state.time,progress:0,x:b.x,z:b.z,team:b.team};f.burning.push(burn);
 if(b.team===0)g.banner(`Fire! A ${BUILDINGS[b.type].name.toLowerCase()} is burning (${cause==='hearth'?'a spark from the fire':cause==='lightning'?'lightning':'torches'}). Wells and firebreaks slow it; rain puts it out.`,7);
 for(const h of fireHooks.ignited)h(g,burn);
 return burn;
}
function endBurn(g:Game,f:FireState,burn:Burn,outcome:FireEnd['outcome']){
 f.burning.splice(f.burning.indexOf(burn),1);const entry:FireEnd={id:burn.id,bid:burn.bid,type:burn.type,cause:burn.cause,startedAt:burn.startedAt,endedAt:g.state.time,outcome,team:burn.team,x:burn.x,z:burn.z};f.log.push(entry);
 while(f.log.length>FIRE_RULES.maximumLog)f.log.shift();
 if(fireHooks.ended.length){const b=g.state.buildings.find(x=>x.id===burn.bid);for(const h of fireHooks.ended)h(g,burn,outcome,b,entry);}
}
/** F6 bucket line: put out a building's burn (the building keeps the hp it has lost). Returns false when it is not burning. */
export function douseBurn(g:Game,burnId:number,outcome:FireEnd['outcome']='saved'){
 const f=root(g),burn=f?.burning.find(x=>x.id===burnId);if(!f||!burn)return false;endBurn(g,f,burn,outcome);return true;
}
/** How much of a building is black from fire, 0..1. What has been mended since is clean again. */
export const burntShare=(b:Pick<Building,'charred'|'hp'|'maxHp'>):number=>b.charred?Math.max(0,Math.min(1,b.charred,(1-b.hp/Math.max(1,b.maxHp))/FIRE_RULES.hpLoss)):0;
function ruin(g:Game,b:Building){collapseStructure(g,b,'burned in a fire',FIRE_RULES.salvageScale);}

/** Chance that fire at `from` jumps to `to` on one check (0..1). Pure given game state; exported for tests and the UI hover. */
export function spreadChance(g:Game,from:Pick<Building,'x'|'z'|'w'|'d'>&Partial<Pick<Building,'type'|'fabric'|'storeys'>>,to:Building){
 const R=FIRE_RULES,flam=flammability(to);if(flam<=0)return 0;
 const dx=to.x-from.x,dz=to.z-from.z,d=Math.hypot(dx,dz),gap=Math.max(0,d-half(from)-half(to)),w=windHere(g,from.x,from.z);
 const cos=d>1e-6?(dx*Math.sin(w.toward)+dz*Math.cos(w.toward))/d:1,down=Math.max(0,cos),dir=.04+.96*Math.max(0,(cos+.15)/1.15);
 const high=from.type?sparkFactor({type:from.type,fabric:from.fabric,storeys:from.storeys}):1; // a tall house on fire throws its sparks further
 const reach=R.reachMetres*high*(1+R.windReach*w.strength*down);if(gap>=reach)return 0;
 if(blockedLine(g,from,to))return 0;
 const dry=.35+.65*(snowCover(g)?Math.min(.1,weatherFactors(g.state.weather).dry):weatherFactors(g.state.weather).dry),wind=Math.min(R.windChanceCap,.25+w.strength);
 return Math.max(0,Math.min(1,flam*dry*wind*dir*(1-gap/reach)*R.spreadChance*high*catchHigh(to)*catchFactor(g.state.fires,to.id)));
}

/** Snow lying or falling, or hard frost: wet fuel (douses a fire like rain, and nothing dry enough to start one). */
export const snowCover=(g:Game):boolean=>g.state.weather==='frost'||snowing(g)||snowLies(g);
export function tickFire(g:Game,_dt:number){
 const f=root(g);if(!f||g.state.time<f.nextCheckAt)return;
 const R=FIRE_RULES,seed=g.state.seed,step=f.index++;f.nextCheckAt=g.state.time+R.checkSeconds;
 const wf0=weatherFactors(g.state.weather),snow=snowCover(g),wf=snow?{...wf0,wet:Math.max(wf0.wet,R.douseWet),dry:Math.min(wf0.dry,.1)}:wf0;
 // 1. progress, hp, ruin, douse
 for(const burn of f.burning.slice()){
  const b=g.state.buildings.find(x=>x.id===burn.bid);
  if(!b||!standing(g,b)){endBurn(g,f,burn,'ruin');continue;}
  if(wf.wet>=R.douseWet&&g.state.time-burn.startedAt>=R.douseDelaySeconds){endBurn(g,f,burn,burn.progress>0.05?'saved':'doused');continue;}
  const w=windHere(g,b.x,b.z),sup=suppression(g,b.x,b.z,b.team)*bucketFactor(b),rate=R.checkSeconds/burnTime(b)*(1+R.windBurn*w.strength)*(1-sup)*burnFactor(f,b.id);
  burn.progress=Math.min(1,burn.progress+rate);
  b.hp=Math.max(1,Math.min(b.hp,b.maxHp*(1-R.hpLoss*burn.progress)));b.charred=Math.max(burntShare(b),burn.progress);
  if(burn.progress>=1){endBurn(g,f,burn,'ruin');ruin(g,b);}
 }
 // 2. spread from fires past the spread threshold
 const hot=f.burning.filter(x=>x.progress>=R.spreadFrom);
 if(hot.length){const targets=g.state.buildings.filter(b=>standing(g,b)&&!isBurning(g,b.id));
  for(const burn of hot){const src=g.state.buildings.find(x=>x.id===burn.bid);if(!src)continue;for(const t of targets){
   if(Math.abs(t.x-burn.x)>40||Math.abs(t.z-burn.z)>40||isBurning(g,t.id))continue;
   const p=spreadChance(g,src,t);if(p>0&&unit(seed,burn.id,t.id,step)<p)igniteBuilding(g,t,burn.cause);}}}
 // 3. ignition: fire workplaces in dry wind, lightning in a storm
 if(wf.dry>=R.dryMin){
  for(const b of g.state.buildings){const lit=R.sources.includes(b.type)?1:hearthsAbove(b);if(!lit||!standing(g,b)||isBurning(g,b.id)||flammability(b)<=0)continue;
   const w=windHere(g,b.x,b.z);if(w.strength<R.windMin)continue;
   const tended=g.state.units.some(u=>u.hp>0&&u.team===b.team&&Math.hypot(u.x-b.x,u.z-b.z)<=R.tendedMetres);
   if(unit(seed,b.id,step,1)<lit*R.hearthChance*wf.dry*w.strength*(tended?R.tendedMul:1)*catchFactor(f,b.id))igniteBuilding(g,b,'hearth');}}
 if(g.state.weather==='storm'&&unit(seed,step,2)<R.lightningChance){
  const c=g.state.buildings.filter(b=>standing(g,b)&&!isBurning(g,b.id)&&flammability(b)>0&&exposure(g,b.x,b.z)>=R.lightningExposure);
  if(c.length)igniteBuilding(g,c[Math.floor(unit(seed,step,3)*c.length)],'lightning');}
}

/* ---------------- firebreaks ---------------- */
export const firebreakCost=()=>({wood:FIRE_RULES.breakWood});
/** Why a break cannot be cut here, or null. */
export function firebreakIssue(g:Game,team:number,x:number,z:number):string|null{
 const f=root(g);if(!f)return 'Fire is not part of this world';
 if(f.breaks.length>=FIRE_RULES.maximumBreaks)return 'Too many firebreaks already';
 if(!Number.isFinite(x)||!Number.isFinite(z)||!g.withinWorld(x,z,1))return 'Outside the world';
 if(g.height(x,z)<g.waterAt(x,z))return 'Water already stops fire here';
 const t=g.tribe(team);if(!t||t.wood<FIRE_RULES.breakWood)return `A firebreak needs ${FIRE_RULES.breakWood} wood`;
 if(g.state.buildings.some(b=>b.hp>0&&Math.hypot(b.x-x,b.z-z)<FIRE_RULES.breakRadius+half(b)))return 'Clear ground only: a building is in the way';
 return null;
}
/** Pay and cut a firebreak. It works after breakWorkSeconds. Returns the record or the refusal. */
export function queueFirebreak(g:Game,team:number,x:number,z:number):FireBreak|string{
 const why=firebreakIssue(g,team,x,z);if(why)return why;
 const f=root(g)!;g.tribe(team)!.wood-=FIRE_RULES.breakWood;
 const k:FireBreak={id:g.id(),x,z,r:FIRE_RULES.breakRadius,team,readyAt:g.state.time+FIRE_RULES.breakWorkSeconds};f.breaks.push(k);return k;
}

/* ---------------- save ---------------- */
/** fireResponse.ts registers the validator for the optional D2 parts (wild, scars, events, steward, counters). */
export {setFireExtrasSanitizer};
/** Repairs state.fires in place; drops bad records, never rejects a save. */
export function sanitizeFireState(s:GameState){
 const o=s as {fires?:unknown;forces?:unknown};if(o.fires===undefined)return;
 const r=o.fires as Record<string,unknown>;
 if(!r||typeof r!=='object'||Array.isArray(r)||o.forces===undefined){delete o.fires;return;}
 const causes=['hearth','lightning','raid'],arr=(v:unknown)=>Array.isArray(v)?v as Record<string,unknown>[]:[];
 const burning=arr(r.burning).filter(b=>b&&Number.isInteger(b.id)&&Number.isInteger(b.bid)&&typeof b.type==='string'&&causes.includes(b.cause as string)&&fin(b.startedAt)&&fin(b.progress,0,1)&&fin(b.x,-1e9)&&fin(b.z,-1e9)&&Number.isInteger(b.team)).slice(0,FIRE_RULES.maximumBurning);
 const breaks=arr(r.breaks).filter(k=>k&&Number.isInteger(k.id)&&Number.isFinite(k.x as number)&&Number.isFinite(k.z as number)&&fin(k.r,.1,50)&&Number.isInteger(k.team)&&fin(k.readyAt)).slice(0,FIRE_RULES.maximumBreaks);
 const log=arr(r.log).filter(e=>e&&Number.isInteger(e.id)&&Number.isInteger(e.bid)&&typeof e.type==='string'&&causes.includes(e.cause as string)&&fin(e.startedAt)&&fin(e.endedAt)&&['ruin','doused','saved'].includes(e.outcome as string)&&(e.lost===undefined||fin(e.lost))&&(e.hurt===undefined||fin(e.hurt))).slice(-FIRE_RULES.maximumLog);
 const live=new Set((s.buildings||[]).map(b=>b.id));
 o.fires={version:1,nextCheckAt:fin(r.nextCheckAt)?r.nextCheckAt:0,index:Number.isInteger(r.index)&&(r.index as number)>=0?(r.index as number):0,burning:burning.filter(b=>live.has(b.bid as number)),breaks,log,...(fireExtrasSanitizer()?fireExtrasSanitizer()!(r):{})} as FireState;
}
