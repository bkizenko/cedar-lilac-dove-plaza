import type {Game} from '../sim';
import type {Building,Unit} from '../types';
import {hash32} from '../skills';
import {supplyApproach,supplyDrops} from '../campAnchor';
import {eachNear} from '../strike';
import {pileFor,takeFrom} from './piles';
import {SIDE_GUNS,SIDE_GUN_KINDS,validGunLoadSpent,type SideGunKind} from './firearms';

/** A bowman carries a quiver, not an endless one. Arrows are made from a stone or flint and a stick of wood, lie where they fall, and are gathered up again;
 *  whoever has none left goes for more, or draws a knife when the enemy is upon them. The same for every people. */
export const QUIVER_RULES={full:24,/** made at one sitting */batch:12,/** goes looking for more at this many */low:5,
 /** share that can be used again after a miss, and after a hit */missKeeps:.7,hitKeeps:.35,/** how long they lie before they are lost in the grass */lieSeconds:500,cell:1.4,mostPlaces:320,
 /** as far as a bowman walks for fallen arrows, and for the store */gatherMeters:18,/** what lies behind him counts as this much farther */turnMeters:5,/** what one stoop takes up, and how long it lasts */sweepMeters:2.6,stoopSeconds:.5,storeMeters:130,/** nobody looks for arrows with a fighter this near */foeMeters:14,
 knife:{range:1.7,dmg:6,rof:1.1},/** kept in the stores for each bow and each tower */perBow:24,perTower:30} as const;
const R=QUIVER_RULES;
export type FallenArrows={x:number;z:number;n:number;at:number;/** loads for a gun, from the belt of one who fell */gun?:true};
/** What the bow was before the knife came out. */
export type BowAside={range:number;dmg:number;rof:number;/** a pistol came out, not a blade */gun?:SideGunKind};
type S={fallenArrows?:FallenArrows[]};
const st=(g:Game)=>g.state as S;
const items=(g:Game,team:number)=>{const t=g.tribe(team);return t?(t.items??={}):undefined;};
export const bowman=(u:Pick<Unit,'type'|'fullWeaponKit'>)=>u.type==='archer'||u.type==='ranger'||!!u.fullWeaponKit;
/** Gunners count their loads the same way; theirs are powder and ball, from the powder store, and nothing of them can be gathered up again. */
export const gunner=(u:Pick<Unit,'type'|'fullWeaponKit'>)=>(u.type==='arquebusier'||u.type==='rifleman')&&!u.fullWeaponKit;
export const LOADS_PER_POWDER=12;
const supply=(s:Partial<Record<string,number>>|undefined,u:Unit)=>gunner(u)?Math.floor(s?.gunpowder??0)*LOADS_PER_POWDER:Math.floor(s?.arrows??0);
/** Never counted yet means a full quiver. */
export const arrowsOf=(u:Unit)=>u.arrows??R.full;
export function drawKnife(u:Unit,arm:{range:number;dmg:number;rof:number;gun?:SideGunKind}=R.knife){
 if(u.fullWeaponKit)return;if(u.bowAside){if(u.bowAside.gun===arm.gun)return;/* from pistol to blade, or back */if(arm.gun)u.bowAside.gun=arm.gun;else delete u.bowAside.gun;u.range=arm.range;u.dmg=arm.dmg;u.rof=arm.rof;return;}
 if(u.range<8)return;u.bowAside={range:u.range,dmg:u.dmg,rof:u.rof,...(arm.gun?{gun:arm.gun}:{})};u.range=arm.range;u.dmg=arm.dmg;u.rof=arm.rof;}
const SHOOTERS:ReadonlySet<string>=new Set(['archer','ranger','arquebusier','rifleman']);
export function takeUpBow(u:Unit){const b=u.bowAside;if(!b)return;delete u.bowAside;if(!SHOOTERS.has(u.type))return;u.range=b.range;u.dmg=b.dmg;u.rof=b.rof;}
/** Rounds left for the pistol at the belt. Filled up whenever the belt is. */
const maxSidearmRounds=Math.max(...Object.values(SIDE_GUNS).map(gun=>gun.own??0));
export function pistolRounds(u:Unit,kind:SideGunKind){
 const capacity=SIDE_GUNS[kind].own??0;
 return Math.min(u.sidearmRounds??capacity,capacity);
}
export function spendPistol(u:Unit,kind:SideGunKind){
 const n=pistolRounds(u,kind);if(n<=0)return false;
 u.sidearmRounds=n-1;return true;
}
/** One arrow off the back. False when there is none. */
export function spendArrow(u:Unit):boolean{const n=arrowsOf(u);if(n<=0){drawKnife(u);return false;}u.arrows=n-1;if(!u.arrows)delete u.gunLoadSpent;return true;}
export function loadBelt(u:Unit,n:number){delete u.sidearmRounds;u.arrows=n;delete u.gunLoadSpent;}
export function giveArrows(u:Unit,n:number){const loads=Math.min(R.full,(u.arrows??0)+n);delete u.sidearmRounds;u.arrows=loads;if(loads>0)takeUpBow(u);}
/** From the stores into the quiver. */
export function fillQuiver(g:Game,u:Unit):number{
 const s=items(g,u.team),want=R.full-arrowsOf(u);if(!s||want<=0)return 0;if(gunner(u)){const lots=Math.min(Math.floor(want/LOADS_PER_POWDER),Math.floor(s.gunpowder??0));if(lots<=0)return 0;s.gunpowder!-=lots;giveArrows(u,lots*LOADS_PER_POWDER);return lots*LOADS_PER_POWDER;}
 const n=Math.min(want,Math.floor(s.arrows??0));if(n<=0)return 0;s.arrows!-=n;giveArrows(u,n);return n;
}
export function emptyQuiver(g:Game,u:Unit){const s=items(g,u.team);if(s&&(u.arrows??0)>0&&gunner(u))s.gunpowder=(s.gunpowder??0)+Math.floor((u.arrows!-Number(!!u.gunLoadSpent))/LOADS_PER_POWDER);else if(s&&(u.arrows??0)>0)s.arrows=(s.arrows??0)+u.arrows!;delete u.arrows;delete u.gunLoadSpent;delete u.bowAside;}
/** Lies where it fell, if it is still an arrow. */
export function layArrow(g:Game,x:number,z:number,hit:boolean,n=1,gun=false){
 const list=st(g).fallenArrows??=[],now=g.state.time;if(n===1&&hash32(Math.round(x*50),Math.round(z*50),Math.round(now*20))/4294967296>(hit?R.hitKeeps:R.missKeeps))return;
 if(g.height(x,z)<g.waterAt(x,z))return;
 const near=list.find(p=>!!p.gun===gun&&Math.abs(p.x-x)<R.cell&&Math.abs(p.z-z)<R.cell);if(near){near.n=Math.min(60,near.n+n);near.at=now;return;}
 list.push({x,z,n,at:now,...(gun?{gun:true as const}:{})});if(list.length>R.mostPlaces)list.splice(0,list.length-R.mostPlaces);
}
/** The quiver of one who fell is there for whoever holds the field. */
export function dropQuiver(g:Game,u:Unit){const back=(u as Unit&{sheaf?:number}).sheaf??0;if(back>0&&(bowman(u)||gunner(u)))layArrow(g,u.x+.5,u.z,false,Math.ceil(back*.6),gunner(u));if((bowman(u)||gunner(u))&&arrowsOf(u)>1)layArrow(g,u.x,u.z,false,Math.ceil(arrowsOf(u)*.6),gunner(u));}
/** Walking over it is enough for whoever is moved by the player's own hand: what lies there, what stands on the cart, what is in the store. */
export function gatherHere(g:Game,u:Unit):number{
 const gun=gunner(u),was=arrowsOf(u);if(!gun&&!bowman(u)||was>=R.full)return 0;const list=st(g).fallenArrows??[];
 for(let i=list.length-1;i>=0&&arrowsOf(u)<R.full;i--){const p=list[i];if(!!p.gun!==gun||Math.hypot(p.x-u.x,p.z-u.z)>1.8)continue;const n=Math.min(p.n,R.full-arrowsOf(u));giveArrowsKeep(u,n);p.n-=n;if(p.n<=0)list.splice(i,1);}
 if(arrowsOf(u)<R.full){const p=pileFor(g,u,gun,2.6);if(p)giveArrowsKeep(u,takeFrom(p,gun,R.full-arrowsOf(u)));}
 if(arrowsOf(u)<=R.full-LOADS_PER_POWDER&&supply(items(g,u.team),u)>=1&&supplyDrops(g,u.team).some(d=>Math.hypot(d.x-u.x,d.z-u.z)<5))fillQuiver(g,u);
 return arrowsOf(u)-was;
}
/** More at the belt, and the same weapon in the hand. */
function giveArrowsKeep(u:Unit,n:number){delete u.sidearmRounds;u.arrows=Math.min(R.full,arrowsOf(u)+n);}
type Errand={x:number;z:number;to:'ground'|'store';at:number;backX:number;backZ:number;back?:boolean;/** bends down till then */stoop?:number};
/** One man to a handful: two never run for the same arrows. */
const claims=new WeakMap<FallenArrows,{u:Unit;at:number}>();
const errands=new WeakMap<Unit,Errand>(),looked=new WeakMap<Unit,number>();
export const fetchingArrows=(u:Unit)=>errands.has(u);
/** Runs before the ordinary fighting rules. True while this person is busy with arrows. */
export function quiverAI(g:Game,u:Unit,dt:number):boolean{
 const gun=gunner(u);if(!bowman(u)&&!gun||u.prisoner||u.boat||u.rout||u.withdraw||u.drilling||u.carry>0)return false;
 const n=arrowsOf(u);if(n<=0&&!u.bowAside)drawKnife(u);if(n>0&&u.bowAside)return false; // the knife is out because the enemy is near (pressed.ts)
 let e=errands.get(u);if(n>=R.full&&!e||!['hold','idle','attack','attackmove'].includes(u.order)){errands.delete(u);return false;}
 const now=g.state.time;
 if(!e){
  if(now<(looked.get(u)??-1)&&(looked.get(u)??0)-now<4)return false;looked.set(u,now+1.5+u.id%5*.2);
  const fighting=u.order==='attack'||u.order==='attackmove';if(fighting&&n>R.low)return false;
  let foe=false;eachNear(g,u.x,u.z,n>0&&!fighting?26:R.foeMeters,o=>{if(!foe&&o.team!==u.team&&(o.militia||o.type!=='worker')&&!o.rout&&!o.prisoner&&g.isFoe(u.team,o.team))foe=true;});if(foe)return false;
  let best:FallenArrows|undefined,bd:number=R.gatherMeters;for(const p of st(g).fallenArrows??[]){if(!!p.gun!==gun)continue;const c=claims.get(p);if(c&&c.u!==u&&c.u.hp>0&&now-c.at<8&&now>=c.at)continue;const m=Math.hypot(p.x-u.x,p.z-u.z),d=m-Math.min(6,p.n)+(m>1.5&&Math.cos(Math.atan2(p.x-u.x,p.z-u.z)-u.facing)<-.2?R.turnMeters:0);if(d<bd&&g.workBoard.connected(g,u.x,u.z,p.x,p.z)){bd=d;best=p;}}
  const pile=!best&&n<=R.low?pileFor(g,u,gun,R.storeMeters):undefined;
  if(best)claims.set(best,{u,at:now});
  if(best)e={x:best.x,z:best.z,to:'ground',at:now,backX:u.x,backZ:u.z};
  else if(pile)e={x:pile.x+(u.id%5-2)*.6,z:pile.z+(u.id%3-1)*.9,to:'store',at:now,backX:u.x,backZ:u.z};
  else if(supply(items(g,u.team),u)>=1&&(!gun||n<=R.full-LOADS_PER_POWDER)&&(n<=R.low||g.tribe(u.team)&&supplyDrops(g,u.team).some(d=>Math.hypot(d.x-u.x,d.z-u.z)<12))){
   for(const d of supplyDrops(g,u.team).filter(d=>Math.hypot(d.x-u.x,d.z-u.z)<R.storeMeters).sort((a,b)=>Math.hypot(a.x-u.x,a.z-u.z)-Math.hypot(b.x-u.x,b.z-u.z))){const p=supplyApproach(g,u,d);if(p){e={x:p.x,z:p.z,to:'store',at:now,backX:u.x,backZ:u.z};break;}}
  }
  if(!e)return false;errands.set(u,e);
 }
 if(now-e.at>60||now<e.at){errands.delete(u);return false;}
 // Someone comes at them on the way: that first.
 if(!e.back){let foe=false;eachNear(g,u.x,u.z,6,o=>{if(!foe&&o.team!==u.team&&o.target===u&&!o.rout)foe=true;});if(foe){errands.delete(u);return false;}}
 const px=e.back?e.backX:e.x,pz=e.back?e.backZ:e.z;
 if(Math.hypot(u.x-px,u.z-pz)>1.3&&u.stuckT<4){const x=u.tx,z=u.tz;u.tx=px;u.tz=pz;const there=g.steer(u,dt);u.tx=x;u.tz=z;if(e.to==='store')u.workReason=gun?'Going for powder':'Going for arrows';else if(!e.back)u.workReason=gun?'Gathering ammunition':'Gathering arrows';if(!there)return true;}
 if(e.back){errands.delete(u);g.invalidateRoute(u);return false;}
 if(e.to==='store'){fillQuiver(g,u);const pile=arrowsOf(u)<R.full?pileFor(g,u,gun,5):undefined;if(pile)giveArrows(u,takeFrom(pile,gun,R.full-arrowsOf(u)));if(u.order==='hold'){e.back=true;e.at=now;return true;}}
 else{
  if(e.stoop===undefined){e.stoop=now+R.stoopSeconds;}
  if(now<e.stoop){u.vx=0;u.vz=0;u.workReason=gun?'Gathering ammunition':'Gathering arrows';return true;}
  // One stoop takes up all that lies within an arm and a step.
  const list=st(g).fallenArrows??[];for(let i=list.length-1;i>=0&&arrowsOf(u)<R.full;i--){const p=list[i];if(!!p.gun!==gun||Math.hypot(p.x-e.x,p.z-e.z)>R.sweepMeters)continue;const take=Math.min(p.n,R.full-arrowsOf(u));giveArrows(u,take);p.n-=take;if(p.n<=0)list.splice(i,1);}
 }
 // More lie about: go on gathering. A man with a post goes back to it.
 looked.set(u,now);if(u.order==='hold'&&Math.hypot(u.x-e.backX,u.z-e.backZ)>2){const more=arrowsOf(u)<R.full&&(st(g).fallenArrows??[]).some(p=>!!p.gun===gun&&Math.hypot(p.x-e!.backX,p.z-e!.backZ)<R.gatherMeters);if(!more){e.back=true;e.at=now;return true;}
  errands.delete(u);const next=(st(g).fallenArrows??[]).filter(p=>!!p.gun===gun&&Math.hypot(p.x-e!.backX,p.z-e!.backZ)<R.gatherMeters).sort((a,b)=>Math.hypot(a.x-u.x,a.z-u.z)-Math.hypot(b.x-u.x,b.z-u.z))[0];errands.set(u,{x:next.x,z:next.z,to:'ground',at:now,backX:e.backX,backZ:e.backZ});return true;}
 // Straight to the next, without a step back towards the fight in between.
 errands.delete(u);return e.to==='ground'&&arrowsOf(u)<R.full&&u.order!=='hold'?quiverAI(g,u,dt):false;
}
/** A tower looses the people's arrows; when there are none its crew throw stones. */
export function towerArrow(g:Game,b:Building):boolean{const s=items(g,b.team);if(b.team===3)return true;if((s?.arrows??0)>=1){s!.arrows!--;return true;}return false;}
const swept=new WeakMap<Game,number>();
export function tickFallenArrows(g:Game){
 const l=st(g).fallenArrows,now=g.state.time;if(!l?.length||now<(swept.get(g)??0)&&(swept.get(g)??0)-now<30)return;swept.set(g,now+15);
 st(g).fallenArrows=l.filter(p=>now-p.at<R.lieSeconds&&p.at<=now);
}
export function validQuivers(s:object,half:number):boolean{
 const l=(s as S).fallenArrows;if(l===undefined)return true;
 return Array.isArray(l)&&l.length<=R.mostPlaces&&l.every(p=>!!p&&[p.x,p.z,p.n,p.at].every(Number.isFinite)&&Math.abs(p.x)<=half&&Math.abs(p.z)<=half&&p.n>0&&p.n<=60&&(p.gun===undefined||p.gun===true));
}
export const validQuiver=(u:Pick<Unit,'arrows'|'bowAside'|'firearm'|'gunLoadSpent'|'sidearmRounds'>)=>
 (u.sidearmRounds===undefined||Number.isInteger(u.sidearmRounds)&&u.sidearmRounds>=0&&u.sidearmRounds<=maxSidearmRounds)
 &&validGunLoadSpent(u.gunLoadSpent,u.firearm,u.arrows)&&(u.arrows===undefined||Number.isInteger(u.arrows)&&u.arrows>=0&&u.arrows<=R.full)&&(u.bowAside===undefined||!!u.bowAside&&[u.bowAside.range,u.bowAside.dmg,u.bowAside.rof].every(n=>Number.isFinite(n)&&n>0&&n<1e4)&&(u.bowAside.gun===undefined||SIDE_GUN_KINDS.includes(u.bowAside.gun)));
