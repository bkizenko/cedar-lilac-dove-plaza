/**
 * People who try things (every society, one path). Once a day, and only where a full larder leaves hands to spare, the best
 * hands in the crafts that matter most just now (pull.ts) work at the next thing they cannot yet do:
 *  - they learn by trying, faster in a large and well connected people and beside good teachers (minds.ts);
 *  - what they know already helps them on: more crafts at work, more to put together; so does a ruler who cares for it (civs/reign.ts);
 *  - what a neighbour already does is copied from what is seen of it, up to what seeing can teach;
 *  - they do the work the new thing grows from on purpose (fire the pots, burn the charcoal, raise the kiln);
 *  - when they know enough and the stuff is there, they try it for real (trial.ts), which costs goods and can fail.
 * With nobody practised in a craft, or nobody to spare, nothing happens.
 */
import {mayWait} from '../firstYears';
import type {Game} from '../sim';
import type {BldType,ResourceNode,Unit} from '../types';
import {hasTaskCommitment,keptHome} from '../workCommitments';
import type {MethodDef} from './schema';
import {LEARNED_METHODS,methodDef} from './defs';
import {methodAdjacent,methodRecord,methodWorking,grantMethodInsight,stageWorks,methodPeople} from './state';
import {readCounter,evidenceNeed,evidenceOf,methodForRecipe,paysHere} from './insight';
import {beginMethodTrial,methodTrialIssue,resumeMethodTrials,trialCost,trialMaker} from './trial';
import {canLend} from '../lend';
import {releaseHusbandryKeeper} from '../penWater';
import {craftAim,craftStuff,timberFirst} from '../autoLabour';
import {sendToTry,TRY} from './tries';
import {bestHand,circleFactor,contactsOf,craftMastery,craftPeople,spareHands,teachersOf} from './minds';
import {pullContext,pullOf,isAsked,methodGoods,held,lodeHeld,type Pull} from './pull';
import {PRODUCTION_RECIPES,productionIssue,beginProduction,unloadProductionProject,type ProductionRecipe} from '../production';
import {buildingEraIssue} from '../methodGates';
import {buildingCost,orderConstruction} from '../construction';
import {governsItself} from '../warLead';
import {mayLeave} from '../autoWorth';
import {matchesWorkplace} from '../workplaceTypes';
import {recordPractice,skillsEnabled} from '../skillRuntime';
import {surveyClayForTeam,beginClayGatherForTeam,clayIssueForTeam,POTTERY_RULES} from '../pottery';
import {surveyFibre,beginFibreGather,fibreGatherIssue,FIBRE_RULES} from '../fibre';
import {rivalKnowsFn} from '../rivalDevelopment';
import {planFoodWithdrawal,commitFoodWithdrawal} from '../tradeFood';
import {reserveSeconds} from '../settlement';
import {simulationDaySeconds} from '../calendarPacing';
import {isStoneCamp} from '../stoneStages';
import {AGE_MARKS} from './ages';
import {learningUnder,loreFactor} from '../civs/reign';

export const TINKER={/** insight a day from one spare pair of hands at the plain pace */daily:.12,/** the first thing gets most of the time */shares:[.6,.25,.15],/** later crafts take longer to puzzle out */eraDrag:.3,/** somebody must know the craft a little */minMastery:.01,/** work-seconds of practice a day the trying gives */practice:120,teacher:.12,see:.06,sample:.02,/** ties this strong show the work itself, not only its goods */close:.5,/** topics looked at for copying and for trials */look:8,deep:5,woodSlack:20,stoneSlack:4,maxTrials:3,/** who is not yet good enough gives the craft their whole day */apprentice:3,/** benches one thing may be practised on at once */lanes:4,reach:170,/** ore kept ahead of the smelting, and the longest one errand lasts */oreStock:24,errand:600,/** people walk far for ore */ore:420,rawLot:6,/** work-seconds a day beside a master */pupil:300,/** seconds a new craft waits for its master before he is called off ordinary work */call:40,rawCap:12,rawFood:6} as const;
export type Topic={d:MethodDef;pull:Pull};
/** What this people would work at next, strongest reason first. Read only. */
export function topicsOf(g:Game,team:number):Topic[]{
 const c=pullContext(g,team),out:Topic[]=[];
 for(const d of LEARNED_METHODS){const m=methodRecord(g,team,d.id);if(m&&stageWorks(m.stage)||!methodAdjacent(g,team,d.id)||!paysHere(g,team,d))continue;out.push({d,pull:pullOf(g,team,d,c)});}
 // What the player asked for comes first; then what is nearly learnt is finished before something new is begun.
 const rank=(t:Topic)=>(isAsked(g,team,t.d.id)?100-g.state.methods!.problems.indexOf(t.d.id):0)+t.pull.value+.6*(methodRecord(g,team,t.d.id)?.insight??0);
 return out.sort((a,b)=>rank(b)-rank(a)||a.d.id.localeCompare(b.d.id));
}
/** The player's people act by themselves only while Auto work is on, or for what the player asked them to work on. */
const mayAct=(g:Game,team:number,id:string)=>team!==0||g.state.autoWorkEnabled===true||isAsked(g,team,id);

export function tinkerDay(g:Game,team:number){
 const adults=methodPeople(g,team).length;if(!adults)return;
 const topics=topicsOf(g,team),spare=spareHands(g,team,adults);
 copyFromOthers(g,team,topics);
 if(spare<=0)return;
 const pace=TINKER.daily*Math.sqrt(spare)*circleFactor(g,team,adults)*(1+TINKER.teacher*teachersOf(g,team))*learningUnder(g,team)*loreFactor(LEARNED_METHODS.reduce((n,d)=>n+Number(methodWorking(g,team,d.id)),0));
 // A craft that waits for its first master has the next best hand practising beside him, so that it does not hang on one life.
 if(skillsEnabled(g)){let left=Math.max(1,Math.floor(spare/3));for(const{d}of topics){if(left<=0)break;if((methodRecord(g,team,d.id)?.insight??0)<1||d.skill==='fighting'||d.skill==='riding')continue;
  let next:Unit|undefined,most=-1;for(const u of craftPeople(g,team,d.skill)){const k=craftMastery(g,u,d);if(k+1e-9<d.minMastery&&k>most){next=u;most=k;}}
  if(next){recordPractice(g,next,d.skill,TINKER.pupil);left--;}}}
 // One person, one puzzle: different people follow different things.
 const taken=new Set<number>(),day=Math.floor(g.state.time/simulationDaySeconds);let n=0;for(const{d,pull}of topics){
  if(n>=TINKER.shares.length)break;if((methodRecord(g,team,d.id)?.insight??0)>=1)continue; // worked out already: what it needs now is doing, not puzzling
  const hand=puzzler(g,team,d,taken);if(!hand||hand.m<TINKER.minMastery)continue;taken.add(hand.u.id);
  // the time is really spent: they go to the place and work at it, where anybody can see them, every few days for a longer while. No more go than there are hands to spare. Otherwise, or at a bench already, it is part of the day's work.
  if(n<Math.ceil(spare)&&(day+n)%TRY.every===0&&canLend(g,hand.u,team,false,d.skill==='fighting'||d.skill==='riding'))sendToTry(g,hand.u,d,TRY.puzzle);const share=TINKER.shares[n++];
  grantMethodInsight(g,team,d.id,pace*share*Math.min(3,.5+pull.value)*(.5+hand.m)/(1+TINKER.eraDrag*d.eraHint),'practice',{summary:`Spare time was given to it: ${pull.why}`,contributorIds:[hand.u.id],method:d.id});
  if(skillsEnabled(g))recordPractice(g,hand.u,d.skill,TINKER.practice*share*Math.min(1.5,spare)*(hand.m<d.minMastery?TINKER.apprentice:1));
 }
}
/** Whoever the player named for it, else the best hand not yet busy with another puzzle. */
function puzzler(g:Game,team:number,d:MethodDef,taken:ReadonlySet<number>){const by=methodRecord(g,team,d.id)?.by,u=by===undefined||taken.has(by)?undefined:craftPeople(g,team,d.skill).find(u=>u.id===by);return u?{u,m:craftMastery(g,u,d)}:bestHand(g,team,d,taken)??bestHand(g,team,d);}
/** Goods and tales come home with traders and guests; close partners show the work itself. */
function copyFromOthers(g:Game,team:number,topics:Topic[]){
 for(const{d}of topics.slice(0,TINKER.look)){
  const hand=bestHand(g,team,d);if(!hand||hand.m<TINKER.minMastery)continue;
  for(const c of contactsOf(g,team)){const m=methodRecord(g,c.team,d.id);if(!m||!stageWorks(m.stage)||!m.holders.length)continue;const name=g.tribe(c.team).name;
   grantMethodInsight(g,team,d.id,TINKER.see*c.weight*(.5+hand.m),c.weight>=TINKER.close?'example':'watching',{summary:`${name} do it, and our people have seen it`,sourceTeam:c.team,sourceName:name,contributorIds:[hand.u.id],method:d.id});}
  if(methodGoods(d).some(k=>k!=='copperMetal'&&k!=='ironMetal'&&held(g,team,k)>0))grantMethodInsight(g,team,d.id,TINKER.sample*(.5+hand.m),'watching',{summary:'Pieces made elsewhere were taken apart and looked at',method:d.id});
 }
}

/* ---------- the work a new thing grows from, done on purpose ---------- */
const NO_SITE:ReadonlySet<string>=new Set(['bridge','dock','trench','moat','quarry','colliery','oilWell','uraniumMine','palisade','stonewall']);
/** One workshop at a time is saved for; it stays the aim until it stands or nobody has asked for it in a while. */
function aimAt(g:Game,team:number,type:BldType,c:{wood?:number;stone?:number}){
 const all=craftStuff.get(g)??new Map();craftStuff.set(g,all);const own=all.get(team)??{wood:0,stone:0},now=craftAim(g,team);if(now&&now.type!==type)return;
 own.aim={type,wood:(c.wood||0)+TINKER.woodSlack,stone:(c.stone||0)+TINKER.stoneSlack,until:g.state.time+simulationDaySeconds*4};own.wood=Math.max(own.wood,own.aim.wood);own.stone=Math.max(own.stone,own.aim.stone);all.set(team,own);
}
const fetching=new WeakSet<Game>();
function place(g:Game,team:number,type:BldType):boolean{
 if(mayWait(g,team,type))return false;
 if(NO_SITE.has(type)||buildingEraIssue(g,type,team)||g.state.buildings.filter(b=>b.team===team&&b.hp>0&&!g.finished(b)&&(b.type===type||!['hut','house','farm','palisade','stonewall','gate'].includes(b.type))).length>=(g.state.buildings.some(b=>b.team===team&&b.hp>0&&!g.finished(b)&&b.type===type)?1:Math.max(1,Math.ceil(g.popNow(team)/40))))return false;
 const t=g.tribe(team),c=buildingCost(type,g,team);if(!g.canAfford(team,c)||t.wood-(c.wood||0)<TINKER.woodSlack){aimAt(g,team,type,c);/* its metal too: a village once saved logs and stone for a forge for years beside a copper lode nobody was sent to */if(!fetching.has(g)){fetching.add(g);try{for(const[k,n]of[['ironMetal',c.iron||0],['copperMetal',c.copper||0]] as const)if(held(g,team,k)<n&&!obtain(g,team,k,TINKER.deep)){const d=methodForRecipe(k==='copperMetal'?'smeltCopper':'smeltIron');/* a people that builds a forge before it can smelt learns to smelt next */if(d&&!methodWorking(g,team,d.id)&&methodAdjacent(g,team,d.id))stepToward(g,team,d);}}finally{fetching.delete(g);}}return false;}
 const h=g.campOf(team),p=g.findOpenSpot(h.x,h.z,type,team);const done=!!p&&!!g.placeBuilding(type,p.x,p.z,team),own=craftStuff.get(g)?.get(team);if(done&&own?.aim?.type===type)delete own.aim;return done;
}
const hasSite=(g:Game,team:number,type:string)=>g.state.buildings.some(b=>b.team===team&&b.hp>0&&matchesWorkplace(b.type,type)&&g.finished(b));
const near=(g:Game,team:number,p:{x:number;z:number})=>{const h=g.campOf(team);return Math.hypot(p.x-h.x,p.z-h.z);};
/** Send somebody for clay or fibre, if this people knows of any near enough. */
export function fetch(g:Game,team:number,raw:'clay'|'plantFibre'):boolean{
 const hands=methodPeople(g,team).filter(u=>!u.jobLock&&!u.carry&&['idle','gather'].includes(u.order)).slice(0,6);if(!hands.length)return false;const knows=rivalKnowsFn(g,team);
 if(raw==='clay'){if(g.state.units.filter(u=>u.team===team&&u.clayWork).length>=lanesOf(g,team))return true;const look=()=>(g.state.clay?.deposits??[]).filter(d=>d.surveyedBy.includes(team)&&d.remaining>=POTTERY_RULES.clayBatch&&near(g,team,d)<=TINKER.reach).sort((a,b)=>near(g,team,a)-near(g,team,b)).slice(0,3);
  if(!look().length)for(const u of hands.slice(0,2))surveyClayForTeam(g,team,u.id,p=>team===0?g.exploredAt(p.x,p.z):knows(p.x,p.z));
  for(const d of look())for(const u of hands)if(!clayIssueForTeam(g,team,u.id,d.id)&&beginClayGatherForTeam(g,team,u.id,d.id))return true;return false;}
 if(g.state.units.some(u=>u.team===team&&u.fibreWork))return true;
 const look=()=>(g.state.fibre?.patches??[]).filter(p=>p.knownTeams.includes(team)&&p.remaining>=FIBRE_RULES.batch&&near(g,team,p)<=TINKER.reach).sort((a,b)=>near(g,team,a)-near(g,team,b)).slice(0,3);
 if(!look().length&&team!==0)for(const u of hands.slice(0,2))surveyFibre(g,u.id,true,team,knows);
 for(const p of look())for(const u of hands)if(!fibreGatherIssue(g,u.id,p.id,team)&&beginFibreGather(g,u.id,p.id,team))return true;return false;
}
const known=(g:Game,team:number,r:string)=>{const d=methodForRecipe(r);return !d||!d.parents.length||methodWorking(g,team,d.id);};
/** Do one batch of a recipe, or the first thing it still lacks. True when some of it is now under way. */
function lanesOf(g:Game,team:number){return Math.max(1,Math.min(TINKER.lanes,Math.floor(spareHands(g,team)/3)));}
function workToward(g:Game,team:number,r:ProductionRecipe,deep:number=TINKER.deep,seen:readonly string[]=[]):boolean{
 const q=PRODUCTION_RECIPES[r];if(!q||deep<=0||seen.includes(r)||!known(g,team,r))return false;
 // A bigger people practises on more benches at once, and readies the next batch while the last one bakes.
 const lanes=lanesOf(g,team),busy=g.state.production?.projects.filter(p=>p.team===team&&p.recipe===r&&!['complete','lost','stored'].includes(p.phase)).length??0;
 if(busy>=lanes)return true;
 if(!hasSite(g,team,q.workplace))return place(g,team,q.workplace);
 for(const[k,n]of Object.entries(q.inputs))if(held(g,team,k)<(n||0))return obtain(g,team,k,deep-1,[...seen,r])||busy>0;
 // metal is smelted for it too; timber and stone are asked of the woodcutters and quarrymen
 if(held(g,team,'copperMetal')<(q.copper||0))return obtain(g,team,'copperMetal',deep-1,[...seen,r])||busy>0;
 {const t=g.tribe(team),own=craftStuff.get(g)?.get(team);if(own){if((t.stone||0)<(q.stone||0))own.stone=Math.max(own.stone,(q.stone||0)+TINKER.stoneSlack);if((t.wood||0)<(q.wood||0))own.wood=Math.max(own.wood,(q.wood||0)+TINKER.woodSlack);}}
 // the best hand takes the work when free, so that skill gathers in one person instead of being spread thin
 const d=methodForRecipe(r),hand=d&&bestHand(g,team,d)?.u.id;
 if(hand!==undefined)for(const b of g.state.buildings)if(b.team===team&&b.hp>0&&matchesWorkplace(b.type,q.workplace)&&g.finished(b)&&!productionIssue(g,r,b.id,hand)&&beginProduction(g,r,b.id,hand))return true;
 for(const b of g.state.buildings)if(b.team===team&&b.hp>0&&matchesWorkplace(b.type,q.workplace)&&g.finished(b)&&!productionIssue(g,r,b.id)&&beginProduction(g,r,b.id))return true;
 // every bench taken all day long: a town of this size keeps another
 const shops=g.state.buildings.filter(b=>b.team===team&&b.hp>0&&matchesWorkplace(b.type,q.workplace));
 if(busy===0&&shops.length<(q.workplace==='hearth'?Math.floor(g.popNow(team)/7):Math.min(4,1+Math.floor(g.popNow(team)/45)))&&shops.every(b=>g.finished(b)&&/slots/.test(productionIssue(g,r,b.id)??'')))return place(g,team,q.workplace);
 return busy>0;
}
function obtain(g:Game,team:number,k:string,deep:number,seen:readonly string[]=[]):boolean{
 if(k==='clay'||k==='plantFibre')return fetch(g,team,k);
 if(lodeHeld(g,team,k))return digRaw(g,team,k);
 if(k==='copperOre'||k==='ironOre')return mineOre(g,team,k==='copperOre'?'copper':'iron');
 for(const r of Object.keys(PRODUCTION_RECIPES) as ProductionRecipe[])if((PRODUCTION_RECIPES[r].outputs as Record<string,number>)[k]&&workToward(g,team,r,deep,seen))return true;
 return false;
}
/** A rival's own deposit, dug by hands fed from its stores: the same terms its other deposit goods are worked on (ladder ticks). */
function digRaw(g:Game,team:number,k:string):boolean{
 const t=g.tribe(team),i=(t.items??={}) as Record<string,number>;if((i[k]||0)>=TINKER.rawCap||t.food<TINKER.rawFood*40)return false;
 const lots=planFoodWithdrawal(g,team,TINKER.rawFood);if(!lots||!commitFoodWithdrawal(g,team,lots))return false;i[k]=(i[k]||0)+TINKER.rawLot;return true;
}
/** Ore is a long walk: whoever is sent keeps to it until there is enough, instead of being called to the next field on the way. */
const errands=new WeakMap<Unit,{kind:'copper'|'iron';until:number;node:ResourceNode}>();
export function tendErrands(g:Game){
 for(const u of g.state.units){const e=errands.get(u),team=u.team;
  // the errand itself is not saved: after a load the one who was on it would wait at a spent rock for good
  if(!e){if(u.jobLock&&(u.job==='copper'||u.job==='iron')&&u.order==='idle'&&!u.node&&!u.carry&&(team!==0||g.state.fullAutonomy))u.jobLock=false;continue;}
  if(u.hp>0&&u.jobLock&&u.job===e.kind&&g.state.time<e.until&&!timberFirst(g,team)&&held(g,team,e.kind==='copper'?'copperOre':'ironOre')<TINKER.oreStock){
   // a bear, a storm or a cold night only interrupts the trip
   if(u.order==='idle'&&!u.node&&!u.carry&&e.node.amount>0&&!u.productionProjectId&&!hasTaskCommitment(u)){u.node=e.node;u.order='gather';u.tx=e.node.x;u.tz=e.node.z;u.workReason=`Back to digging ${e.kind} ore`;}
   continue;}
  errands.delete(u);if(u.job===e.kind)u.jobLock=false;}
}
/** Ore from open ground that this people knows and may mine: a hand goes and digs it. */
function mineOre(g:Game,team:number,kind:'copper'|'iron'):boolean{
 if(timberFirst(g,team))return false;
 if(g.state.units.filter(u=>u.team===team&&u.hp>0&&(errands.get(u)?.kind===kind||u.job===kind&&u.order==='gather'||(u.itemCargo?.[kind==='copper'?'copperOre':'ironOre']??0)>0)).length>=Math.min(3,lanesOf(g,team)))return true;
 const homes=g.state.buildings.filter(b=>b.team===team&&b.type==='townhall'&&b.hp>0&&g.finished(b)),knows=rivalKnowsFn(g,team),from=homes.length?homes:[g.campOf(team)];
 const ore=(kind==='copper'?g.state.copper:g.state.iron).filter(n=>n.amount>0&&(team===0?g.exploredAt(n.x,n.z):knows(n.x,n.z))).map(n=>({n,d:Math.min(...from.map(h=>Math.hypot(h.x-n.x,h.z-n.z)))})).filter(q=>q.d<=TINKER.ore).sort((a,b)=>a.d-b.d).slice(0,4);
 const hands=methodPeople(g,team).filter(u=>!u.jobLock&&!u.carry&&!u.productionProjectId&&!u.buildOrder&&!u.militia&&['idle','gather'].includes(u.order)&&!(u.node&&'type'in u.node&&u.node.type==='farm'));
 for(const{n}of ore){const u=hands.slice().sort((a,b)=>Math.hypot(a.x-n.x,a.z-n.z)-Math.hypot(b.x-n.x,b.z-n.z)).find(u=>g.workBoard.connected(g,u.x,u.z,n.x,n.z));if(!u)continue;
  g.interruptMission(u);u.node=n;u.job=kind;u.jobLock=true;errands.set(u,{kind,until:g.state.time+TINKER.errand,node:n});u.order='gather';u.tx=n.x;u.tz=n.z;u.workReason=`Digging ${kind} ore`;g.workBoard.reset();return true;}
 return false;
}
/** The great work of the age cannot be paid for yet: its timber and stone are gathered, its metal smelted. */
function saveUp(g:Game,team:number,type:BldType):boolean{
 if(NO_SITE.has(type)||buildingEraIssue(g,type,team)||g.state.buildings.some(b=>b.team===team&&b.hp>0&&b.type===type))return false;
 const t=g.tribe(team),c=buildingCost(type,g,team);if(g.canAfford(team,c)&&t.wood-(c.wood||0)>=TINKER.woodSlack)return false;
 aimAt(g,team,type,c);
 let moved=false;for(const[k,n]of[['ironMetal',c.iron||0],['copperMetal',c.copper||0]] as const)if(held(g,team,k)<n&&obtain(g,team,k,TINKER.deep))moved=true;return moved;
}
/** What the next age is named for, once known, is also done: iron is smelted, the market built, the mill raised. */
function liveTheAge(g:Game,team:number):boolean{
 const row=AGE_MARKS[(g.tribe(team)?.age??0)+1];if(!row)return false;
 for(const m of row.marks)if(m.use&&methodWorking(g,team,m.id)&&readCounter(g,team,m.use[0])<m.use[1]){const i=m.use[0].indexOf(':'),kind=m.use[0].slice(0,i),key=m.use[0].slice(i+1);
  if(kind==='practice'?workToward(g,team,key as ProductionRecipe):kind==='built'&&(place(g,team,key as BldType)||saveUp(g,team,key as BldType)))return true;}
 return false;
}
/** The workshops the next age is named for. */
function ageWorks(g:Game,team:number):Set<string>{const out=new Set<string>();for(const m of AGE_MARKS[(g.tribe(team)?.age??0)+1]?.marks??[]){const[kind,key]=(m.use?.[0]??'').split(':');if(kind==='built')out.add(key);else if(kind==='practice'){const q=PRODUCTION_RECIPES[key as ProductionRecipe];if(q)out.add(q.workplace);}}return out;}
/** The first forge of a people stood at a sixth for a whole autumn while everybody carried grain. Two people are put to such a work and stay at it, as long as there is bread. */
export function raiseForAge(g:Game,team:number){
 if(!governsItself(g.state,team)||g.isNight()||g.state.weather==='storm')return;const wanted=ageWorks(g,team);if(!wanted.size)return;
 const b=g.state.buildings.find(b=>b.team===team&&b.hp>0&&!g.finished(b)&&!b.plannedCost&&!b.planPaused&&wanted.has(b.type));
 if(!b||g.state.units.some(u=>u.team===team&&u.hp>0&&(u.buildOrder===b.id||u.order==='build'&&u.node===b))||!mayLeave(g,team,240,2,60))return;
 const crew=methodPeople(g,team).filter(u=>!u.jobLock&&!u.carry&&!u.militia&&!u.emergency&&!u.resting&&!u.productionProjectId&&!u.buildOrder&&['idle','gather'].includes(u.order)&&!hasTaskCommitment(u)&&(g.buildingWorkReached(u,b)||!!g.interactionSpot(u,b))).sort((p,q)=>Math.hypot(p.x-b.x,p.z-b.z)-Math.hypot(q.x-b.x,q.z-b.z)||p.id-q.id).slice(0,2);
 if(!crew.length)return;if(team===0){orderConstruction(g,b,crew);return;}
 for(const u of crew){u.order='build';u.node=b;u.tx=b.x;u.tz=b.z;u.target=null;g.invalidateRoute(u);}
}
/** Current is made where a station has an engine, a dynamo, wire and coal: whichever is lacking is seen to first. */
function raisePower(g:Game,team:number):boolean{
 if(!hasSite(g,team,'powerStation')&&place(g,team,'powerStation'))return true;let moved=false;
 const stations=g.state.buildings.filter(b=>b.team===team&&b.hp>0&&b.type==='powerStation'),up=stations.filter(b=>g.finished(b)).length;
 for(const[k,n]of[['dynamo',Math.max(1,up)],['steamEngine',1],['copperWire',6],['coal',12]] as const)if(held(g,team,k)<n&&obtain(g,team,k,TINKER.deep))moved=true;
 // all of it runs and is still too little: another station
 return moved||stations.length===up&&up<4&&held(g,team,'dynamo')>=up&&place(g,team,'powerStation');
}
/** One step on the way to a method: its workplace, the practice it grows from, the stuff to try it with. */
export function stepToward(g:Game,team:number,d:MethodDef):boolean{
 // different hands practise different things at the same time
 let lacking=false,moved=false;for(const e of evidenceOf(g,team,d)){const need=evidenceNeed(g,team,d,e);if(readCounter(g,team,e.counter)>=need)continue;lacking=true;const i=e.counter.indexOf(':'),kind=e.counter.slice(0,i),key=e.counter.slice(i+1);
  if(kind==='practice'?workToward(g,team,key as ProductionRecipe):kind==='built'?place(g,team,key as BldType):kind==='stock'?obtain(g,team,key,TINKER.deep):kind==='power'&&raisePower(g,team))moved=true;}
 if(lacking)return moved;
 const c=trialCost(d),site=d.needs.site??c?.site;if(site&&!hasSite(g,team,site))return place(g,team,site as BldType);
 for(const k of d.needs.items??[])if(held(g,team,k)<=0)return obtain(g,team,k,TINKER.deep);
 for(const[k,n]of Object.entries(c?.items??{}))if(held(g,team,k)<(n||0))return obtain(g,team,k,TINKER.deep);
 return false;
}
/** Ready to be tried, but the few who are handy enough were in the middle of something: the first of them to put a load down is asked. */
const waiting=new WeakMap<Game,Map<number,{ids:string[];room:number}>>();
const asked=new WeakMap<Game,Map<string,number>>();
/** A master who goes from one ordinary batch to the next would never be free: after a while the town calls him off it. The batch lies ready and another hand finishes it. */
function callMaker(g:Game,team:number,id:string):boolean{
 const m=asked.get(g)??new Map<string,number>();asked.set(g,m);const key=team+':'+id,d=methodDef(id)!;if(methodTrialIssue(g,team,id))return false;if(trialMaker(g,team,d,true))return true;
 const since=m.get(key);if(since===undefined||g.state.time-since>TINKER.call*10){m.set(key,g.state.time);return false;}if(g.state.time-since<TINKER.call)return false;
 const u=trialMaker(g,team,d)?.u,p=u?.productionProjectId;
 // with the herd, and carrying nothing: another keeper is found for it
 const herd=u?.husbandryWork;if(u&&herd?.action==='care'&&!u.emergency&&!u.carry&&!herd.waterLiters&&!herd.beddingUnits&&!herd.harvest){releaseHusbandryKeeper(g,u);delete u.husbandryWork;u.order='idle';return !!trialMaker(g,team,d,true);}
if(!u||p===undefined||u.emergency||u.stationOnArrival)return false;
 const q=g.state.production?.projects.find(x=>x.id===p);if(!q||q.phase!=='working'||methodForRecipe(q.recipe)?.eraHint===d.eraHint)return false;
 return unloadProductionProject(g,p)&&!!trialMaker(g,team,d,true);
}
export function askWaiting(g:Game){
 for(const[team,w]of waiting.get(g)??[]){for(const id of [...w.ids]){if(w.room<=0)break;const c=trialCost(methodDef(id)!),t=g.tribe(team);if(!c||!t?.alive||t.wood-c.wood<TINKER.woodSlack||t.stone-c.stone<TINKER.stoneSlack)continue;
   if(!callMaker(g,team,id))continue;if(beginMethodTrial(g,team,id).accepted){asked.get(g)?.delete(team+':'+id);w.ids.splice(w.ids.indexOf(id),1);w.room--;}}
  if(!w.ids.length||w.room<=0)waiting.get(g)!.delete(team);}
}
const kept=new WeakMap<Game,Map<number,Unit[]>>();
/** Who alone could make what is thought out already stays in reach of the workshop. */
function keepMasters(g:Game,team:number,topics:readonly Topic[]){
 const all=kept.get(g)??new Map<number,Unit[]>();kept.set(g,all);for(const u of all.get(team)??[])keptHome.delete(u);const now:Unit[]=[];
 for(const{d}of topics)if((methodRecord(g,team,d.id)?.insight??0)>=1&&d.skill!=='fighting'&&d.skill!=='riding'){const able=craftPeople(g,team,d.skill).filter(u=>craftMastery(g,u,d)+1e-9>=d.minMastery);if(able.length&&able.length<=2)now.push(...able);}
 for(const u of now)keptHome.add(u);all.set(team,now);
}
/** Several times a day: start a trial that is ready, else push the foremost topic one step on. */
export function tinkerWork(g:Game,team:number){
 resumeMethodTrials(g,team);if(isStoneCamp(g.state,team))return;
 const spare=spareHands(g,team);if(spare<=0)return;
 const topics=topicsOf(g,team).slice(0,TINKER.look*2).filter(t=>mayAct(g,team,t.d.id)),t=g.tribe(team),map=g.state.methods!.teams[String(team)];
 let under=Object.values(map).filter(m=>m.pending).length;const room=Math.max(1,Math.min(TINKER.maxTrials,Math.floor(spare)));
 keepMasters(g,team,topics);
 const wait:string[]=[],stuff={wood:0,stone:0};for(const{d}of topics){if(under+wait.length>=room+2)break;if((methodRecord(g,team,d.id)?.insight??0)<1)continue;const c=trialCost(d);if(!c)continue;
  const issue=methodTrialIssue(g,team,d.id),short=t.wood<c.wood+TINKER.woodSlack||t.stone<c.stone+TINKER.stoneSlack;
  if(issue&&!(short&&/^Needs \d+ (wood|stone)$/.test(issue))){if(evidenceOf(g,team,d).some(e=>e.counter==='practice:dressStone'&&readCounter(g,team,e.counter)<evidenceNeed(g,team,d,e)))stuff.stone=Math.max(stuff.stone,20);continue;}
  if(short){stuff.wood=Math.max(stuff.wood,c.wood+TINKER.woodSlack);stuff.stone=Math.max(stuff.stone,c.stone+TINKER.stoneSlack);wait.push(d.id);continue;}
  if(under<room&&beginMethodTrial(g,team,d.id).accepted)under++;else wait.push(d.id);}
 const all=craftStuff.get(g)??new Map();craftStuff.set(g,all);const aim=craftAim(g,team);if(aim){stuff.wood=Math.max(stuff.wood,aim.wood);stuff.stone=Math.max(stuff.stone,aim.stone);}all.set(team,aim?{...stuff,aim}:stuff);
 const w=waiting.get(g)??new Map<number,{ids:string[];room:number}>();waiting.set(g,w);if(wait.length&&room>under)w.set(team,{ids:wait,room:room-under});else w.delete(team);
 if((team!==0||g.state.autoWorkEnabled===true)&&liveTheAge(g,team)&&spare<4)return;
 // Where nobody knows the craft yet, this is how the first hands come to it.
 // What this land cannot give does not hold up the rest, and a bigger town works at more than one thing.
 let moves=Math.max(1,Math.min(3,Math.floor(spare/3)));const turn=topics.length>1?1+Math.floor(g.state.time/(simulationDaySeconds/3))%(topics.length-1):0; // the foremost always, then each of the others in its turn
 for(const{d}of [...topics.slice(0,1),...topics.slice(turn),...topics.slice(1,turn)])if(stepToward(g,team,d)&&--moves<=0)return;
}

/* ---------- newcomers ---------- */
/** A captive, bride, refugee or migrant brings what they could do. Their old people's crafts at their own level of skill count, not only the few names on record. */
export function newcomerBrings(g:Game,from:number,u:Unit):MethodDef[]{
 const theirs=g.state.methods?.teams[String(from)];if(!theirs)return [];const out:MethodDef[]=[];
 for(const[id,m]of Object.entries(theirs)){const d=methodDef(id);if(!d||!stageWorks(m.stage))continue;
  if(m.holders.includes(u.id)||craftMastery(g,u,d)>=Math.max(d.minMastery,.05))out.push(d);}
 // simplest first, so that a craft is never carried in ahead of the one it stands on
 return out.sort((a,b)=>a.eraHint-b.eraHint||a.id.localeCompare(b.id));
}
