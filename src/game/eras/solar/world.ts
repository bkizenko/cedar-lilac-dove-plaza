/** The town on another world as a place to stand in: its own map, made by the ordinary generator and then left without sea, river or anything alive. A few people come out of the ship with
 *  what they carried, and it is the first day again: make air, dig ice, grow food under lamps, raise a dome. The same loops as in colony.ts, now closed by the work people really do.
 *  The old world stands still while the player is away and is kept whole beside this one (engine.ts goToWorld and returnHome). */
import type {Game} from '../../sim';
import type {BldType,GameState} from '../../types';
import {registerProductionPracticeHook,registerRecipeIssue,registerStateSanitizer,registerTickHook} from '../../extensions';
import type {WorldRequest} from '../../worldOptions';
import {FULL_HEARTHWILD_FLAGS} from '../../startOptions';
import {markFatal} from '../../losses';
import {foodDemand} from '../../settlement';
import {receiveFood} from '../../pantry';
import {lifeEvent} from '../../communities';
import {registerCardNote,registerPeace} from '../hooks';
import {registerChoices} from '../choices';
import {itemsOf,standing,stock,type Colony} from '../future';
import {isWorldId,KINDS,solarSystem,worldOf,type GroundMarks,type WorldKind} from './system';
import {trialsLook,type Hard} from './trials';
import {afloatKind,layOres,stormNow,STORMS} from './ground';
import {LOOK,placesOf,type Finds} from './finds';
import {homeStock,sendFor,settleShips,type Ship} from './ships';
import {COLONY as R,closed,type World} from './colony';

export type Away={v:1;/** nobody is left alive here since */lost?:number;/** which kind of world, and where the ship came down */kind?:WorldKind;at?:{x:number;z:number};/** what hangs in its sky */sky?:{/** how far the Sun, home = 1 */a:number;/** the world it circles */over?:WorldKind|'home'};/** the colours of this ground and sky *//** what this world does to them (trials.ts) */hard?:Hard;look?:{low:string;high:string;sky:string}&GroundMarks;/** degrees by day */warm?:number;/** this town as the old world last knew it, kept true by what happens here */town:Colony;/** what has been seen here (finds.ts) */finds?:Finds;/** on its way from the old world (ships.ts) */ship?:Ship;home:{/** where the old world is kept */id:string;name:string;time:number;/** what it had to spare, and what has been sent for */stock?:Record<string,number>;spent?:Record<string,number>;/** every town of ours out there, for the way from one to another */towns?:{id:number;name:string}[]}};
/** Our towns on other worlds that can be stood in, by the name of the world. */
export const townsOf=(s:Pick<GameState,'future'>&{seed?:number}):{id:number;name:string}[]=>(s.future?.colonies??[]).filter(c=>c.team===0&&c.people>=1&&!worldOf(s.seed??0,c.world).afloat).map(c=>({id:c.id,name:worldOf(s.seed??0,c.world).name}));
export const AWAY={/** metres about the landing place that were seen on the way down */sight:115,/** what one batch of plates out of the air is worth in stone, and a third of it in iron */plates:12,/** what one batch gives */air:12,water:60,/** what a batch teaches about keeping a thing going round */batch:.004,nitrogen:1.5,litres:.16,choke:.16,parts:3,/** a colony kept by numbers eats less often than people who are played: meals here for one of its loads */meals:6} as const;
/** The ground of a world. The seed comes from the old world, so the same place is found again. */
export const worldRequest=(home:Pick<GameState,'difficulty'|'yearLength'>&{seed?:number},world?:string):WorldRequest=>({...FULL_HEARTHWILD_FLAGS,stoneCampVersion:undefined,languagesVersion:0,civsVersion:0,questsVersion:1,neighboursVersion:undefined,megafaunaVersion:0,populationVersion:undefined,siegeVersion:0,shipsVersion:undefined,tideVersion:undefined,mindVersion:undefined,rulersVersion:0,victoryVersion:undefined,
 airless:world!==undefined&&afloatKind(worldOf(home.seed??0,world).kind)?2:1,...(p=>p?{pits:p}:{})(world===undefined?0:KINDS[worldOf(home.seed??0,world).kind].look.craters),preset:world===undefined?'desert':landOf(home.seed??0,world),size:1040,geologyVersion:1,mountainVersion:1,difficulty:home.difficulty,...(home.yearLength?{yearLength:home.yearLength}:{})} as WorldRequest);
const landOf=(seed:number,id:string)=>{const l=KINDS[worldOf(seed,id).kind].look.land;return l[(seed>>>0)%l.length];};
export const worldSeed=(seed:number,world:World,id:number)=>(Math.imul(seed^(world==='moon'?0x1d0c9:0x3a7b1+(world==='mars'?0:[...world].reduce((n,x)=>n*31+x.charCodeAt(0),7)%99991*3)),0x9e3779b1)+id*7919)|0;
/** Laid out by the ship's own plan, where nobody has looked round yet: the nearest free place in rings about the hall. */
function besideHall(g:Game,at:{x:number;z:number},type:BldType){
 const d=g.makeBld(type,at.x,at.z,0);for(let r=16;r<=70;r+=4)for(let i=0;i<16;i++){const a=i*Math.PI/8+r*.13,x=at.x+Math.cos(a)*r,z=at.z+Math.sin(a)*r;if(g.withinWorld(x,z,8)&&Math.abs(g.height(x,z)-g.height(at.x,at.z))<5&&g.state.buildings.every(b=>Math.abs(b.x-x)>(b.w+d.w)/2+2.5||Math.abs(b.z-z)>(b.d+d.d)/2+2.5))return{x,z};}
 return null;
}
/** Ships come down where it is flat and open: the most level ground within reach of the middle, away from cliffs. */
function landingPlace(g:Game):{x:number;z:number}{
 const from={x:0,z:0},old=g.campOf(0);let best={x:old.x,z:old.z},least=Infinity; // near the middle, so there is something to see and to walk to on every side
 const reach=Math.floor(g.world.size*.36/24)*24;for(let x=-reach;x<=reach;x+=24)for(let z=-reach;z<=reach;z+=24){const r=Math.hypot(x,z);if(!g.withinWorld(x,z,70))continue;
  const y=g.height(x,z);let rough=0;for(const[d,k]of[[12,3],[26,2],[46,1],[70,.5]]as const)for(let j=0;j<8;j++){const b=j*Math.PI/4,h=g.height(x+Math.cos(b)*d,z+Math.sin(b)*d)-y;rough+=k*(Math.abs(h)+(h>0?h*.6:0));}
  rough+=r*.03;if(rough<least&&g.walkable(x,z)){least=rough;best={x,z};}}
 return best;
}
/** Empty the made world and set the landed people down in it with what they have. */
export function land(g:Game,home:Pick<GameState,'tribes'|'agePicks'|'ageBenefits'|'methods'|'skins'|'time'|'age'>&{seed?:number;future?:GameState['future']},town:Colony,homeId:string){
 const s=g.state,from=home.tribes[0],camp=landingPlace(g);
 delete (s as {ruins?:unknown}).ruins; // nobody was here before
 for(const k of ['units','buildings','trees','forage','fish','wildlife','projectiles'] as const)(s as unknown as Record<string,unknown[]>)[k]=[];s.livestock=[];s.boats=[];
 s.lodes=(s.lodes??[]).filter(n=>['tin','silverLead','sand','alum','uranium','marble'].includes(n.kind));s.campSites=[{team:0,x:camp.x,z:camp.z}];
 for(const t of s.tribes)if(t.id!==0){t.alive=false;t.food=0;t.foodLots={};}
 const t=s.tribes[0];Object.assign(t,{name:from.name,short:from.short,color:from.color,leader:from.leader,age:from.age,alive:true,wood:0,stone:40,copper:20,iron:40,food:0,foodLots:{},items:{}});
 s.age=home.age;s.agePicks=[...home.agePicks];s.ageBenefits=structuredClone(home.ageBenefits);if(home.skins)s.skins=structuredClone(home.skins);
 const w=worldOf(home.seed??0,town.world),over=solarSystem(home.seed??0).find(x=>x.name===w.of);
 s.away={v:1,kind:w.kind,at:{x:camp.x,z:camp.z},sky:{a:w.a,...(w.of==='home'?{over:'home' as const}:over?{over:over.kind}:{})},look:KINDS[w.kind].look,warm:KINDS[w.kind].warm,town:{...structuredClone(town),mail:[]},...(town.beat&&Object.keys(town.beat).length?{hard:{dose:{},dust:0,worn:0,done:{...town.beat}}}:{}),home:{id:homeId,name:from.name,time:home.time,stock:homeStock(home)}};
 layOres(g);if(afloatKind(w.kind))Object.assign(t,{stone:260,iron:160,copper:60}); // nothing to dig there: the ship brings more
 s.walkDirty=true;g.rebuildWalk();
 const spot=(type:BldType)=>{const p=type==='townhall'?{x:camp.x,z:camp.z}:g.findOpenSpot(camp.x,camp.z,type,0)??besideHall(g,camp,type);if(!p)return null;const b=g.makeBld(type,p.x,p.z,0);b.build=1;b.hp=b.maxHp;s.buildings.push(b);s.walkDirty=true;g.rebuildWalk();return b;};
 const hall=spot('townhall');g.updateVision(0);for(let i=0;i<Math.max(1,Math.min(4,Math.ceil(town.people/8)-1));i++)spot('dome');const dark=w.a>2.2,core1=!(w.kind==='greenhouse'||w.kind==='furnace');for(const k of ['airWorks','growHouse','iceWorks',...(dark?[]:['solarField' as const]),...(core1?['reactor' as const]:[])] as const)spot(k); // the ship's own small reactor carries the first town; far out daylight never will
 for(let i=0;i<Math.floor(town.people);i++){const u=g.spawnUnit('worker',camp.x-6+(i%6)*2,camp.z+8+Math.floor(i/6)*2,0);if(hall)u.homeHall=hall.id;}
 t.cultivated=[...(from.cultivated??[])];t.cultivated.push(...(['grain','pulses','tubers'] as const).filter(k=>!t.cultivated!.includes(k)));
 // what they knew at home they still know, in new hands
 if(home.methods&&s.methods){const mine=s.methods.teams['0']??={},hands=s.units.slice(0,6).map(u=>u.id);for(const[id,m]of Object.entries(home.methods.teams['0']??{}))mine[id]={...structuredClone(m),holders:['working','refined'].includes(m.stage)?hands:[],firstAt:0,lastPractisedAt:0,...(m.workingAt!==undefined?{workingAt:0}:{}),pending:undefined,orphanedAt:undefined};}
 stores(g,town);Object.assign(itemsOf(g,0),{copperWire:14,microchip:Math.max(2,stock(g,0,'microchip')),battery:2,ironPick:4});
 if(core1){const it=itemsOf(g,0);it.fuelRod=dark?12:4;const core=s.buildings.find(b=>b.team===0&&b.type==='reactor');if(core)core.service={until:s.time+900};}
 sendFor(g);s.autoWorkEnabled=false;s.conflict='quiet';calm(g);g.enterIsland();g.updateVision(0);seen(g,camp,!!home.future?.mapped?.[town.world]);
 g.banner(`${town.name}. ${worldOf(home.seed??0,town.world).ice.replace(/^./,x=>x.toUpperCase())}, daylight, and nothing to breathe but what we make. ${placesOf(g).length} places are worth a look`,9);
}
/** What is known of a new world: the ground the ship came down on. All of it only when a satellite had gone round it before. */
function seen(g:Game,at:{x:number;z:number},all:boolean){const n=Math.round(Math.sqrt(g.vision.length)),cell=g.world.size/n,half=g.world.size/2;for(let i=0;i<g.vision.length;i++)if(!g.vision[i]&&(all||Math.hypot((i%n+.5)*cell-half-at.x,(Math.floor(i/n)+.5)*cell-half-at.z)<AWAY.sight))g.vision[i]=1;}
/** Bring the stores in line with what the town has. */
function stores(g:Game,c:Colony){const t=g.tribe(0),it=itemsOf(g,0);it.solarPanel=Math.floor(c.panels);it.steel=Math.floor(c.parts);it.airTank=Math.floor(c.nitrogen/4);it.duskglass=Math.floor(c.glass??0);c.glass=0;t.food=0;t.foodLots={};receiveFood(g,0,Math.max(60,c.food*AWAY.meals),'provisions');if(t.survival)t.survival.waterLiters=Math.max(20,c.water);}
/** Nothing comes from outside: no weather, no raiders, no traders, no strangers; and everyone wears a suit. */
function calm(g:Game){const s=g.state;s.weather='clear';s.weatherT=1e5;s.raidT=1e5;(s as unknown as Record<string,number>).visitorTimer=600;for(const u of s.units)if(u.coldSeconds)u.coldSeconds=0;if(s.wildlife.length)s.wildlife=[];}
/** Coming back after a time at home: the town has lived on by its numbers. */
export function resume(g:Game,town:Colony,home?:Pick<GameState,'tribes'>&{future?:GameState['future']}){
 const a=g.state.away;if(!a)return false;if(home){a.home.stock=homeStock(home);delete a.home.spent;}const n=Math.floor(town.people),mine=g.state.units.filter(u=>u.team===0&&u.hp>0),camp=g.campOf(0);
 if(mine.length>n){const gone=new Set(mine.slice(Math.max(1,n)).map(u=>u.id));for(const u of mine)if(gone.has(u.id)){g.interruptMission(u);g.invalidateRoute(u);}g.state.units=g.state.units.filter(u=>!gone.has(u.id));}
 for(let i=mine.length;i<n;i++)g.spawnUnit('worker',camp.x-6+(i%6)*2,camp.z+8,0);a.town={...structuredClone(town),mail:[]};if(town.beat)Object.assign((a.hard??={dose:{},dust:0,worn:0,done:{}}).done,town.beat);stores(g,town);calm(g);delete a.lost;if(home?.future?.mapped?.[town.world])seen(g,camp,true);return true;
}
/** The town as the old world should know it now. */
export function report(g:Game):Colony|null{
 const a=g.state.away;if(!a)return null;const t=g.tribe(0);return{...structuredClone(a.town),...(a.kind?{kind:a.kind,beat:{...a.town.beat,...a.hard?.done}}:{}),people:g.popNow(0),water:t.survival?.waterLiters??0,food:t.food/AWAY.meals,parts:stock(g,0,'steel'),panels:stock(g,0,'solarPanel'),homes:1+standing(g,0,'dome').length,glass:(a.town.glass??0)+stock(g,0,'duskglass'),mail:[]};
}
/** Write what became of the town into the old world. Null when it is not known there. */
export function takeReport(home:Pick<GameState,'future'|'time'|'tribes'>,c:Colony,map:string,spent?:Readonly<Record<string,number>>):boolean{const f=home.future,i=f?.colonies.findIndex(x=>x.id===c.id)??-1;if(!f||i<0)return false;f.colonies[i]={...structuredClone(c),at:home.time,map};settleShips(home,spent);return true;}

/* ---------- living there ---------- */
/** Air that has carbon in it can be made into plates: on worlds of cloud there is nothing else to build with. */
export const CARBON_AIR:ReadonlySet<string>=new Set(['greenhouse','gasGiant','iceGiant','redDesert','hazeMoon']);
registerRecipeIssue('bindCarbon',g=>!g.state.away?'Only on another world':CARBON_AIR.has(g.state.away.kind??'')?null:'The air here has no carbon in it');
for(const k of ['makeAir','meltIce','growGreens'] as const)registerRecipeIssue(k,g=>!g.state.away?'Only on a world without air':k==='growGreens'&&g.state.away.town.nitrogen<1?'No nitrogen left for the plants':null);
registerProductionPracticeHook('away:work',(g,ev)=>{
 const c=g.state.away?.town;if(!c||!ev.success||ev.team!==0)return;const learn=(k:'air'|'water'|'soil')=>{c.loops[k]=Math.min(R.ceiling,c.loops[k]+AWAY.batch*(1.05-c.loops[k])*4);};
 if(ev.recipe==='makeAir'){c.air+=AWAY.air*(c.ways?.air??(c.world==='moon'?.144:.24))/.24;learn('air');}
 if(ev.recipe==='meltIce'){const s=g.tribe(0).survival;const n=AWAY.water*(1+LOOK.iceGain*(g.state.away!.finds?.ice??0));if(s){s.waterLiters+=n;s.waterDeliveredLiters+=n;}learn('water');}
 if(ev.recipe==='bindCarbon'){const t=g.tribe(0);t.stone=(t.stone||0)+AWAY.plates;t.iron=(t.iron||0)+AWAY.plates/3;}
 if(ev.recipe==='growGreens'){c.nitrogen=Math.max(0,c.nitrogen-AWAY.nitrogen*(1-c.loops.soil));learn('soil');}
});
const at=new WeakMap<Game,number>(),blowing=new WeakMap<Game,number>();
registerTickHook('away:look',g=>{
 const a=g.state.away;if(!a)return;const now=g.state.time,last=at.get(g)??now;if(!at.has(g)||now<last){at.set(g,now);return;}if(now-last<R.look)return;at.set(g,now);calm(g);trialsLook(g,now-last);
 const st=stormNow(g.state),was=blowing.get(g)??0,storm=a.kind&&STORMS[a.kind];blowing.set(g,st);if(storm&&st>.25&&was<=.25)g.banner(`${/^[aeiou]/.test(storm.name)?'An':'A'} ${storm.name}. The panels give little until it passes`,7);
 const c=a.town,n=g.popNow(0),it=itemsOf(g,0);c.people=n;c.homes=1+standing(g,0,'dome').length;
 // tanks brought by ship are opened as they are needed
 while(c.nitrogen<4&&(it.airTank??0)>=1){it.airTank--;c.nitrogen+=4;}
 c.air=Math.max(0,c.air-n*R.use*(1-c.loops.air));const s=g.tribe(0).survival;if(s)s.waterLiters+=n*AWAY.litres*c.loops.water;receiveFood(g,0,foodDemand(g,0)*R.look*c.loops.soil*(c.nitrogen>=1?.5:0),'tubers');
 for(const k of ['air','water','soil'] as const)c.loops[k]=Math.min(R.ceiling,c.loops[k]+R.learn*(1.05-c.loops[k])*2);it.steel=Math.max(0,(it.steel??0)-R.wear*(n+4*c.homes));
 if(c.air<=0){for(const u of g.state.units)if(u.team===0&&u.hp>0){u.hp-=u.maxHp*AWAY.choke;if(u.hp<=0){u.hp=0;markFatal(u,'other');}}g.banner('There is no air left. Work the air works',6);}
 else if(c.air<n*R.use*(1-c.loops.air)*8)g.banner('Air is running low',4);
 if(!c.free&&closed(c)&&n>=R.makers){c.free='asked';lifeEvent(g,0,`${c.name} breathes its own air, drinks its own water and eats its own bread. It needs nobody now`);g.banner(`${c.name} needs nobody now`,8);}
});
registerCardNote('away:hall',(g,b)=>{const c=g.state.away?.town;if(!c||b.type!=='townhall'&&b.type!=='airWorks')return null;const p=(n:number)=>Math.round(n*100);return `Air ${Math.floor(c.air)} · nitrogen ${Math.floor(c.nitrogen+4*stock(g,0,'airTank'))} · kept going round: air ${p(c.loops.air)}%, water ${p(c.loops.water)}%, soil ${p(c.loops.soil)}%`;});
registerPeace('away:kin',(g,team)=>g.state.away&&team===0?{calm:4,why:'Everybody here chose to come'}:null);
registerChoices('away',{list:(g,b)=>b.type==='townhall'&&g.state.away?.town.free==='asked'?[{answer:'free',label:'Govern ourselves and stay kin'}]:[],run:g=>{const c=g.state.away?.town;if(!c||c.free!=='asked')return{ok:false,reason:'Not yet'};c.free='kin';return{ok:true,reason:`${c.name} governs itself, and still calls the old world home`};}});
registerStateSanitizer('away:town',s=>{
 const a=(s as {away?:unknown}).away as Away|undefined;if(a===undefined)return;const c=a?.town as Colony|undefined,ok=(v:unknown)=>typeof v==='number'&&Number.isFinite(v)&&v>=0;
 if(!a||a.v!==1||!c||!isWorldId(c.world)||typeof c.name!=='string'||![c.id,c.air,c.nitrogen,c.homes,c.people,c.loops?.air,c.loops?.water,c.loops?.soil].every(ok)||!a.home||typeof a.home.id!=='string'||typeof a.home.name!=='string'){delete s.away;return;}
 if(a.home.towns!==undefined)a.home.towns=Array.isArray(a.home.towns)?a.home.towns.filter(t=>!!t&&Number.isSafeInteger(t.id)&&typeof t.name==='string'&&t.name.length<60).slice(0,24):[];if(a.lost!==undefined&&!ok(a.lost))delete a.lost;
 c.mail=[];if(a.kind!==undefined&&!KINDS[a.kind]||a.at&&!(Number.isFinite(a.at.x)&&Number.isFinite(a.at.z))){delete a.kind;delete a.at;}if(a.sky&&!(a.sky.a>0))delete a.sky;
});
