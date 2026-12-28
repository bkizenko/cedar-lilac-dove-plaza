import type {Game} from './sim';
import type {Building,Unit} from './types';
import {standOrder} from './standingOrder';
import {ensureFireState,takesTorch,isBurning} from './forces/fire';
import {kindleBlow} from './forces/kindling';
import {FORCES} from './forces/rules';
import {isDependent,reserveSeconds} from './settlement';
import {societyRelation} from './societyRelations';
import {strategyOf} from './strategy/state';
import {isRouted} from './battleState';
import {TOWN_GOALS,isTownGoal,type TownGoal} from './townGoal';
import {villagePersonality} from './villagePersonality';
import {acceptPrisonerSurrender} from './captivity';
import {secureVillage,type OccupationControl,CONFLICT_RULES} from './conflictIntent';
import {CAPITULATION_RULES,measureFront,capitulationOffers,type CapitulationFront} from './capitulation';
export {TOWN_GOALS,isTownGoal,type TownGoal};

/** What a war party is for. One choice, made when it is sent, by any people: it decides whom the party strikes, whether it brings
 * torches, and when it has done enough. The capture, looting, fire and custody rules it uses are the ordinary ones. */
export const TOWN_WAR_RULES={reach:60,party:55,burnGrievance:.75,roomForCaptives:4,newsKept:6,/** share of a blow that still lands when a torch takes hold */chip:.15,ringMeters:30} as const;
const R=TOWN_WAR_RULES,FORTS=['palisade','stonewall','gate','watchtower','keep'];
const dist=(a:{x:number;z:number},b:{x:number;z:number})=>Math.hypot(a.x-b.x,a.z-b.z);
const armed=(u:Unit)=>u.hp>0&&!u.prisoner&&!isRouted(u)&&(!!u.militia||!['worker','leader'].includes(u.type));
/** The living hall a building belongs to. */
export const hallOfTown=(g:Game,b:Building)=>b.type==='townhall'&&b.hp>0?b:g.state.buildings.filter(h=>h.team===b.team&&h.type==='townhall'&&h.hp>0&&!h.plannedCost&&dist(h,b)<=R.reach).sort((a,c)=>dist(a,b)-dist(c,b))[0];

// -- choosing ---------------------------------------------------------------------------------------------------------
/** A people that leads itself picks its goal from why it came and what it lacks. */
export function goalAgainst(g:Game,team:number,target:number):TownGoal{
 const course=strategyOf(g.state,team)?.course[target],rel=societyRelation(g,team,target),mood=villagePersonality(g,team),hungry=reserveSeconds(g,team)<200;
 if(course==='take')return 'conquer'; // never spoil what is meant to be kept
 if(hungry||course==='squeeze')return 'raid';
 if(rel.grievance>=R.burnGrievance&&mood.boldness>=1)return 'burn';
 const room=g.popCap(team)-g.popNow(team);
 if(room>=R.roomForCaptives&&mood.boldness>=1&&mood.caution<1)return 'prisoners';
 return room<=1||mood.boldness>=1.1?'conquer':'raid';
}
/** The goal most of the party at this hall shares, if it has one. */
export function partyGoal(g:Game,team:number,hall:{x:number;z:number}):TownGoal|undefined{
 const n:Partial<Record<TownGoal,number>>={};for(const u of g.state.units)if(u.team===team&&u.townGoal&&armed(u)&&dist(u,hall)<=R.party)n[u.townGoal]=(n[u.townGoal]||0)+1;
 return (Object.keys(n) as TownGoal[]).sort((a,b)=>n[b]!-n[a]!)[0];
}
/** Send the selected warriors at a town with one goal. */
export function sendAtTown(g:Game,hallId:number,goal:TownGoal):{accepted:boolean;reason:string}{
 const hall=g.state.buildings.find(b=>b.id===hallId&&b.type==='townhall'&&b.hp>0&&b.team!==0);
 if(!isTownGoal(goal))return{accepted:false,reason:'Choose what your warriors are to do'};
 if(!hall||!g.exploredAt(hall.x,hall.z))return{accepted:false,reason:'Find their hall first'};
 const party=g.selectedUnits().filter(u=>u.team===0&&armed(u)&&!u.boat&&!isDependent(g,u));if(!party.length)return{accepted:false,reason:'Select warriors first'};
 const name=g.tribe(hall.team)?.name??'the town';
 if(goal==='conquer'){
  g.clearSelect();for(const u of party)g.selectEntity(u,true);
  const r=secureVillage(g,hall.id);if(!r.accepted)return{accepted:false,reason:r.reason};
 }else{
  g.clearSelect();for(const u of party)g.selectEntity(u,true);
  if(!g.marchMilitary(hall.x,hall.z,hall,'attackmove',true))return{accepted:false,reason:'Select warriors first'};
  for(const u of party){u.pillage=hall.team;u.returnAfterCombat=true;}
 }
 standOrder(g,party,hall,hall.team,goal);
 for(const u of party){u.townGoal=goal;u.workReason={raid:`Raiding ${name}`,prisoners:`Taking prisoners at ${name}`,conquer:`Marching to take ${name}`,burn:`Marching to burn ${name}`}[goal];}
 g.onSfx('move');return{accepted:true,reason:`${party.length} sent: ${{raid:'raid',prisoners:'take prisoners',conquer:'conquer',burn:'burn down'}[goal]} ${name}`};
}

/** Keeps a party at its work until the work is done: 'busy' when this moved the person, 'fight' when ordinary combat carries on, 'done' when nothing is left to do. */
export function townDuty(g:Game,u:Unit,dt:number):'busy'|'fight'|'done'{
 if(u.pillage<0)return 'done';
 const hall=g.state.buildings.filter(b=>b.team===u.pillage&&b.type==='townhall'&&b.hp>0).sort((a,b)=>dist(a,u)-dist(b,u))[0],order=u.order==='move'?'idle':u.order; // a rival's own habits may set it wandering between two targets
 if(u.target&&u.target.hp>0&&order==='attack'&&!leaveToFire(g,u,u.target))return 'fight';
 const foe=g.raidFoeNear(u);
 if(hall&&!foe&&dist(hall,u)>14&&!(u.townGoal!=='prisoners'&&g.nextPillage(u)&&dist(hall,u)<40)&&(order==='attackmove'||order==='idle'||order==='hold')&&u.stuckT<6){if(order!=='attackmove'){u.order='attackmove';u.tx=hall.x;u.tz=hall.z;u.attackDestination={x:hall.x,z:hall.z};}return 'fight';}
 if(u.townGoal==='prisoners'&&(!foe||!armed(foe))){
  // People hiding indoors are brought out once nobody is left to guard the door.
  const inside=g.state.units.filter(v=>v.team===u.pillage&&v.hp>0&&v.shelterId!==undefined&&!v.prisoner&&!isDependent(g,v)&&(v.type==='worker'||v.hp<v.maxHp*.5)&&dist(v,u)<=R.reach&&(u.team!==0||g.visibleAt(v.x,v.z))).sort((a,b)=>dist(a,u)-dist(b,u)||a.id-b.id);
  const v=inside[u.id%Math.max(1,Math.min(3,inside.length))]??inside[0];
  if(v&&(!foe||dist(v,u)<dist(foe,u))){
   if(dist(v,u)>3.5){const spot=g.nearestWalk(u,v.x,v.z);if(!spot)return 'done';u.target=null;u.order='move';u.tx=spot.x;u.tz=spot.z;u.workReason='Searching the houses';g.steer(u,dt);if(u.stuckT<4)return 'busy';}
   v.shelterId=undefined;u.order='attackmove';u.stuckT=0;const r=acceptPrisonerSurrender(g,v,u.team,true);if(r.accepted)return 'busy';u.target=v;u.order='attack';return 'fight';
  }
 }
 const next=g.nextPillage(u);
 if(next&&next.hp<=0)return 'fight'; // goods lie in the ruin: the looting rule picks them up
 if(!next&&!foe)return u.townGoal==='burn'&&g.state.buildings.some(b=>b.team===u.pillage&&b.hp>0&&dist(b,u)<R.reach&&isBurning(g,b.id))?'fight':'done';
 if(order==='idle'||order==='hold'||order==='attackmove'){const t=foe&&(!next||dist(foe,u)<dist(next,u))?foe:next!;u.tx=t.x;u.tz=t.z;
  if(u.team===0&&!g.visibleAt(t.x,t.z)){u.target=null;u.order='attackmove';u.attackDestination={x:t.x,z:t.z};}else{u.target=t;u.order='attack';}}
 return 'fight';
}

// -- fire ---------------------------------------------------------------------------------------------------------------
/** One blow at a building by someone sent with a goal. Torches only when the goal is to burn; stone and wet thatch must be broken by hand. */
export function townBlow(g:Game,u:Unit,b:Building):number|undefined{
 if(!u.townGoal)return undefined;if(u.townGoal!=='burn')return 1;
 ensureFireState(g.state);
 if(isBurning(g,b.id))return R.chip;
 return takesTorch(b)&&g.finished(b)&&(g.state.forces?.wet??0)<FORCES.fireGrid.torchWetFrom?(kindleBlow(g,u,b),R.chip):1;
}
/** Those who came to burn leave a burning house to the fire and light the next. */
export const leaveToFire=(g:Game,u:Unit,b:unknown)=>u.townGoal==='burn'&&!!b&&(b as Building).kind==='building'&&isBurning(g,(b as Building).id);
/** What burns goes first; stone is left for last. */
export const burnOrder=(b:Building)=>takesTorch(b)?0:60;

// -- what is still needed -----------------------------------------------------------------------------------------------
type S={occupations?:OccupationControl[];capitulation?:{fronts:CapitulationFront[]}};
/** Plain words for the next thing that stands between this party and the town. */
export function townNeeds(g:Game,hall:Building,team:number):string{
 const s=g.state as Game['state']&S,goal=partyGoal(g,team,hall),front=s.capitulation?.fronts.find(f=>f.hallId===hall.id&&f.attackerTeam===team&&(f.phase==='pressed'||f.phase==='capitulated'));
 if(front?.phase==='capitulated')return 'They want to surrender';
 const mine=g.state.units.filter(u=>u.team===team&&armed(u)&&dist(u,hall)<=R.party),foes=g.state.units.filter(u=>u.team===hall.team&&armed(u)&&!isDependent(g,u)&&!u.boat&&dist(u,hall)<=R.party&&(team!==0||g.visibleAt(u.x,u.z)));
 if(foes.length&&foes.length>mine.length*1.5)return `Bring more fighters: ${foes.length} defend it`;
 const last=foes.length===1?'the last defender':`the last ${foes.length} defenders`,beat=foes.length?`Beat ${foes.length>5?`${foes.length} defenders`:last}`:'';
 if(goal==='burn')return beat?`${beat}, then burn the hall`:'Burn the hall';
 if(goal==='prisoners')return beat?`${beat}, then round up their people`:'Round up their people';
 if(goal==='raid')return beat?`${beat}, then empty the stores`:'Empty the stores';
 const c=s.occupations?.find(c=>c.hallId===hall.id&&c.controllerTeam===team&&!['withdrawn','integrated','dominated'].includes(c.phase));
 if(beat)return `${beat}, then hold the hall`;
 if(!mine.some(u=>dist(u,hall)<=CONFLICT_RULES.controlRadiusMeters))return 'Bring fighters to the hall';
 if(c&&c.phase!=='held')return `Hold the hall ${Math.max(1,Math.ceil(CONFLICT_RULES.controlHoldSeconds-c.holdSeconds))} s more`;
 return c?'The town is yours to take':'Order them to conquer, then hold the hall';
}

// -- news -----------------------------------------------------------------------------------------------------------------
export type TownNews={id:number;at:number;kind:'taken'|'lost'|'burned'|'lostBurned';town:string;by:string;x:number;z:number};
/** Taking a town swaps in a new state object, so this is kept by game; another world, or an earlier time, starts afresh. */
const worldOf=new WeakMap<Game,{seed:number;time:number}>();
const seen=new WeakMap<Game,Map<number,{team:number;x:number;z:number;town:string;fire:boolean}>>(),news=new WeakMap<Game,TownNews[]>();
export const townNews=(g:Game)=>news.get(g)??[];
/** Once a second: did a hall change hands or fall? Every road to it, siege, surrender, fire or treaty of defeat, ends here. */
export function tickTownNews(g:Game){
 const w=worldOf.get(g);if(w&&(w.seed!==g.state.seed||g.state.time<w.time-1)){seen.delete(g);news.delete(g);}worldOf.set(g,{seed:g.state.seed,time:g.state.time});
 const old=seen.get(g),now=new Map<number,{team:number;x:number;z:number;town:string;fire:boolean}>();
 for(const b of g.state.buildings)if(b.type==='townhall'&&b.hp>0&&!b.plannedCost&&b.build>=1&&b.team!==3)now.set(b.id,{team:b.team,x:b.x,z:b.z,town:g.tribe(b.team)?.name??'A town',fire:isBurning(g,b.id)});
 seen.set(g,now);if(!old)return;
 for(const [id,was] of old){
  const is=now.get(id);if(is?.team===was.team)continue;
  // Only war counts: someone hostile must stand there.
  const near=(t:number)=>g.state.units.some(u=>u.team===t&&armed(u)&&Math.hypot(u.x-was.x,u.z-was.z)<=R.party);
  const by=is?is.team:was.team===0?g.state.tribes.find(t=>t.id!==0&&g.isFoe(0,t.id)&&near(t.id))?.id:near(0)&&g.isFoe(0,was.team)?0:undefined;
  if(by===undefined||was.team!==0&&by!==0)continue;
  const kind:TownNews['kind']=was.team===0?is?'lost':'lostBurned':is?'taken':'burned',list=news.get(g)??[];
  list.push({id,at:g.state.time,kind,town:was.town,by:g.tribe(by)?.name??'Raiders',x:was.x,z:was.z});while(list.length>R.newsKept)list.shift();news.set(g,list);
 }
}

// -- what the player's screen needs ------------------------------------------------------------------------------------------
export type TownWarModel={offers:{frontId:number;town:string;expiresIn:number;why:string}[];beaten?:{frontId:number;by:string;why:string;fighters:number};sieges:{hallId:number;x:number;y:number;z:number;town:string;ours:boolean;text:string}[];news:TownNews[]};
function broken(m:ReturnType<typeof measureFront>,f:CapitulationFront){
 const out:string[]=[];if(f.armedAtOpen&&f.lostArmed>=f.armedAtOpen*.5)out.push('their fighters are beaten');if(m.occupied)out.push('you hold the hall');else if((f.ringed??0)>=.75)out.push('the hall is ringed');if(m.starving)out.push('they are starving');if(!out.length)out.push('they have lost too much');
 return out.slice(0,2).join(' and ');
}
export function townWarModel(g:Game):TownWarModel{
 const s=g.state as Game['state']&S,fronts=s.capitulation?.fronts??[],sieges:TownWarModel['sieges']=[];
 for(const f of fronts){
  if(f.phase!=='pressed'&&f.phase!=='capitulated'||f.attackerTeam!==0&&f.defenderTeam!==0||f.absentSeconds>5)continue;
  const hall=g.state.buildings.find(b=>b.id===f.hallId&&b.hp>0);if(!hall||hall.team!==f.defenderTeam)continue;const ours=f.defenderTeam===0;if(!ours&&!g.visibleAt(hall.x,hall.z))continue;
  const text=ours?(()=>{const n=g.state.units.filter(u=>u.team===f.attackerTeam&&armed(u)&&dist(u,hall)<=R.party&&g.visibleAt(u.x,u.z)).length;return `Drive off ${n} ${n===1?'attacker':'attackers'}`;})():townNeeds(g,hall,0);
  if(!sieges.some(x=>x.hallId===hall.id))sieges.push({hallId:hall.id,x:hall.x,y:hall.y+7,z:hall.z,town:g.tribe(hall.team)?.name??'Town',ours,text});
 }
 const beat=fronts.find(f=>f.defenderTeam===0&&f.phase==='pressed'&&f.beaten===true);
 return{offers:capitulationOffers(g,0).filter(o=>!fronts.find(x=>x.id===o.id)?.taking).map(o=>{const f=fronts.find(x=>x.id===o.id)!;return{frontId:o.id,town:g.tribe(o.defenderTeam)?.name??'The town',expiresIn:Math.ceil(o.expiresIn),why:broken(measureFront(g,f),f)};}),
  ...(beat?{beaten:{frontId:beat.id,by:g.tribe(beat.attackerTeam)?.name??'The enemy',why:beat.ratio>=9?'Nobody is left to hold the hall':`They are ${Math.max(1.5,Math.round(beat.ratio*2)/2)} times as strong here`,fighters:g.state.units.filter(u=>u.team===beat.attackerTeam&&armed(u)&&g.state.buildings.some(b=>b.id===beat.hallId&&dist(u,b)<=CAPITULATION_RULES.communityRadiusMeters)).length}}:{}),
  sieges,news:townNews(g).filter(n=>g.state.time-n.at<120)};
}
export {FORTS as TOWN_FORTS};
