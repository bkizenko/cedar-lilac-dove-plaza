/**
 * FIRE2 firefighting strategy (Boris 12-06: "need a way to put out fires, real fire strategy use water"). Sits on D1 village fire (fire.ts) and the F6
 * bucket line (fireFighting.ts); dormant unless state.fires.strategy is set (new-game option fireStrategyVersion 1, in Full Hearthwild). Absent = old fire.
 *
 * What the player and every society can do:
 *  - WATER CHAIN: a bucket brigade from real water (a finished well, a cistern holding water, or the river, pond or sea) to a burning building. People stand
 *    along the line; the line needs one person per ~2.4 m, so a far shore needs a big crew. Open water is found on the map and is TIDE-AWARE: at low tide
 *    the sea shore is further off, the chain is longer and needs more hands. A chain soaks the burning building (its burn slows as it soaks and it is put out
 *    when soaked through) and, less, the buildings around it.
 *  - SOAKED buildings resist: a wet roof is hard to light (spread chance and workplace ignition fall with the soak) and burns slower. Rain soaks every roof.
 *  - FIREBREAK BY CLEARING: pull down a neighbouring flammable building (thatch first) so the fire has nothing to cross to. Salvage comes back as for any
 *    collapse. Cleared patches (queueFirebreak) still work as before.
 *  - Thatch (wattle) burns fastest, timber frame slower, stone not at all (FIRE_RULES).
 *  - Rivals, civs and settlements (every society with workers) form a chain on their own; the player's village does so when Auto work or the fire steward is on,
 *    or when the player orders it (selection panel, the Forces card, or a click on the burning building).
 * Deterministic (no Math.random), every list capped, optional saved fields (chains, soak) validated by sanitizeStrategy.
 */
import {urge} from '../running';
import type {Game} from '../sim';
import type {Building,Unit} from '../types';
import {BUILDINGS} from '../constants';
import {isRivalTeam} from '../factions';
import {seaSurfaceY} from '../localWater';
import {FORCES} from './rules';
import {weatherFactors} from './weather';
import {wallMaterial,collapseStructure} from './buildings';
import {FIRE_RULES,burningBuildings,douseBurn,flammability,spreadChance,type FireState,type Burn} from './fire';
import {STRATEGY_RULES,soakOf,addSoak,type Soak} from './fireSoak';
import {crewUnsafe} from '../raidWar';
import {isDependent} from '../settlement';
import {pauseProduction} from '../production';

export {STRATEGY_RULES};
export type ChainSource={kind:'well'|'cistern'|'river'|'sea'|/** the jars and skins in the hall */'stores';x:number;z:number;/** metres from the source stand to the building edge */len:number;buildingId?:number};
export type Chain={id:number;bid:number;team:number;src:ChainSource;crew:number[];since:number;/** 0..1 share of the line that is manned, at the last check */strength:number;ordered?:boolean;/** ids of crew carrying a full bucket to the fire (the rest are walking back to the water) */loaded?:number[]};
export type ChainView={chain:Chain|null;needed:number;inPlace:number;source:ChainSource|null;soak:number;reason:string};

const dist=(a:{x:number;z:number},b:{x:number;z:number})=>Math.hypot(a.x-b.x,a.z-b.z);
const half=(b:Pick<Building,'w'|'d'>)=>(b.w+b.d)/4;
const standing=(g:Game,b:Building)=>b.hp>0&&g.finished(b)&&b.stress?.state!=='collapsed';
export const strategyOn=(g:Pick<Game,'state'>)=>g.state.fires?.strategy===1;

/** Thatch, timber or stone, in the player's words. */
export function roofWord(b:Pick<Building,'type'>&{faced?:boolean}):'thatch'|'timber'|'stone'{const m=wallMaterial(b);return m==='wattle'?'thatch':m==='timberFrame'?'timber':'stone';}

/* ---------------- water ---------------- */
/** Nearest real water for a chain to a burning building: a finished well (half dry in drought), a cistern with water, or open water seen along sixteen rays
 *  (river, pond or sea; tide-aware because it reads the live water level). The stand point is the dry ground at the water's edge. Null when none in reach. */
export function chainWater(g:Game,b:Building):ChainSource|null{
 const R=STRATEGY_RULES,F=FORCES.fireGrid.fight;let best:ChainSource|null=null;
 const edge=half(b);
 for(const w of g.state.buildings){
  if(w.team!==b.team||!standing(g,w)||(w.type!=='well'&&w.type!=='cistern'&&w.type!=='greatCistern'))continue;
  if(w.type!=='well'&&(w.cisternLiters||0)<F.cisternLitres)continue;
  if(w.type==='well'&&g.state.weather==='drought'&&FIRE_RULES.droughtWells<.3)continue;
  const len=Math.max(0,dist(w,b)-edge);if(len>R.chainReach||(best&&len>=best.len))continue;
  best={kind:w.type==='well'?'well':'cistern',x:w.x,z:w.z,len,buildingId:w.id};
 }
 // water already carried home is nearest to hand
 const hall=(g.tribe(b.team)?.survival?.waterLiters??0)>=R.bucketLitres?g.state.buildings.filter(h=>h.team===b.team&&h.type==='townhall'&&standing(g,h)).sort((p,q)=>dist(p,b)-dist(q,b))[0]:undefined;
 if(hall){const len=Math.max(0,dist(hall,b)-edge);if(len<=R.chainReach&&(!best||len<best.len))best={kind:'stores',x:hall.x,z:hall.z+hall.d/2+1,len,buildingId:hall.id};}
 const sea=seaSurfaceY(g.world);
 for(let k=0;k<R.rays;k++){const a=k*2*Math.PI/R.rays,sx=Math.sin(a),sz=Math.cos(a);let lastDry=-1;
  for(let d=edge+1;d<=edge+R.chainReach;d+=R.rayStep){const x=b.x+sx*d,z=b.z+sz*d;
   if(!g.withinWorld(x,z,1))break;
   const surface=g.waterAt(x,z);
   if(g.height(x,z)<surface){if(lastDry<0)break;const len=lastDry-edge;if(!best||len<best.len){const px=b.x+sx*lastDry,pz=b.z+sz*lastDry;best={kind:Math.abs(surface-sea)<.35?'sea':'river',x:px,z:pz,len};}break;}
   lastDry=d;}}
 return best;
}
/** A burning stretch of wall is no reason to leave the fields: a few hands, and only where a house stands close enough to catch. */
const WALLS=new Set(['palisade','gate','stonewall']);
const wallOnly=(g:Game,b:Building)=>WALLS.has(b.type)&&!g.state.buildings.some(o=>o.team===b.team&&!WALLS.has(o.type)&&o.hp>0&&flammability(o)>0&&dist(o,b)<9+half(o));
const crewFor=(g:Game,b:Building,len:number)=>WALLS.has(b.type)?Math.min(3,crewNeeded(len)):crewNeeded(len);
export const crewNeeded=(len:number)=>Math.max(STRATEGY_RULES.minCrew,Math.min(STRATEGY_RULES.maxCrew,Math.ceil(len/STRATEGY_RULES.spacing)+1));
/** The stand point of slot i of n along the line from the water (0) to the building edge (n-1). */
export function chainSlot(src:{x:number;z:number},b:Pick<Building,'x'|'z'|'w'|'d'>,i:number,n:number){
 const d=dist(src,b)||1,ux=(b.x-src.x)/d,uz=(b.z-src.z)/d,endD=Math.max(0,d-half(b)-STRATEGY_RULES.standOff),t=n<=1?1:i/(n-1);
 return{x:src.x+ux*endD*t,z:src.z+uz*endD*t};
}

/* ---------------- crew ---------------- */
const chainReason='Passing water';
/** Who drops what for a burning house: 0 whoever is free or at the harvest, 1 whoever is busy at a bench, building or asleep near by, 2 soldiers with nobody to fight. null = never. */
const answers=(g:Game,u:Unit,near:boolean):0|1|2|null=>{
 if(u.hp<=0||u.boat||u.prisoner||u.emergency||u.foundingJourney||u.expedition||u.trade||isDependent(g,u))return null;
 if(u.order==='move'&&(u.workReason===chainReason||u.workReason==='Fighting the fire'))return null;
 if(u.order==='attack'||u.order==='attackmove'||u.rout)return null;
 if(u.type!=='worker'||u.militia)return u.type==='tank'||u.type==='cavalry'||!near?null:2;
 if(u.order==='idle'||u.order==='gather'||u.order==='return')return u.shelterId!==undefined?1:0;
 return near?1:null;
};
function recruit(g:Game,b:Building,need:number,have:Set<number>,explicit:boolean,pick?:readonly number[]):Unit[]{
 const R=STRATEGY_RULES,pool:{u:Unit;d:number;p:number}[]=[],chosen=new Set(pick??[]);
 for(const u of g.state.units){
  if(u.team!==b.team||have.has(u.id))continue;
  const d=dist(u,b),sel=chosen.has(u.id);if(!sel&&d>R.callReach)continue;const p=answers(g,u,sel||explicit||d<=R.seeReach);if(p===null)continue;pool.push({u,d,p:sel?-1:p});
 }
 pool.sort((p,q)=>p.p-q.p||p.d-q.d||p.u.id-q.u.id);return pool.slice(0,need).map(x=>x.u);
}
const endPoint=(ch:Chain,b:Building)=>chainSlot(ch.src,b,1,2);
const jit=(id:number)=>((id%5)-2)*.6;
function goTo(g:Game,u:Unit,x:number,z:number){
 if(u.order==='move'&&u.workReason===chainReason&&Math.abs((u.tx??0)-x)<.5&&Math.abs((u.tz??0)-z)<.5)return;
 if(u.productionProjectId)pauseProduction(g,u);u.shelterId=undefined;
 u.order='move';u.target=null;u.node=null;u.tx=x;u.tz=z;u.workReason=chainReason;g.invalidateRoute(u);
}
function station(g:Game,ch:Chain,_b:Building){
 const crew=ch.crew.map(id=>g.state.units.find(u=>u.id===id)).filter((u):u is Unit=>!!u&&u.hp>0);
 for(const u of crew)if(u.workReason!==chainReason||u.order!=='move')goTo(g,u,ch.src.x+jit(u.id),ch.src.z+jit(u.id*7));
 ch.crew=crew.map(u=>u.id);ch.loaded=(ch.loaded??[]).filter(id=>ch.crew.includes(id));if(!ch.loaded.length)delete ch.loaded;
 return crew;
}
/** Each carrier walks to the water, fills a bucket, carries it to the burning building, pours it, and walks back. Runs every STRATEGY_RULES.carrySeconds. */
const lastCarry=new WeakMap<FireState,number>();
export function tickWaterCarriers(g:Game,_dt:number){
 const f=g.state.fires;if(!f||f.strategy!==1||!f.chains?.length)return;
 if(g.state.time<(lastCarry.get(f)??-1)+STRATEGY_RULES.carrySeconds)return;lastCarry.set(f,g.state.time);
 const R=STRATEGY_RULES;
 for(const ch of f.chains){
  const b=g.state.buildings.find(x=>x.id===ch.bid),burn=f.burning.find(x=>x.bid===ch.bid);if(!b||!burn||crewUnsafe(g,b))continue;
  const end=endPoint(ch,b),loaded=ch.loaded??[];let changed=false;
  for(const id of ch.crew){
   const u=g.state.units.find(x=>x.id===id);if(!u||u.hp<=0)continue;
   let full=loaded.includes(id);const at=full?end:ch.src;
   if(dist(u,at)<=R.arrive){
    if(!full){
     let ok=true;
     if(ch.src.kind==='cistern'&&ch.src.buildingId!==undefined){const c=g.state.buildings.find(x=>x.id===ch.src.buildingId);if(c&&(c.cisternLiters||0)>=R.bucketLitres)c.cisternLiters=(c.cisternLiters||0)-R.bucketLitres;else ok=false;}
     if(ch.src.kind==='stores'){const s=g.tribe(ch.team)?.survival;if(s&&(s.waterLiters??0)>=R.bucketLitres)s.waterLiters-=R.bucketLitres;else ok=false;}
     if(ok){loaded.push(id);full=true;changed=true;}
    }else{
     let amt=R.pour;if(ch.src.kind==='well'&&g.state.weather==='drought')amt*=FIRE_RULES.droughtWells;
     addSoak(f,b.id,amt);
     for(const o of g.state.buildings){if(o.id===b.id||o.team!==b.team||!standing(g,o)||flammability(o)<=0||dist(o,b)>R.neighbourMetres+half(o)+half(b))continue;addSoak(f,o.id,amt*R.neighbourShare);}
     loaded.splice(loaded.indexOf(id),1);full=false;changed=true;
    }
   }
   const t=full?end:ch.src;goTo(g,u,t.x+jit(id),t.z+jit(id*7));
  }
  if(changed||loaded.length!==(ch.loaded?.length??0)){if(loaded.length)ch.loaded=loaded;else delete ch.loaded;}
 }
}
function release(g:Game,ch:Chain){
 for(const id of ch.crew){const u=g.state.units.find(x=>x.id===id);if(u&&u.workReason===chainReason){u.order=u.team===0&&g.state.autoWorkEnabled===false?'hold':'idle';u.target=null;u.node=null;u.workReason=undefined;g.invalidateRoute(u);}}
}

/* ---------------- orders ---------------- */
export type OrderResult={ok:boolean;reason:string;crew:number;source:ChainSource|null};
/** Order a water chain to a burning building. `unitIds` (the player's selected workers) are used first; otherwise the nearest idle workers of the society.
 *  Refuses with a reason the player can act on. */
export function orderWaterChain(g:Game,team:number,bid:number,unitIds?:readonly number[],ordered=true):OrderResult{
 const f=g.state.fires;if(!f||f.strategy!==1)return{ok:false,reason:'Fire strategy is not part of this world',crew:0,source:null};
 const b=g.state.buildings.find(x=>x.id===bid&&x.team===team);if(!b)return{ok:false,reason:'Choose one of your own buildings',crew:0,source:null};
 if(!f.burning.some(x=>x.bid===bid))return{ok:false,reason:'That building is not burning',crew:0,source:null};
 if(crewUnsafe(g,b))return{ok:false,reason:'Armed foes are at the fire',crew:0,source:null};
 const src=chainWater(g,b);
 if(!src)return{ok:false,reason:`No water within ${STRATEGY_RULES.chainReach} m: clear the thatch beside it instead, or dig a well`,crew:0,source:null};
 const need=ordered?crewNeeded(src.len):crewFor(g,b,src.len),chains=f.chains??(f.chains=[]);
 let ch=chains.find(c=>c.bid===bid);
 if(!ch){if(chains.length>=STRATEGY_RULES.maxChains)return{ok:false,reason:'Too many water chains already',crew:0,source:src};ch={id:g.id(),bid,team,src,crew:[],since:g.state.time,strength:0,...(ordered?{ordered:true}:{})};chains.push(ch);}
 else{ch.src=src;if(ordered)ch.ordered=true;}
 const have=new Set(ch.crew.filter(id=>g.state.units.some(u=>u.id===id&&u.hp>0)));
 // Repeated orders send more actual carriers. Each must fetch and deliver water.
 const target=ordered?Math.min(STRATEGY_RULES.maxCrew,Math.max(need,have.size+(unitIds?.length||2))):need;
 const add=recruit(g,b,Math.max(0,target-have.size),have,ordered,unitIds);
 for(const u of add)have.add(u.id);ch.crew=[...have];
 if(!ch.crew.length){chains.splice(chains.indexOf(ch),1);return{ok:false,reason:'Nobody is free to carry water',crew:0,source:src};}
 station(g,ch,b);
 if(ordered)for(const id of ch.crew){const u=g.state.units.find(x=>x.id===id);if(u&&u.hp>0)urge(g,u);} // each press of the button puts a spring in their step
 const short=need-ch.crew.length;
 return{ok:true,reason:short>0?`Water chain from ${sourceWord(src)}: ${ch.crew.length} of ${need} people (${short} more would complete it)`:`Water chain from ${sourceWord(src)}: ${ch.crew.length} people`,crew:ch.crew.length,source:src};
}
export const sourceWord=(s:ChainSource)=>s.kind==='well'?'the well':s.kind==='cistern'?'the cistern':s.kind==='stores'?'the hall':s.kind==='sea'?'the sea shore':'the river or pond';

/** Pull down a neighbouring flammable building so the fire has nothing to cross to (thatch first, then the one the fire is likeliest to take). The burning
 *  building and any hall or hearth is never chosen. Returns the cleared building's name, or a refusal. */
export function clearForBreak(g:Game,team:number,fromBid:number):{ok:boolean;reason:string;id?:number}{
 const f=g.state.fires;if(!f||f.strategy!==1)return{ok:false,reason:'Fire strategy is not part of this world'};
 const src=g.state.buildings.find(x=>x.id===fromBid&&x.team===team);if(!src||!standing(g,src))return{ok:false,reason:'Choose one of your own standing buildings'};
 let best:Building|null=null,bs=0;
 for(const n of g.state.buildings){
  if(n.id===src.id||n.team!==team||!standing(g,n)||f.burning.some(x=>x.bid===n.id)||flammability(n)<=0||n.type==='townhall'||n.type==='hearth'||n.type==='well'||n.type==='cistern')continue;
  const p=spreadChance(g,src,n);if(p<=0)continue;
  const thatch=wallMaterial(n)==='wattle'?1.5:1,score=p*thatch/(1+(BUILDINGS[n.type]?.wood||0)/60);if(score>bs){bs=score;best=n;}
 }
 if(!best)return{ok:false,reason:'Nothing beside it is in the fire\'s way'};
 const name=BUILDINGS[best.type].name.toLowerCase();
 collapseStructure(g,best,'cleared as a firebreak',.8);
 return{ok:true,reason:`Cleared the ${name} (${roofWord(best)}) beside the fire as a firebreak`,id:best.id};
}

/* ---------------- view ---------------- */
export function chainView(g:Game,b:Building):ChainView|null{
 const f=g.state.fires;if(!f||f.strategy!==1)return null;
 const ch=f.chains?.find(c=>c.bid===b.id)??null,src=ch?.src??chainWater(g,b),burning=f.burning.some(x=>x.bid===b.id),soak=soakOf(f,b.id);
 if(!burning&&!ch)return{chain:null,needed:0,inPlace:0,source:src,soak,reason:''};
 const needed=src?crewNeeded(src.len):0,inPlace=ch?ch.crew.filter(id=>{const u=g.state.units.find(x=>x.id===id);return u&&dist(u,chainSlotOf(ch,b,u,g))<=STRATEGY_RULES.posTol;}).length:0;
 return{chain:ch,needed,inPlace,source:src,soak,reason:src?'':`No water within ${STRATEGY_RULES.chainReach} m`};
}
function chainSlotOf(ch:Chain,b:Building,u:Unit,g:Game){const i=Math.max(0,ch.crew.indexOf(u.id));return chainSlot(ch.src,b,i,Math.max(2,ch.crew.length));void g;}
/** One line for hover, panel and card: what the fire is doing and what is being done about it. */
export function fireStatusLine(g:Game,b:Building):string{
 const f=g.state.fires;if(!f)return'';const burn=f.burning.find(x=>x.bid===b.id),v=chainView(g,b);if(!burn||!v)return'';
 const bits=[`burning ${Math.round(burn.progress*100)}%`,roofWord(b)+' roof'];
 if(v.chain)bits.push(`water chain ${v.inPlace}/${v.needed} in place`);else if(v.source)bits.push(`water ${Math.round(v.source.len)} m away (${sourceWord(v.source).replace('the ','')})`);else bits.push('no water in reach');
 if(v.soak>=.1)bits.push(`${Math.round(v.soak*100)}% soaked`);return bits.join(' · ');
}

/* ---------------- tick ---------------- */
const lastIndex=new WeakMap<FireState,number>();
function wholeFire(g:Game){return g.state.fires?.strategy===1;}
/** Runs once per D1 fire check (follows forces:fire). Mans and refreshes chains, soaks, douses, rain, decay; rival and steward societies order their own chains. */
export function tickFireStrategy(g:Game,_dt:number){
 const f=g.state.fires;if(!f||f.strategy!==1||lastIndex.get(f)===f.index)return;lastIndex.set(f,f.index);
 const R=STRATEGY_RULES,wf=weatherFactors(g.state.weather),soak=(f.soak??={}) as Soak;
 // societies answer their own fires
 for(const burn of f.burning.slice()){
  if(f.chains?.some(c=>c.bid===burn.bid))continue;
  const own=burn.team===0||isRivalTeam(burn.team); // the player's people answer a fire they can see even with Auto work off
  if(own){const b=g.state.buildings.find(x=>x.id===burn.bid);if(b&&(wallOnly(g,b)||WALLS.has(b.type)&&(f.chains??[]).some(c=>{const o=g.state.buildings.find(x=>x.id===c.bid);return !!o&&WALLS.has(o.type)&&dist(o,b)<25;})))continue;if(b){const r=orderWaterChain(g,burn.team,burn.bid,undefined,false);
   if(!r.ok&&burn.progress>=R.clearFrom&&!chainWater(g,b))clearForBreak(g,burn.team,burn.bid);}}
 }
 // each chain: keep it manned, soak, douse
 for(const ch of (f.chains??[]).slice()){
  const burn=f.burning.find(x=>x.bid===ch.bid),b=g.state.buildings.find(x=>x.id===ch.bid);
  if(!burn||!b||!standing(g,b)){release(g,ch);f.chains!.splice(f.chains!.indexOf(ch),1);continue;}
  const src=chainWater(g,b);if(!src||crewUnsafe(g,b)){ch.strength=0;continue;}ch.src=src;
  const need=ch.ordered?crewNeeded(src.len):crewFor(g,b,src.len),have=new Set(ch.crew.filter(id=>g.state.units.some(u=>u.id===id&&u.hp>0)));
  if(have.size<need)for(const u of recruit(g,b,need-have.size,have,!!ch.ordered))have.add(u.id);
  ch.crew=[...have];const crew=station(g,ch,b);
  ch.strength=crew.length?Math.min(1,crew.length/need):0;
  if(ch.strength>0){
   if(soakOf(f,b.id)>=R.douseSoak){douseBurn(g,burn.id,'saved');release(g,ch);f.chains!.splice(f.chains!.indexOf(ch),1);if(b.team===0)g.banner(`The water chain saved the ${BUILDINGS[b.type].name.toLowerCase()}.`,4);}}
 }
 // rain soaks every roof; dry ground lets the water go
 const live=new Set<number>();for(const b of g.state.buildings)if(standing(g,b))live.add(b.id);
 if(wf.wet>0.2)for(const b of g.state.buildings)if(live.has(b.id)&&flammability(b)>0)addSoak(f,b.id,R.rainSoak*wf.wet);
 const wetted=new Set((f.chains??[]).filter(c=>c.strength>0).map(c=>c.bid));
 for(const k of Object.keys(soak)){const id=Number(k);if(!live.has(id)){delete soak[k];continue;}
  if(wf.wet<=0.2&&!wetted.has(id)){const v=soak[k]-R.decay*(1+wf.dry);if(v<=.02)delete soak[k];else soak[k]=v;}}
 const keys=Object.keys(soak);if(keys.length>R.maxSoak)for(const k of keys.sort((a,b)=>soak[a]-soak[b]).slice(0,keys.length-R.maxSoak))delete soak[k];
 if(f.chains&&!f.chains.length)delete f.chains;if(!Object.keys(soak).length)delete f.soak;
 void wholeFire;
}

/* ---------------- save ---------------- */
export function sanitizeStrategy(r:Record<string,unknown>):{strategy?:1;chains?:Chain[];soak?:Record<string,number>}{
 const o:{strategy?:1;chains?:Chain[];soak?:Record<string,number>}={};if(r.strategy!==1)return o;o.strategy=1;
 const fin=(n:unknown,lo=-1e9,hi=1e9):n is number=>typeof n==='number'&&Number.isFinite(n)&&n>=lo&&n<=hi;
 if(Array.isArray(r.chains)){const out:Chain[]=[];for(const c of r.chains as Record<string,unknown>[]){
  const s=c?.src as Record<string,unknown>|undefined;
  if(!c||!Number.isInteger(c.id)||!Number.isInteger(c.bid)||!Number.isInteger(c.team)||!Array.isArray(c.crew)||!s||!['well','cistern','river','sea','stores'].includes(s.kind as string)||!fin(s.x)||!fin(s.z)||!fin(s.len,0,1e4)||!fin(c.since)||!fin(c.strength,0,1))continue;
  out.push({id:c.id as number,bid:c.bid as number,team:c.team as number,src:{kind:s.kind as ChainSource['kind'],x:s.x,z:s.z,len:s.len,...(Number.isInteger(s.buildingId)?{buildingId:s.buildingId as number}:{})},crew:(c.crew as unknown[]).filter(Number.isInteger).slice(0,STRATEGY_RULES.maxCrew) as number[],since:c.since,strength:c.strength,...(c.ordered===true?{ordered:true}:{}),...(Array.isArray(c.loaded)&&c.loaded.some(Number.isInteger)?{loaded:(c.loaded as unknown[]).filter(Number.isInteger).slice(0,STRATEGY_RULES.maxCrew) as number[]}:{})});
  if(out.length>=STRATEGY_RULES.maxChains)break;}
  if(out.length)o.chains=out;}
 if(r.soak&&typeof r.soak==='object'&&!Array.isArray(r.soak)){const out:Record<string,number>={};for(const [k,v] of Object.entries(r.soak as Record<string,unknown>).slice(0,STRATEGY_RULES.maxSoak))if(Number.isInteger(Number(k))&&fin(v,0,1))out[k]=v;if(Object.keys(out).length)o.soak=out;}
 return o;
}
export type {Burn};
