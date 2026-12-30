/** What the later ages' buildings do, and how every people on its own (Auto and rivals alike) decides to build and work them.
 *  Build: only for a need that is there now, one at a time, with the goods in hand and enough left over, food first.
 *  Work: a batch is begun when its goods lie in store and its product is short; a service when the last one has run out. */
import {CROP_ITEMS,GROW_OF} from '../eras/society/crops';
import {wantsPrison} from '../eras/society/crime';
import {nativeCrop} from '../eras/society/tastes';
import {birthLarder} from '../foodSafeguards';
import type {Game} from '../sim';
import type {Building,GameState,Unit} from '../types';
import {registerProductionPracticeHook,registerStateSanitizer,registerStorageLossModifier,registerTickHook} from '../extensions';
import {beginProduction,productionIssue,resumeProduction,type ProductionRecipe} from '../production';
import {buildingCost} from '../construction';
import {pendingSitePreparation,sitesInHand} from '../sitePreparation';
import {gridOf} from '../ladder/power';
import {BUILDINGS} from '../constants';
import {buildingEraIssue} from '../methodGates';
import {isDependent,reserveSeconds,storedSeconds} from '../settlement';
import {freshWaterNearby} from '../waterNearby';
import {hasTaskCommitment} from '../workCommitments';
import {yearScaleOf} from '../calendarPacing';
import {foodInventory} from '../pantry';
import {ageCostFor} from '../ladder/ladderE';
import {societyMaySpend} from '../societyRuntime';
import {autoMayStartBuilding,wallSite} from '../autoScope';
import '../deepMines';
import {ironOreEnabled,knownIronSources} from '../ironMetallurgy';
import {CHARCOAL_RULES} from '../charcoal';
import {AGE_BUILDINGS,AGE_RULES as R,AGE_SERVICES,AGE_TYPES,isAgeBuilding,isAgeService,type AgeBldType,type AgeServiceId} from './table';
import type {AgeRecipe} from './recipes';
import {serviceOn,serviceSites} from './serving';
import {wantsFacing} from '../betterWalls';
import {eraNotes,eraPeace} from '../eras/hooks';
import {MORE_ROWS} from './rows';
import {METAL_WORK,setWish,wishOf,type Wish} from './metalWork';
import {isFutureBuilding,type FutureBld} from '../eras/ages';
import {fetch as fetchRaw} from '../methods/tinker';
import {seamBy,wetPits} from '../eras/steam/index';
import {termLeft} from '../eras/state';
import {barestWoods,IRON} from '../eras/iron/index';
import {hiredBands} from '../eras/iron/hired';
import {erasHome} from '../eras/seams';
import {RENAISSANCE_NEEDS,RENAISSANCE_WORK} from '../eras/renaissance/needs';
import {INDUSTRIAL_NEEDS,INDUSTRIAL_WORK} from '../eras/industrial/needs';
import {canRead,memoryLoad,WRITING} from '../eras/writing/index';
import {eraMood} from '../eras/shared/core';
import {wantsMending,wantsThin} from '../eras/classical/coin';
import {ploughsWanted} from '../eras/medieval/fields';
import {waysOf} from '../eras/shared/state';

/* ---------------- services ---------------- */
export {serviceOn,serviceSites} from './serving';
/** For the card: what the building is giving, and for how long yet. */
export function serviceLine(g:Game,b:Building):string|null{
 const extra=eraNotes(g,b);
 const id=(Object.keys(AGE_SERVICES) as AgeServiceId[]).find(k=>AGE_SERVICES[k].type===b.type);if(!id)return extra;
 const left=Math.ceil((b.service?.until??0)-g.state.time);
 const line=left>0?`Working: ${AGE_SERVICES[id].gives} · ${left}s left`:`When worked: ${AGE_SERVICES[id].gives}`;return extra?`${line} · ${extra}`:line;
}
registerProductionPracticeHook('ages:service',(g,ev)=>{
 if(!isAgeService(ev.recipe))return;const b=g.state.buildings.find(b=>b.id===ev.project.workplace&&b.team===ev.team);if(!b)return;
 b.service={until:Math.max(b.service?.until??0,g.state.time)+AGE_SERVICES[ev.recipe].seconds*yearScaleOf(g.state)};
 atOnce(g,ev.team,ev.recipe,b);
});
/** What a service does the moment it is done, to the people it is done for. */
function atOnce(g:Game,team:number,id:AgeServiceId,b:Building){
 const near=g.state.units.filter(u=>u.team===team&&u.hp>0&&!u.prisoner&&Math.hypot(u.x-b.x,u.z-b.z)<=R.playReach);
 if(id==='stagePlays')for(const u of near)u.fatigue=Math.max(0,(u.fatigue??0)-R.playRest);
 if(id==='feedPoor')for(const u of g.state.units.filter(u=>u.team===team&&u.hp>0&&!u.prisoner&&(u.hunger??0)>0&&Math.hypot(u.x-b.x,u.z-b.z)<=R.playReach).sort((a,c)=>(c.hunger??0)-(a.hunger??0)).slice(0,R.almsFed))u.hunger=0;
 if(id==='nurseSick')for(const u of near.filter(u=>(u.sickUntil??0)>g.state.time).slice(0,R.nursed))u.sickUntil=g.state.time;
}
registerStateSanitizer('ages:service',(s:GameState)=>{for(const b of s.buildings??[]){const v=b.service as {until?:unknown}|undefined;if(v===undefined)continue;
 if(!v||typeof v!=='object'||typeof v.until!=='number'||!Number.isFinite(v.until)||!isAgeBuilding(b.type))delete b.service;else b.service={until:Math.min(v.until,(s.time||0)+20000)};}});

/* ---------------- effects read by the rest of the game ---------------- */
const items=(g:Game,team:number)=>(g.tribe(team)?.items??{}) as Record<string,number>;
/** Builders with nails to hand work faster. Whole kegs only: a site is begun with the nails it will use. */
export const nailPace=(g:Game,b:Building)=>(items(g,b.team).nails??0)>=R.nailsPerBuilding&&usesNails(g,b)?R.nailPace:1;
const usesNails=(g:Game,b:Building)=>(buildingCost(b.type,g,b.team).wood||0)>=8;
/** The finished building keeps its nails. */
export function spendNails(g:Game,b:Building){const s=g.tribe(b.team)?.items;if(s&&(s.nails??0)>=R.nailsPerBuilding&&usesNails(g,b))s.nails=(s.nails??0)-R.nailsPerBuilding;}
/** Iron tyres and runners roll easier under a load. */
export function cartPace(g:Game,u:Pick<Unit,'team'|'haulage'|'carry'>):number{
 if(u.haulage!=='cart'&&u.haulage!=='sled'||!(u.carry>0))return 1;
 return serviceOn(g,u.team,'shoeCarts')?R.cartPace:1;
}
const DRY=new Set(['grain','pulses']);
registerStorageLossModifier('ages:granary',(g,team,kind)=>{
 if(!DRY.has(kind))return 1;const n=serviceSites(g,team,'turnGrain').length;if(!n)return 1;
 const lots=g.tribe(team).foodLots,dry=(lots?.grain??0)+(lots?.pulses??0),kept=Math.min(1,n*R.granaryRoom*yearScaleOf(g.state)/Math.max(1,dry));
 return 1-(1-R.granaryLoss)*kept;
});
registerStorageLossModifier('ages:barn',(g,team)=>{
 const n=serviceSites(g,team,'stackBarn').length;if(!n)return 1;
 return 1-(1-R.barnLoss)*Math.min(1,n*R.barnRoom*yearScaleOf(g.state)/Math.max(1,g.tribe(team).food));
});
/** Points of unrest a people is spared by what its public buildings do. */
export function agePeace(g:Game,team:number):{calm:number;why:string[]}{
 const why:string[]=[];let calm=0;if(serviceOn(g,team,'holdMoot')){calm+=R.mootCalm;why.push('Quarrels are settled at the moot');}
 if(serviceOn(g,team,'fillBaths')){calm+=R.bathCalm;why.push('Warm public baths');}
 if(serviceOn(g,team,'stagePlays')){calm+=R.playCalm;why.push('Plays at the theatre');}
 if(serviceOn(g,team,'feedPoor')){calm+=R.almsCalm;why.push('The monastery feeds the poor');}
 for(const e of eraPeace(g,team)){calm+=e.calm;why.push(e.why);}
 const more=eraMood(g,team);return{calm:calm+more.calm,why:[...why,...more.why]};
}

/* ---------------- need ---------------- */
export type Need=(c:Look)=>boolean;
export type Look={g:Game;team:number;pop:number;it:Record<string,number>;lots:ReturnType<typeof foodInventory>;iron:number;has:(t:string)=>number;done:(t:string)=>boolean};
const look=(g:Game,team:number):Look=>{const own=g.state.buildings.filter(b=>b.team===team&&b.hp>0),t=g.tribe(team);
 return{g,team,pop:g.popNow(team),it:items(g,team),lots:foodInventory(t),iron:t.iron||0,has:x=>own.filter(b=>b.type===x).length,done:x=>own.some(b=>b.type===x&&g.finished(b))};};
const haulers=(c:Look)=>c.g.state.units.filter(u=>u.team===c.team&&u.hp>0&&(u.haulage==='cart'||u.haulage==='sled')).length;
/** Is the building worth having, going by what lies in the stores and who lives here? */
export const AGE_NEEDS:Record<Exclude<AgeBldType,FutureBld>,Need>={
 plantation:c=>c.pop>=14&&!!nativeCrop(c.g,c.team),
 prison:c=>wantsPrison(c.g,c.team),
 exchange:c=>c.pop>=30&&c.done('market')&&(c.it.coins??0)>=20,
 fishpond:()=>false, // laid out by sea/ponds.ts, in any age
 tabletHouse:c=>canRead(c.g,c.team)&&memoryLoad(c.g,c.team)>=WRITING.tallies*.7,
 pumpHouse:c=>{const w=wetPits(c.g,c.team)[0];return !!w&&!!seamBy(c.g,w);},
 bloomery:c=>c.done('forge')&&ironOreEnabled(c.g,c.team)&&(c.it.ironOre??0)>=16,
 smithy:c=>c.iron>=12&&c.pop>=10,
 saltworks:c=>c.lots.fish+(c.it.rawMeat??0)>=24,
 wheelwright:c=>haulers(c)>=3&&c.iron>=4||c.iron>=8&&c.g.tribe(c.team).age>=4&&ploughsWanted(c.g,c.team)>0,
 raisedGranary:c=>c.lots.grain+c.lots.pulses>=200&&c.done('warehouse'),
 mootHall:c=>c.pop>=18,
 weavingHall:c=>c.pop>=14&&(c.it.yarn??0)+(c.it.woolYarn??0)>=12,
 dyeHouse:c=>c.g.state.ladderC===1&&(c.it.cloth??0)>=6&&((c.it.woad??0)>=8||c.lots.berries>=30),
 bathhouse:c=>c.pop>=20&&watered(c),
 theatre:c=>c.pop>=24&&(c.it.cloth??0)>=3,
 fountainHouse:c=>c.pop>=16&&watered(c)&&(c.it.pottery??0)>=6,
 mint:c=>(c.g.tribe(c.team).copper||0)>=16||(c.it.silver??0)>=2,
 schoolhouse:c=>c.pop>=20&&(c.it.clay??0)>=4,
 hospital:c=>c.pop>=16&&(c.it.cloth??0)>=2&&ailing(c)>=2,
 lighthouse:c=>c.done('dock')&&(c.g.state.boats??[]).some(b=>b.team===c.team&&b.hp>0),
 masonYard:c=>(c.g.tribe(c.team).stone||0)>=120&&(!!wantsFacing(c.g,c.team)||(c.it.marble??0)>=12),
 guildHall:c=>c.pop>=28&&shops(c)>=4&&(c.it.cloth??0)>=3,
 fullingMill:c=>(c.it.cleanWool??0)>=16||(c.it.alum??0)>=10&&(c.it.woolCloth??0)>=9,
 monastery:c=>c.pop>=24&&(c.lots.bread>=60||(c.it.leather??0)>=8),
 inn:c=>c.pop>=20&&c.lots.bread>=30&&c.g.state.tribes.some(t=>t.id!==c.team&&t.id!==3&&t.alive&&!c.g.isFoe(c.team,t.id)),
 bellTower:c=>c.g.state.fires!==undefined&&c.pop>=24,
 titheBarn:c=>(c.g.tribe(c.team).food||0)>=c.g.stockCap(c.team)*.75&&c.done('warehouse'),
 blastForge:c=>c.done('forge')&&ironOreEnabled(c.g,c.team)&&(c.it.ironOre??0)>=30,
 armoury:c=>c.done('barracks')&&c.iron>=24&&swords(c)<soldiersWanted(c),
 ...RENAISSANCE_NEEDS,
 ...INDUSTRIAL_NEEDS,
};
const threatened=(c:Look)=>c.g.state.tribes.some(t=>t.id!==c.team&&t.id!==3&&t.alive&&c.g.isFoe(c.team,t.id));
const shops=(c:Look)=>c.g.state.buildings.filter(b=>b.team===c.team&&b.hp>0&&['workshop','forge','kiln','potter','tailor','tanner','smithy','weavingHall','dyeHouse','fullingMill','bloomery'].includes(b.type)).length;
const swords=(c:Look)=>(c.it.ironBlade??0)+(c.it.steelBlade??0);
/** A sword for one grown person in five, whoever is called up. */
const soldiersWanted=(c:Look)=>Math.ceil(c.pop/5);
/** A people with baths or fountains to feed needs a source of its own. */
const watered=(c:Look)=>['well','cistern','greatCistern','aqueduct'].some(t=>c.done(t))||freshWaterNearby(c.g,c.g.campOf(c.team),c.team);
const ailing=(c:Look)=>c.g.state.units.filter(u=>u.team===c.team&&u.hp>0&&((u.sickUntil??0)>c.g.state.time||u.hp<u.maxHp*.6)).length;
/** One of each, and another for every eighty people more. */
const allowed=(pop:number,type?:string)=>1+Math.floor(pop/(type==='plantation'||type==='prison'||type==='exchange'?200:80));
export const AGE_PLAN=Object.freeze({buildEvery:20,workEvery:8,reserve:600,workReserve:240,woodLeft:60,adultsPerHand:8,minPop:10});
/** Where the hills round the old furnaces are bare, the next one goes to standing trees. */
function woodedPlace(g:Game,team:number,camp:{x:number;z:number}){
 if(barestWoods(g,team)<=IRON.spare)return camp;let best=camp,most=0;
 for(let i=0;i<12;i++){const a=i*Math.PI/6,r=i%2?90:60,p={x:camp.x+Math.cos(a)*r,z:camp.z+Math.sin(a)*r};let n=0;for(const t of g.state.trees)if(t.amount>0&&Math.hypot(t.x-p.x,t.z-p.z)<=IRON.reach)n++;if(n>most&&g.workBoard.connected(g,camp.x,camp.z,p.x,p.z)){most=n;best=p;}}
 return best;
}
const needOf=(t:string):Need|undefined=>(AGE_NEEDS as Record<string,Need>)[t]??MORE_ROWS.needs[t];
const workOf=(t:string):Batch[]|undefined=>(AGE_WORK as Record<string,Batch[]>)[t]??MORE_ROWS.work[t];
/** Food put by before anybody builds for the long run. Families grow whenever there is more than birthLarder, so a bar above that would never be reached by a people that thrives. */
export const buildLarder=(pop:number)=>Math.min(AGE_PLAN.reserve,birthLarder(pop)*.75);
/** Sites open at once besides walls and fields: a village sees to one, a town of hundreds to several. */
export const sitesAtOnce=(pop:number)=>1+Math.floor(pop/60);
/** A people of engines builds what its own age brought before it thinks of moot halls and salt pans; earlier peoples go by the old order. */
const orders=new Map<number,readonly AgeBldType[]>();
function newestFirst(age:number):readonly AgeBldType[]{
 if(age<6)return AGE_TYPES;let o=orders.get(age);if(!o){const of=(x:AgeBldType)=>AGE_BUILDINGS[x].age??0;orders.set(age,o=AGE_TYPES.map((x,i)=>[x,i] as const).sort((a,b)=>of(b[0])-of(a[0])||a[1]-b[1]).map(e=>e[0]));}return o;
}
/** What everything else of the late ages hangs on: iron, bricks, current, engines. A people that was taught them on the way has them; one that lost them, or began late, builds them like any other house. */
const BACKBONE:readonly {type:'steelworks'|'ironworks'|'powerStation'|'machineShop'|'brickworks'|'telegraphOffice';age:number;need:Need}[]=[
 {type:'powerStation',age:7,need:c=>c.pop>=20&&(c.it.dynamo??0)>=1},
 {type:'machineShop',age:7,need:c=>c.pop>=22&&(c.it.copperWire??0)>=3&&gridOf(c.g,c.team).supply>0},
 {type:'ironworks',age:6,need:c=>c.pop>=20&&((c.it.coke??0)>=4||(c.it.coal??0)>=16)},
 {type:'steelworks',age:6,need:c=>c.pop>=30&&(c.it.steamEngine??0)>c.has('cottonMill')+c.has('steelworks')&&(c.it.coke??0)>=4&&((c.it.pigIron??0)>=16||c.iron>=100)},
 {type:'brickworks',age:6,need:c=>c.pop>=36&&(c.it.brick??0)<40&&(c.it.clay??0)>=8},
 {type:'telegraphOffice',age:7,need:c=>c.pop>=45&&(c.it.telegraphSet??0)>=1&&c.done('machineShop')},
];
function planBackbone(g:Game,team:number,c:Look):AgeBldType|null{
 const t=g.tribe(team);if(t.age<6)return null;const camp=g.campOf(team);
 for(const {type,age,need} of BACKBONE){
  if(t.age<age||c.has(type)>=(type==='machineShop'||type==='steelworks'?1+Math.floor(c.pop/ENGINES.peoplePerShop):1)||buildingEraIssue(g,type,team)||!need(c))continue;const cost=buildingCost(type,g,team);
  if(!g.canAfford(team,cost)||(t.wood||0)-(cost.wood||0)<AGE_PLAN.woodLeft)continue;
  // whatever runs on current stands where the wires reach
  const home=type==='machineShop'||type==='telegraphOffice'?g.state.buildings.find(b=>b.team===team&&b.hp>0&&g.finished(b)&&(b.type==='powerStation'||b.type==='reactor'||b.type==='substation'))??camp:camp;
  const p=g.findOpenSpot(home.x,home.z,type,team);if(!p||!g.placeBuilding(type,p.x,p.z,team))continue;
  if(team===0)g.banner(`Auto work laid out ${/^[aeiou]/i.test(BUILDINGS[type].name)?'an':'a'} ${BUILDINGS[type].name.toLowerCase()}`,4);
  return type as unknown as AgeBldType;
 }
 return null;
}
/** With engines a people builds on more places at once, and sooner after a lean season. */
const ENGINES={larder:.6,peoplePerSite:32,/** a city keeps more than one shop that builds engines, and one hand in so many at the works */peoplePerShop:80,perHand:6} as const;
/** Somebody they are at peace with has an airport and nobody to fly to. */
const awaited=(g:Game,team:number)=>g.tribe(team).age>=7&&g.state.buildings.some(b=>b.type==='airport'&&b.team!==team&&b.team!==3&&b.hp>0&&g.finished(b)&&!g.isFoe(team,b.team))&&!g.state.buildings.some(b=>b.type==='airport'&&b.team===team&&b.hp>0);
/** Lay out the next building of the later ages that this people needs and can pay for. */
export function planAgeBuilding(g:Game,team:number):AgeBldType|null{
 const t=g.tribe(team);if(!t?.alive||t.age<1||g.state.ended||!g.state.away&&storedSeconds(g,team)<buildLarder(g.popNow(team))*(t.age>=6?ENGINES.larder:1))return null; // without air the works ARE the larder: hunger is a reason to build and work, not to wait
 const own=g.state.buildings.filter(b=>b.team===team&&b.hp>0);if(!own.some(b=>b.type==='townhall'&&g.finished(b)))return null;
 if(sitesInHand(g,own.filter(b=>!g.finished(b)&&!wallSite(b)&&b.type!=='farm'&&!b.planPaused&&(t.age<6||isAgeBuilding(b.type)||BACKBONE.some(k=>k.type===b.type)))/* huts, pens and kitchens have their own reckoning */)>=(t.age>=6?1+Math.floor(g.popNow(team)/ENGINES.peoplePerSite):sitesAtOnce(g.popNow(team))))return null;
 if(team===0&&!autoMayStartBuilding(g,0))return null;
 const c=look(g,team);if(c.pop<AGE_PLAN.minPop)return null;
 const first=g.state.away?null:planBackbone(g,team,c);if(first)return first;
 const next=team===0?undefined:ageCostFor(g,t.age+1),camp=g.campOf(team);let wish:Wish|undefined,least=Infinity;
 for(const type of g.state.away?[...AGE_TYPES].sort((a,b)=>Number(b==='dome')-Number(a==='dome')):awaited(g,team)?['airport' as AgeBldType,...newestFirst(t.age)]:newestFirst(t.age)){ // without air a bed comes before anything else
  const home=type==='lighthouse'?own.find(b=>b.type==='dock')??camp:type==='bloomery'?woodedPlace(g,team,camp):type==='pumpHouse'?wetPits(g,team)[0]??camp:isFutureBuilding(type)?MORE_ROWS.home?.(g,team,type,camp):camp;
  if(c.has(type)>=(g.state.away?type==='dome'?99:1+Math.floor(c.pop/16):allowed(c.pop,type))||buildingEraIssue(g,type,team)||!needOf(type)?.(c))continue;
  const place=erasHome(g,team,type);if(place===null||!home)continue;const cost=buildingCost(type,g,team);
  if(!g.canAfford(team,cost)){const lack=(['wood','stone','copper','iron'] as const).reduce((n,k)=>n+Math.max(0,(cost[k]||0)-(t[k]||0))*(k==='copper'||k==='iron'?3:1),0);if(lack<least){least=lack;wish={type,wood:(cost.wood||0)+AGE_PLAN.woodLeft,stone:cost.stone||0,copper:cost.copper||0,iron:cost.iron||0,until:g.state.time+AGE_PLAN.buildEvery*3};}continue;}
  if(!g.state.away&&(t.wood||0)-(cost.wood||0)<AGE_PLAN.woodLeft||!societyMaySpend(g,team,type))continue;
  // a rival saving for its next age spends no more than half of what it has put by
  if(type!=='plantation'&&next&&(['wood','stone'] as const).some(k=>(t[k]||0)-(cost[k]||0)<(next[k]||0)*.5))continue;
  const seat=place??home,p=type==='airport'&&g.placementValid(type,seat.x,seat.z,team)?{x:seat.x,z:seat.z}:g.findOpenSpot(seat.x,seat.z,type,team);if(!p||!g.placeBuilding(type,p.x,p.z,team))continue;
  if(team===0)g.banner(`Auto work laid out ${/^[AEIOU]/.test(AGE_BUILDINGS[type].name)?'an':'a'} ${AGE_BUILDINGS[type].name.toLowerCase()}`,4);
  return type;
 }
 setWish(g,team,wish);return null;
}

/* ---------------- work ---------------- */
/** The recipes of older shops may be named too (eras/work.ts). */
export type Batch={recipe:AgeRecipe|LadderWork;want:Need};
type LadderWork='drawCopperWire'|'castDynamo'|'makeArcLamp'|'smeltCopper'|'cokeCoal'|'consolidateIron'|'smeltIron'|'puddleIron'|'castSteamEngine'|'smeltPigIron'|'fireBricks'|'windDeepCoal'|'recastIron';
const bare=(c:Look,...tools:string[])=>tools.reduce((n,k)=>n+(c.it[k]??0),0);
/** Nails and tools leave the last charcoal to an armoury that still has swords to forge. */
const coalFree=(c:Look)=>!(c.has('armoury')&&swords(c)<soldiersWanted(c))||(c.it.charcoal??0)>=5;
/** Per building, the batches it may start, the most useful first. */
export const AGE_WORK:Record<Exclude<AgeBldType,FutureBld>,Batch[]>={
 plantation:CROP_ITEMS.map(k=>({recipe:GROW_OF[k],want:(c:Look)=>nativeCrop(c.g,c.team)===k&&(c.it[k]??0)<8+Math.ceil(c.pop*.15)&&(c.g.tribe(c.team).survival?.waterLiters??0)>=40+c.pop})),
 prison:[],exchange:[],
 fishpond:[],
 tabletHouse:[{recipe:'keepAccounts',want:c=>termLeft(c.g.state,'accounts:'+c.team)<20&&memoryLoad(c.g,c.team)>WRITING.seals},{recipe:'writeLetters',want:c=>termLeft(c.g.state,'letters:'+c.team)<20&&c.has('townhall')>1},{recipe:'copyTablet',want:c=>(c.it.tablet??0)<1&&(c.it.book??0)<1}],
 pumpHouse:[{recipe:'pumpMine',want:c=>c.g.state.buildings.some(b=>b.team===c.team&&b.type==='pumpHouse'&&termLeft(c.g.state,'pump:'+b.id)<20)}],
 bloomery:[{recipe:'forgeBlooms',want:c=>c.iron<60+c.pop*2},{recipe:'smeltBlooms',want:c=>!(c.has('blastForge')>0&&(c.it.ironOre??0)>=40)&&(c.it.ironBloom??0)<24&&c.iron<60+c.pop*2}],
 smithy:[{recipe:'forgeSpearheads',want:c=>c.iron>=12&&swords(c)+(c.g.tribe(c.team).spears||0)<Math.ceil(c.pop/(threatened(c)?2:4))},{recipe:'forgeNails',want:c=>(c.it.nails??0)<R.nailsPerBuilding*2&&coalFree(c)},{recipe:'forgeAxes',want:c=>bare(c,'ironAxe')<2&&c.iron>=8&&coalFree(c)},{recipe:'forgePicks',want:c=>bare(c,'ironPick')<2&&c.iron>=8&&coalFree(c)}],
 saltworks:[{recipe:'saltFish',want:()=>true},{recipe:'saltMeat',want:()=>true},{recipe:'boilBrinePans',want:c=>(c.it.saltLoaf??0)<16},{recipe:'boilSaltPans',want:c=>(c.it.saltLoaf??0)<6&&(c.g.tribe(c.team).wood||0)>=AGE_PLAN.woodLeft}],
 wheelwright:[{recipe:'shoeCarts',want:c=>haulers(c)>0},{recipe:'buildPlough',want:c=>c.iron>=8&&ploughsWanted(c.g,c.team)>0}],
 raisedGranary:[{recipe:'turnGrain',want:c=>c.lots.grain+c.lots.pulses>=40}],
 mootHall:[{recipe:'hireFighters',want:c=>threatened(c)&&!hiredBands(c.g,c.team).length},{recipe:'holdMoot',want:()=>true}],
 weavingHall:[{recipe:'loomWool',want:c=>(c.it.woolCloth??0)<12+c.pop/4},{recipe:'loomCloth',want:c=>(c.it.cloth??0)<12+c.pop/4}],
 dyeHouse:[{recipe:'dyeWoadCloth',want:c=>(c.it.blueCloth??0)<12},{recipe:'dyeBerryCloth',want:c=>(c.it.blueCloth??0)<12&&c.lots.berries>=20}],
 bathhouse:[{recipe:'fillBaths',want:c=>(c.g.tribe(c.team).survival?.waterLiters??0)>=60+c.pop*4}],
 theatre:[{recipe:'stagePlays',want:()=>true}],
 fountainHouse:[{recipe:'mendPipes',want:()=>true}],
 mint:[{recipe:'strikeThin',want:c=>wantsThin(c.g,c.team)&&(c.it.coins??0)<purse(c)},{recipe:'mendCoin',want:c=>wantsMending(c.g,c.team)&&(c.it.coins??0)>=purse(c)/2},{recipe:'strikeSilver',want:c=>(c.it.coins??0)<purse(c)&&!wantsThin(c.g,c.team)},{recipe:'strikeCopper',want:c=>(c.it.coins??0)<purse(c)&&(c.g.tribe(c.team).copper||0)>=12}],
 schoolhouse:[{recipe:'holdLessons',want:()=>true}],
 hospital:[{recipe:'nurseSick',want:c=>ailing(c)>0}],
 lighthouse:[{recipe:'burnLight',want:()=>true}],
 masonYard:[{recipe:'sawMarble',want:c=>(c.it.marbleSlab??0)<12},{recipe:'dressStoneYard',want:c=>!!wantsFacing(c.g,c.team)&&(c.it.dressedStone??0)<12},{recipe:'burnLimeYard',want:c=>!!wantsFacing(c.g,c.team)&&(c.it.lime??0)<4}],
 guildHall:[{recipe:'holdGuild',want:()=>true}],
 fullingMill:[{recipe:'fullBroadcloth',want:c=>(c.it.broadcloth??0)<16},{recipe:'fullFelt',want:c=>(c.it.felt??0)<12}],
 monastery:[{recipe:'feedPoor',want:c=>c.lots.bread>=20},{recipe:'copyBook',want:c=>(c.it.book??0)<8}],
 inn:[{recipe:'hostTraders',want:c=>c.lots.bread>=12}],
 bellTower:[{recipe:'keepWatch',want:()=>true}],
 titheBarn:[{recipe:'stackBarn',want:()=>true}],
 blastForge:[{recipe:'blastIron',want:c=>c.iron<80+c.pop*2},{recipe:'makeSteelBar',want:c=>c.iron>=24&&(c.it.steel??0)<16}],
 armoury:[{recipe:'forgeSteelSet',want:c=>swords(c)<soldiersWanted(c)},{recipe:'forgeSwordSet',want:c=>swords(c)<soldiersWanted(c)&&c.iron>=20}],
 ...RENAISSANCE_WORK,
 ...INDUSTRIAL_WORK,
};
/** Enough to trade with, and half a year's wages where soldiers serve for pay. */
const purse=(c:Look)=>R.mintCoins*2+c.pop+(waysOf(c.g,c.team)?.coin?.pay?c.g.state.units.reduce((n,u)=>n+(u.team===c.team&&u.hp>0&&!u.reserve&&(u.militia||u.type!=='worker'&&u.type!=='leader')?6:0),0):0);
const live=(g:Game,team:number)=>(g.state.production?.projects??[]).filter(p=>p.team===team&&p.phase!=='complete'&&p.phase!=='lost');
const spare=(g:Game,u:Unit,team:number)=>u.team===team&&u.hp>u.maxHp*.5&&u.type==='worker'&&!u.militia&&!u.prisoner&&!u.jobLock&&!u.carry&&(u.order==='idle'||u.order==='gather')&&!isDependent(g,u)&&!hasTaskCommitment(u);
/** Whoever stands ready at the stores, else the nearest free hands by name. */
function start(g:Game,recipe:ProductionRecipe,b:Building):boolean{
 const issue=productionIssue(g,recipe,b.id);if(!issue)return beginProduction(g,recipe,b.id);
 if(!/adult/.test(issue))return false; // goods, fuel or room are missing: no use asking around
 const hands=g.state.units.filter(u=>spare(g,u,b.team)),camp=g.campOf(b.team),byStore=hands.length>6?[...hands].sort((a,c)=>Math.hypot(a.x-camp.x,a.z-camp.z)-Math.hypot(c.x-camp.x,c.z-camp.z)).slice(0,4):[];
 for(const u of [...hands.sort((a,c)=>Number(a.order==='gather')-Number(c.order==='gather')||Math.hypot(a.x-b.x,a.z-b.z)-Math.hypot(c.x-b.x,c.z-b.z)).slice(0,6),...byStore])
  if(!productionIssue(g,recipe,b.id,u.id)&&beginProduction(g,recipe,b.id,u.id))return true;
 return false;
}
/** Begin one batch, if any is wanted, its goods are in store and a hand can be spared. */
export function workAgeBuildings(g:Game,team:number):ProductionRecipe|null{
 const t=g.tribe(team);if(!t?.alive||t.age<1||g.state.ended||!g.state.away&&reserveSeconds(g,team)<AGE_PLAN.workReserve)return null;
 const older=t.age>=7&&g.state.ladderG===1,plan=(b:Building):Batch[]=>workOf(b.type)??[...(older?MORE_ROWS.older[b.type]??[]:[]),...(METAL_WORK[b.type]??[])],sites=g.state.buildings.filter(b=>b.team===team&&(isAgeBuilding(b.type)||!!METAL_WORK[b.type]||older&&!!MORE_ROWS.older[b.type])&&b.hp>0&&g.finished(b));if(!sites.length)return null;
 const c=look(g,team),jobs=live(g,team),short=(b:Building)=>plan(b).some(w=>isAgeService(w.recipe))?0:1;
 const last=new Map<number,number>();for(const p of g.state.production?.projects??[])if(p.team===team)last.set(p.workplace,Math.max(last.get(p.workplace)??0,p.id));
 sites.sort((a,b)=>short(a)-short(b)||(last.get(a.id)??0)-(last.get(b.id)??0)); // a half-minute's service for the whole town comes before a long batch; then whoever waited longest, so one busy shop never starves another of hands and iron
 if(jobs.filter(p=>sites.some(b=>b.id===p.workplace)).length>=Math.max(1,Math.floor(c.pop/(g.state.away?2:t.age>=7?ENGINES.perHand:AGE_PLAN.adultsPerHand))))return null;
 // paid work somebody was called away from is taken up again before anything new (the player's goes through batchOrders.ts)
 if(team!==0)for(const p of jobs){
  if(p.phase!=='paused'&&p.phase!=='stored'||p.pauseCause==='manual')continue;const b=sites.find(b=>b.id===p.workplace);if(!b)continue;
  const hands=p.actorId!==null?[p.actorId]:g.state.units.filter(u=>spare(g,u,team)).sort((a,c)=>Math.hypot(a.x-b.x,a.z-b.z)-Math.hypot(c.x-b.x,c.z-b.z)).slice(0,4).map(u=>u.id);
  if(hands.some(id=>resumeProduction(g,p.id,id)))return p.recipe;
 }
 // a furnace with ore and no fuel: burn charcoal first, in as many clamps as a town of this size has need of
 if((sites.some(b=>b.type==='bloomery'||b.type==='blastForge'||b.type==='forge')&&(c.it.ironOre??0)+(c.it.ironBloom??0)>=12&&c.iron<60+c.pop*.4+(wishOf(g,team)?.iron??0)||sites.some(b=>b.type==='kiln')&&(c.it.copperOre??0)>=8&&(t.copper||0)<16+(wishOf(g,team)?.copper??0))&&(c.it.charcoal??0)<14&&(t.wood||0)>=CHARCOAL_RULES.woodLogs+AGE_PLAN.woodLeft&&jobs.filter(p=>p.recipe==='makeCharcoal').length<1+Math.floor(c.pop/80))
  for(const h of g.state.buildings)if(h.team===team&&h.type==='hearth'&&h.hp>0&&g.finished(h)&&start(g,'makeCharcoal',h))return 'makeCharcoal';
 for(const b of sites)for(const {recipe,want} of plan(b)){
  if(isAgeService(recipe)&&((b.service?.until??0)>g.state.time+20||jobs.some(p=>p.workplace===b.id)))continue;
  if(jobs.some(p=>p.workplace===b.id&&p.recipe===recipe)||!want(c))continue;
  if(start(g,recipe,b))return recipe;
 }
 // scribes with nothing to write on: somebody fetches clay
 if(sites.some(b=>b.type==='tabletHouse')&&(c.it.clay??0)<3)fetchRaw(g,team,'clay');
 return null;
}
/** People to one more batch begun at each look: a city's shops do not wait in one line. */
const STARTS=120;
/** The ages of steel live on iron: when the store runs low a few hands go to the nearest seam they know, one in twenty-five. */
export const IRON_CREW={keep:120,each:.6,peoplePerHand:25,most:8,reach:380} as const;
export function sendForIron(g:Game,team:number):number{
 const t=g.tribe(team),pop=g.popNow(team);if(t.age<6||g.state.away||(t.iron||0)+((t.items??{}).ironOre??0)>=IRON_CREW.keep+pop*IRON_CREW.each||reserveSeconds(g,team)<AGE_PLAN.workReserve)return 0;
 const want=Math.min(IRON_CREW.most,Math.ceil(pop/IRON_CREW.peoplePerHand)),out=g.state.units.filter(u=>u.team===team&&u.hp>0&&u.job==='iron').length;if(out>=want)return 0;
 const c=g.campOf(team),seams=knownIronSources(g,team).filter(n=>Math.hypot(n.x-c.x,n.z-c.z)<=IRON_CREW.reach&&g.workBoard.connected(g,c.x,c.z,n.x,n.z)).sort((a,b)=>Math.hypot(a.x-c.x,a.z-c.z)-Math.hypot(b.x-c.x,b.z-c.z));if(!seams.length)return 0;
 const n=seams[0],hands=g.state.units.filter(u=>spare(g,u,team)&&u.job!=='food').sort((a,b)=>Math.hypot(a.x-n.x,a.z-n.z)-Math.hypot(b.x-n.x,b.z-n.z)).slice(0,want-out);
 for(const u of hands){g.interruptMission(u);u.node=n;u.job='iron';u.jobLock=false;u.order='gather';u.tx=n.x;u.tz=n.z;u.workReason='Going for iron';g.invalidateRoute(u);}
 if(hands.length)g.workBoard.reset();return hands.length;
}
/** A paid site that nobody has worked on for two minutes is given hands again. People take the site nearest to them, so one that lies farther out was never begun while nearer ones kept coming. */
const FORGOTTEN=120,idleSites=new WeakMap<Building,{build:number;at:number}>();
function rememberSites(g:Game,team:number){
 const now=g.state.time;let worst:Building|undefined,since=now-FORGOTTEN;
 for(const b of g.state.buildings){if(b.team!==team||b.hp<=0||g.finished(b)||b.planPaused||b.plannedCost||!isAgeBuilding(b.type)&&!BACKBONE.some(k=>k.type===b.type)||pendingSitePreparation(b))continue;
  const old=idleSites.get(b);if(!old||old.build!==b.build||old.at>now){idleSites.set(b,{build:b.build,at:now});continue;}if(old.at<since){since=old.at;worst=b;}}
 if(worst&&!g.state.units.some(u=>u.team===team&&u.hp>0&&u.node===worst)){g.assignBuilders(worst);idleSites.set(worst,{build:worst.build,at:now-FORGOTTEN*.5});}
}
const clocks=new WeakMap<GameState,{build:number;work:number}>();
registerTickHook('ages:buildings',g=>{
 const s=g.state;let c=clocks.get(s);if(!c)clocks.set(s,c={build:0,work:0});if(s.time<c.work)return;
 const build=s.time>=c.build;c.work=s.time+AGE_PLAN.workEvery;if(build)c.build=s.time+AGE_PLAN.buildEvery;
 for(const t of s.tribes){if(!t.alive||t.id===3||t.age<1||t.id===0&&s.autoWorkEnabled!==true)continue;
  g.quietly(()=>{for(let n=1+Math.floor(g.popNow(t.id)/STARTS);n>0&&workAgeBuildings(g,t.id);n--);if(build){rememberSites(g,t.id);sendForIron(g,t.id);planAgeBuilding(g,t.id);}});}
});
