/** Moving a town. The new hall is founded like any other; once it stands the people's homes, stores and works are raised round it one after another, in the places they had
 *  round the old one where the ground allows, and each old one is taken down when its new one is up, so that nobody sleeps outside. Its timber and stone go into the next. */
import type {Game} from './sim';
import type {BldType,Building,GameState} from './types';
import {buildingCost} from './construction';
import {queueConstruction} from './constructionQueue';
import {isDependent} from './settlement';
import {availableToPlanner} from './workCommitments';
import {lifeEvent} from './communities';
import {registerStateSanitizer,registerTickHook} from './extensions';

export type TownMove={from:number;to:number;at:number;/** still to be moved */left:number[];/** old and new, while the new one rises */pairs:[number,number][];moved:number;settled?:1;/** they leave because of the raids */fled?:1};
export const TOWN_MOVE={/** metres round the old hall that go along */reach:95,least:45,every:4,atOnce:[2,8]} as const;
/** Bound to the water, the rock or the line they stand on: these are not carried off. */
const STAY=new Set<string>(['quarry','lumber','dock','bridge','well','cistern','watermill','palisade','stonewall','gate','trench','moat','townhall','cornerstone','grove','cairn','aqueduct','canal']);
/** Pulled down for their timber and stone when all is done. */
const STRIP=new Set<string>(['palisade','gate','lumber','watchtower']);
/** Left where they are even by those who flee. */
const KEEP=new Set<string>(['bridge','cairn','graves','grove','canal','aqueduct','quarry']);
/** Nothing new is begun in a place that is being given up. */
export function leavingIssue(g:Game,team:number,x:number,z:number):string|null{const m=townMove(g,team);if(!m||team===0&&!m.fled)return null;const o=g.state.buildings.find(b=>b.id===m.from),n=g.state.buildings.find(b=>b.id===m.to);if(!o||!n)return null;const d=Math.hypot(x-o.x,z-o.z);return d<=TOWN_MOVE.reach&&d<Math.hypot(x-n.x,z-n.z)?'The town is leaving this place':null;}
/** Home, once the new hall stands. */
export const movedHome=(g:Game,team:number):Building|undefined=>{const m=townMove(g,team);return m?.settled?hallOf(g,m.to,team):undefined;};
const FIRST=['hearth','hut','house','warehouse','farm','pen','dryrack','smokehouse','tailor','workshop'];
const st=(g:Game)=>g.state as GameState&{townMove?:TownMove;/** other peoples on the move */townMoves?:Record<string,TownMove>};
const drop=(g:Game,team:number)=>{if(team===0)delete st(g).townMove;else if(st(g).townMoves){delete st(g).townMoves![team];if(!Object.keys(st(g).townMoves!).length)delete st(g).townMoves;}};
const hallOf=(g:Game,id:number,team:number)=>g.state.buildings.find(b=>b.id===id&&b.team===team&&b.hp>0&&b.type==='townhall');
export const townMove=(g:Game,team=0):TownMove|undefined=>team===0?st(g).townMove:st(g).townMoves?.[team];
export function townMoveIssue(g:Game,from:number,team=0):string|null{const h=hallOf(g,from,team);return !h||!g.finished(h)?'Choose a finished town hall':townMove(g,team)?'One town is already on the move':team===0&&g.state.campMove&&!['complete','cancelled'].includes(g.state.campMove.phase)?'The camp is still moving':null;}
/** `site` is the hall just laid out for it. */
/** Hands for a site: the player's people queue it, others send whoever is free. */
function crew(g:Game,b:Building,team:number){
 if(team===0){queueConstruction(g,b,[]);return;}
 const hall=b.type==='townhall',at=g.state.units.filter(u=>u.team===team&&u.hp>0&&u.order==='build'&&u.node===b).length,want=hall?Math.max(3,Math.min(8,Math.floor(g.popNow(team)/4))):2;if(at>=want)return;
 const free=g.state.units.filter(u=>u.team===team&&u.hp>0&&u.type==='worker'&&!u.militia&&!u.carry&&!isDependent(g,u)&&availableToPlanner(u)).sort((x,y)=>Math.hypot(x.x-b.x,x.z-b.z)-Math.hypot(y.x-b.x,y.z-b.z)).slice(0,want-at);
 for(const u of free){g.interruptMission(u);u.job=null;u.order='build';u.node=b;u.tx=b.x;u.tz=b.z;u.workReason='Building where the town is going';}
}
export function beginTownMove(g:Game,from:number,site:Building,team=0,fled=false):{accepted:boolean;reason:string}{
 const why=townMoveIssue(g,from,team),old=hallOf(g,from,team);if(why||!old)return{accepted:false,reason:why??'No town'};
 const far=Math.hypot(site.x-old.x,site.z-old.z);if(site.type!=='townhall'||site.id===from||far<TOWN_MOVE.least)return{accepted:false,reason:'Choose ground further off'};
 const halls=g.state.buildings.filter(b=>b.team===team&&b.hp>0&&b.type==='townhall'&&b!==site),order=(b:Building)=>{const i=FIRST.indexOf(b.type);return i<0?FIRST.length:i;};
 const go=g.state.buildings.filter(b=>b.team===team&&b.hp>0&&!b.plannedCost&&!STAY.has(b.type)&&Math.hypot(b.x-old.x,b.z-old.z)<=TOWN_MOVE.reach&&!halls.some(h=>h!==old&&Math.hypot(b.x-h.x,b.z-h.z)<Math.hypot(b.x-old.x,b.z-old.z)));
 go.sort((a,b)=>order(a)-order(b)||Math.hypot(a.x-old.x,a.z-old.z)-Math.hypot(b.x-old.x,b.z-old.z)||a.id-b.id);
 const m:TownMove={from,to:site.id,at:g.state.time,left:go.map(b=>b.id),pairs:[],moved:0,...(fled?{fled:1 as const}:{})};if(team===0)st(g).townMove=m;else (st(g).townMoves??={})[team]=m;crew(g,site,team);return{accepted:true,reason:`The town will move: ${go.length} buildings go along`};
}
export function stopTownMove(g:Game){if(!townMove(g))return false;drop(g,0);g.banner('The town stays as it is now',4);return true;}
/** The new hall takes over: seat, records and homes. */
function settle(g:Game,m:TownMove,hall:Building,team:number){
 const s=g.state.settlements;if(s&&team===0){if(s.capital===m.from){s.capital=hall.id;s.halls=s.halls.filter(h=>h.hall!==hall.id);}for(const h of s.halls)h.routeRev=-1;}
 for(const u of g.state.units)if(u.team===team&&(u.homeHall===m.from||u.homeHall===undefined))u.homeHall=hall.id;
 const c=g.state.communities,was=c?.find(c=>c.hall===m.from),now=c?.find(c=>c.hall===hall.id);if(was&&now&&was.name)now.name=was.name;
 m.settled=1;if(team===0)lifeEvent(g,0,'The new hall stands. People begin to pack.',hall.x,hall.z);
}
function raise(g:Game,b:Building,x:number,z:number,hall:Building,team:number):Building|null{
 const near=g.placementValid(b.type,x,z,team)&&g.workBoard.connected(g,hall.x,hall.z+hall.d/2+2,x,z)?{x,z}:g.findOpenSpot(x,z,b.type,team)??g.findOpenSpot(hall.x,hall.z,b.type,team);if(!near)return null;
 const seen=new Set(g.state.buildings.map(o=>o.id)),size=b.type==='farm'?{w:b.w,d:b.d}:undefined;
 const type:BldType=b.type;if(!g.placeBuilding(type,near.x,near.z,team,size,undefined,false,0,undefined,true)&&!(size&&g.placeBuilding(type,near.x,near.z,team,undefined,undefined,false,0,undefined,true)))return null;
 const made=g.state.buildings.find(o=>!seen.has(o.id)&&o.team===team);if(made)crew(g,made,team);return made??null;
}
const clock=new WeakMap<object,number>();
export function tickTownMove(g:Game){
 const s=st(g);if(!s.townMove&&!s.townMoves)return;const due=clock.get(g.state)??0;if(g.state.time<due&&due-g.state.time<=TOWN_MOVE.every)return;clock.set(g.state,g.state.time+TOWN_MOVE.every);
 if(s.townMove)advance(g,s.townMove,0);for(const k of Object.keys(s.townMoves??{})){const m=s.townMoves?.[k];if(m)advance(g,m,Number(k));}
}
function advance(g:Game,m:TownMove,team:number){
 const hall=hallOf(g,m.to,team);if(!hall||!g.tribe(team)?.alive){drop(g,team);if(team===0)g.banner('The new hall is gone. The town stays',5);return;}
 if(!g.finished(hall)){if(team!==0)crew(g,hall,team);return;}if(!m.settled)settle(g,m,hall,team);
 const old=g.state.buildings.find(b=>b.id===m.from&&b.team===team),find=(id:number)=>g.state.buildings.find(b=>b.id===id&&b.hp>0&&b.team===team);
 m.pairs=m.pairs.filter(([a,b])=>{const was=find(a),now=find(b);if(!now){if(was)m.left.push(a);return false;}if(!g.finished(now)){if(team!==0)crew(g,now,team);return true;}if(was)g.reclaimBuilding(was);m.moved++;return false;});
 let adults=0;for(const u of g.state.units)if(u.team===team&&u.hp>0&&u.type==='worker'&&!isDependent(g,u))adults++;
 const most=Math.max(TOWN_MOVE.atOnce[0],Math.min(TOWN_MOVE.atOnce[1],Math.floor(adults/6))),o=old??{x:hall.x,z:hall.z};
 for(let k=0;k<m.left.length&&m.pairs.length<most;){
  const b=find(m.left[k]);if(!b){m.left.splice(k,1);continue;}
  if(!g.finished(b)){m.left.splice(k,1);g.reclaimBuilding(b);continue;}
  if(!g.canAfford(team,buildingCost(b.type,g,team))){k++;continue;}
  const n=raise(g,b,hall.x+b.x-o.x,hall.z+b.z-o.z,hall,team);m.left.splice(k,1);if(n)m.pairs.push([b.id,n.id]);else if(b.type!=='farm')g.reclaimBuilding(b);
 }
 // Short of everything: the least needed is taken down first, and its timber raises the next.
 if(!m.pairs.length&&m.left.length){const b=find(m.left[m.left.length-1]);if(b&&!['hearth','hut','house'].includes(b.type)){g.reclaimBuilding(b);m.left.pop();}}
 if(m.left.length||m.pairs.length)return;
 // Whoever flees leaves nothing standing that hands can carry off, what was raised since included.
 if(m.fled||team!==0)for(const b of [...g.state.buildings])if(b.team===team&&b.hp>0&&b!==old&&!KEEP.has(b.type)&&b.type!=='townhall'&&Math.hypot(b.x-o.x,b.z-o.z)<=TOWN_MOVE.reach&&Math.hypot(b.x-hall.x,b.z-hall.z)>TOWN_MOVE.least)g.reclaimBuilding(b);
 if(old&&old.hp>0){for(const b of [...g.state.buildings])if(b.team===team&&b.hp>0&&STRIP.has(b.type)&&Math.hypot(b.x-old.x,b.z-old.z)<=TOWN_MOVE.reach&&Math.hypot(b.x-hall.x,b.z-hall.z)>TOWN_MOVE.least)g.reclaimBuilding(b);g.reclaimBuilding(old);}
 drop(g,team);lifeEvent(g,team,team===0?'The town has moved.':`${g.tribe(team).name} have moved their town`,hall.x,hall.z);if(team===0)g.banner('The town has moved',5);
}
registerTickHook('townMove',g=>tickTownMove(g));
registerStateSanitizer('townMove',(s:object)=>{const h=s as {townMove?:Partial<TownMove>;townMoves?:Record<string,Partial<TownMove>>},id=(n:unknown)=>Number.isSafeInteger(n),bad=(m:Partial<TownMove>|undefined)=>!m||!id(m.from)||!id(m.to)||!Array.isArray(m.left)||!m.left.every(id)||!Array.isArray(m.pairs)||!m.pairs.every(p=>Array.isArray(p)&&p.length===2&&p.every(id))||!Number.isFinite(m.at)||!Number.isFinite(m.moved);if(h.townMove!==undefined&&bad(h.townMove))delete h.townMove;if(h.townMoves!==undefined){if(!h.townMoves||typeof h.townMoves!=='object')delete h.townMoves;else for(const k of Object.keys(h.townMoves))if(!/^\d+$/.test(k)||bad(h.townMoves[k]))delete h.townMoves[k];}});
