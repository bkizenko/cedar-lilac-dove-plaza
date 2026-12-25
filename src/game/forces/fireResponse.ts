/**
 * D2 fire response (claude/MASTER-BACKLOG-RECONCILED.md BLD-08, MIL-11, WLD-10). Everything here is dormant without state.fires.
 *  - A building lost to fire loses most of its local store (buildingStores) and hurts people at it; the fire log keeps the counts. Hurt means lost hit points,
 *    which the skills model already reads as injury.
 *  - Steward: AI tribes always, the player's village when it switches `steward` on, cut a firebreak across a spread, put a well among a cluster of flammable
 *    roofs, and rebuild a building lost to fire. Every action goes through the ordinary command path (placeBuilding, queueFirebreak) and its costs.
 *  - One tick (forces:fireResponse) after the D1 check: disaster events, steward.
 * Deterministic: seeded hashing, no Math.random.
 */
import type {Game} from '../sim';
import type {Building,BldType,GameState,Unit} from '../types';
import {BUILDINGS} from '../constants';
import {isRivalTeam} from '../factions';
import {buildingStore} from '../buildingStores';
import {stairHurt} from '../townDensity';
import {FIRE_RULES,igniteBuilding,firebreakIssue,queueFirebreak,spreadChance,flammability,suppression,type Burn,type FireState,type FireEnd} from './fire';
import {fireHooks,setFireExtrasSanitizer} from './fireRegistry';
import {tickDisasters} from './fireDisasters';
import {sanitizeStrategy} from './fireStrategy';

export const RESPONSE_RULES=Object.freeze({
  /** people within this many metres of a burning building's edge when it falls may be hurt */ruinMetres:3,ruinChance:.55,ruinShare:.15,sheltered:.3,
 /** share of a building's local store lost when it burns to a ruin, and per unit of progress when saved */storeLossRuin:.8,storeLossSaved:.5,
 maximumFires:6,
 steward:{seconds:60,breakMinChance:.008,wellCluster:3,wellAgainSeconds:600,clusterMetres:16,rebuildWindow:2400},
});
const R=RESPONSE_RULES;
const unit=(seed:number,a:number,b:number,c=0)=>{let h=(seed^Math.imul(a+1,0x9e3779b1)^Math.imul(b+7,0x85ebca6b)^Math.imul(c+53,0xc2b2ae35))>>>0;h=Math.imul(h^(h>>>15),0x2c1b3c6d)>>>0;h=Math.imul(h^(h>>>12),0x297a2d39)>>>0;return((h^(h>>>15))>>>0)/4294967296;};
const half=(b:Pick<Building,'w'|'d'>)=>(b.w+b.d)/4;
const standing=(g:Game,b:Building)=>b.hp>0&&g.finished(b)&&b.stress?.state!=='collapsed';

function hurt(g:Game,f:FireState,u:Unit,share:number){const before=u.hp;u.hp=Math.max(1,u.hp-u.maxHp*share);if(u.hp<before){f.hurt=(f.hurt||0)+1;return true;}return false;}

/* ---------------- goods lost, people hurt, banners ---------------- */
function loseStore(g:Game,id:number,share:number){
 const st=buildingStore(g,id);if(!st||!(share>0))return 0;let lost=0;
 for(const bag of [st.inputs,st.outputs] as Record<string,number>[])for(const k of Object.keys(bag)){const n=bag[k]||0,l=Math.min(n,Math.ceil(n*share-1e-9));if(l>0){bag[k]=n-l;if(bag[k]<=1e-9)delete bag[k];lost+=l;}}
 return lost;
}
function onEnded(g:Game,burn:Burn,outcome:FireEnd['outcome'],b:Building|undefined,entry:FireEnd){
 const f=g.state.fires;if(!f)return;let hurtN=0;
 if(b){const share=outcome==='ruin'?R.storeLossRuin:outcome==='saved'?R.storeLossSaved*burn.progress:0;
  const lost=loseStore(g,b.id,share);if(lost>0){entry.lost=lost;f.lostGoods=(f.lostGoods||0)+lost;}
  if(outcome==='ruin')for(const u of g.state.units){if(u.hp<=0||u.boat)continue;
   const near=Math.hypot(u.x-b.x,u.z-b.z)<=half(b)+R.ruinMetres,inside=u.shelterId===b.id;
   if(!near&&!inside)continue;if(inside||unit(g.state.seed,u.id,burn.id,3)<R.ruinChance)if(hurt(g,f,u,(inside?R.sheltered*stairHurt(b):R.ruinShare)*(.6+.8*unit(g.state.seed,u.id,burn.id,4))))hurtN++;}}
 if(hurtN)entry.hurt=hurtN;
 if(burn.team!==0)return;const name=BUILDINGS[burn.type as BldType].name.toLowerCase();
 const bits=[entry.lost?`${entry.lost} stored goods lost`:'',entry.hurt?`${entry.hurt} hurt`:''].filter(Boolean).join(', ');
 if(outcome==='ruin'){if(bits)g.banner(`The ${name} is lost to the fire: ${bits}.`,6);}
 else g.banner(`The ${name} fire is out (rain): the building stands${outcome==='saved'?', scorched':''}${bits?`; ${bits}`:''}.`,5);
}
fireHooks.ended.push(onEnded);

/* ---------------- steward ---------------- */
const rebuilt=new WeakMap<GameState,Set<number>>(),dryRoofs=new WeakMap<GameState,Map<number,number>>();
/** Switch the player village steward on or off (AI tribes always act). */
export function setFireSteward(g:Game,on:boolean){const f=g.state.fires;if(f)f.steward=on||undefined;return !!f?.steward;}
export const stewardTeams=(g:Game)=>{const s=new Set<number>();if(g.state.fires?.steward)s.add(0);for(const b of g.state.buildings)if(b.hp>0&&isRivalTeam(b.team))s.add(b.team);return[...s].sort((a,b)=>a-b).slice(0,8);};
/** One steward pass for a team. Returns the actions taken (for tests and the report). */
export function stewardPass(g:Game,team:number):string[]{
 const f=g.state.fires;if(!f)return[];const acts:string[]=[],t=g.tribe(team);if(!t)return acts;
 const mine=g.state.buildings.filter(b=>b.team===team&&standing(g,b)&&flammability(b)>0);
 // 1. firebreak across the likeliest spread from a building burning now
 for(const burn of f.burning){if(burn.team!==team||burn.progress<.05)continue;const src=g.state.buildings.find(b=>b.id===burn.bid);if(!src)continue;
  let best:Building|null=null,bp=R.steward.breakMinChance;for(const n of mine){if(n.id===src.id)continue;const p=spreadChance(g,src,n);if(p>bp){bp=p;best=n;}}
  if(!best)continue;let cut=false;
  for(const t of [.5,.4,.6,.3,.7]){const mx=src.x+(best.x-src.x)*t,mz=src.z+(best.z-src.z)*t;
   if(firebreakIssue(g,team,mx,mz)===null&&typeof queueFirebreak(g,team,mx,mz)==='object'){cut=true;break;}}
  if(cut){acts.push('firebreak');break;}}
 // 2. a well among a cluster of flammable roofs with no water store near
 const wellOpen=g.state.buildings.some(b=>b.team===team&&b.type==='well'&&b.hp>0&&!g.finished(b)),W=BUILDINGS.well;
 if(!wellOpen&&W&&g.canAfford(team,{wood:W.wood,stone:W.stone})){
  const wet=new Map<Building,boolean>(),watered=(b:Building)=>{let w=wet.get(b);if(w===undefined)wet.set(b,w=suppression(g,b.x,b.z,team)>0);return w;}; // each roof is asked once a pass
  // Where no ground for a well was found the search is not made again for a while: it is long, and roofs seldom make way.
  const tried=dryRoofs.get(g.state)??new Map<number,number>();dryRoofs.set(g.state,tried);
  for(const c of mine){if((tried.get(c.id)??-Infinity)>g.state.time||watered(c))continue;
   const group=mine.filter(o=>Math.hypot(o.x-c.x,o.z-c.z)<=R.steward.clusterMetres);if(group.length<R.steward.wellCluster)continue;
   if(group.some(watered))continue;
   const cx=group.reduce((s,o)=>s+o.x,0)/group.length,cz=group.reduce((s,o)=>s+o.z,0)/group.length,spot=g.findDryFoundation('well',cx,cz,14);
   if(spot&&g.placeBuilding('well',spot.x,spot.z,team)){acts.push('well');break;}
   for(const o of group)tried.set(o.id,g.state.time+R.steward.wellAgainSeconds);}}
 // 3. rebuild a building lost to fire
 const done=rebuilt.get(g.state)??new Set<number>();rebuilt.set(g.state,done);
 for(const r of g.state.buildings){
  if(r.team!==team||r.stress?.state!=='collapsed'||r.stress.cause!=='burned in a fire'||done.has(r.id)||g.state.time-r.stress.since>R.steward.rebuildWindow)continue;
  if(g.state.buildings.some(o=>o!==r&&o.team===team&&o.type===r.type&&o.hp>0&&Math.hypot(o.x-r.x,o.z-r.z)<4))continue;
  done.add(r.id);if(g.placeBuilding(r.type,r.x,r.z,team)){acts.push('rebuild');break;}}
 return acts;
}

/* ---------------- tick ---------------- */
const last=new WeakMap<FireState,number>();
/** D2 tick: runs once per D1 check (it follows forces:fire). Disaster events, steward. */
export function tickFireResponse(g:Game,_dt:number){
 const f=g.state.fires;if(!f||last.get(f)===f.index)return;last.set(f,f.index);const step=f.index;
 tickDisasters(g,f);
 if(g.state.time>=(f.stewardAt??0)){f.stewardAt=g.state.time+R.steward.seconds;for(const team of stewardTeams(g))stewardPass(g,team);}
}
export function sanitizeResponse(r:Record<string,unknown>):{steward?:true;stewardAt?:number;hurt?:number;lostGoods?:number}{
 const o:{steward?:true;stewardAt?:number;hurt?:number;lostGoods?:number}={},fin=(n:unknown)=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=1e9;
 if(r.steward===true)o.steward=true;if(fin(r.stewardAt))o.stewardAt=r.stewardAt as number;if(fin(r.hurt))o.hurt=r.hurt as number;if(fin(r.lostGoods))o.lostGoods=r.lostGoods as number;return o;
}
import {sanitizeDisasters} from './fireDisasters';
setFireExtrasSanitizer(r=>({...sanitizeDisasters(r),...sanitizeResponse(r),...sanitizeStrategy(r)}));
