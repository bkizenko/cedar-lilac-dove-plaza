/** Herds on Auto, for the player's village and every other people by the same rules.
 *
 *  What went wrong before (study of 24 December 2026, 32 worlds): two villages in three never had a pen, the rest had one with two or three animals, and no other people
 *  had any at all, only a number. Causes: a pen waited for twenty people, spare beds, 450 seconds of food and no other work under way; only one pair was ever
 *  caught; and a thin larder ate the herd down to that pair again. Herds had no pasture but the few steps before the gate, so they lived on the people's own grain.
 *
 *  Now a pen is judged like any other work: what the animals would bring in a year (milk, meat, wool, a back to carry) against the work of fence, taming and keeping.
 *  Each pen holds one kind. The kind is the one that is worth most of those that live wild within reach. */
import type {Game} from '../sim';
import type {Building,Critter,Unit} from '../types';
import {canPenWild,herdRules,penKind,wildKind,PENNABLE_WILD} from '../animalSpecies';
import {beginHerdTaming,penAnimals,penPlacesOccupied,penPlacesReserved} from '../husbandry';
import {domesticationReady,finishDomesticationTrial} from '../domestication';
import {surveyPenPasture} from '../penPasture';
import {CARCASS_MEAT} from '../hunting';
import {knownTo,seenNow} from '../autoKnown';
import {calendar,isDependent} from '../settlement';
import {availableToPlanner,hasTaskCommitment} from '../workCommitments';
import {DEFAULT_YEAR_SECONDS} from '../calendarPacing';
import {larderOf,mayLeave,settled} from '../autoWorth';
import {clothedPeople,clothingBare} from '../clothingDemand';
import {grassAt} from '../commons';

export type WildKind=typeof PENNABLE_WILD[number];
export const HERD_AUTO={/** grown hands before one can be spared for animals */minHands:6,/** people for each further pen */peoplePerPen:22,maxPens:4,/** wild animals farther than this are not fetched */range:380,near:160,
 /** caught before the herd is left to breed: one male, and this many females of the small kinds */females:3,/** a hand looks for the animal this long */scoutSeconds:260,scoutCooldown:120,/** a half-tamed animal nobody could go back to for this long is let go */giveUp:150,sight:28,/** share of a place's yearly young that is eaten */offtake:{goat:.5,sheep:.5,boar:1.4,cattle:.18,horse:.05,donkey:.05,camel:.1,ox:.18} as Record<WildKind,number>,milkingShare:.6} as const;
const adults=(g:Game,team:number)=>larderOf(g,team).hands;
const pens=(g:Game,team:number,all=false)=>g.state.buildings.filter(b=>b.team===team&&b.type==='pen'&&b.hp>0&&(all||g.finished(b)));
/** Food (or its like in work saved) one place in the pen gives in a classic year. Wool counts as far as people go without warm clothes; a pack animal counts once the village is big enough to load it. */
export function kindWorth(g:Game,team:number,kind:WildKind):number{
 const r=herdRules(kind),Y=DEFAULT_YEAR_SECONDS;let v=(r.milkPerSecond*Y*HERD_AUTO.milkingShare+CARCASS_MEAT[kind]*HERD_AUTO.offtake[kind])/r.places;
 if(kind==='sheep'){const people=clothedPeople(g,team),bare=people.filter(clothingBare).length/Math.max(1,people.length);v+=8+30*bare;}
 if(kind==='horse'||kind==='camel'||kind==='donkey'||kind==='ox'){const have=g.state.units.some(u=>u.team===team&&u.packAnimal&&u.packAnimal.species===kind)||(g.state.livestock??[]).some(a=>a.team===team&&a.hp>0&&a.species===kind);v+=g.popNow(team)>=30&&!have&&g.state.buildings.some(b=>b.team===team&&b.type==='stables'&&b.hp>0)?14:0;}
 // Pigs eat what people eat; they pay where roots and grain lie in heaps.
 if(kind==='boar')v-=larderOf(g,team).reserve>=600?8:26;
 return v;
}
type Reach={at:number;list:Critter[]};const reached=new WeakMap<object,Map<number,Reach>>();
/** Wild animals this people knows of, near enough to walk home. Looked up every ten seconds. */
export function wildHerds(g:Game,team:number):Critter[]{
 let m=reached.get(g.state);if(!m)reached.set(g.state,m=new Map());const old=m.get(team);if(old&&g.state.time>=old.at&&g.state.time-old.at<10)return old.list.filter(a=>a.hp>0);
 const camp=g.campOf(team),known=knownTo(g,team),list=!camp?[]:g.state.wildlife.filter(a=>a.hp>0&&canPenWild(g,a.species)&&domesticationReady(g,a,team)&&
  Math.hypot(a.x-camp.x,a.z-camp.z)<=HERD_AUTO.range&&(known(a.x,a.z)||Math.hypot(a.x-camp.x,a.z-camp.z)<=HERD_AUTO.near)&&g.workBoard.connected(g,camp.x,camp.z,a.x,a.z));
 m.set(team,{at:g.state.time,list});return list;
}
const sexOf=(a:{id:number})=>a.id%2?'female':'male';
const pair=(l:readonly Critter[])=>l.some(a=>sexOf(a)==='male')&&l.some(a=>sexOf(a)==='female');
/** The kind to fetch next: worth most, with a breeding pair in reach, and not the only kind the village has unless nothing else is near half as good. */
export function bestKind(g:Game,team:number,places=8):WildKind|null{
 const wild=wildHerds(g,team),kept=new Set(pens(g,team).flatMap(p=>penAnimals(g,p.id).slice(0,1).map(a=>a.species as string)));let best:WildKind|null=null,top=0;
 for(const k of PENNABLE_WILD){const l=wild.filter(a=>a.species===k);if(!pair(l)||herdRules(k).places*2>places)continue;const v=kindWorth(g,team,k)*(kept.has(penKind(k))?.55:1);if(v>top){top=v;best=k;}}
 return best;
}
/** What a pen would save in a year, in food; 0 when there is nothing to put into it. The keeper's own year is taken off by autoWorth. */
export function penGain(g:Game,team:number):number{const k=bestKind(g,team);return k?kindWorth(g,team,k)*Math.floor(8/herdRules(k).places)*herdRules(k).places:0;}
/** Does this people want a pen, or another? The planner still weighs it against homes, stores and hearths. */
export function penWanted(g:Game,team:number):boolean{
 const have=pens(g,team,true),hands=adults(g,team);
 if(hands<HERD_AUTO.minHands||have.length>=Math.min(HERD_AUTO.maxPens,1+Math.floor(g.popNow(team)/HERD_AUTO.peoplePerPen)))return false;
 if(!settled(g,team,300)&&!mayLeave(g,team,300,1,90))return false;
 for(const p of have){if(!g.finished(p))return false;const herd=penAnimals(g,p.id);if(herd.length<4&&penPlacesOccupied(g,p.id)*2<surveyPenPasture(g,p).eligibleCapacity)return false;}
 const camp=g.campOf(team);return !!camp&&bestKind(g,team)!==null&&grassAt(g,camp.x+30,camp.z)>=0;
}
/** The next animal this pen needs before it can grow by itself: a mate first, then a few more females. */
function nextFor(g:Game,team:number,pen:Building):{kind:WildKind;sex?:string}|null{
 const herd=penAnimals(g,pen.id),cap=surveyPenPasture(g,pen).eligibleCapacity,free=cap-penPlacesOccupied(g,pen.id)-penPlacesReserved(g,pen.id);
 if(!herd.length){const kind=bestKind(g,team,free);return kind&&herdRules(kind).places<=free?{kind}:null;}
 const penned=herd[0].species as string,kind=(penned==='pig'?'boar':penned) as WildKind;
 if(!(PENNABLE_WILD as readonly string[]).includes(kind)||herd.some(a=>a.species!==penned)||herdRules(kind).places>free)return null;
 const males=herd.filter(a=>a.sex==='male').length,females=herd.length-males;
 if(!males)return{kind,sex:'male'};if(!females)return{kind,sex:'female'};
 return herdRules(kind).places===1&&females<HERD_AUTO.females&&herd.length<=HERD_AUTO.females?{kind,sex:'female'}:null;
}
type Clock={scouts:Map<number,{animal:number;pen:number;until:number}>;cool:Map<number,number>};
const clocks=new WeakMap<object,Map<number,Clock>>();
const clockOf=(g:Game,team:number)=>{let m=clocks.get(g.state);if(!m)clocks.set(g.state,m=new Map());let c=m.get(team);if(!c)m.set(team,c={scouts:new Map(),cool:new Map()});return c;};
const free=(g:Game,u:Unit,team:number)=>u.team===team&&u.hp>u.maxHp*.5&&u.type==='worker'&&!u.militia&&!isDependent(g,u)&&!u.prisoner&&u.enslavedFrom===undefined&&!u.haulage&&!u.selected&&availableToPlanner(u);
function walkTo(g:Game,u:Unit,a:Critter){u.order='move';u.tx=a.x;u.tz=a.z;u.target=null;u.node=null;u.workReason=`Walking to wild ${a.species==='cattle'?'cattle':a.species}, to bring one home`;g.invalidateRoute(u);}
const laidDown=new WeakMap<object,number>();
/** Somebody called away from a half-tamed animal (by sleep, an alarm, the harvest) goes back to it as soon as they can, or gives it up. Until 2026-12-24 such a person
 *  kept the animal's place in the pen for ever while doing other work, so nobody else was ever sent: this is why pens stood empty for years. */
function resumeTaming(g:Game,team:number):void{
 for(const u of g.state.units){const w=u.tamingWork;if(u.team!==team||u.hp<=0||w?.pen===undefined)continue;
  if(!w.paused&&u.order==='hold'){laidDown.delete(w);continue;}
  const now=g.state.time,since=laidDown.get(w);if(since===undefined||since>now)laidDown.set(w,now);
  const kind=g.state.wildlife.find(a=>a.id===w.animal&&a.hp>0)?.species??(wildKind(g.state.livestock?.find(a=>a.id===w.animal&&a.hp>0)?.species) as Critter['species']|undefined);
  if(kind&&!u.selected&&!u.resting&&!u.emergency&&u.carry===0&&['idle','gather','hold'].includes(u.order)&&mayLeave(g,team,300,1,120)){
   const node=u.node,order=u.order;w.paused=true;if(beginHerdTaming(g,w.pen,u.id,kind as WildKind)){u.node=null;u.target=null;laidDown.delete(w);continue;}u.node=node;u.order=order;}
  if(!kind||since!==undefined&&now-since>HERD_AUTO.giveUp){finishDomesticationTrial(g,u,'abandoned');delete u.tamingWork;g.workBoard.reset();}
 }
}
/** One review: scouts who see their animal begin the ordinary paid taming; one more hand is sent when a pen lacks an animal. */
export function fetchAnimals(g:Game,team:number):void{
 const R=HERD_AUTO,c=clockOf(g,team),now=g.state.time;resumeTaming(g,team);
 for(const [id,s] of [...c.scouts]){
  const u=g.state.units.find(x=>x.id===id&&x.hp>0),a=g.state.wildlife.find(w=>w.id===s.animal&&w.hp>0),pen=g.state.buildings.find(b=>b.id===s.pen&&b.hp>0);
  if(!u||!a||!pen||u.tamingWork||now>s.until){c.scouts.delete(id);if(u&&now>s.until){c.cool.set(id,now+R.scoutCooldown);if(u.order==='move')u.order='idle';}continue;}
  if(u.jobLock||u.stationOnArrival||u.buildOrder!==undefined||u.constructionQueue||u.carry>0||u.emergency||u.recalled||hasTaskCommitment(u)||u.order!=='move'&&u.order!=='idle'){c.scouts.delete(id);continue;}
  if(seenNow(g,team,a.x,a.z)&&Math.hypot(u.x-a.x,u.z-a.z)<=R.sight){
   u.order='hold';c.scouts.delete(id);if(!beginHerdTaming(g,pen.id,u.id,a.species as WildKind,false,a.id)){c.cool.set(id,now+R.scoutCooldown);u.order='idle';}continue;}
  if(u.order!=='move'||Math.hypot(u.tx-a.x,u.tz-a.z)>14)walkTo(g,u,a);
 }
 if(calendar(g).phase===3||c.scouts.size)return;
 for(const pen of pens(g,team)){
  if(pen.keeperPaused||pen.goatSearch||pen.penPolicy==='keep'||penPlacesReserved(g,pen.id))continue;
  const need=nextFor(g,team,pen);if(!need)continue;const rules=herdRules(need.kind);
  if(g.tribe(team).food<rules.tamingFood*2||!mayLeave(g,team,300,1,120))return;
  const claimed=new Set(g.state.units.flatMap(u=>u.hp>0&&u.tamingWork?[u.tamingWork.animal]:[]));
  // a young one is led home more easily than its mother
  const list=wildHerds(g,team).filter(a=>a.species===need.kind&&(!need.sex||sexOf(a)===need.sex)&&!claimed.has(a.id)&&domesticationReady(g,a,team)).map(a=>({a,d:Math.hypot(a.x-pen.x,a.z-pen.z)-(a.beh?.adult&&a.scale<a.beh.adult*.92?25:0)})).sort((p,q)=>p.d-q.d);
  for(const {a} of list.slice(0,4)){
   if(!g.workBoard.connected(g,a.x,a.z,pen.x,pen.z))continue;
   const u=g.state.units.filter(u=>free(g,u,team)&&(c.cool.get(u.id)??-Infinity)<=now).map(u=>({u,d:Math.hypot(u.x-a.x,u.z-a.z)+(u.order==='gather'?40:0)-(u.domesticationPractice?.successes??0)*10})).sort((p,q)=>p.d-q.d||p.u.id-q.u.id).find(({u})=>g.workBoard.connected(g,u.x,u.z,a.x,a.z))?.u;
   if(!u)return;
   if(seenNow(g,team,a.x,a.z)){const was=u.order;u.order='hold';if(beginHerdTaming(g,pen.id,u.id,need.kind,false,a.id))return;u.order=was;c.cool.set(u.id,now+R.scoutCooldown);continue;}
   g.interruptMission(u);walkTo(g,u,a);c.scouts.set(u.id,{animal:a.id,pen:pen.id,until:now+R.scoutSeconds});return;
  }
 }
}
