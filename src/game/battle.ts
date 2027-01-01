import {comrades} from './campaign/cause';
import {coverAI,gettingUp,tickCover} from './arms/cover';
import {mountedArmsAI} from './mountedArms';
import {lullAI} from './lull';
import {LEAD_FRONT,ledInFront} from './leadFront';
import {release,underOrder} from './standingOrder';
import {missionMayTargetCivilian} from './conflictIntent';
import {hasShield} from './arms/shields';
import {quiverAI} from './arms/quiver';
import {crewAI} from './guns/work';
import {wallAI} from './wallTop';
import {pressedAI} from './arms/pressed';
import {belowAI} from './air/below';
import {watchAim} from './arms/aim';
import {tickWinterTraining} from './arms/winterTraining';
import type {Game} from './sim';
import type {Building,Unit} from './types';
import {counterMatchup,roleOfType,type CombatFacts} from './combatCounters';
import {eachNear,eachOther,fallen,noteFallen,hot,inReach,moment,moments,pastHelp} from './strike';
import {assignFormation,formationOf,leaveRanks,suitedFormation,unitCombatRole} from './combatDoctrine';
import {auraOver,commanderAuraFor,commanderByUnit,commandersState} from './commanders';
import {combatLevel} from './warfare';
import {barred} from './breakIn';
import {isDependent} from './settlement';
import {campWorkDone,tickCampClearing} from './raiderCampAttack';
import {drillGroundAI,tickHungryArmy,tickSelfDrill} from './soldierLife';
import {warUnderWay} from './warLead';
import {toolArm,BARE_HANDS} from './toolWeapons';
import {frontierClan} from './frontierRaids';
import {RAID_MEMORY,wrath} from './raidMemory';
import {GRAVES,amongTheirDead} from './stakePits';
import {isLeaving,isRouted} from './battleState';
import {betterHere,brokenAgain,heed,toldToFight} from './heed';
import {newPostTactic} from './playerTactical';
import {tuningOf} from './combatTuning';
import {noticeMeters} from './ranks';
import {placeOf} from './heldRanks';
import {opposite} from './lineOfBattle';
import {tickBreaking} from './company/breaking';
import {TREAD,dreadOf,pushFeeling,rideAgain,trample} from './charge';
import {tellTwice} from './looseBody';
import {withdrawSocietyRaid} from './rivalActivity';
import {runCue} from './fightCues';
import {BY_HAND,byHand,handAI,handOf} from './fighterHands';
import {COMMAND_RULES,commandedAI,commandHost} from './fieldCommand';
export {isLeaving,isRouted,battlePace} from './battleState';
import {BATTLE_RULES} from './battleRules';
export {BATTLE_RULES} from './battleRules';
export {cannonSplash,noteBlow,noteSwing,strikeFacts,strikeSide} from './strike';

const R=BATTLE_RULES;
type Point={x:number;z:number};
const dist=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z);
const clamp=(n:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,n));
/** Carries arms and may stand in a battle. */
export const fighter=(u:Unit)=>u.hp>0&&!u.prisoner&&!u.shelterId&&u.boat?.phase!=='aboard'&&(u.militia===true||u.type!=='worker');

// -- choosing whom to strike ----------------------------------------------------------------------------------------
const plainFacts=(u:Unit):CombatFacts=>({role:unitCombatRole(u),speed:u.speed,armoured:false,ranged:u.range>=8,cohesion:0,morale:1,advancing:true,shield:hasShield(u),longReach:u.range>=3.4,routed:isRouted(u)});
/** Lower is better: near, easy for this weapon, already hurt, already being fought, and not crowded out. */
export function targetScore(g:Game,u:Unit,t:Unit,d:number){return crowded(g,u,t,plainScore(u,t,d));}
function plainScore(u:Unit,t:Unit,d:number){
 const gain=counterMatchup(plainFacts(u),plainFacts(t)).multiplier;
 let score=Math.max(0,d-u.range)-clamp((gain-1)*6,-4,6)-(1-t.hp/Math.max(1,t.maxHp))*3;
 if(!fighter(t)&&t.order!=='attack')score+=6;
 if(isRouted(t))score+=unitCombatRole(u)==='mounted'?-2:5; // horsemen are there to ride them down
 return score;
}
function crowded(g:Game,u:Unit,t:Unit,score:number){
 let on=0;eachNear(g,t.x,t.z,6,o=>{if(o!==u&&o.team===u.team&&o.target===t&&o.range<8)on++;});
 if(u.range<8){if(on>=R.crowdMelee)score+=4+(on-R.crowdMelee)*2;}else score-=Math.min(3,on)*.6;
 return score;
}
/** The best foe among those already admitted by the ordinary rules of who may be struck. */
export function bestTarget(g:Game,u:Unit,all:readonly {unit:Unit;d:number}[]):Unit|null{
 const found=all.some(f=>f.unit.floored?.hurt)?all.filter(f=>!f.unit.floored?.hurt):all; // nobody turns from the fight to those who lie on the ground
 let best:Unit|null=null,low=Infinity;
 // Counting who is already on a foe is the dear part: only those who could still win are counted. A crowd never makes a foe better for a hand weapon, and by at most 1.8 for a bow.
 const plain=found.map(f=>plainScore(u,f.unit,f.d)+(u.range<8&&f.d>4&&!u.wallStand&&parted(g,u,f.unit)?25:0)),gift=u.range<8?0:1.8;let first=0;for(let i=1;i<plain.length;i++)if(plain[i]<plain[first])first=i;
 const cap=found.length?crowded(g,u,found[first].unit,plain[first])+1e-6:0;
 for(let i=0;i<found.length;i++){if(plain[i]-gift>cap)continue;const f=found[i],s=crowded(g,u,f.unit,plain[i]);if(s<low-1e-9||s===low&&best&&f.unit.id<best.id){low=s;best=f.unit;}}
 return best;
}
/** Every so often a fighter whose foe is out of reach looks for a better one close by. */
export function shouldLookAgain(g:Game,u:Unit){
 const m=moment(u);if(g.state.time<m.retargetAt)return false;m.retargetAt=g.state.time+R.retarget+(u.id%5)*.05;return true;
}
/** Nobody chases runners across the country: bands that lead themselves let them go, and so does a company told to attack. Riders keep on longer.
 * A man clicked by the player is still followed. Those who stop to breathe near a company are taken. */
export function tooFarToChase(g:Game,u:Unit,t:Unit|Building):boolean{
 if(t.kind!=='unit')return false;const d=dist(u,t);
 // People on foot do not catch people on foot who go back in order: a few steps, and they let them go.
 if(t.withdraw&&!t.rout&&unitCombatRole(u)!=='mounted'&&u.range<8&&d>u.range+1.2&&g.state.time-t.withdraw.since>4)return true;
 if(!isRouted(t)||u.team===0&&(!u.assault||t.order!=='move'))return false;
 return d>(unitCombatRole(u)==='mounted'?R.rideDownMeters:R.pursuitOfRouted)*Math.max(1,tuningOf(g,u.team).chase)||d>u.range+1.5&&g.state.time-(t.rout?.since??g.state.time)>(unitCombatRole(u)==='mounted'?R.rideDownSeconds:R.chaseSeconds)*tuningOf(g,u.team).chase;
}
/** A free place beside the foe when a friend already stands in the straight way. */
export function openPlace(g:Game,u:Unit,t:Unit):Point|null{
 if(u.range>=8)return null;const d=dist(u,t);if(d>9||inReach(u,t))return null;
 const near:Unit[]=[];eachNear(g,t.x,t.z,u.range+3,o=>{if(o!==u&&o!==t)near.push(o);});
 const stand=Math.max(t.r+u.r+.1,(u.range+t.r)*.8),bearing=Math.atan2(u.x-t.x,u.z-t.z);
 for(const off of [0,.45,-.45,.9,-.9,1.4,-1.4,1.9,-1.9,2.5,-2.5]){
  const x=t.x+Math.sin(bearing+off)*stand,z=t.z+Math.cos(bearing+off)*stand;
  if(near.some(o=>Math.hypot(o.x-x,o.z-z)<(o.r+u.r)*.9))continue;
  if(!off)return null;if(g.canStep(u,x,z)||g.walkable(x,z))return {x,z};
 }
 return null;
}
/** A posted fighter who is struck answers the blow, then goes back to the post. */
export function answerFromPost(g:Game,u:Unit):boolean{
 if(u.team!==0||!u.stationOnArrival||u.standingGuard||u.conflictIntent==='capture'||u.conflictIntent==='occupy'||u.escortId!==undefined||!fighter(u))return false;
 const m=moments.get(u);let foe:Unit|undefined;
 if(m?.hurtBy!==undefined&&g.state.time-m.hurtAt<=1.5)foe=g.state.units.find(e=>e.id===m.hurtBy);
 if(!foe&&m?.shotBy!==undefined&&g.state.time-(m.shotAt??-1e9)<=1.5)foe=g.state.units.find(e=>e.id===m.shotBy);
 else if(u.range<8&&g.state.time-(hot.get(g)??-1e9)<1.5){ // the fight has reached the comrades beside us
  let near:number=g.fieldOnly?13:R.stepUpMeters;eachNear(g,u.x,u.z,near,(e,d)=>{if(d<near&&e.team!==u.team&&e.order==='attack'&&fighter(e)&&!isLeaving(e)&&g.isFoe(u.team,e.team)){near=d;foe=e;}});
 }
 if(!foe||foe.hp<=0||foe.prisoner||isLeaving(foe)||!g.isFoe(u.team,foe.team)||!g.visibleAt(foe.x,foe.z)||dist(u,foe)>(g.fieldOnly?Math.max(13,u.range):Math.max(R.holdAnswerMeters,u.range)))return false; // on the battle page nobody goes looking for a fight before he is told, but all stand up to one that reaches them
 const t=newPostTactic(g,u,foe);
 u.playerTactical=t;u.attackDestination={...t.rally};u.target=foe;u.order='attack';u.workReason='Answering an attack, then back to the post';g.invalidateRoute(u);return true;
}

// -- nerve ----------------------------------------------------------------------------------------------------------
/** One number for how much a body counts in a fight: how long it stands times how hard it hits. A stone-age spearman is about 1. */
export const strength=(u:Unit)=>Math.sqrt(Math.max(1,u.maxHp)*Math.max(.5,u.dmg*(u.type==='worker'?(toolArm(u)?.damage??BARE_HANDS.damage)/BARE_HANDS.damage:1)/Math.max(.3,u.rof)))/32.4*(.35+.65*clamp(u.hp/Math.max(1,u.maxHp),0,1));
export const nerveOf=(u:Unit)=>u.nerve??1;
/** The hardest of all, drilled and long at war: they walk into guns to the last man. Only an order brings them back. The same for every people. */
/** Bare hands, a club or the butt of a gun do not go in. */
export const bluntHand=(u:Unit)=>u.type==='worker'&&!toolArm(u)||!!u.bowAside&&!!u.firearm&&!['matchlock','flintlock','rifledMusket','boltRifle'].includes(u.firearm)||u.type==='gunner';
export const dauntless=(u:Unit)=>combatLevel(u)>=4&&(u.discipline??0)>=.7;
const leads=(g:Game,u:Unit)=>u.type==='leader'||u.type==='warden'||!!commanderByUnit(g,u.id);
/** Led others at the moment of death, whatever the roll now says. */
const commanderOnce=(g:Game,id:number)=>!!commandersState(g)?.roster.some(c=>c.unitId===id&&c.status!=='retired');
const clocks=new WeakMap<Game,number>();
function ownHomes(g:Game,team:number):Point[]{
 const halls=g.state.buildings.filter(b=>b.team===team&&b.hp>0&&!b.plannedCost&&b.build>=1&&(b.type==='townhall'||b.type==='keep'));
 if(halls.length)return halls;const c=team===3?null:g.campOf(team);return c?[c]:[];
}
export const setNerve=(u:Unit,n:number)=>{if(n>=1)delete u.nerve;else u.nerve=Math.max(0,Math.round(n*1e4)/1e4);};
/** What wore a fighter's nerve down, so that the reason given is the real one. */
type Cause={fell:number;odds:number;behind:number;hurt:number;ran:number;dread:number;charge:number;driven:number};
/** a company known for its terror, this near, and what it does to a heart each second */
const DREAD_METERS=14,DREAD=.022;
const causes=new WeakMap<Unit,Cause>(),WHY:Record<keyof Cause,string>={fell:'Too many fell',odds:'Outnumbered',behind:'Attacked from behind',hurt:'Badly hurt',ran:'Others ran',dread:'Terrified',charge:'They could not face the charge',driven:'Driven back'};
const whyBroken=(c:Cause)=>WHY[(Object.keys(WHY) as (keyof Cause)[]).reduce((a,b)=>c[b]>c[a]?b:a)];
/** People who plainly outnumber the enemy, friends coming up included, do not run: only the badly hurt do, or those hopelessly outmatched in arms. */
export function holdsTheField(g:Game,u:Unit){
 if(u.hp<u.maxHp*R.spentHp)return false;let n=1,m=0,us=strength(u),them=0;
 eachNear(g,u.x,u.z,R.sightMeters,o=>{if(o===u||!fighter(o)&&o.order!=='attack'||isLeaving(o))return;if(o.team===u.team||comrades(g.state,u,o)){n++;us+=strength(o);}else if(g.isFoe(u.team,o.team)){m++;them+=Math.min(R.mostOne,strength(o));}}); // nobody runs from one man, however strong
 return n>m&&them<us*R.hopelessArms;
}
/** Every half second of a fight: what each fighter sees fall, how the numbers stand, who is running. */
function reviewNerve(g:Game,dt:number){
 const going:{u:Unit;why:string;next:number}[]=[];
 const all=g.state.units.filter(fighter),lost=(fallen.get(g)??[]).map(u=>({x:u.x,z:u.z,team:u.prisoner?.originTeam??u.team,s:strength({...u,hp:u.maxHp})+.15,lead:u.type==='leader'||u.type==='warden'||commanderOnce(g,u.id)}));fallen.delete(g);
 const homes=new Map<number,Point[]>();
 for(const u of all){
  let friends=0,foes=0,running=0,mates=0,contact=false,beside=0,dread=false;const front=formationOf(g,u)?.facing,fx=front===undefined?0:Math.sin(front),fz=front===undefined?0:Math.cos(front);
  eachNear(g,u.x,u.z,R.senseMeters,(o,d)=>{
   if(o===u||!fighter(o)&&o.order!=='attack')return;
   if(o.team===u.team||comrades(g.state,u,o)){mates++;if(isRouted(o))running++;else friends+=strength(o);}
   else if(!isRouted(o)&&!o.withdraw&&g.isFoe(u.team,o.team)){foes+=strength(o);if(d<8||o.target===u)contact=true;
    if(d<DREAD_METERS&&!dread&&(auraOver(g,o)?.dread??0)>0)dread=true;
    if(front!==undefined&&d<R.flankMeters&&((o.x-u.x)*fx+(o.z-u.z)*fz)/(d||1)<-.05)beside++;}
  });
  const m=moments.get(u),old=nerveOf(u);if(!foes&&old>=1&&!u.rout&&!m?.sideHits&&!m?.rearHits&&!lost.length)continue;
  const self=strength(u),mine=friends+self,ratio=foes/Math.max(.2,mine);
  let fear=0,heart=0;const cause=causes.get(u)??{fell:0,odds:0,behind:0,hurt:0,ran:0,dread:0,charge:0,driven:0},was=(k:keyof Cause)=>{cause[k]+=fear-felt;felt=fear;};let felt=0;
  for(const f of lost){if(Math.hypot(f.x-u.x,f.z-u.z)>R.senseMeters)continue;
   if(f.team===u.team){fear+=R.friendFell*f.s/(mine+f.s);if(f.lead)fear+=R.leaderFell;was('fell');}
   else if(g.isFoe(u.team,f.team))heart+=R.foeFell*f.s/(foes+mine+f.s);}
  if(foes>0){
   if(ratio>R.outnumberedAt)fear+=Math.min(R.outnumberedLimit,(ratio-R.outnumberedAt)*R.outnumbered)*dt*(contact?1:.35);else if(ratio<.8)heart+=R.strong*dt;was('odds');
   if(mates)fear+=R.panic*running/mates*dt;was('ran');
   if(contact&&beside)fear+=R.flanked*Math.min(1,beside/3)*dt;was('behind'); // the enemy stands beside or behind our front
   if(contact&&u.hp<u.maxHp*.4)fear+=R.wounded*dt;was('hurt');
   fear+=dreadOf(g,u)*dt;was('charge');const push=pushFeeling(g,u)*dt;if(push>0)heart+=push;else fear-=push;was('driven');
   if(dread)fear+=DREAD*dt;was('dread');
  }else heart+=R.calm*dt;
  if(m){fear+=Math.min(4,m.sideHits)*R.sideHit+Math.min(4,m.rearHits)*R.rearHit+Math.min(2,m.chargeHits)*R.chargeHit*(m.chargeWeight??1);m.sideHits=m.rearHits=m.chargeHits=0;was('behind');}
  const group=formationOf(g,u),aura=auraOver(g,u);
  fear/=1+R.veteranStep*combatLevel(u);if(u.discipline)fear*=1-.4*u.discipline;if(group)fear*=1-.3*group.cohesion;if(group?.commanderId!==undefined||aura){fear*=.85;heart+=.015*dt;}if(aura)fear*=1-Math.min(.5,aura.morale+(contact&&u.order!=='move'?aura.steady:0));
  if(u.frontierArrival)fear/=1+R.raiderHeart*frontierClan(u).courage; // some clans are far harder to shake than others
  if(u.withdraw?.by==='order')fear*=.4; // called back, not beaten
  if(u.host!==undefined)fear*=R.sentToWar; // they came to take the town, not to look at it
  if(leads(g,u))fear*=R.leader;else if(u.type==='worker')fear*=R.levy;
  if(!homes.has(u.team))homes.set(u.team,ownHomes(g,u.team));
  if(homes.get(u.team)!.some(h=>dist(h,u)<45))fear*=R.homeGround*(amongTheirDead(g,u)?1-GRAVES.heart:1);
  if(u.target&&u.target.kind==='unit'){const w=wrath(g,u.team,u.target.team);if(w>0){fear*=1-RAID_MEMORY.heart*w;heart+=.02*w*dt;}} // these are the ones who came to our homes
  fear/=tuningOf(g,u.team).nerve;
  if(ledInFront(g,u)){fear*=LEAD_FRONT.fear;heart+=LEAD_FRONT.heart*dt;u.discipline=Math.min(1,(u.discipline??0)+LEAD_FRONT.order*dt);}
  if(g.fieldOnly)fear*=.5*(1-.72*clamp(u.discipline??0,0,1)); // what drill and old wars are for
  else fear*=(u.team===3?1:u.host!==undefined?.8:.5)*(1-.45*clamp(u.discipline??0,0,1)); // as stout in the world as on the battle page; robbers come to steal, not to die, and a host has its own measure above
  const hard=dauntless(u),next=clamp(old+heart-fear,hard?R.dauntless:0,1);setNerve(u,next);if(next>=1)causes.delete(u);else causes.set(u,cause);
  // People differ: the shaky go first, and their running shakes the rest.
  if(!u.rout&&!hard&&!byHand(g,u)&&foes>0&&next<=(u.id*2654435761>>>0)%100/900&&!holdsTheField(g,u)){going.push({u,why:whyBroken(cause),next});}
 }
 // Both sides are judged before anybody turns, and an army comes apart man by man, not all in one breath.
 if(going.length){const left=new Map<number,number>();for(const {u,why} of going.sort((a,b)=>a.next-b.next)){let n=left.get(u.team);if(n===undefined)n=Math.max(1,Math.ceil(g.state.units.filter(o=>o.team===u.team&&o.hp>0&&!o.rout&&fighter(o)).length*(g.fieldOnly?.03:.07)));if(n>0)breakAndRun(g,u,why);left.set(u.team,n-1);}}
}
/** Group morale is simply how its people feel. */
function groupMorale(g:Game){
 const groups=(g.state as {formations?:{memberIds:number[];morale:number}[]}).formations;if(!groups?.length)return;
 let byId:Map<number,Unit>|undefined;
 for(const gr of groups){byId??=new Map(g.state.units.map(u=>[u.id,u]));let n=0,sum=0,shaken=false;
  for(const id of gr.memberIds){const u=byId.get(id);if(!u||u.hp<=0)continue;n++;sum+=u.rout?0:nerveOf(u);if(u.nerve!==undefined||u.rout)shaken=true;}
  if(n&&shaken)gr.morale=Math.min(gr.morale,clamp(sum/n,0,1));}
}

// -- breaking, running, rallying -------------------------------------------------------------------------------------
function foesAround(g:Game,u:Unit,r:number){const out:Unit[]=[];eachOther(g,u.team,u.x,u.z,r,o=>{if(fighter(o)&&!isLeaving(o)&&o.team!==u.team&&g.isFoe(u.team,o.team))out.push(o);});return out;}
/** A runner with foes ahead swings past them on the emptier side. He does not turn on his heel towards those behind him. */
export function veer(g:Game,u:Unit,run:Point,foes:readonly Point[]):Point|undefined{
 if(!foes.length||g.walkable(u.x,u.z)===false)return undefined;
 const way=Math.atan2(run.x-u.x,run.z-u.z),half=g.world.size/2-3;let best:Point|undefined,most=-Infinity;
 for(const off of [.5,-.5,.9,-.9,1.3,-1.3,1.6,-1.6]){
  const a=way+off;let room=0;for(const f of foes)room-=Math.max(0,Math.cos(Math.atan2(f.x-u.x,f.z-u.z)-a))/Math.max(3,dist(f,u));
  room-=Math.abs(off)*.01;if(room<=most)continue;
  const x=clamp(u.x+Math.sin(a)*R.fleeMeters,-half,half),z=clamp(u.z+Math.cos(a)*R.fleeMeters,-half,half);
  if(g.walkable(x,z)&&g.workBoard.connected(g,u.x,u.z,x,z)){best={x,z};most=room;}
 }
 // Shut in on every side but the back: then he does turn.
 return most>-.2?best:undefined;
}
/** Home if the way is open, otherwise simply away from the enemy. */
export function safetyFrom(g:Game,u:Unit,foes:readonly Point[]):Point{
 const homes=u.team===3&&u.seaRaid?[{x:u.seaRaid.x,z:u.seaRaid.z}]:ownHomes(g,u.team);
 let cx=0,cz=0;for(const f of foes){cx+=f.x;cz+=f.z;}if(foes.length){cx/=foes.length;cz/=foes.length;}
 const home=homes.map(h=>({h,d:dist(h,u)})).sort((a,b)=>a.d-b.d)[0];
 if(home){
  const toHome=Math.atan2(home.h.x-u.x,home.h.z-u.z),toFoe=Math.atan2(cx-u.x,cz-u.z),open=!foes.length||Math.cos(toHome-toFoe)<.35;
  const held=foes.some(f=>dist(f,home.h)<R.homeSafeMeters);
  if(open&&!held)return home.h;
 }
 if(!foes.length)return {x:u.x,z:u.z};
 const away=Math.atan2(u.x-cx,u.z-cz),half=g.world.size/2-3;
 for(const off of [0,.5,-.5,1,-1,1.5,-1.5]){
  const x=clamp(u.x+Math.sin(away+off)*R.fleeMeters,-half,half),z=clamp(u.z+Math.cos(away+off)*R.fleeMeters,-half,half);
  if(g.walkable(x,z)&&g.workBoard.connected(g,u.x,u.z,x,z))return {x,z};
 }
 return home?.h??{x:u.x,z:u.z};
}
const bannerAt=new WeakMap<Game,number>();
function tell(g:Game,text:string){if(g.state.time-(bannerAt.get(g)??-1e9)<12)return;bannerAt.set(g,g.state.time);g.banner(text,4);}
/** Spread out at the end of the route, on ground the fighter can reach. */
export function ownSpot(g:Game,u:Unit,p:Point,wide=7):Point{
 const h=Math.imul(u.id,2654435761)>>>0,a=h%6283/1000,r=wide*Math.sqrt((h>>>13)%1000/1000);
 const x=p.x+Math.sin(a)*r,z=p.z+Math.cos(a)*r;
 return g.walkable(x,z)&&g.workBoard.connected(g,u.x,u.z,x,z)?{x,z}:p;
}
export function breakAndRun(g:Game,u:Unit,why:string){
 if(u.rout||!fighter(u)||underOrder(u))return; // sent by the player: they stand
 brokenAgain(u);
 if(u.carry>0&&(u as Unit&{plunder?:1}).plunder&&u.order==='return')return; // with the goods on his back he is running home already
 const to=ownSpot(g,u,safetyFrom(g,u,foesAround(g,u,R.senseMeters)));
 const back=u.withdraw;
 // A shared mission or campaign keeps its own books; everything private is dropped on the spot.
 if(!u.emergency&&!u.demobilizing&&!u.societyMissionId&&u.massRaidTarget===undefined&&!u.returnAfterCombat&&!u.seaRaid)g.interruptMission(u);
 delete u.playerTactical;if(back)u.withdraw=back;u.rout={since:g.state.time,feltAt:g.state.time,x:to.x,z:to.z,why};
 u.target=null;u.attackDestination=null;u.order='move';u.tx=to.x;u.tz=to.z;u.nerve=0;u.workReason=why+' — running';
 if(u.seaRaid&&u.seaRaid.phase!=='retreat'){u.seaRaid.phase='retreat';if(u.seaRaid.plan)u.seaRaid.plan.reason='Withdrawing: the band has broken';}
 // Everyone who was striking at a front sees a back; those further off look elsewhere.
 if(u.societyMissionId){const mates=g.state.units.filter(o=>o.hp>0&&o.team===u.team&&o.societyMissionId===u.societyMissionId);if(mates.filter(o=>o.rout).length*5>=mates.length*2)withdrawSocietyRaid(g,u,'The band has broken — going home');u.order='move';}
 g.invalidateRoute(u);runCue(g,u);
 if(u.team===0||g.visibleAt(u.x,u.z)){const near=g.state.units.reduce((n,o)=>n+(o.rout&&o.team===u.team&&dist(o,u)<R.senseMeters?1:0),0);
  if(near===3)tell(g,u.team===0?`Your fighters run: ${why.toLowerCase()}`:`${g.tribe(u.team)?.name??'The enemy'} breaks and runs.`);}
}
/** On the battle page whoever has got his breath back goes to his nearest comrades who still attack. */
const sentOut=new WeakSet<Unit>();/** Ordered to attack on the battle page. */export const wasSent=(u:Unit)=>sentOut.has(u);/** Told to stay instead. */export const notSent=(u:Unit)=>{sentOut.delete(u);};
function rejoin(g:Game,u:Unit){const m=g.state.units.filter(o=>o!==u&&o.team===u.team&&!!o.assault&&!o.rout&&!o.withdraw&&o.hp>0).sort((a,b)=>dist(a,u)-dist(b,u))[0],to=m?.assault??(sentOut.has(u)||u.team!==0?nearestEnemy(g,[u]):null);if(!to)return;u.assault={x:to.x,z:to.z};u.order='attackmove';u.tx=to.x;u.tz=to.z;u.attackDestination={x:u.tx,z:u.tz};u.workReason='Back into the fight';g.invalidateRoute(u);}
/** Called back by a leader. */
export const rallyNow=(g:Game,u:Unit)=>{if(u.rout)endRout(g,u);};
/** How often each has run on the battle page: after the third time he is gone for the day. */
const ran=new WeakMap<Unit,number>();
const finishedWoundedRouts=new WeakSet<Unit>();
/** A badly wounded rival who rallied once and then finished fleeing again. */
export const takeFinishedWoundedRout=(u:Unit)=>finishedWoundedRouts.delete(u);
function endRout(g:Game,u:Unit){
 if(g.fieldOnly&&u.team!==0){const n=(ran.get(u)??0)+1;ran.set(u,n);}
 delete u.rout;u.pillage=-1;setNerve(u,Math.max(R.rallyNerve,nerveOf(u)));u.target=null;u.attackDestination=null;g.invalidateRoute(u);
 u.stationOnArrival=u.team===0&&fighter(u)?true:undefined;u.order=u.team===0?'hold':'idle';u.workReason='Rallied — ready again';
 if(u.withdraw){u.order='move';u.tx=u.withdraw.x;u.tz=u.withdraw.z;u.withdraw.since=g.state.time;u.workReason='Falling back';}
 else if(u.hp<u.maxHp*.2&&!(g.fieldOnly&&sentOut.has(u))&&!u.seaRaid&&!u.societyMissionId){u.workReason=withdrawFighters(g,[u],'judged')?'Badly hurt — going home':'Badly hurt — resting';return;}
 // Whoever takes heart again goes back to the company, if it is still in the fight he ran from.
 const ids=u.team===0?formationOf(g,u)?.memberIds:undefined,up=(o:Unit)=>o!==u&&o.team===u.team&&!!o.assault&&!o.rout&&!o.withdraw&&o.hp>0,mate=ids&&g.state.units.find(o=>ids.includes(o.id)&&up(o))||(g.fieldOnly&&u.team===0?g.state.units.filter(up).sort((a,b)=>dist(a,u)-dist(b,u))[0]:undefined);
 if(mate?.assault&&u.withdraw?.by!=='order'){u.assault={...mate.assault};u.order='attackmove';u.tx=mate.assault.x;u.tz=mate.assault.z;u.attackDestination={x:u.tx,z:u.tz};u.workReason='Back into the fight';}
 else if(g.fieldOnly&&u.team!==0&&!u.withdraw){const on=nearestEnemy(g,[u]);if(on){u.assault={x:on.x,z:on.z};u.order='attackmove';u.tx=on.x;u.tz=on.z;u.attackDestination={x:on.x,z:on.z};u.workReason='Back into the fight';}} // nobody rallies only to stand about
 if(u.team===0)tell(g,'Your fighters have rallied.');
}
function routAI(g:Game,u:Unit,dt:number){
 const r=u.rout!,close=foesAround(g,u,R.rallyMeters);
 if(close.length)r.feltAt=g.state.time;
 if((ran.get(u)??0)>=3&&g.fieldOnly){
  if(dist(u,r)<3){
   const a=Math.atan2(u.x-(close[0]?.x??0),u.z-(close[0]?.z??0)),x=u.x+Math.sin(a)*R.fleeMeters,z=u.z+Math.cos(a)*R.fleeMeters;
   if(close.length&&g.walkable(x,z)){r.x=x;r.z=z;u.tx=x;u.tz=z;g.invalidateRoute(u);}
   else{
    if(g.fieldLines&&!close.length&&u.hp<=u.maxHp*.2&&u.withdraw?.by!=='order')finishedWoundedRouts.add(u);
    u.vx=u.vz=0;return;
   }
  }
  u.order='move';u.tx=r.x;u.tz=r.z;g.steer(u,dt);return;
 }
 // Enough friends still standing around them, or quiet, and they turn again.
 let friends=0;eachNear(g,u.x,u.z,R.rallyMeters,o=>{if(o!==u&&o.team===u.team&&fighter(o)&&!isLeaving(o))friends+=strength(o);});
 const foes=close.reduce((n,o)=>n+strength(o),0),quiet=g.state.time-r.feltAt>=R.rallyQuiet*(1-.5*(u.discipline??0))||friends>foes*2&&g.state.time-r.since>6;
 // Someone badly hurt does not come back into this fight, whoever stands by them.
 const spent=u.hp<u.maxHp*R.spentHp&&g.state.time-r.feltAt<R.rallyQuiet*2;
 // They look back, see they are the more after all, and turn round.
 if(!spent&&close.length&&g.state.time-r.since>3&&holdsTheField(g,u)){setNerve(u,Math.max(nerveOf(u),R.rallyNerve));endRout(g,u);return;}
 if(quiet&&!spent){setNerve(u,Math.min(1,nerveOf(u)+(commanderAuraFor(g,u)?.12:.07)*dt));if(nerveOf(u)>=R.rallyNerve||g.state.time-r.since>R.rallySeconds){endRout(g,u);return;}}
 const arrived=dist(u,r)<3;
 if(arrived&&!close.length&&u.hp<u.maxHp*.5){const home=ownHomes(g,u.team).sort((a,b)=>dist(a,u)-dist(b,u))[0];if(home&&dist(home,u)>R.homeSafeMeters){r.x=home.x;r.z=home.z;g.invalidateRoute(u);}}
 if(dist(u,r)<3&&!close.length){u.order='hold';u.tx=u.x;u.tz=u.z;u.workReason='Catching breath';return;}
 if(arrived||close.length&&(g.state.time*2|0)!==((g.state.time-dt)*2|0)&&close.some(f=>Math.cos(Math.atan2(f.x-u.x,f.z-u.z)-Math.atan2(r.x-u.x,r.z-u.z))>.6)){const to=veer(g,u,r,arrived?[]:close)??safetyFrom(g,u,close);r.x=to.x;r.z=to.z;g.invalidateRoute(u);}
 u.target=null;u.order='move';u.tx=r.x;u.tz=r.z;u.workReason=r.why+' — running';g.steer(u,dt);
}

// -- orderly retreat --------------------------------------------------------------------------------------------------
/** Break off and go home together. Used by the player's order and by leaders who judge the odds bad. */
export function withdrawFighters(g:Game,units:readonly Unit[],by:'order'|'judged',to?:Point){
 if(by==='order')for(const u of units){release(u);notSent(u);}
 const list=units.filter(u=>fighter(u)&&!isDependent(g,u)&&!underOrder(u));if(!list.length)return 0;
 let cx=0,cz=0;for(const u of list){cx+=u.x;cz+=u.z;}cx/=list.length;cz/=list.length;
 const homes=ownHomes(g,list[0].team).sort((a,b)=>Math.hypot(a.x-cx,a.z-cz)-Math.hypot(b.x-cx,b.z-cz)),home=to??homes[0];if(!home)return 0;
 const dx=cx-home.x,dz=cz-home.z,d=Math.hypot(dx,dz)||1,stand=to?0:Math.min(9,d);
 const px=home.x+dx/d*stand,pz=home.z+dz/d*stand,cols=Math.max(3,Math.ceil(Math.sqrt(list.length)*1.4));
 list.forEach((u,i)=>{
  const slot=g.nearestWalk(u,px+((i%cols)-(cols-1)/2)*1.7*(dz/d)-Math.floor(i/cols)*1.7*(dx/d),pz-((i%cols)-(cols-1)/2)*1.7*(dx/d)-Math.floor(i/cols)*1.7*(dz/d))??{x:px,z:pz};
  // A wounded defender can rally after the raid has ended. Automatic
  // fallback only takes over movement until the weapon return can resume.
  const returning=by==='judged'&&(u.demobilizing||u.emergency?.autoArmed);
  if(!returning)g.interruptMission(u);
  delete u.rout;
  u.withdraw={x:slot.x,z:slot.z,since:g.state.time,by};u.pillage=-1;u.target=null;u.node=null;u.attackDestination=null;u.stationOnArrival=u.team===0&&!returning?true:undefined;
  u.order='move';u.tx=slot.x;u.tz=slot.z;u.workReason='Falling back';
 });
 return list.length;
}
function withdrawAI(g:Game,u:Unit,dt:number){
 const w=u.withdraw!;
 if(u.order!=='move'||g.state.time-w.since>240){delete u.withdraw;return false;}
 u.target=null;u.tx=w.x;u.tz=w.z;u.workReason='Falling back';
 if(g.steer(u,dt)||dist(u,w)<1.2||dist(u,w)<6&&u.stuckT>1){
  // A fighter posted back home has left the old front line.
  if(w.by==='order')leaveRanks(g,[u]);
  delete u.withdraw;
  u.order=u.team===0?'hold':'idle';
  u.workReason=u.team===0?'Back home — waiting for orders':'Back home';
  if(u.carry>0&&u.carryType&&!g.fieldOnly){u.order='return';u.workReason='Setting down what was carried off';}
  if(w.by==='judged'&&g.fieldOnly&&(u.hp>u.maxHp*.25||sentOut.has(u)))rejoin(g,u);
 }
 return true;
}

// -- told to attack ---------------------------------------------------------------------------------------------------
/** The nearest enemy these fighters can see: people first, then what stands. */
export function nearestEnemy(g:Game,units:readonly Unit[]):Unit|Building|null{
 if(!units.length)return null;let best:Unit|Building|null=null,low=Infinity,x=0,z=0;for(const u of units){x+=u.x;z+=u.z;}x/=units.length;z/=units.length;const team=units[0].team;
 const see=(p:Point)=>team!==0||g.visibleAt(p.x,p.z);
 for(const o of g.state.units){if(o.hp<=0||o.team===team||o.prisoner||o.shelterId||!g.isFoe(team,o.team)||!see(o)||!missionMayTargetCivilian(g,units[0],o))continue;const d=Math.hypot(o.x-x,o.z-z)+(fighter(o)?0:25);if(d<low){low=d;best=o;}}
 if(!best)for(const b of g.state.buildings){if(b.hp<=0||b.plannedCost||b.team===team||!g.isFoe(team,b.team)||!see(b))continue;const d=Math.hypot(b.x-x,b.z-z);if(d<low){low=d;best=b;}}
 return best;
}
/** People told to attack together who stand in separate bodies, such as a line and a wing gone round the side, each come on from where they are.
 * Nobody marches across the field first to join one long line. */
function bodiesOf(g:Game,list:readonly Unit[]):Unit[][]{
 const by=new Map<number,Unit[]>();for(const u of list){const k=formationOf(g,u)?.id??-1;const l=by.get(k);if(l)l.push(u);else by.set(k,[u]);}
 const out:{us:Unit[];x:number;z:number}[]=[];
 for(const us of [...by.values()].sort((a,b)=>b.length-a.length)){
  const x=us.reduce((n,u)=>n+u.x,0)/us.length,z=us.reduce((n,u)=>n+u.z,0)/us.length,near=us.length<4?out[0]:out.find(o=>Math.hypot(o.x-x,o.z-z)<R.bodyMeters);
  if(near)near.us.push(...us);else out.push({us:[...us],x,z});
 }
 return out.map(o=>o.us);
}
/** A place in the line, drawn in towards its middle when it would lie in water or rock. */
function dry(g:Game,at:Point,ox:number,oz:number):Point{for(let k=1;k>.05;k-=.25){const x=at.x+ox*k,z=at.z+oz*k;if(g.walkable(x,z))return{x,z};}return{x:at.x,z:at.z};}
/** Water or rock lies between them: the way there is longer than it looks. */
export function parted(g:Game,a:Point,b:Point):boolean{const d=Math.hypot(b.x-a.x,b.z-a.z);if(d<4)return false;const n=Math.min(6,Math.ceil(d/3));for(let i=1;i<n;i++)if(!g.walkable(a.x+(b.x-a.x)*i/n,a.z+(b.z-a.z)*i/n))return true;return false;}
/** Send fighters at a foe, a building or a place, to fight on until told otherwise or broken. */
export function orderAssault(g:Game,units:readonly Unit[],target:Unit|Building|Point){
 heed(g,units);const list=units.filter(u=>fighter(u)&&!isRouted(u)&&!isDependent(g,u)),thing='kind' in target?target as Unit|Building:null;tellTwice(g,list,target.x,target.z);
 // Horse and foot are bodies of their own; against people each body goes for whoever stands opposite, not all for one spot.
 const horse=list.filter(u=>unitCombatRole(u)==='mounted'),bodies=horse.length>=4&&horse.length<list.length?[...bodiesOf(g,list.filter(u=>unitCombatRole(u)!=='mounted')),...bodiesOf(g,horse)]:bodiesOf(g,list),
  aims=thing?.kind==='building'?bodies.map(()=>target as Point):list[0]?.team===0?abreast(bodies,target):opposite(g,bodies,target),aim=new Map<Unit,Point>(),place=new Map<Unit,Point>();
 bodies.forEach((b,k)=>{const at=aims[k];g.slotOffsets([...b],at.x,at.z).forEach((o,i)=>{aim.set(b[i],at);place.set(b[i],dry(g,at,o.ox,o.oz));});});
 list.forEach(u=>{
  g.interruptMission(u);delete u.standingGuard;sentOut.add(u);
  u.assault={x:aim.get(u)!.x,z:aim.get(u)!.z,...(thing?.kind==='building'?{town:thing.team}:{})};
  u.pillage=-1;u.node=null;u.stationOnArrival=u.team===0?true:undefined;u.attackDestination={...place.get(u)!};
  u.target=thing;u.order=thing?'attack':'attackmove';u.tx=u.attackDestination.x;u.tz=u.attackDestination.z;u.workReason='Attacking';g.invalidateRoute(u);
 });
 return list.length;
}
/** The player's own ranks go where he sent them side by side as they stand now: no company picks a foe of its own. */
function abreast(bodies:readonly (readonly Unit[])[],to:Point):Point[]{
 const foot=bodies.filter(b=>b.length&&unitCombatRole(b[0])!=='mounted'),all=(foot.length?foot:bodies).flat(),mid=(l:readonly Unit[])=>({x:l.reduce((n,u)=>n+u.x,0)/l.length,z:l.reduce((n,u)=>n+u.z,0)/l.length}),c=mid(all),d=Math.hypot(to.x-c.x,to.z-c.z)||1,fx=(to.x-c.x)/d,fz=(to.z-c.z)/d;
 return bodies.map(b=>{const m=mid(b),s=(m.x-c.x)*fz-(m.z-c.z)*fx;return{x:to.x+fz*s,z:to.z-fx*s};});
}
/** When nobody is left before him, a man of the player's ranks goes on with his whole body, to the foes nearest to all of it, and keeps his place in it. */
type Goal={at:number;foe:Unit|null;x:number;z:number;off:Map<Unit,Point>};
const goals=new WeakMap<object,Goal>();
function onTogether(g:Game,u:Unit,a:NonNullable<Unit['assault']>):boolean{
 const f=formationOf(g,u);if(!f)return false;let q=goals.get(f);
 if(!q||g.state.time-q.at>2.5||q.foe&&(q.foe.hp<=0||q.foe.floored||isLeaving(q.foe))){
  const us=g.state.units.filter(o=>o.team===u.team&&o.hp>0&&!isLeaving(o)&&!o.floored&&formationOf(g,o)===f);if(!us.length)return false;
  const x=us.reduce((n,o)=>n+o.x,0)/us.length,z=us.reduce((n,o)=>n+o.z,0)/us.length;let foe:Unit|null=null,low=Infinity;
  for(const o of g.state.units){if(o.team===u.team||o.hp<=0||o.prisoner||o.floored||isLeaving(o)||!fighter(o)||!g.isFoe(u.team,o.team)||!g.visibleAt(o.x,o.z))continue;const d=Math.hypot(o.x-x,o.z-z);if(d<low){low=d;foe=o;}}
  q={at:g.state.time,foe,x:foe?.x??x,z:foe?.z??z,off:new Map()};if(foe)g.slotOffsets(us,foe.x,foe.z).forEach((o,i)=>q!.off.set(us[i],{x:o.ox,z:o.oz}));goals.set(f,q);
 }
 const o=q.off.get(u);if(!q.foe||!o)return false;
 a.x=q.x;a.z=q.z;const {x,z}=dry(g,q,o.x,o.z);if(u.order!=='attackmove'||Math.hypot(u.tx-x,u.tz-z)>1.5){u.order='attackmove';u.target=null;u.tx=x;u.tz=z;u.attackDestination={x,z};g.invalidateRoute(u);}return true;
}
function assaultAI(g:Game,u:Unit){
 const a=u.assault!;if(u.order==='move'){delete u.assault;return;}
 if(u.order==='attack'&&u.target&&u.target.hp>0)return;
 const m=moment(u);if(g.state.time<m.retargetAt)return;m.retargetAt=g.state.time+.4;
 const keep=u.order;u.order='attack';const foe=g.acquireTarget(u,dist(u,a)>14&&keep==='attackmove'?noticeMeters(g,u,45):45);u.order=keep;const own=u.team===0&&a.town===undefined&&u.range<8&&unitCombatRole(u)!=='mounted';if(own&&(!foe||foe.kind!=='unit'||dist(u,foe)>R.ownGround)&&onTogether(g,u,a))return; // in ranks they come on together, and look about only once there
 const next=foe?.kind==='unit'?foe:a.town!==undefined?g.state.buildings.filter(b=>b.team===a.town&&b.hp>0&&!b.plannedCost&&dist(b,u)<70&&g.isFoe(u.team,b.team)&&(u.team!==0||g.exploredAt(b.x,b.z))).sort((p,q)=>dist(p,u)-dist(q,u))[0]??null:foe;
 if(next){a.x=next.x;a.z=next.z;u.target=next;u.tx=next.x;u.tz=next.z;u.attackDestination={x:next.x,z:next.z};u.order='attack';g.invalidateRoute(u);return;}
 if(dist(u,a)>14){if(u.order!=='attackmove'){u.order='attackmove';u.tx=a.x;u.tz=a.z;u.attackDestination={x:a.x,z:a.z};}return;}
 if(a.home){campWorkDone(g,u);return;}
 if(g.fieldOnly&&u.team===0&&a.town===undefined){const on=nearestEnemy(g,[u]);if(on&&on.kind==='unit'){a.x=on.x;a.z=on.z;u.order='attackmove';u.tx=on.x;u.tz=on.z;u.attackDestination={x:on.x,z:on.z};g.invalidateRoute(u);return;}} // the day is not over while any of them stand
 delete u.assault;u.target=null;u.attackDestination=null;u.order=u.team===0?'hold':'idle';u.workReason='No enemy left in sight';
}

// -- bands that lead themselves ---------------------------------------------------------------------------------------
type Band={formed?:boolean;metAt?:number;barredAt?:number;shaped?:boolean;team:number;members:Unit[];x:number;z:number;odds:number;waitUntil:number;gather:boolean;judgedAt:number};
const bands=new WeakMap<Game,Map<string,Band>>(),bandOf=new WeakMap<Unit,Band>();
/** Those who marched out as one host stay one host in their leader's eyes, whatever each of them is doing just now. */
type Host={key:string;team:number;raised:number;goal:Point;/** sent to keep this ground, not to go looking for a fight */keep?:boolean;/** gave the day up for good */broken?:boolean;/** since when it has looked lost */badAt?:number;restAt?:number};
const hosts=new WeakMap<Unit,Host>();
const hostKeys={has:(u:Unit)=>hosts.has(u)&&!hosts.get(u)!.broken,get:(u:Unit)=>hosts.get(u)?.key};
export function marchAsHost(g:Game,units:readonly Unit[],goal:Point,join?:Unit,keep=false){
 const old=join&&hosts.get(join),h:Host=old&&!old.broken?old:{key:'h'+g.id(),team:units[0]?.team??0,raised:0,goal:{x:goal.x,z:goal.z},...(keep?{keep}:{})};h.raised+=units.length;for(const u of units)hosts.set(u,h);
}
export const inHost=(u:Unit)=>hosts.has(u)&&!hosts.get(u)!.broken;
export function dismissHost(units:readonly Unit[]){for(const u of units)hosts.delete(u);}
/** This one's host has given the day up. */
export const hostBroken=(u:Unit)=>!!hosts.get(u)?.broken;
const bandKey=(u:Unit)=>hostKeys.has(u)&&!u.seaRaid?hostKeys.get(u)!:u.societyMissionId?`m${u.team}:${u.societyMissionId}`:u.seaRaid?`s${u.team}:${Math.round(u.seaRaid.goalX)}:${Math.round(u.seaRaid.goalZ)}`:u.pillage>=0||u.massRaidTarget!==undefined?`p${u.team}:${u.pillage}:${u.massRaidTarget??''}`:'';
/** Odds as a leader on the spot would weigh them: bodies in sight, what they carry, how they stand to each other. Above 1 favours us. */
export function oddsInSight(g:Game,mine:readonly Unit[],x:number,z:number,sight:number=R.sightMeters){
 if(!mine.length)return {odds:0,foes:0,nearest:Infinity};
 const foes:Unit[]=[];let nearest=Infinity;eachNear(g,x,z,sight,(o,d)=>{if((fighter(o)||o.type==='worker'&&o.order==='attack'&&!o.prisoner)&&!isLeaving(o)&&o.team!==mine[0].team&&g.isFoe(mine[0].team,o.team)){foes.push(o);nearest=Math.min(nearest,d);}});
 let us=0,them=0;for(const u of mine)us+=strength(u);for(const f of foes)them+=strength(f);
 for(const b of g.state.buildings)if((b.type==='watchtower'||b.type==='keep')&&b.hp>0&&b.build>=1&&g.isFoe(mine[0].team,b.team)&&Math.hypot(b.x-x,b.z-z)<sight){them+=R.towerWeight;nearest=Math.min(nearest,Math.hypot(b.x-x,b.z-z));}
 if(!them)return {odds:9,foes:0,nearest};
 let ours=0,theirs=0,n=0;const some=mine.slice(0,8),their=foes.slice(0,8);
 for(const a of some)for(const b of their){ours+=counterMatchup(plainFacts(a),plainFacts(b)).multiplier;theirs+=counterMatchup(plainFacts(b),plainFacts(a)).multiplier;n++;}
 const edge=n?Math.sqrt(ours/Math.max(.1,theirs)):1;
 return {odds:Math.pow(us/them,1.5)*edge,foes:foes.length,nearest};
}
function judgeBands(g:Game){
 const now=new Map<string,Unit[]>(),old=bands.get(g)??new Map<string,Band>(),next=new Map<string,Band>(),own=new Set(warUnderWay(g.state,0)?.armyIds);
 for(const u of g.state.units){if(u.team===0&&!own.has(u.id)||u.host!==undefined/* a host is judged whole, by whoever leads it (campaign/host.ts) */||!fighter(u)||isLeaving(u)||u.emergency||u.carry>0||u.order!=='attack'&&u.order!=='attackmove'&&!hostKeys.has(u))continue;const k=bandKey(u);if(!k)continue;const l=now.get(k);if(l)l.push(u);else now.set(k,[u]);}
 for(const [k,members] of now){
  // The head of the band: the fighter with most friends about them.
  let head=members[0],most=-1;for(const u of members.slice(0,24)){let n=0;for(const v of members)if(dist(u,v)<R.bandMeters/2)n++;if(n>most){most=n;head=u;}}
  const here=members.filter(u=>dist(u,head)<R.bandMeters);let x=0,z=0;for(const u of here){x+=u.x;z+=u.z;}x/=here.length;z/=here.length;
  // Everyone of ours who still stands in this fight counts, whoever they came with and whatever they do this instant.
  const ours=new Set(here);eachNear(g,x,z,R.sightMeters,u=>{if(u.team===members[0].team&&fighter(u)&&!isLeaving(u))ours.add(u);});
  const seen=oddsInSight(g,[...ours],x,z),was=old.get(k),prior=was?.members.some(u=>members.includes(u))?was:undefined,band:Band={team:members[0].team,members,x,z,odds:seen.odds,waitUntil:prior?.waitUntil??0,gather:false,judgedAt:g.state.time,formed:prior?.formed,metAt:prior?.metAt,shaped:prior?.shaped,barredAt:prior?.barredAt};next.set(k,band);
  for(const u of members)bandOf.set(u,band);
  // Nobody beats spears against a stone wall for an hour: they see it is no use and go.
  // A host on campaign waits for its engines instead: that is for whoever leads the war.
  if(!warUnderWay(g.state,band.team)?.armyIds.includes(head.id)&&here.filter(u=>u.target?.kind==='building').length*2>here.length&&here.some(u=>barred(g,u))){band.barredAt??=g.state.time;if(g.state.time-band.barredAt>R.barredSeconds){fallBack(g,band,'No way through these walls — turning back');continue;}}else if(!here.some(u=>u.target?.kind==='building'))band.barredAt=undefined;
  if(!seen.foes&&seen.nearest===Infinity){
   if(hosts.has(head)&&!head.seaRaid){commandHost(g,k,here,seen.odds,g.tribe(band.team)?.aggro??.5);pressOn(g,members,head);}
   // Within a few minutes' walk of the mark a host closes up once, so that it arrives as one body.
   const to=head.attackDestination??(head.seaRaid?{x:head.seaRaid.goalX,z:head.seaRaid.goalZ}:null),away=to?dist(head,to):0;
   if(!band.formed&&members.length>=6&&away>60&&away<140){if(members.length-here.length<members.length*.25)band.formed=true;
    else if(g.fieldOnly)band.formed=true;else{band.waitUntil||=g.state.time+R.musterSeconds;if(g.state.time<band.waitUntil)band.gather=true;else{band.formed=true;band.waitUntil=0;}}}
   continue;
  }
  if(!band.shaped&&seen.foes&&seen.nearest>12&&seen.nearest<30){band.shaped=true;takeShape(g,here,head,seen);}
  if(g.fieldOnly)continue; // on the battle page nobody weighs the odds again and again in the middle of a river: they fight until they break
  const inContact=seen.nearest<8,bold=clamp(1.25-(g.tribe(band.team)?.aggro??.5)*.5,.75,1.25),turn=(inContact?R.breakOffOdds:R.turnBackOdds)*bold;
  const missing=members.length-here.length;
  if(seen.odds<R.waitOdds&&missing>=Math.max(1,members.length*.2)&&!inContact&&seen.nearest>14){
   // Friends are still coming up: wait for them rather than feed the fight one by one.
   if(!band.waitUntil)band.waitUntil=g.state.time+R.waitSeconds;if(g.state.time<band.waitUntil){band.gather=true;continue;}
  }
  const host=hosts.get(head);
  if(host&&!head.seaRaid){
   const up=[...ours];
   if(seen.odds>=Math.max(turn,COMMAND_RULES.lost))host.badAt=undefined;else host.badAt??=g.state.time;
   // One bad moment is not a lost day: runners rally, a wing comes in.
   if(host.badAt!==undefined&&g.state.time-host.badAt<COMMAND_RULES.sureSeconds)continue;
   if(up.length<host.raised*COMMAND_RULES.again&&seen.odds<COMMAND_RULES.lost){host.broken=true;fallBack(g,band);continue;}
   if(seen.odds>=turn){commandHost(g,k,here,seen.odds,g.tribe(band.team)?.aggro??.5);pressOn(g,members,head);}
  }
  if(seen.odds>=turn)continue;
  // People who crossed the sea to raid do not turn at the sight of the village: they try it first.
  if(members[0].seaRaid){if(inContact)band.metAt??=g.state.time;if(band.metAt===undefined||g.state.time-band.metAt<R.raidTrySeconds)continue;}
  if(ownHomes(g,band.team).some(h=>Math.hypot(h.x-x,h.z-z)<R.homeDutyMeters))continue;
  fallBack(g,band);
 }
 bands.set(g,next);
}
/** Nobody of a host on the attack stands about: who has nothing to do goes for the enemy, or on toward the goal. The beaten rest first and gather. */
function pressOn(g:Game,members:readonly Unit[],head:Unit){
 const h=hosts.get(head)!,idle=members.filter(u=>(u.order==='idle'||u.order==='hold')&&!u.conflictIntent&&!u.standingGuard&&!u.escortId);if(!idle.length)return; // those who hold a taken hall stay there
 const foe=nearestEnemy(g,idle),struck=h.keep&&members.some(u=>g.state.time-(moments.get(u)?.hurtAt??-1e9)<3);
 // Those who hold a place come down on whoever is close or shoots at them, and go back to it afterwards.
 const to=foe&&dist(foe,head)<(h.keep?struck?45:18:140)?foe:h.goal;
 if(h.keep&&to===h.goal){for(const u of idle)if(dist(u,h.goal)<20){u.order='hold';u.workReason='Holding this ground';}if(idle.every(u=>dist(u,h.goal)<20))return;}
 if(dist(head,to)<6&&!foe)return;
 for(const u of idle){if(nerveOf(u)<R.rallyNerve||u.hp<u.maxHp*R.spentHp||h.keep&&betterHere(g,u,to))continue;u.stationOnArrival=undefined;u.order='attackmove';u.tx=to.x;u.tz=to.z;u.attackDestination={x:to.x,z:to.z};u.workReason='Back into the fight';g.invalidateRoute(u);}
}
/** On sight of the enemy a host that marches in ranks changes to the ranks that suit this enemy. */
function takeShape(g:Game,here:readonly Unit[],head:Unit,seen:{odds:number}){
 const now=formationOf(g,head);if(!now)return;const mine=here.filter(u=>formationOf(g,u)?.id===now.id),foes:Unit[]=[];if(mine.length<4)return;
 eachNear(g,head.x,head.z,R.sightMeters,o=>{if(fighter(o)&&!isLeaving(o)&&o.team!==head.team&&g.isFoe(head.team,o.team))foes.push(o);});
 const kind=suitedFormation(mine,foes,Math.min(seen.odds,1.5));if(kind===now.kind)return;if(placeOf(g,head)){now.kind=kind;return;} // ranks change shape as they walk, nobody goes back to begin anew
 const to=head.attackDestination??{x:head.tx,z:head.tz},goal=mine.some(u=>u.attackDestination),slots=assignFormation(g,[...mine],to.x,to.z,false,kind,true);if(!slots)return;
 let x=0,z=0;for(const u of mine){x+=u.attackDestination?.x??u.tx;z+=u.attackDestination?.z??u.tz;}x/=mine.length;z/=mine.length;
 mine.forEach((u,i)=>{const p={x:x+slots[i].ox,z:z+slots[i].oz};if(goal)u.attackDestination=p;if(!u.target){u.tx=p.x;u.tz=p.z;}g.invalidateRoute(u);});
}
function fallBack(g:Game,band:Band,why='The odds are bad — falling back'){
 const lead=band.members[0];
 if(lead.seaRaid){for(const u of band.members)if(u.seaRaid){u.seaRaid.phase='retreat';if(u.seaRaid.plan)u.seaRaid.plan.reason='Withdrawing: the odds are bad';u.target=null;u.order='move';u.tx=u.seaRaid.x;u.tz=u.seaRaid.z;u.attackDestination=null;u.workReason=why;g.invalidateRoute(u);}}
 else if(lead.societyMissionId&&withdrawSocietyRaid(g,lead,why)){/* the mission brings its own people home */}
 else withdrawFighters(g,band.members,'judged');
 if(g.visibleAt(band.x,band.z))tell(g,`${g.tribe(band.team)?.name??'The enemy'} ${why.startsWith('No way')?'finds no way through the walls and turns back':'judges the odds bad and falls back'}.`);
}

// -- hooks --------------------------------------------------------------------------------------------------------------
/** Before any other thinking: people who have broken or are falling back do only that. */
export function battleAI(g:Game,u:Unit,dt:number):boolean{
 // The player's own person first, fighter or not.
 if((handOf(u)||u.workReason===BY_HAND)&&!u.boat){
  const m=moment(u),step=Math.hypot(u.x-m.px,u.z-m.pz);if(step>u.speed*dt*.5)m.run=Math.min(60,m.run+step);else if(step<u.speed*dt*.15)m.run=0;const hx=(u.x-m.px)/Math.max(.01,dt),hz=(u.z-m.pz)/Math.max(.01,dt);m.px=u.x;m.pz=u.z;
  if(roleOfType(u.type)==='mounted')trample(g,u,hx,hz);
  if(handAI(g,u,dt))return true;
 }
 if(u.drilling?.levy&&!u.emergency)return drillGroundAI(g,u,dt);
 if(u.team===0&&!u.militia&&u.type==='worker'&&!u.rout&&!u.withdraw)return false;
 const m=moments.get(u);
 if(m){const step=Math.hypot(u.x-m.px,u.z-m.pz);if(step>u.speed*dt*.5)m.run=Math.min(60,m.run+step);else if(step<u.speed*dt*.15)m.run=0;if(m.run>(u.horse==='elephant'?TREAD.run:5)&&step>0&&!u.rout&&roleOfType(u.type)==='mounted')trample(g,u,(u.x-m.px)/Math.max(.01,dt),(u.z-m.pz)/Math.max(.01,dt));m.px=u.x;m.pz=u.z;}
 else if(roleOfType(u.type)==='mounted')moment(u);
 if(u.prisoner||u.hp<=0||u.boat){if(u.rout)delete u.rout;if(u.withdraw)delete u.withdraw;return false;}
 if(u.wallStand&&(u.rout||u.withdraw)){u.order='move';if(wallAI(g,u,dt)&&u.wallStand)return true;}
 if(u.floored){if(g.state.time<u.floored.until){u.vx=u.vz=0;if(u.floored.crawl)crawlOff(g,u,dt);return true;}delete u.floored;}
 if(u.posture&&gettingUp(g,u))return true;
 if(u.rout){routAI(g,u,dt);return true;}
 if(u.withdraw)return withdrawAI(g,u,dt);
 if(u.gunId!==undefined&&crewAI(g,u,dt))return true;
 if((u.wallStand||g.state.ladders)&&wallAI(g,u,dt))return true;
 if(u.drilling&&drillGroundAI(g,u,dt))return true;
 if(u.range>=8)watchAim(g,u);
 if(g.state.air&&belowAI(g,u,dt))return true;
 if(pressedAI(g,u,dt))return true;
 if(quiverAI(g,u,dt))return true;
 if(u.horse&&mountedArmsAI(g,u,dt))return true;
 if(u.range>=8&&coverAI(g,u,dt))return true;
 if(lullAI(g,u,dt))return true;
 if(rideAgain(g,u,dt))return true;
 if(u.assault)assaultAI(g,u);
 if(commandedAI(g,u,dt))return true;
 const band=bandOf.get(u);
 if(band?.gather&&band.waitUntil>g.state.time&&g.state.time-band.judgedAt<3&&(u.order==='attack'||u.order==='attackmove')&&(!m||g.state.time-m.hurtAt>3)){
  if(dist(u,band)>5){const tx=u.tx,tz=u.tz;u.tx=band.x;u.tz=band.z;g.steer(u,dt);u.tx=tx;u.tz=tz;}
  u.workReason='Waiting for the rest of the band';return true;
 }
 return false;
}
const judged=new WeakMap<Game,number>();
/** Once per tick; costs nothing while nobody fights. */
export function tickBattle(g:Game,dt:number){
 if(!(dt>0))return;
 const t=g.state.time;tickSelfDrill(g);tickHungryArmy(g);tickWinterTraining(g);tickCampClearing(g);tickCover(g);
 if(t-(judged.get(g)??-1e9)>=R.judgeSeconds||t<(judged.get(g)??0)){judged.set(g,t);judgeBands(g);}
 const acc=(clocks.get(g)??0)+dt;if(acc<R.reviewSeconds){clocks.set(g,acc);return;}clocks.set(g,0);
 const first=!hot.has(g),warm=t-(hot.get(g)??-1e9)<R.hotSeconds;
 if(first)hot.set(g,g.state.units.some(u=>u.nerve!==undefined||u.rout)?t:-1e9);
 if(!warm&&!g.state.units.some(u=>u.nerve!==undefined||u.rout)){fallen.delete(g);return;}
 reviewNerve(g,acc);tickBreaking(g);groupMorale(g);
}
/** Plain reading for the panels. */
/** Turning away from someone who is striking at you: a few slow steps with your back half open. Friends still fighting them, or ranks that hold, make it easier. */
export function breakingAway(g:Game,u:Unit):number{
 if(u.order!=='move'||u.rout||u.range>=8&&!u.withdraw||!fighter(u))return 1;
 if(u.withdraw&&g.state.time-u.withdraw.since>R.breakSeconds)return 1; // the first steps are the hard ones; being struck again does not hold them there
 const m=moments.get(u);if(!m||g.state.time-Math.max(m.hurtAt,m.blowAt)>R.breakSeconds)return 1;
 let foe=false,cover=false;
 eachNear(g,u.x,u.z,R.breakMeters,o=>{
  if(o.team===u.team)cover||=o!==u&&o.order==='attack'&&fighter(o)&&!isLeaving(o);
  else foe||=o.order==='attack'&&fighter(o)&&!isLeaving(o)&&g.isFoe(u.team,o.team)&&dist(o,u)<=o.range+u.r+1.2;
 });
 return !foe?1:cover||(formationOf(g,u)?.cohesion??0)>.75?R.breakCovered:R.breakPace+(R.breakCovered-R.breakPace)*(u.discipline??0); // the drilled step back together when told
}
/** A click on the ground means: go there. On a battle field they do just that, and shooters nowhere stop to shoot on the way. In the village fighters with hand weapons deal with whom they meet. Those already trading blows are being pulled out, and simply go. */
export function goReady(g:Game,units:readonly Unit[]):boolean{
 return !g.fieldOnly&&units.length>0&&units.every(u=>u.range<8&&fighter(u)&&!isLeaving(u)&&g.state.time-Math.max(moments.get(u)?.hurtAt??-1e9,moments.get(u)?.blowAt??-1e9)>3);
}
export const nerveWord=(u:Unit)=>u.rout?'Running':u.withdraw?'Falling back':nerveOf(u)>.65?'Steady':nerveOf(u)>.3?'Shaken':'About to break';

// -- struck down ------------------------------------------------------------------------------------------------------
/** Does this body live through a blow that would have ended it? People differ, and the same person has less luck when already hurt and running. Same for every people. */
export function strickenNotKilled(g:Game,u:Unit,bullet=false):boolean{
 if(u.prisoner||pastHelp.has(u)||dauntless(u)&&u.hp<=u.maxHp*.2)return false;const luck=((Math.imul(u.id,2654435761)^Math.imul(Math.floor(g.state.time*2)+7,40503))>>>0)%1000/1000;
 return luck<(isRouted(u)||u.hp<=u.maxHp*.2?R.caughtShare:R.woundedShare)*(bullet?R.shotShare:1);
}
/** On foot, a man struck down stays on the ground a while. Riders cling to the horse; on a wall or in a boat there is nowhere to lie. */
function goDown(g:Game,u:Unit){
 if(1)return; if(roleOfType(u.type)==='mounted'||u.wallStand||u.boat||u.gunId!==undefined&&!u.rout)return;const luck=((Math.imul(u.id,1597334677)^Math.imul(Math.floor(g.state.time*2)+3,69069))>>>0)%1000/1000,[a,b]=R.lieSeconds,now=g.state.time;
 u.floored={at:now,until:now+a+(b-a)*luck,hurt:true,...(luck*10%1<.34?{crawl:true as const}:{})};u.vx=u.vz=0;
}
/** Hand over hand, away from the foe. */
function crawlOff(g:Game,u:Unit,dt:number){
 const t=g.state.time-u.floored!.at;if(t<R.crawlAfter||t%7>4.5||!u.rout)return;const dx=u.rout.x-u.x,dz=u.rout.z-u.z,d=Math.hypot(dx,dz);if(d<1)return;const vx=dx/d*R.crawlPace,vz=dz/d*R.crawlPace,x=u.x+vx*dt,z=u.z+vz*dt;
 u.facing=Math.atan2(dx,dz);if(!g.canStep(u,x,z))return;u.x=x;u.z=z;u.y=g.travelHeight(x,z);u.vx=vx;u.vz=vz;
}
/** Out of the fight: friends count them as fallen, foes leave them, and they get away as best they can. */
export function fallWounded(g:Game,u:Unit){
 if(fighter(u)&&dauntless(u)){setNerve(u,Math.min(nerveOf(u),R.dauntless));return;} // he goes on as he is, and the next one ends it
 noteFallen(g,u);setNerve(u,0);
 if(fighter(u)){breakAndRun(g,u,'Badly wounded');goDown(g,u);return;}
 const to=safetyFrom(g,u,foesAround(g,u,R.senseMeters));u.target=null;u.node=null;u.attackDestination=null;u.order='move';u.tx=to.x;u.tz=to.z;u.workReason='Badly wounded — getting away';g.invalidateRoute(u);
}
