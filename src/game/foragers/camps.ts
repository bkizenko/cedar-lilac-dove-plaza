/** Season camps: a few people walk out to food that is far off and only there for a while, camp beside it, take it, dry it on the spot and carry home what they can.
 *  One rule for every people. The player says where, a people on Auto and every rival go when their kept food would not see them through the winter.
 *  Nothing is made up: fish, plants and animals come off the same stocks everyone uses, wet weather spoils what hangs on the racks, and what cannot be carried is left behind. */
import {noPathThere,stayedFor} from '../strayPeople';
import type {Game} from '../sim';
import type {FoodKind,ResourceNode,Unit} from '../types';
import type {CampStore,SeasonCamp} from './state';
import {foragersOn,notePicked,peopleWay,yearOf} from './state';
import {yearNeed} from './ways';
import {GROUNDS,beastNear,keeperOf,rememberGround,campSpot,groundsFor,nodesOf,fishThere,plantsThere,takeRun,type Ground} from './grounds';
import {tendWhilePicking} from './tending';
import {spillSeed} from './plots';
import {calendar,isDependent,reserveSeconds} from '../settlement';
import {seasonSecondsOf,yearSecondsOf} from '../calendarPacing';
import {consumeFishStock,fishingBank} from '../fishing';
import {harvestWildPlant} from '../ecology';
import {dryingConditions} from '../foodPreservation';
import {foodInventory} from '../pantry';
import {carryingCapacity} from '../haulage';
import {setCarriedFood} from '../tradeFood';
import {harvestAnimalMaterials} from '../production';
import {strikeAnimal,carcassAvailable,CARCASS_PROCESSING_RULES,type HuntableCritter} from '../hunting';
import {courageOf,MEGAFAUNA_RULES} from '../megafauna';
import {faunaSpec} from '../fauna';
import {hasTaskCommitment} from '../workCommitments';
import {timberFirst} from '../autoLabour';
import {isRivalTeam} from '../factions';
import {lifeEvent} from '../communities';
import {noteWildlifeLoss} from '../population';

export const CAMP_RULES={/** people a camp takes */party:{run:[2,5],stand:[2,4],drive:[3,7]},/** grown people who stay at home */home:2,
 /** seconds for one unit in hand: many hands at a weir, bending for plants, cutting up a kill */take:{run:.45,stand:.9,drive:.5},armful:20,/** metres of room people give a dangerous beast */shy:24,/** people work faster on ground they have kept for years: the weir stands, the paths are known */known:1.25,
 /** units one person hangs up in a second of good drying weather */dry:.55,/** kept units from ten fresh */keeps:8,/** share of the fresh pile that spoils in a second */spoil:.0015,wet:.004,
 /** hunters this near the herd close the ring */ring:27,review:9,/** hides one person carries besides food */hides:4,/** logs taken along, and burnt in a second of cold */wood:10,burn:.006,/** drying over smoke when the sky is wet: how fast, and logs for each unit */smoke:.6,smokeWood:.08,/** seconds of cold before people give up and go home */cold:90} as const;
const dist=(a:{x:number;z:number},b:{x:number;z:number})=>Math.hypot(a.x-b.x,a.z-b.z);
const total=(b:CampStore)=>Object.values(b).reduce((a,n)=>a+(n||0),0),add=(b:CampStore,k:FoodKind,n:number)=>{if(n>0)b[k]=(b[k]||0)+n;};
const SMOKED:Partial<Record<FoodKind,FoodKind>>={fish:'smokedFish',meat:'smokedMeat'};
const DRIED:Partial<Record<FoodKind,FoodKind>>={fish:'driedFish',meat:'driedMeat',berries:'driedBerries'};
export const campsOf=(g:Game,team:number)=>g.state.foragers?.camps.filter(c=>c.team===team)??[];
export const campOfUnit=(g:Game,u:Unit)=>u.seasonCampId===undefined?undefined:g.state.foragers?.camps.find(c=>c.id===u.seasonCampId);
const grown=(g:Game,team:number)=>g.state.units.filter(u=>u.team===team&&u.hp>0&&u.type==='worker'&&!isDependent(g,u)&&!u.prisoner);
/** Someone whose hands are free, or who is only on ordinary daily work. A player's own locked orders are left alone unless that person was picked. */
function canGo(g:Game,u:Unit,picked=false){
 return u.hp>u.maxHp*.5&&!u.standingGuard&&!u.boat&&!u.emergency&&!u.recalled&&!u.expedition&&!u.visit&&!u.trade&&!u.envoy&&!u.scout&&!u.resting&&u.buildOrder===undefined&&!u.constructionQueue&&u.drill==null&&u.escortId===undefined&&!u.foundingJourney&&!u.tributeJourney
  &&!hasTaskCommitment(u)&&(u.pregnantUntil??0)<=g.state.time&&(picked||!u.jobLock&&!u.stationOnArrival)&&['idle','hold','gather','return'].includes(u.order);
}
/** Who would go, nearest first; null with a reason when too few can. */
export function partyFor(g:Game,team:number,q:Ground,picked:readonly number[]=[]):{people:Unit[]}|{reason:string}{
 const [least,most]=CAMP_RULES.party[q.kind],all=grown(g,team),away=all.filter(u=>u.seasonCampId!==undefined).length,spare=all.length-away-CAMP_RULES.home;
 const chosen=all.filter(u=>picked.includes(u.id)&&canGo(g,u,true)),free=all.filter(u=>!chosen.includes(u)&&canGo(g,u)&&g.workBoard.connected(g,u.x,u.z,q.x,q.z)).sort((a,b)=>Number(b.order!=='gather')-Number(a.order!=='gather')||dist(a,q)-dist(b,q)||a.id-b.id);
 const fishers=q.kind==='run'?Math.ceil(q.food/40):q.kind==='stand'?Math.ceil(q.food/40):most,want=Math.max(least,Math.min(most,spare,Math.max(chosen.length,fishers)));
 if(spare<least)return{reason:`Needs ${least} people, and ${CAMP_RULES.home} more to stay home`};
 const people=[...chosen,...free].slice(0,want);if(people.length<least)return{reason:`Only ${people.length} of ${least} are free`};
 const spec=q.species?faunaSpec(q.species):undefined;if(q.kind==='drive'&&g.state.megafauna&&spec&&spec.danger>0&&people.filter(u=>courageOf(g,u,people.length)>=MEGAFAUNA_RULES.courage.needed[spec.danger]).length<least)return{reason:'Too dangerous without spears or practice'};
 return{people};
}
export type CampOffer=Ground&{people:number;reason?:string};
/** What the Camp panel shows. */
export function campOffers(g:Game,team=0):CampOffer[]{return groundsFor(g,team).map(q=>{const p=partyFor(g,team,q);return 'people' in p?{...q,people:p.people.length}:{...q,people:0,reason:p.reason};});}
/** Send a camp to a ground near x,z. */
export function sendCamp(g:Game,team:number,x:number,z:number,picked:readonly number[]=[]):{accepted:boolean;reason:string}{
 if(!foragersOn(g))return{accepted:false,reason:'This world has no season camps'};
 const q=groundsFor(g,team,6).sort((a,b)=>dist(a,{x,z})-dist(b,{x,z}))[0];if(!q||dist(q,{x,z})>GROUNDS.spread*1.5)return{accepted:false,reason:'The food there is gone'};
 const p=partyFor(g,team,q,picked);if('reason' in p)return{accepted:false,reason:p.reason};
 const spot=q.kind==='drive'?{x:q.x,z:q.z}:campSpot(g,q,g.campOf(team));if(!spot)return{accepted:false,reason:'No way there on foot'};
 const t=g.tribe(team),c:SeasonCamp={id:g.id(),team,kind:q.kind,x:q.x,z:q.z,cx:spot.x,cz:spot.z,members:p.people.map(u=>u.id),phase:'going',since:g.state.time,left:g.state.time,party:p.people.length,fresh:{},dried:{},hides:0,taken:0,wood:Math.min(CAMP_RULES.wood,Math.floor(t.wood/3)),...(q.species?{species:q.species,herd:q.herd}:{})};
 t.wood-=c.wood;for(const u of p.people){g.interruptMission(u);u.seasonCampId=c.id;u.order='move';u.node=null;u.target=null;u.job=null;u.tx=spot.x;u.tz=spot.z;u.workReason=TO[c.kind];g.invalidateRoute(u);}
 g.state.foragers!.camps.push(c);const way=peopleWay(g,team);if(way)way.camped=1;g.workBoard.reset();return{accepted:true,reason:`${p.people.length} people set out`};
}
const TO={run:'Going to the fish run',stand:'Going to the ripe stand',drive:'Following the herd'} as const,NAME={run:'the fish run',stand:'the ripe stand',drive:'the hunt'} as const;
/** An order from the player, an alarm or a call home takes one person out of the camp; the rest go on. */
export function leaveCamp(g:Game,u:Unit){const c=campOfUnit(g,u);delete u.seasonCampId;hands.delete(u);if(c){c.members=c.members.filter(id=>id!==u.id);if(!c.members.length)close(g,c);}}
function close(g:Game,c:SeasonCamp){const f=g.state.foragers!;f.camps=f.camps.filter(o=>o!==c);}
/** A people remembers what a trip brought for the hands it cost, and stays home when home pays better; after some years it tries again. */
export const TRIP={better:1.5,forget:3,blend:.6} as const;
function learnTrip(g:Game,c:SeasonCamp,brought:number){
 const way=peopleWay(g,c.team);if(!way||c.left===undefined||!c.party)return;const back=dist(g.campOf(c.team),{x:c.cx,z:c.cz})/3,rate=brought/Math.max(1,c.party*(g.state.time-c.left+back)),was=way.trips?.[c.kind];
 (way.trips??={})[c.kind]={rate:was?was.rate*(1-TRIP.blend)+rate*TRIP.blend:rate,year:yearOf(g.state)};
}
/** Food each grown person brings in a second of ordinary life at home, all work counted. */
export function homeRate(g:Game,team:number){
 const p=peopleWay(g,team);if(!p)return 0;const sum=(y?:typeof p.now)=>y?y.plants+y.fish+y.game+y.field+y.herd:0,Y=yearSecondsOf(g.state),span=g.state.time%Y+(p.last?Y:0);
 return (sum(p.now)+sum(p.last))/Math.max(1,grown(g,team).length*Math.max(Y*.15,span));
}
export function tripPays(g:Game,team:number,kind:SeasonCamp['kind']){const t=peopleWay(g,team)?.trips?.[kind];return !t||yearOf(g.state)-t.year>=TRIP.forget||t.rate>=homeRate(g,team)*TRIP.better;}
/** Everyone takes up what they can and walks home; the ordinary delivery puts it in the stores. */
export function breakCamp(g:Game,c:SeasonCamp){
 const people=g.state.units.filter(u=>u.seasonCampId===c.id&&u.hp>0);let brought=0;
 for(const u of people){hands.delete(u);delete u.seasonCampId;u.node=null;u.target=null;
  // only those who are at the camp can pick up from it
  const lots:CampStore={};let room=dist(u,{x:c.cx,z:c.cz})<8?Math.floor(carryingCapacity(u,'food')):0;
  if(room>0&&c.hides>=1){const n=Math.min(CAMP_RULES.hides,Math.ceil(c.hides/people.length)),pack={hides:n};harvestAnimalMaterials(g,u,pack,n);c.hides-=n-pack.hides;room-=n-pack.hides;}
  for(const bag of [c.dried,c.fresh])for(const k of Object.keys(bag) as FoodKind[]){const n=Math.min(room,Math.floor(bag[k]||0));if(n<1)continue;bag[k]!-=n;room-=n;lots[k]=(lots[k]||0)+n;}
  const n=total(lots);if(n>0){setCarriedFood(u,lots);for(const k of ['grain','pulses','tubers'] as const)if(lots[k])(u.seedSamples??={})[k]=lots[k]!*.5;}brought+=n;u.order=n>0||Object.values(u.itemCargo||{}).some(v=>(v||0)>0)?'return':'move';const home=g.campOf(c.team);u.tx=home.x;u.tz=home.z;u.workReason=n>0?'Carrying food home from '+NAME[c.kind]:'Walking home';g.invalidateRoute(u);}
 learnTrip(g,c,brought);
 // seed falls where it is dried and cleaned: who comes back next year may find it growing by the old fire
 if(c.kind==='stand')for(const k of ['grain','pulses','tubers'] as const)if((c.fresh[k]||0)>0||c.taken>=10&&nodesOf(g,c).some(n=>n.cropCandidate===k))spillSeed(g,c.team,k,c.taken,{x:c.cx,z:c.cz});
 if(c.taken>=10){const k=rememberGround(g,c);if(k&&k.years===GROUNDS.own&&!k.told){k.told=1;lifeEvent(g,c.team,`People now call ${NAME[c.kind]} our place: we have come back ${k.years} years running.`,c.x,c.z);}}
 close(g,c);g.workBoard.reset();
 if(brought>0)lifeEvent(g,c.team,`${people.length} people come home from ${NAME[c.kind]} with ${brought} food.`,c.cx,c.cz);
 return brought;
}
/** Who is at this camp, looked up in the whole people once a step; leaving and dying in between are seen at once. */
const campers=new WeakMap<SeasonCamp,{at:number;n:number;list:Unit[]}>();
const people=(g:Game,c:SeasonCamp)=>{let had=campers.get(c);if(!had||had.at!==g.state.time||had.n!==g.state.units.length)campers.set(c,had={at:g.state.time,n:g.state.units.length,list:g.state.units.filter(u=>u.seasonCampId===c.id&&u.hp>0)});return had.list.filter(u=>u.seasonCampId===c.id&&u.hp>0);};
const foodLeft=(g:Game,c:SeasonCamp)=>c.kind==='drive'?carcassesOf(g,c).reduce((a,k)=>a+(k.carcass?.meat||0),0):nodesOf(g,c).reduce((a,n)=>a+(c.kind==='run'?fishThere(g,n):plantsThere(n)),0);
const carcassesOf=(g:Game,c:SeasonCamp)=>g.state.wildlife.filter(k=>k.hp<=0&&c.herd?.includes(k.id)&&dist(k,c)<GROUNDS.spread*2&&carcassAvailable(g,k)) as HuntableCritter[];
/** The people are round the herd: some animals are killed at once, the rest break out. */
export function driveHerd(g:Game,c:SeasonCamp,people:Unit[]){
 const herd=g.state.wildlife.filter(a=>a.hp>0&&c.herd?.includes(a.id)),kills=Math.max(1,Math.min(herd.length-1,Math.floor(herd.length*.35),people.length-2));if(herd.length<2)return 0;
 const near=[...herd].sort((a,b)=>dist(a,c)-dist(b,c)||a.id-b.id).slice(0,kills),lead=[...people].sort((a,b)=>dist(a,c)-dist(b,c))[0];
 for(const a of near){strikeAnimal(g,a,a.hp+1,lead);noteWildlifeLoss(g,a.species,c.team);}
 c.herd=near.map(a=>a.id);c.x=near.reduce((s,a)=>s+a.x,0)/near.length;c.z=near.reduce((s,a)=>s+a.z,0)/near.length;const spot=campSpot(g,c,g.campOf(c.team));c.cx=spot?.x??lead.x;c.cz=spot?.z??lead.z;c.phase='working';c.since=g.state.time;
 if(c.team===0)g.banner(`The herd is caught: ${near.length} ${near[0].species} down.`,5);return near.length;
}
type Hand={load:number;kind:FoodKind;t:number;dry:boolean;node?:number};
/** What each person has in hand at the camp. Short work, so it is not saved: a load made again within the minute. */
const hands=new WeakMap<Unit,Hand>();
/** Once a step: camps that are finished go home, others keep their account. */
export function tickCamps(g:Game,dt:number){
 const s=g.state.foragers;if(!s||!s.camps.length)return;const phase=calendar(g).phase;
 for(const c of [...s.camps]){
  const people=g.state.units.filter(u=>u.hp>0&&u.seasonCampId===c.id&&u.team===c.team);c.members=people.map(u=>u.id);if(!people.length){close(g,c);continue;}
  const wait=g.state.time-c.since,far=dist(g.campOf(c.team),{x:c.x,z:c.z});
  if(c.phase==='going'){
   if(c.kind==='drive'){const herd=g.state.wildlife.filter(a=>a.hp>0&&c.herd?.includes(a.id));if(herd.length<2||wait>90+far*2){breakCamp(g,c);continue;}
    c.x=herd.reduce((a,h)=>a+h.x,0)/herd.length;c.z=herd.reduce((a,h)=>a+h.z,0)/herd.length;if(dist(g.campOf(c.team),c)>GROUNDS.far*1.4){breakCamp(g,c);continue;}
    const ring=people.filter(u=>dist(u,c)<CAMP_RULES.ring);if(ring.length>=Math.min(people.length,CAMP_RULES.party.drive[0]))driveHerd(g,c,ring);}
   else if(people.some(u=>dist(u,{x:c.cx,z:c.cz})<4)){c.phase='working';c.since=g.state.time;}
   else if(wait>120+far*2){breakCamp(g,c);continue;}
   continue;
  }
  // racks and spoiling
  const w=dryingConditions(g,{x:c.cx,z:c.cz} as never),rot=(w.wet?CAMP_RULES.wet:CAMP_RULES.spoil)*Math.max(.2,Math.min(2,Math.pow(2,(w.temperature-12)/12)))*dt;
  for(const k of Object.keys(c.fresh) as FoodKind[])if(DRIED[k])c.fresh[k]!*=Math.max(0,1-rot);
  if(w.temperature<9&&c.wood>0)c.wood=Math.max(0,c.wood-CAMP_RULES.burn*dt);
  if(people.some(u=>(u.coldSeconds??0)>CAMP_RULES.cold)){breakCamp(g,c);continue;}
  const room=people.reduce((a,u)=>a+Math.floor(carryingCapacity(u,'food')),0),have=total(c.dried)+(c.fresh.grain||0)+(c.fresh.pulses||0)+(c.fresh.tubers||0),wet=Object.keys(c.fresh).reduce((a,k)=>a+(DRIED[k as FoodKind]?c.fresh[k as FoodKind]!:0),0),inHand=people.some(u=>(hands.get(u)?.load||0)>0);
  const early=c.kind==='run'&&phase===1,full=have+wet*CAMP_RULES.keeps/10>=room&&!inHand,over=!early&&(full||foodLeft(g,c)<1)&&!inHand,season=c.kind==='run'?phase!==2&&!early:phase===3,hungry=reserveSeconds(g,c.team)<25&&have+wet>10,long=wait>seasonSecondsOf(g.state);
  if(have>=room||(over||season||long)&&(wet<2||w.rate<=0&&c.wood<=0||long)||hungry||wait>60&&timberFirst(g,c.team)/* the store at home is full and there are no logs: come back and cut */)breakCamp(g,c);
 }
}
/** One person of a camp, for one step. Returns true while the camp has them. */
export function seasonCampAI(g:Game,u:Unit,dt:number):boolean{
 if(u.seasonCampId===undefined)return false;const c=campOfUnit(g,u);if(!c||u.prisoner){leaveCamp(g,u);return false;}
 // people out in the wild give a dangerous beast room, and go round it
 // (cornered between houses and water they would dodge to and fro for minutes: then only a beast that is really close turns them)
 {const b=beastNear(g,u,stayedFor(g,u)>=10?CAMP_RULES.shy*.35:CAMP_RULES.shy);if(b){const away=Math.atan2(u.z-b.z,u.x-b.x),goal=Math.atan2(c.cz-u.z,c.cx-u.x),turn=Math.sin(goal-away)>=0?.7:-.7,p=[away+turn,away,away-turn].map(a=>g.nearestWalk(u,u.x+Math.cos(a)*12,u.z+Math.sin(a)*12)).find(p=>p&&dist(p,b)>dist(u,b));if(p){u.order='move';u.node=null;u.target=null;u.tx=p.x;u.tz=p.z;u.workReason='Keeping clear of a '+(faunaSpec(b.species)?.label.toLowerCase()??b.species);g.steer(u,dt,1.25);return true;}}}
 // a load already in hand goes home first; the ordinary delivery does that
 if(c.phase==='going'&&(u.carry>0||Object.values(u.itemCargo||{}).some(n=>(n||0)>0))){u.order='return';return false;}
 u.node=null;u.target=null;const camp={x:c.cx,z:c.cz};
 const walk=(p:{x:number;z:number},near:number,why:string)=>{if(dist(u,p)<=near)return true;if(Math.hypot(u.tx-p.x,u.tz-p.z)>1.5){u.tx=p.x;u.tz=p.z;}u.order='move';u.workReason=why;const stop=g.steer(u,dt);if(stop&&dist(u,p)<=near+3)return true;return false;};
 if(c.phase==='going'){
  if(c.kind!=='drive'){if(walk(camp,3,TO[c.kind])){u.order='hold';u.workReason='Setting up camp';}return true;}
  // come at the herd from every side
  const i=c.members.indexOf(u.id),a=i*Math.PI*2/Math.max(1,c.members.length),r=dist(u,c)>CAMP_RULES.ring+14?CAMP_RULES.ring-4:12,p=g.nearestWalk(u,c.x+Math.cos(a)*r,c.z+Math.sin(a)*r)??{x:c.x,z:c.z};walk(p,2,'Closing round the herd');return true;
 }
 // enough is enough: what nobody can carry home is left in the river, on the stem and on the hoof
 const enough=total(c.dried)+total(c.fresh)*CAMP_RULES.keeps/10>=people(g,c).reduce((n,p)=>n+carryingCapacity(p,'food'),0);
 const h=hands.get(u)??{load:0,kind:'fish' as FoodKind,t:0,dry:false};hands.set(u,h);
 if(g.isNight()&&h.load<=0){if(walk(camp,5,'Going back to the camp fire')){u.order='hold';u.workReason='Resting at the camp';}return true;}
 const wet=(Object.keys(c.fresh) as FoodKind[]).filter(k=>DRIED[k]&&c.fresh[k]!>=1).sort((a,b)=>c.fresh[b]!-c.fresh[a]!),pile=wet.reduce((n,k)=>n+c.fresh[k]!,0),i=c.members.indexOf(u.id);
 // some take, some cut and hang: the racks get more hands as the pile grows
 h.dry=h.load<=0&&pile>0&&(enough||i<Math.max(pile>=8?1:0,Math.min(c.members.length-1,Math.floor(pile/16)))||foodLeft(g,c)<1);
 if(h.dry){if(!walk(camp,4,'Going to the racks'))return true;u.order='hold';const w=dryingConditions(g,{x:c.cx,z:c.cz} as never),smoke=w.rate<=0&&c.wood>0&&wet.some(k=>SMOKED[k]);if(w.rate<=0&&!smoke){u.workReason='Waiting for dry weather';return true;}
  u.workReason=smoke?'Smoking food for winter':'Drying food for winter';u.stride+=dt*6;let left=CAMP_RULES.dry*(smoke?CAMP_RULES.smoke:w.rate)*dt;for(const k of wet){const to=(smoke?SMOKED:DRIED)[k];if(!to)continue;const n=Math.min(left,c.fresh[k]!);c.fresh[k]!-=n;if(smoke)c.wood=Math.max(0,c.wood-n*CAMP_RULES.smokeWood);add(c.dried,to,n*CAMP_RULES.keeps/10);left-=n;if(left<=0)break;}return true;}
 const put=()=>{if(!walk(camp,4,'Bringing it to the racks'))return;add(c.fresh,h.kind,h.load);c.taken+=h.load;h.load=0;h.node=undefined;};
 if(h.load>=CAMP_RULES.armful||enough&&h.load>0){put();return true;}
 if(enough){if(walk(camp,5,'Going back to the camp fire')){u.order='hold';u.workReason='Resting at the camp';}return true;}
 if(c.kind==='drive'){const k=carcassesOf(g,c).sort((a,b)=>dist(a,u)-dist(b,u))[0];if(!k){if(h.load>0)put();else{u.order='hold';u.workReason='Resting at the camp';}return true;}
  if(h.load>0&&h.kind!=='meat'){put();return true;}const p=g.nearestWalk(u,k.x,k.z);if(!p||!walk(p,2.5,'Going to the kill'))return true;
  u.order='hold';u.workReason='Cutting up the kill';u.stride+=dt*6;h.kind='meat';const body=k.carcass!;body.prepared=true;body.preparationWork=CARCASS_PROCESSING_RULES.gutSeconds;
  if((body.hides||0)>0){c.hides+=body.hides!;body.hides=0;}
  const n=Math.min(body.meat,dt/CAMP_RULES.take.drive,CAMP_RULES.armful-h.load);body.meat-=n;h.load+=n;return true;}
 const worth=(n:ResourceNode)=>c.kind==='run'?fishThere(g,n):plantsThere(n);let node=nodesOf(g,c).find(n=>n.id===h.node&&worth(n)>=.5);
 if(!node){node=nodesOf(g,c).filter(n=>worth(n)>=1).sort((a,b)=>dist(a,u)-dist(b,u)-(worth(a)-worth(b))*.2||a.id-b.id)[(i>=0?i:0)%Math.max(1,Math.min(2,nodesOf(g,c).filter(n=>worth(n)>=1).length))];h.t=0;}
 if(!node){if(h.load>0)put();else{if(walk(camp,5,'Going back to the camp fire')){u.order='hold';u.workReason='Resting at the camp';}}return true;}
 const kind:FoodKind=c.kind==='run'?'fish':node.cropCandidate??'berries';if(h.load>0&&h.kind!==kind){put();return true;}
 h.node=node.id;const spot=c.kind==='run'?fishingBank(g,u,node):g.nearestWalk(u,node.x,node.z);if(!spot){h.node=undefined;h.t+=dt;if(h.t>6)leaveCamp(g,u);return true;}
 if(!walk(spot,2.4,c.kind==='run'?'Going to the weir':'Going to the ripe plants'))return true;
 u.order='hold';u.facing=Math.atan2(node.x-u.x,node.z-u.z);u.stride+=dt*8;u.workReason=c.kind==='run'?'Taking fish at the weir':'Gathering from the ripe stand';h.kind=kind;h.t+=dt/CAMP_RULES.take[c.kind]*(keeperOf(g,c,c.kind)===c.team?CAMP_RULES.known:1);
 const n=Math.floor(h.t);if(n<1)return true;h.t-=n;
 if(c.kind==='run'){const run=takeRun(g,node,n);h.load+=run+(run<n?consumeFishStock(node,Math.min(n-run,Math.max(0,node.amount-(node.maxAmt||8)*.4))):0);}
 else{const got=harvestWildPlant(g,node,Math.min(n,plantsThere(node)));h.load+=got;tendWhilePicking(g,c.team,node,got);notePicked(g,c.team,got,!!node.cropCandidate);}
 return true;
}
/** Food that lasts, against what winter and the thin weeks of spring will ask. */
export function winterGap(g:Game,team:number){
 const lots=foodInventory(g.tribe(team)),kept=lots.driedMeat+lots.driedFish+lots.smokedMeat+lots.smokedFish+lots.driedBerries+lots.grain+lots.pulses+lots.tubers+lots.bread+lots.tallow+lots.jam,phase=calendar(g).phase;
 return Math.max(0,yearNeed(g,team)*(phase===3?.3:.6)-kept-(lots.provisions+lots.meat+lots.fish)*.4);
}
/** A people that runs itself looks at the land now and then and sends a camp when winter would find it short. */
export function planCamp(g:Game,team:number):boolean{
 const way=peopleWay(g,team);if(!way)return false;if(g.state.time-(way.looked??-1e9)<CAMP_RULES.review+team%3)return false;way.looked=g.state.time;
 if(team===0?!(g.state.autoWorkEnabled&&g.state.fullAutonomy):!isRivalTeam(team))return false;
 const t=g.tribe(team),people=grown(g,team),phase=calendar(g).phase;if(!t?.alive||t.age>1||people.length<8/* two or three away from a band of five leaves nobody to feed the fire or the children */||phase===3||g.state.weather==='storm')return false;
 if(!g.state.buildings.some(b=>b.team===team&&b.type==='hearth'&&b.hp>0&&g.finished(b))&&!g.state.buildings.some(b=>b.team===team&&b.type==='townhall'&&b.hp>0&&g.finished(b)))return false;
 if(people.some(u=>u.emergency)||timberFirst(g,team))return false;const camps=campsOf(g,team);if(camps.length>=1+Math.floor(people.length/14))return false;
 // the harvest holds farmers at home just when the fish run
 const fields=g.state.buildings.filter(b=>b.team===team&&b.type==='farm'&&b.hp>0&&g.finished(b)).length;if(fields>0&&(phase===2&&fields*1.5>people.length-3||phase===0&&fields>=people.length*.5))return false;
 // short of winter food, or short of what lets a people raise children
 const calm=seasonSecondsOf(g.state)*4*.6,gap=Math.max(winterGap(g,team),(1-reserveSeconds(g,team)/calm)*.6*yearNeed(g,team));if(gap<12||reserveSeconds(g,team)<40&&people.length<6)return false;
 for(const q of groundsFor(g,team)){if(!tripPays(g,team,q.kind)||noPathThere(g,team,q))continue;if(Math.min(q.food,gap*2)<18+q.distance*.06)continue;if(sendCamp(g,team,q.x,q.z).accepted)return true;}
 return false;
}
/** A camp has a fire while its logs last. */
export function atCampFire(g:Game,u:Unit){if(u.seasonCampId===undefined)return false;const c=campOfUnit(g,u);return !!c&&c.phase==='working'&&c.wood>0&&dist(u,{x:c.cx,z:c.cz})<9;}
