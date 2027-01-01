/** GETTING DOWN, COVER, AND THE HIGH VOLLEY. The same for every people and for the player.
 *  Who stands still under fire makes himself small: a gun that loads at the breech is fired lying down, one that loads at the muzzle from the knee, a bow from the knee behind something.
 *  A trunk, a rock, a wall's corner, a ditch or a tank between shooter and mark takes some of what is meant for him. Massed bows shoot high: farther, over friends and over cover, at a crowd rather than at a man. */
import type {Game} from '../sim';
import type {Building,Unit} from '../types';
import {unitCombatRole} from '../combatDoctrine';
import {formationOf} from '../combatDoctrine';
import {eachNear} from '../strike';
import {hash32} from '../skills';
import {isLeaving} from '../battleState';
import {moments} from '../strike';
import {registerStateSanitizer} from '../extensions';
import {FIREARMS} from './firearms';
import {reachOf} from '../armsSkill';
import {handOf} from '../fighterHands';

export const COVER={every:.25,/** seconds after the last shot at him that a man stays down */wary:9,/** an enemy on foot this near, and everyone is up */upAt:6.5,/** faster than this nobody is on his knees */still:.35,
 /** how tall a target he is */tall:{stand:1.9,kneel:1.25,prone:.55},/** what is left of a far shooter's chance, and the distance from which it counts in full */seen:{kneel:.72,prone:.45},far:22,near:6,
 /** how much steadier he shoots himself */steady:{kneel:1.12,prone:1.25},/** seconds to be on his feet again */rise:{kneel:.35,prone:1},/** splinters go over him */blast:{kneel:.85,prone:.5},
 /** share of the shots a thing takes that stands right before him; more of him is behind it when he is down */trunk:.42,rock:.5,wall:.6,ditch:.55,steel:.6,down:.2,most:.85,
 /** how far he goes for it, how often he looks, and how far from the enemy he wants to stay */seek:8,/** and who was told where to stand, so far */post:4,look:4,clear:13,
 /** arrows that come down this steeply fall behind it */steep:.75} as const;
export const LOFT={/** the slope it leaves at */slope:1.28,/** how much farther it carries */reach:1.25,/** too near for it */least:15,/** so many bows together, and so many marks in a heap, before anyone does it unasked */bows:5,heap:6,/** how wide it falls for each metre, for a beginner; what a master takes off */wide:.165,skill:.06} as const;
const C=COVER;
export type Posture='kneel'|'prone';
const foot=(u:Unit)=>!u.boat&&!u.wallStand&&u.gunId===undefined&&!u.prisoner&&!u.floored&&!u.ride&&u.type!=='tank'&&unitCombatRole(u)!=='mounted'&&unitCombatRole(u)!=='artillery';
const bowman=(u:Unit)=>(u.type==='archer'||u.type==='ranger')&&u.range>=8&&!u.bowAside;
const gunner=(u:Unit)=>unitCombatRole(u)==='gun'&&u.range>=8&&!u.bowAside;
export const shootsOnFoot=(u:Unit)=>foot(u)&&(bowman(u)||gunner(u));
/** A muzzle-loader cannot be filled lying down, and a bow needs room for its lower limb. */
const mayLie=(u:Unit)=>{if(bowman(u))return false;const f=u.firearm?FIREARMS[u.firearm]:undefined;return !f||f.held!==undefined;};

// -- what stands about ------------------------------------------------------------------------------------------------
type Thing={x:number;z:number;r:number;worth:number;left:()=>boolean};
const CELL=8,key=(x:number,z:number)=>Math.floor(x/CELL)*8192+Math.floor(z/CELL);
const maps=new WeakMap<Game,{at:number;cells:Map<number,Thing[]>}>();
function things(g:Game):Map<number,Thing[]>{
 const old=maps.get(g),t=g.state.time;if(old&&t>=old.at&&t-old.at<30)return old.cells;
 const cells=new Map<number,Thing[]>(),put=(k:Thing)=>{const c=key(k.x,k.z),l=cells.get(c);if(l)l.push(k);else cells.set(c,[k]);};
 const s=g.state;for(const o of s.trees??[])if(o.amount>0)put({x:o.x,z:o.z,r:.38,worth:C.trunk,left:()=>o.amount>0});
 for(const list of [s.stones,s.copper,s.iron])for(const o of list??[])if(o.amount>0)put({x:o.x,z:o.z,r:.75,worth:C.rock,left:()=>o.amount>0});
 maps.set(g,{at:t,cells});return cells;
}
function eachThing(g:Game,x:number,z:number,r:number,f:(t:Thing)=>void){
 const m=things(g),a=Math.floor((x-r)/CELL),b=Math.floor((x+r)/CELL),c=Math.floor((z-r)/CELL),d=Math.floor((z+r)/CELL);
 for(let i=a;i<=b;i++)for(let j=c;j<=d;j++)for(const t of m.get(i*8192+j)??[])if(t.left()&&(t.x-x)**2+(t.z-z)**2<=r*r)f(t);
}
type Spot={x:number;z:number;at:number;list:Thing[];builds:Building[]};
const spots=new WeakMap<Unit,Spot>();
function around(g:Game,u:Unit):Spot{
 const o=spots.get(u),t=g.state.time;if(o&&Math.abs(o.x-u.x)<.25&&Math.abs(o.z-u.z)<.25&&t>=o.at&&t-o.at<6)return o;
 const s:Spot={x:u.x,z:u.z,at:t,list:[],builds:[]};eachThing(g,u.x,u.z,2.6,k=>s.list.push(k));
 for(const b of g.state.buildings)if(b.hp>0&&Math.abs(b.x-u.x)<b.w/2+2&&Math.abs(b.z-u.z)<b.d/2+2&&g.finished(b)&&(b.type==='trench'||g.solidBuilding(b)))s.builds.push(b);
 spots.set(u,s);return s;
}
/** 0..1: the share of what comes from (x,z) that something before him takes. */
export function coverFrom(g:Game,t:Unit,x:number,z:number):number{
 if(!foot(t))return 0;const d=Math.hypot(x-t.x,z-t.z);if(d<4)return 0;const fx=(x-t.x)/d,fz=(z-t.z)/d,s=around(g,t);let best=0;
 const look=(kx:number,kz:number,r:number,worth:number)=>{const a=(kx-t.x)*fx+(kz-t.z)*fz;if(a>.1&&a<r+1.9&&Math.abs((kx-t.x)*fz-(kz-t.z)*fx)<r+.2)best=Math.max(best,worth);};
 for(const k of s.list)if(k.left())look(k.x,k.z,k.r,k.worth);
 for(const b of s.builds){if(b.hp<=0)continue;
  if(b.type==='trench'){if(Math.abs(b.x-t.x)<b.w/2&&Math.abs(b.z-t.z)<b.d/2)best=Math.max(best,C.ditch);continue;}
  for(const q of [.5,1,1.5])if(Math.abs(t.x+fx*q-b.x)<b.w*.45&&Math.abs(t.z+fz*q-b.z)<b.d*.45){best=Math.max(best,C.wall);break;}}
 if(best<C.steel&&(g.tribe(t.team)?.age??0)>=7)eachNear(g,t.x+fx*2,t.z+fz*2,2.6,o=>{if(o.type==='tank'&&o.hp>0)look(o.x,o.z,1.3,C.steel);});
 return best?Math.min(C.most,best+(t.posture?C.down:0)):0;
}
/** What is left of a shooter's chance at this one: how small he has made himself. */
export function smallness(t:Unit,d:number):number{const p=t.posture;if(!p)return 1;const k=Math.max(0,Math.min(1,(d-C.near)/(C.far-C.near)));return 1-(1-C.seen[p])*k;}
/** The same with what stands before him. */
export const exposure=(g:Game,t:Unit,x:number,z:number)=>smallness(t,Math.hypot(t.x-x,t.z-z))*(1-coverFrom(g,t,x,z));
export const steadied=(u:Unit|Building)=>u.kind==='unit'&&u.posture?C.steady[u.posture]:1;
export const bodyTall=(u:Unit)=>C.tall[u.posture??'stand'];
/** An arrow that flies in flat may end in the trunk. */
export function arrowStopped(g:Game,t:Unit,x:number,z:number,vx:number,vy:number,vz:number):boolean{
 if(-vy>C.steep*Math.hypot(vx,vz))return false;const c=coverFrom(g,t,x,z);
 return c>0&&hash32(g.state.seed|0,t.id*13,Math.round(g.state.time*50))/4294967296<c;
}

// -- up and down --------------------------------------------------------------------------------------------------------
const clocks=new WeakMap<Game,number>(),was=new WeakMap<Unit,{x:number;z:number;t:number}>(),rising=new WeakMap<Unit,number>();
const lower=(u:Unit,p:Posture|undefined)=>{if(u.posture===p)return;if(p)u.posture=p;else delete u.posture;rising.delete(u);};
/** Once in a while: who is down, who gets up, and who shoots high. */
export function tickCover(g:Game):void{
 const t=g.state.time,last=clocks.get(g)??-1;if(t>=last&&t-last<C.every)return;clocks.set(g,t);
 for(const u of g.state.units){
  if(!u.posture&&!u.lofting&&u.range<8&&!u.stance)continue;
  const p=was.get(u),dt=p?t-p.t:0,pace=p&&dt>0&&dt<2?Math.hypot(u.x-p.x,u.z-p.z)/dt:0;was.set(u,{x:u.x,z:u.z,t});
  const h=handOf(u);if(h){lower(u,h.crouch?h.prone?'prone':'kneel':undefined);continue;}
  if(u.hp<=0||!foot(u)||u.rout||u.withdraw||u.type==='worker'&&!u.militia){lower(u,undefined);if(u.lofting)delete u.lofting;continue;}
  const mark=u.target?.kind==='unit'&&u.target.hp>0?u.target:undefined,d=mark?Math.hypot(mark.x-u.x,mark.z-u.z):Infinity;
  if(bowman(u)){const high=!!mark&&d>=LOFT.least&&(!!u.highShot||highPays(g,u,mark));if(high)u.lofting=true;else if(u.lofting)delete u.lofting;}
  if(pace>C.still){lower(u,undefined);continue;}
  let near=false;eachNear(g,u.x,u.z,C.upAt,o=>{near||=o.team!==u.team&&o.range<8&&!isLeaving(o)&&o.hp>0&&(o.militia||o.type!=='worker')&&g.isFoe(u.team,o.team);});if(near){lower(u,undefined);continue;}
  if(u.stance){lower(u,u.lofting?undefined:u.stance==='prone'&&(u.range<8||!mayLie(u))?'kneel':u.stance);continue;}
  const m=moments.get(u),shot=!!m&&t-Math.max(m.shotAt??-1e9,m.hurtAt)<C.wary,fights=!!mark&&u.order==='attack'&&d<=reachOf(u)+2;
  if(!shootsOnFoot(u)||!shot&&!fights){lower(u,undefined);continue;}
  const from=mark??g.state.units.find(o=>o.id===(m?.shotBy??m?.hurtBy)),hid=!!from&&coverFrom(g,u,from.x,from.z)>0;
  if(bowman(u)){lower(u,hid&&!u.lofting?'kneel':undefined);continue;}
  lower(u,mayLie(u)?(shot||fights&&d>16?'prone':'kneel'):hid||shot&&!formationOf(g,u)?'kneel':undefined);
 }
}
/** Nobody runs from his knees. True while this one is still getting to his feet. */
export function gettingUp(g:Game,u:Unit):boolean{
 if(!u.posture||handOf(u)||!(u.rout||u.withdraw||u.order==='move'||u.order==='attackmove'))return false;
 const t=g.state.time,at=rising.get(u);if(at===undefined||at-t>2){rising.set(u,t+C.rise[u.posture]);u.vx=u.vz=0;return true;}
 if(t<at){u.vx=u.vz=0;return true;}lower(u,undefined);return false;
}
// -- going for it ---------------------------------------------------------------------------------------------------------
const goes=new WeakMap<Unit,{x:number;z:number;until:number;look:number}>();
/** A shooter in loose order, with the mark in reach and shots coming in, steps behind what is near. */
export function coverAI(g:Game,u:Unit,dt:number):boolean{
 if(u.order!=='attack'||u.target?.kind!=='unit'||!shootsOnFoot(u)||u.stance||u.holdFire||u.lofting||u.firearm==='machineGun')return false;
 const t=g.state.time,mark=u.target,o=goes.get(u);
 if(o&&t<o.until&&o.until-t<6){const d=Math.hypot(o.x-u.x,o.z-u.z);if(d>.45&&Math.hypot(mark.x-u.x,mark.z-u.z)>C.clear-3){const x=u.tx,z=u.tz,k=u.order;lower(u,undefined);u.tx=o.x;u.tz=o.z;u.order='move';g.steer(u,dt,1.2);u.tx=x;u.tz=z;u.order=k;u.workReason='Taking cover';return true;}o.until=0;u.facing=Math.atan2(mark.x-u.x,mark.z-u.z);return false;}
 if(o&&t>=o.look-C.look&&t<o.look)return false;
 const m=moments.get(u);if(!m||t-Math.max(m.shotAt??-1e9,m.hurtAt)>C.wary)return false;
 const n={x:0,z:0,until:0,look:t+C.look*(.8+(u.id%5)*.1)};goes.set(u,n);
 const f=formationOf(g,u);if(f&&f.kind!=='loose'&&!mayLie(u))return false; // a rank does not scatter behind trees; who can lie down fights in open order anyway
 const d0=Math.hypot(mark.x-u.x,mark.z-u.z),reach=reachOf(u);if(d0<C.clear||d0>reach+1||coverFrom(g,u,mark.x,mark.z)>0)return false;
 let best=Infinity;const tryAt=(kx:number,kz:number,out:number)=>{const q=Math.hypot(kx-mark.x,kz-mark.z)||1,x=kx+(kx-mark.x)/q*out,z=kz+(kz-mark.z)/q*out,far=Math.hypot(x-mark.x,z-mark.z),way=Math.hypot(x-u.x,z-u.z);
  if(far<C.clear||far>reach-.5||way>(u.playerTactical?.mode==='post'?C.post:C.seek)||way>=best||!g.walkable(x,z)||!g.canStep(u,x,z)&&way<1)return;let taken=false;eachNear(g,x,z,.9,e=>{taken||=e!==u;});if(taken)return;
  for(const e of claims(g))if(e.id!==u.id&&(e.x-x)**2+(e.z-z)**2<1)return;best=way;n.x=x;n.z=z;};
 eachThing(g,u.x,u.z,C.seek,k=>tryAt(k.x,k.z,k.r+.55));
 if(best<Infinity){n.until=t+5;claims(g).push({id:u.id,x:n.x,z:n.z,until:n.until});}
 return false;
}
type Claim={id:number;x:number;z:number;until:number};
const claimed=new WeakMap<Game,Claim[]>();
function claims(g:Game):Claim[]{let l=claimed.get(g);if(!l)claimed.set(g,l=[]);const t=g.state.time;if(l.some(c=>c.until<t||c.until-t>6))l.splice(0,l.length,...l.filter(c=>c.until>=t&&c.until-t<=6));return l;}

// -- the high volley --------------------------------------------------------------------------------------------------------
/** Unasked, bows go up when many shoot together at a heap with none of their own in it. */
function highPays(g:Game,u:Unit,t:Unit):boolean{
 let bows=0,heap=0,own=false;eachNear(g,u.x,u.z,7,o=>{if(o.team===u.team&&bowman(o)&&o.order==='attack')bows++;});if(bows<LOFT.bows)return false;
 eachNear(g,t.x,t.z,5,o=>{if(o.team===u.team)own=true;else if(g.isFoe(u.team,o.team))heap++;});return !own&&heap>=LOFT.heap;
}
/** Where a high shot falls. */
export const loftSpread=(skill:number,d:number,aim:number)=>(LOFT.wide-LOFT.skill*skill)*d/Math.max(.45,Math.min(1,aim));
export const loftPace=(d:number)=>Math.sqrt(9.8*d/(2*LOFT.slope));

// -- the word ------------------------------------------------------------------------------------------------------------------
export type StanceWord='down'|'up'|'high'|'flat';
export function tellStance(units:readonly Unit[],w:StanceWord,kneel=false):number{
 let n=0;for(const u of units){if(u.hp<=0)continue;if(w==='high'||w==='flat'){if(!bowman(u))continue;if(w==='high')u.highShot=true;else delete u.highShot;n++;continue;}
  if(!foot(u))continue;if(w==='down')u.stance=kneel?'kneel':'prone';else delete u.stance;n++;}
 return n;
}
export const stancesOf=(units:readonly Unit[])=>{let foots=0,down=0,bows=0,high=0;for(const u of units)if(u.hp>0){if(foot(u)){foots++;if(u.stance)down++;}if(bowman(u)){bows++;if(u.highShot)high++;}}return{foots,down,bows,high};};
registerStateSanitizer('cover',(s:object)=>{for(const u of (s as {units?:Unit[]}).units??[]){if(!u)continue;for(const k of ['posture','stance'] as const)if(u[k]!==undefined&&u[k]!=='kneel'&&u[k]!=='prone')delete u[k];for(const k of ['lofting','highShot'] as const)if(u[k]!==undefined&&u[k]!==true)delete u[k];}});
