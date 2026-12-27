/** Moving a town. The new hall is founded like any other; once it stands the people's homes, stores and works are raised round it one after another, in the places they had
 *  round the old one where the ground allows, and each old one is taken down when its new one is up, so that nobody sleeps outside. Its timber and stone go into the next. */
import type {Game} from './sim';
import type {BldType,Building,GameState} from './types';
import {buildingCost} from './construction';
import {queueConstruction} from './constructionQueue';
import {isDependent} from './settlement';
import {lifeEvent} from './communities';
import {registerStateSanitizer,registerTickHook} from './extensions';

export type TownMove={from:number;to:number;at:number;/** still to be moved */left:number[];/** old and new, while the new one rises */pairs:[number,number][];moved:number;settled?:1};
export const TOWN_MOVE={/** metres round the old hall that go along */reach:95,least:45,every:4,atOnce:[2,8]} as const;
/** Bound to the water, the rock or the line they stand on: these are not carried off. */
const STAY=new Set<string>(['quarry','lumber','dock','bridge','well','cistern','watermill','palisade','stonewall','gate','trench','moat','townhall','cornerstone','grove','cairn','aqueduct','canal']);
/** Pulled down for their timber and stone when all is done. */
const STRIP=new Set<string>(['palisade','gate','lumber','watchtower']);
const FIRST=['hearth','hut','house','warehouse','farm','pen','dryrack','smokehouse','tailor','workshop'];
const st=(g:Game)=>g.state as GameState&{townMove?:TownMove};
const hallOf=(g:Game,id:number)=>g.state.buildings.find(b=>b.id===id&&b.team===0&&b.hp>0&&b.type==='townhall');
export const townMove=(g:Game)=>st(g).townMove;
export function townMoveIssue(g:Game,from:number):string|null{const h=hallOf(g,from);return !h||!g.finished(h)?'Choose a finished town hall':townMove(g)?'One town is already on the move':g.state.campMove&&!['complete','cancelled'].includes(g.state.campMove.phase)?'The camp is still moving':null;}
/** `site` is the hall just laid out for it. */
export function beginTownMove(g:Game,from:number,site:Building):{accepted:boolean;reason:string}{
 const why=townMoveIssue(g,from),old=hallOf(g,from);if(why||!old)return{accepted:false,reason:why??'No town'};
 const far=Math.hypot(site.x-old.x,site.z-old.z);if(site.type!=='townhall'||site.id===from||far<TOWN_MOVE.least)return{accepted:false,reason:'Choose ground further off'};
 const halls=g.state.buildings.filter(b=>b.team===0&&b.hp>0&&b.type==='townhall'&&b!==site),order=(b:Building)=>{const i=FIRST.indexOf(b.type);return i<0?FIRST.length:i;};
 const go=g.state.buildings.filter(b=>b.team===0&&b.hp>0&&!b.plannedCost&&!STAY.has(b.type)&&Math.hypot(b.x-old.x,b.z-old.z)<=TOWN_MOVE.reach&&!halls.some(h=>h!==old&&Math.hypot(b.x-h.x,b.z-h.z)<Math.hypot(b.x-old.x,b.z-old.z)));
 go.sort((a,b)=>order(a)-order(b)||Math.hypot(a.x-old.x,a.z-old.z)-Math.hypot(b.x-old.x,b.z-old.z)||a.id-b.id);
 st(g).townMove={from,to:site.id,at:g.state.time,left:go.map(b=>b.id),pairs:[],moved:0};queueConstruction(g,site,[]);return{accepted:true,reason:`The town will move: ${go.length} buildings go along`};
}
export function stopTownMove(g:Game){if(!townMove(g))return false;delete st(g).townMove;g.banner('The town stays as it is now',4);return true;}
/** The new hall takes over: seat, records and homes. */
function settle(g:Game,m:TownMove,hall:Building){
 const s=g.state.settlements;if(s){if(s.capital===m.from){s.capital=hall.id;s.halls=s.halls.filter(h=>h.hall!==hall.id);}for(const h of s.halls)h.routeRev=-1;}
 for(const u of g.state.units)if(u.team===0&&(u.homeHall===m.from||u.homeHall===undefined))u.homeHall=hall.id;
 const c=g.state.communities,was=c?.find(c=>c.hall===m.from),now=c?.find(c=>c.hall===hall.id);if(was&&now&&was.name)now.name=was.name;
 m.settled=1;lifeEvent(g,0,'The new hall stands. People begin to pack.',hall.x,hall.z);
}
function raise(g:Game,b:Building,x:number,z:number,hall:Building):Building|null{
 const near=g.placementValid(b.type,x,z,0)&&g.workBoard.connected(g,hall.x,hall.z+hall.d/2+2,x,z)?{x,z}:g.findOpenSpot(x,z,b.type,0)??g.findOpenSpot(hall.x,hall.z,b.type,0);if(!near)return null;
 const seen=new Set(g.state.buildings.map(o=>o.id)),size=b.type==='farm'?{w:b.w,d:b.d}:undefined;
 const type:BldType=b.type;if(!g.placeBuilding(type,near.x,near.z,0,size,undefined,false,0,undefined,true)&&!(size&&g.placeBuilding(type,near.x,near.z,0,undefined,undefined,false,0,undefined,true)))return null;
 const made=g.state.buildings.find(o=>!seen.has(o.id)&&o.team===0);if(made)queueConstruction(g,made,[]);return made??null;
}
const clock=new WeakMap<object,number>();
export function tickTownMove(g:Game){
 const m=townMove(g);if(!m)return;const due=clock.get(g.state)??0;if(g.state.time<due&&due-g.state.time<=TOWN_MOVE.every)return;clock.set(g.state,g.state.time+TOWN_MOVE.every);
 const hall=hallOf(g,m.to);if(!hall){delete st(g).townMove;g.banner('The new hall is gone. The town stays',5);return;}
 if(!g.finished(hall))return;if(!m.settled)settle(g,m,hall);
 const old=g.state.buildings.find(b=>b.id===m.from),find=(id:number)=>g.state.buildings.find(b=>b.id===id&&b.hp>0&&b.team===0);
 m.pairs=m.pairs.filter(([a,b])=>{const was=find(a),now=find(b);if(!now){if(was)m.left.push(a);return false;}if(!g.finished(now))return true;if(was)g.reclaimBuilding(was);m.moved++;return false;});
 let adults=0;for(const u of g.state.units)if(u.team===0&&u.hp>0&&u.type==='worker'&&!isDependent(g,u))adults++;
 const most=Math.max(TOWN_MOVE.atOnce[0],Math.min(TOWN_MOVE.atOnce[1],Math.floor(adults/6))),o=old??{x:hall.x,z:hall.z};
 for(let k=0;k<m.left.length&&m.pairs.length<most;){
  const b=find(m.left[k]);if(!b){m.left.splice(k,1);continue;}
  if(!g.finished(b)){m.left.splice(k,1);g.reclaimBuilding(b);continue;}
  if(!g.canAfford(0,buildingCost(b.type,g,0))){k++;continue;}
  const n=raise(g,b,hall.x+b.x-o.x,hall.z+b.z-o.z,hall);m.left.splice(k,1);if(n)m.pairs.push([b.id,n.id]);else if(b.type!=='farm')g.reclaimBuilding(b);
 }
 // Short of everything: the least needed is taken down first, and its timber raises the next.
 if(!m.pairs.length&&m.left.length){const b=find(m.left[m.left.length-1]);if(b&&!['hearth','hut','house'].includes(b.type)){g.reclaimBuilding(b);m.left.pop();}}
 if(m.left.length||m.pairs.length)return;
 if(old&&old.hp>0){for(const b of g.state.buildings)if(b.team===0&&b.hp>0&&STRIP.has(b.type)&&Math.hypot(b.x-old.x,b.z-old.z)<=TOWN_MOVE.reach&&Math.hypot(b.x-hall.x,b.z-hall.z)>TOWN_MOVE.least)g.reclaimBuilding(b);g.reclaimBuilding(old);}
 delete st(g).townMove;lifeEvent(g,0,'The town has moved.',hall.x,hall.z);g.banner('The town has moved',5);
}
registerTickHook('townMove',g=>tickTownMove(g));
registerStateSanitizer('townMove',(s:object)=>{const h=s as {townMove?:Partial<TownMove>},m=h.townMove;if(m===undefined)return;const id=(n:unknown)=>Number.isSafeInteger(n);if(!m||!id(m.from)||!id(m.to)||!Array.isArray(m.left)||!m.left.every(id)||!Array.isArray(m.pairs)||!m.pairs.every(p=>Array.isArray(p)&&p.length===2&&p.every(id))||!Number.isFinite(m.at)||!Number.isFinite(m.moved))delete h.townMove;});
