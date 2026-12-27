/** Cattle raids: a robber who reaches a pen opens it and leads a beast home on its own feet. There it joins the herd if a pen has room, and is slaughtered if not. The same for every people. */
import type {Game} from './sim';
import type {Building,Livestock,Unit} from './types';
import {beginLivestockEscort,finishLivestockEscort,penAnimals} from './husbandry';
import {CARCASS_MEAT} from './hunting';
import {isDependent} from './settlement';
import {setCarriedFood} from './tradeFood';
import {noteRaidCarried} from './raidReports';
import {supplyApproach,supplyDrops} from './campAnchor';
export const RUSTLING={/** metres from the store at home where a beast is slaughtered */home:14,/** a fighter this near makes them let go of the rope */drop:4} as const;
const waited=new WeakMap<Unit,number>();
type Rustler=Unit&{rustling?:number;plunder?:1};
const led=(g:Game,u:Rustler)=>u.rustling===undefined?undefined:g.state.livestock?.find(a=>a.id===u.rustling&&a.hp>0&&a.ledBy===u.id);
export const hasActiveRustling=(g:Game,u:Rustler)=>led(g,u)!==undefined;
/** Release only the animal on this raid's rope. Ordinary escorts keep their own custody. */
export function releaseRustledAnimal(g:Game,u:Rustler){
 if(u.rustling===undefined)return;
 const animal=led(g,u);
 if(animal)delete animal.ledBy;
 delete u.rustling;
}
/** Combat can take the turn before the route moves. Rope custody still ends on close contact. */
export function breakRustlingAtContact(g:Game,u:Rustler){
 if(u.rustling===undefined)return;
 const enemyNearby=g.state.units.some(e=>e.hp>0&&!e.prisoner&&e.type!=='leader'&&
  (e.militia||e.type!=='worker')&&(e.x-u.x)**2+(e.z-u.z)**2<RUSTLING.drop**2&&g.isFoe(u.team,e.team));
 if(enemyNearby)releaseRustledAnimal(g,u);
}
export const penWorthRobbing=(g:Game,b:Building)=>b.type==='pen'&&penAnimals(g,b.id).length>0;
export function rustle(g:Game,u:Unit,pen:Building):boolean{
 const a=penAnimals(g,pen.id).sort((p,q)=>(CARCASS_MEAT[q.species]??0)-(CARCASS_MEAT[p.species]??0)||p.id-q.id)[0];if(!a)return false;
 const x=a.x,y=a.y,z=a.z;a.x=u.x+1.2;a.z=u.z+.6;a.y=g.height(a.x,a.z);if(!beginLivestockEscort(g,a.id,u.id)){a.x=x;a.y=y;a.z=z;return false;}
 (u as Rustler).rustling=a.id;noteRaidCarried(g,u,pen.team,'food',CARCASS_MEAT[a.species]);if(u.team===0)g.makeHostile(pen.team);else if(pen.team===0)g.banner(`Raiders are driving off a ${a.species}`,5);
 u.order='move';u.recalled=undefined;u.pillage=-1;u.townGoal=undefined;u.target=null;u.attackDestination=null;u.node=null;return true;
}
function done(u:Rustler){delete u.rustling;u.order=u.team===0?'hold':'idle';u.stuckT=0;}
/** True while the way home with a beast is this person's work. */
export function rustlerAI(g:Game,u:Rustler,dt:number):boolean{
 if(u.rustling===undefined)return false;const a=led(g,u);if(!a||u.prisoner||u.boat){releaseRustledAnimal(g,u);return false;}
 const let_go=()=>{releaseRustledAnimal(g,u);return false;};
 const home=supplyDrops(g,u.team).map(d=>({d,spot:supplyApproach(g,u,d)})).filter(v=>v.spot).sort((p,q)=>Math.hypot(p.d.x-u.x,p.d.z-u.z)-Math.hypot(q.d.x-u.x,q.d.z-u.z))[0];if(!home)return let_go();
 u.emergency=undefined;u.demobilizing=undefined;u.target=null;u.order='move';u.workReason=`Driving a ${a.species} home`;
 const gap=Math.hypot(a.x-u.x,a.z-u.z);if(gap>40)return let_go();
 if(gap>9||Math.hypot(home.d.x-u.x,home.d.z-u.z)>RUSTLING.home){u.tx=home.spot!.x;u.tz=home.spot!.z;
  if(gap<9){waited.set(u,0);g.steer(u,dt);}else{const w=(waited.get(u)??0)+dt;waited.set(u,w);if(w>20)return let_go();}return true;} // nobody walks away from the beast on the rope
 if(join(g,u,a)){done(u);u.workReason='The beast is with the herd';return true;}
 const meat=CARCASS_MEAT[a.species]??8;a.hp=0;a.carcass=undefined;delete a.ledBy;setCarriedFood(u,{meat});u.plunder=1;delete u.rustling;u.order='return';u.workReason='Slaughtered — bringing in the meat';return true;
}
/** Into a pen of ours with room, if the people keep beasts. */
function join(g:Game,u:Unit,a:Livestock){for(const b of g.state.buildings){if(b.team!==u.team||b.type!=='pen'||b.hp<=0||!g.finished(b)||Math.hypot(b.x-u.x,b.z-u.z)>90)continue;
 if(g.state.units.some(p=>p.team===u.team&&p.hp>0&&p.type==='worker'&&!isDependent(g,p))===false)continue;const x=a.x,z=a.z,ux=u.x,uz=u.z;a.x=b.x;a.z=b.z;u.x=b.x;u.z=b.z;const ok=finishLivestockEscort(g,a.id,u.id,b.id);u.x=ux;u.z=uz;if(ok){a.y=g.height(a.x,a.z);return true;}a.x=x;a.z=z;}return false;}
