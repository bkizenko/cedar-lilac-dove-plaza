/** How a people finds out that plants can be grown (docs/DISCOVERY.md). One rule for every people, nothing rolled:
 *  seed is spilled where it is carried home and cleaned; next warm weeks it comes up there; somebody walks past and sees it; somebody puts seed in the ground on purpose,
 *  comes back to weed and to keep the animals off, and reaps it or finds out what went wrong. Whoever has seen it grow at a neighbour's, or marries in from there, starts with that.
 *  Seed kept from sown ground is a little better every year. */
import type {Game} from '../sim';
import type {CropKind,Unit} from '../types';
import {foragersOn,yearOf} from './state';
import {ecologicalConditionsAt,provinceAt} from '../ecologicalProvinces';
import {riverDistance,soilQuality} from '../ecology';
import {yearScaleOf,yearSecondsOf} from '../calendarPacing';
import {isDependent,reserveSeconds} from '../settlement';
import {canLend,giveBack,lend,selfRun} from '../lend';
import {lifeEvent} from '../communities';
import {personName} from '../people';
import {buildingCost} from '../construction';
import {setCarriedFood} from '../tradeFood';
import {carryingCapacity} from '../haulage';
import {faunaSpec} from '../fauna';
import {societiesAreFoes} from '../societyRelations';
import {reasonToSow,trialReserve} from './tending';
import type {SocietyEvent} from '../extensions';

/** What can go wrong, and so what there is to learn. */
export const LESSONS=['dry','soil','eaten','cold','weeds'] as const;
export type Lesson=typeof LESSONS[number];
export type IdeaHow='midden'|'saw'|'came'|'told';
export type Plot={id:number;team:number;kind:CropKind;x:number;z:number;/** came up by itself where seed was dropped */spill?:1;/** seed that went in */seed:number;/** 0..1 of the digging */dug:number;at:number;grow:number;health:number;care:number;loss:Partial<Record<Lesson,number>>;/** brushwood round it */fence?:1;who?:number;/** who last worked it */by?:string;ripeAt?:number;/** nothing left: why */dead?:Lesson;/** ripe food still standing, while it is carried home load by load */left?:number};
export type Told={at:number;x:number;z:number;who?:string};
/** What one people knows of one plant. */
export type CropLine={idea?:Told&{how:IdeaHow;from?:number};works?:Told;/** the last sowing that failed */fail?:Told&{why:Lesson};tries:number;lessons:Lesson[];/** how far the seed has been bettered, 0..1 */tame:number;/** the wild plant it was */name?:string;saved?:number};

export const PLOT={/** seed for one patch */seed:[2,4],spillSeed:1,/** a patch this wide */radius:1.7,/** share of a year from sowing to ripe on good ground */ripe:.33,/** work-seconds */dig:12,tend:7,reap:7,/** share of a year before weeds need pulling again */weeding:.07,
 /** food for each seed put in, in a year of ordinary length, on good ground with good care: a little over half of what the same seed gives in a field */gives:30,/** part of a good crop that must come up for it to have worked */worked:.42,/** patches of the first plant they sow while they find out: a garden, not a field */garden:3,/** a patch this grown is plain to see */plain:.25,notice:9,watch:16,/** patches one people keeps at a time */most:4,hands:2,/** harvests at home that drop enough for a clump */spillFood:10,
 /** what each trouble takes in a year of it */harm:{dry:2.4,weeds:1.3,eaten:26,birds:2.2},/** brushwood */fenceWood:2,reach:[7,30],/** seed kept each year */better:.08,/** field yield with wild and with bettered seed */field:[1,1.18],review:4} as const;
/** How wet the ground must be. */
export const THIRST:Record<CropKind,number>={grain:.3,pulses:.27,tubers:.48};
type P={x:number;z:number};
const dist=(a:P,b:P)=>Math.hypot(a.x-b.x,a.z-b.z),clamp=(n:number)=>Math.max(0,Math.min(1,n));
const KINDS:readonly CropKind[]=['grain','pulses','tubers'];

/** Wild food plants by the land they stand in. A name, not a rule. */
export function plantName(g:Game,kind:CropKind,x:number,z:number):string{
 const land=g.world.ecology?provinceAt(g.world.ecology,x,z).kind:'meadow';
 if(kind==='grain')return land==='wetland'?'wild rice':land==='warm-coast'?'teosinte':land==='arid'?'wild sorghum':land==='dry-scrub'?'wild wheat':land==='alpine'||land==='conifer-forest'?'wild millet':'wild barley';
 if(kind==='pulses')return land==='warm-coast'||land==='wetland'?'wild squash and beans':land==='meadow'?'wild peas':'wild lentils';
 return land==='wetland'||land==='warm-coast'?'wild taro':land==='arid'||land==='dry-scrub'?'wild yams':'wild roots';
}
/** Water in the ground here, 0..1, with the weather there is now. */
export function wetness(g:Game,x:number,z:number,weather=g.state.weather):number{
 let wet=.55,river=Infinity;if(g.world.ecology){const e=ecologicalConditionsAt(g.world.ecology,x,z);wet=e.moisture;river=e.freshwaterDistanceMeters;}else river=riverDistance(g,x,z);
 wet+=river<24?.25:river<60?.1:0;return clamp(weather==='drought'?wet*.5:weather==='rain'||weather==='storm'||weather==='flood'?wet+.2:wet);
}
/** Kitchen waste and ash make good ground beside an old heap. */
const heapNear=(g:Game,p:P)=>plotsOf(g).some(q=>q.spill&&dist(q,p)<7);
export const groundOf=(g:Game,p:P)=>clamp(soilQuality(g,p.x,p.z)+(heapNear(g,p)?.15:0));

export const plotsOn=(g:Pick<Game,'state'>)=>foragersOn(g as Game);
export const plotsOf=(g:Pick<Game,'state'>,team?:number):Plot[]=>{const a=g.state.foragers?.plots??[];return team===undefined?a:a.filter(p=>p.team===team);};
export function cropLine(g:Pick<Game,'state'>,team:number,kind:CropKind):CropLine|undefined{return g.state.foragers?.crops?.[team]?.[kind];}
export function ensureLine(g:Game,team:number,kind:CropKind):CropLine{
 const c=(g.state.foragers!.crops??={}),t=c[team]??={};const h=g.campOf(team);return t[kind]??={name:plantName(g,kind,h.x,h.z),tries:0,lessons:[],tame:g.tribe(team).cultivated?.includes(kind)?.3:0};
}
/** What this people calls the plant: by the land it lives in, and ever after. */
export const cropName=(g:Game,team:number,kind:CropKind)=>cropLine(g,team,kind)?.name??plantName(g,kind,g.campOf(team).x,g.campOf(team).z);
const lessonsOf=(g:Game,team:number)=>new Set<Lesson>(KINDS.flatMap(k=>cropLine(g,team,k)?.lessons??[]));
const season=(g:Game)=>{const Y=yearSecondsOf(g.state);return (g.state.time%Y)/Y;};
/** Can it still ripen before the cold? */
export const inTime=(g:Game)=>season(g)<.36;

/** What a person standing there can see of the ground, before any seed is spent. */
export function groundReport(g:Game,kind:CropKind,p:P):{wet:number;soil:number;thirst:number;dry:boolean;thin:boolean;late:boolean;issue:string|null}{
 const wet=wetness(g,p.x,p.z),soil=groundOf(g,p),thirst=THIRST[kind];return{wet,soil,thirst,dry:wet<thirst,thin:soil<.4,late:!inTime(g),issue:plotIssue(g,p)};
}
/** Why no patch can be dug here, or null. */
export function plotIssue(g:Game,p:P):string|null{
 if(!Number.isFinite(p.x)||!Number.isFinite(p.z)||!g.walkable(p.x,p.z)||g.height(p.x,p.z)<g.world.waterY+.35)return 'Not open ground';
 if(g.state.buildings.some(b=>b.hp>0&&Math.abs(b.x-p.x)<b.w/2+1.6&&Math.abs(b.z-p.z)<b.d/2+1.6))return 'Too close to a building';
 if(plotsOf(g).some(q=>dist(q,p)<PLOT.radius*2.2))return 'Something grows here already';
 for(const l of [g.state.trees,g.state.stones,g.state.forage])if(l.some(n=>n.amount>0&&Math.abs(n.x-p.x)<2&&Math.abs(n.z-p.z)<2))return 'Not open ground';
 return null;
}
/** Where a people that chooses for itself would try. It weighs only what it has learnt to look for; at first it is simply close to home, by the heap where it came up. */
export function pickGround(g:Game,team:number,kind:CropKind):P|null{
 const home=g.campOf(team),know=lessonsOf(g,team),heap=plotsOf(g,team).find(p=>p.spill&&p.kind===kind&&dist(p,home)<PLOT.reach[1]+10),mid=heap??home;let best:P|null=null,score=-Infinity;
 for(const r of [4.5,8,13,19,26])for(let i=0;i<12;i++){
  if(!heap&&r<PLOT.reach[0])continue;const a=i*Math.PI/6+r,p={x:mid.x+Math.cos(a)*r,z:mid.z+Math.sin(a)*r};if(plotIssue(g,p)||!g.workBoard.connected(g,home.x,home.z,p.x,p.z))continue;
  const s=-dist(p,mid)*.02-dist(p,home)*.01+(know.has('dry')?Math.min(0,wetness(g,p.x,p.z,'clear')-THIRST[kind]-.1)*6:0)+(know.has('soil')?groundOf(g,p)*2:0);if(s>score){score=s;best=p;}
 }
 return best;
}

/* ---------- hands ---------- */
function hand(g:Game,team:number,p:P,picked?:number):Unit|undefined{
 const farmHand=(u:Unit)=>u.order==='gather'&&u.node&&'type'in u.node&&u.node.type==='farm'?1:0;
 return g.state.units.filter(u=>(picked===undefined||u.id===picked)&&canLend(g,u,team,picked!==undefined)&&g.workBoard.connected(g,u.x,u.z,p.x,p.z)).sort((a,b)=>farmHand(a)-farmHand(b)||Number(a.order==='gather')-Number(b.order==='gather')||dist(a,p)-dist(b,p)||a.id-b.id)[0];
}
function send(g:Game,u:Unit,p:Plot,why:string){
 lend(g,u);p.who=u.id;p.by=personName(u);u.studyCrop=p.kind;u.workReason=why;
}
/** Back to what they were doing. */
function release(g:Game,u:Unit,p?:Plot){
 if(p&&p.who===u.id)delete p.who;u.studyCrop=undefined;giveBack(g,u);
}
export const plotOfUnit=(g:Game,u:Unit)=>u.studyCrop?plotsOf(g).find(p=>p.who===u.id&&p.team===u.team):undefined;

export type SowReply={accepted:boolean;reason:string;plot?:Plot};
/** Put seed in the ground: the player's word at a chosen place, or a people's own choice. */
export function sowPlot(g:Game,team:number,kind:CropKind,at?:P,unitId?:number):SowReply{
 const no=(reason:string):SowReply=>({accepted:false,reason}),t=g.tribe(team);if(!plotsOn(g))return no('This older world tests seed at the hearth');
 if(plotsOf(g,team).filter(p=>!p.spill&&!p.dead).length>=PLOT.most)return no('Enough patches for now');
 const have=Math.floor(t.cropSamples?.[kind]||0);if(have<PLOT.seed[0])return no(`Bring home some ${cropName(g,team,kind)} first`);
 if(season(g)>=.72&&kind!=='grain')return no('Too cold to sow now');
 const p=at??pickGround(g,team,kind);if(!p)return no('No open ground near home');const issue=plotIssue(g,p);if(issue)return no(issue);
 if(dist(p,g.campOf(team))>140&&!g.state.buildings.some(b=>b.team===team&&b.type==='townhall'&&b.hp>0&&dist(b,p)<140))return no('Too far from home to look after');
 const u=hand(g,team,p,unitId)??(unitId!==undefined?hand(g,team,p):undefined);if(!u)return no('Nobody is free');
 const seed=Math.min(PLOT.seed[1],have);t.cropSamples![kind]=have-seed+((t.cropSamples![kind]||0)-have);const line=ensureLine(g,team,kind);line.tries++;
 const fence=(cropLine(g,team,kind)?.lessons.includes('eaten')||lessonsOf(g,team).has('eaten'))&&t.wood>=PLOT.fenceWood+4;if(fence)t.wood-=PLOT.fenceWood;
 const plot:Plot={id:g.id(),team,kind,x:p.x,z:p.z,seed,dug:0,at:g.state.time,grow:0,health:1,care:1,loss:{},...(fence?{fence:1 as const}:{})};(g.state.foragers!.plots??=[]).push(plot);
 send(g,u,plot,'Taking seed to try in the ground');return{accepted:true,reason:`${personName(u)} tries ${cropName(g,team,kind)} here`,plot};
}
export function dropPlot(g:Game,id:number,team=0):boolean{
 const f=g.state.foragers,p=f?.plots?.find(p=>p.id===id&&p.team===team);if(!p)return false;const u=g.state.units.find(u=>u.id===p.who&&u.studyCrop);if(u)release(g,u,p);if(p.dug<1&&!p.spill){const t=g.tribe(team);(t.cropSamples??={})[p.kind]=(t.cropSamples[p.kind]||0)+p.seed;}
 f!.plots=f!.plots!.filter(q=>q!==p);return true;
}

/* ---------- the plant ---------- */
/** Growth of the season: warm months carry it, winter stops it. */
const warmth=(s:number)=>s<.05?.5:s<.25?1:s<.5?1.15:s<.7?.7:s<.76?.25:0;
const GRAZER=(species:string)=>{const q=faunaSpec(species as never) as {temper?:string}|undefined;return !['wolf','bear','lion','cat','bird','eagle','fox','hyena'].includes(species)&&q?.temper!=='aggressive';};
const worst=(p:Plot):Lesson=>(Object.entries(p.loss) as [Lesson,number][]).sort((a,b)=>b[1]-a[1])[0]?.[0]??'weeds';
function hurt(p:Plot,why:Lesson,n:number){if(n<=0)return;const real=Math.min(p.health,n);if(p.left!==undefined)p.left*=(p.health-real)/Math.max(1e-6,p.health);p.health-=real;p.loss[why]=(p.loss[why]||0)+real;}
export function growPlot(g:Game,p:Plot,dt:number){
 if(p.dug<1||p.dead)return;const dy=dt/yearSecondsOf(g.state),s=season(g),wet=wetness(g,p.x,p.z),need=THIRST[p.kind],soil=groundOf(g,p),up=p.grow>.06;
 if(p.grow<1){p.grow=Math.min(1,p.grow+dy/PLOT.ripe*warmth(s)*(.6+.4*Math.min(1,wet/need))*(.7+.4*soil));if(p.grow>=1)p.ripeAt=g.state.time;}
 p.care=Math.max(0,p.care-dy/PLOT.weeding*.5);
 if(!up)return;if(wet<need&&p.grow<1)hurt(p,'dry',(1-wet/need)*PLOT.harm.dry*dy);
 // a clump that came up by itself on the heap stands or falls alone
 if(!p.spill){if(p.care<.15&&p.grow<1)hurt(p,'weeds',PLOT.harm.weeds*dy);if(p.grow>=1&&p.care<.3)hurt(p,'eaten',PLOT.harm.birds*dy);}
 if(!p.fence&&p.grow>.1){let n=0;for(const a of g.state.wildlife)if(a.hp>0&&Math.abs(a.x-p.x)<7&&Math.abs(a.z-p.z)<7&&GRAZER(a.species))n++;if(n&&!g.state.units.some(u=>u.hp>0&&u.team===p.team&&dist(u,p)<10))hurt(p,'eaten',Math.min(3,n)*PLOT.harm.eaten*dy);}
 // frost: only grain sleeps through a winter
 if(s>.76&&p.grow<1&&p.kind!=='grain')hurt(p,'cold',9*dy);
 if(p.health<=.04){p.dead=worst(p);p.at=g.state.time;}
}
/** How good a crop it is, 0..1 and a little over. */
export const plotCrop=(g:Game,p:Plot)=>p.dead?0:p.health*(.35+.75*groundOf(g,p));
/** What a patch like this brings when all goes on as it does now: the people reckon with it (mind/ahead.ts). */
export const plotPromise=(g:Game,p:Plot)=>p.spill||p.dead?0:p.left??p.seed*PLOT.gives*yearScaleOf(g.state)*plotCrop(g,p);
/** What reaping it now would bring, in food. */
export const plotFood=(g:Game,p:Plot)=>p.dead||p.grow<1?0:Math.max(0,Math.floor(p.left??p.seed*(p.spill?8:PLOT.gives)*yearScaleOf(g.state)*plotCrop(g,p)*(1+.25*(cropLine(g,p.team,p.kind)?.tame??0))));

function fail(g:Game,p:Plot,why:Lesson){
 const line=ensureLine(g,p.team,p.kind);line.fail={at:g.state.time,x:p.x,z:p.z,why,...(p.by?{who:p.by}:{})};if(!line.lessons.includes(why))line.lessons.push(why);
 lifeEvent(g,p.team,`${p.team===0?'':g.tribe(p.team).name+': '}The ${cropName(g,p.team,p.kind)} ${FAILED[why]}. ${LEARNT[why]}.`,p.x,p.z);
}
export const FAILED:Record<Lesson,string>={dry:'dried up',soil:'stayed thin on poor ground',eaten:'was eaten',cold:'was caught by the cold',weeds:'was choked by weeds'};
export const LEARNT:Record<Lesson,string>={dry:'Next time, nearer water',soil:'Next time, on darker earth',eaten:'Next time, a fence of thorn',cold:'Next time, sow in spring',weeds:'Next time, keep it weeded'};
/** One load is taken. Returns true when nothing is left standing. */
function reaped(g:Game,p:Plot,u:Unit):boolean{
 const total=plotFood(g,p),t=g.tribe(p.team),line=ensureLine(g,p.team,p.kind),load=Math.min(total,Math.max(1,Math.floor(carryingCapacity(u,'food')))),begun=p.left!==undefined;
 if(load>0){setCarriedFood(u,{[p.kind]:load});u.seedSamples={[p.kind]:load*.5};}
 p.left=total-load;const over=p.left<1;if(begun||p.spill)return over;
 // what hurt it is seen even when enough came back
 for(const [k,n] of Object.entries(p.loss) as [Lesson,number][])if(n>.22&&!line.lessons.includes(k))line.lessons.push(k);
 if(plotCrop(g,p)<PLOT.worked||total<1){fail(g,p,total>0&&groundOf(g,p)<.42&&p.health>.6?'soil':worst(p));return over;}
 const first=!t.cultivated?.includes(p.kind);bettered(g,p.team,p.kind);
 if(first){(t.cultivated??=[]).push(p.kind);(t.cultivationEvidence??={})[p.kind]??={demonstratedAt:g.state.time,actorIds:[u.id]};}
 if(!line.works){line.works={at:g.state.time,x:p.x,z:p.z,who:personName(u)};lifeEvent(g,p.team,`${p.team===0?'':g.tribe(p.team).name+': '}${personName(u)} put in ${p.seed} handfuls of ${cropName(g,p.team,p.kind)} and reaped ${Math.round(total/2)}. We can grow it.`,p.x,p.z);}
 return over;
}
/** The fullest ears are kept for seed. Once a year for each plant. */
export function bettered(g:Game,team:number,kind:CropKind){const line=ensureLine(g,team,kind),y=yearOf(g.state);if(line.saved===y)return;line.saved=y;line.tame=clamp(line.tame+PLOT.better*(1-line.tame*.5));}
/** Fields sown with seed kept for years give a little more. */
export function seedYield(g:Game,team:number,kind:string){const l=cropLine(g,team,kind as CropKind);return l?PLOT.field[0]+(PLOT.field[1]-PLOT.field[0])*l.tame:1;}

/** One person at a patch, for one step. Returns true while the patch has them. */
export function plotWorkAI(g:Game,u:Unit,dt:number):boolean{
 const p=plotOfUnit(g,u);if(!p)return false;if(u.order!=='hold'||isDependent(g,u)){release(g,u,p);return false;}
 const name=cropName(g,p.team,p.kind);
 if(dist(u,p)>PLOT.radius+.5){const s=g.nearestWalk(u,p.x,p.z);if(!s){release(g,u,p);return false;}if(Math.hypot(u.tx-s.x,u.tz-s.z)>.8){u.tx=s.x;u.tz=s.z;}const stop=g.steer(u,dt);u.workReason=p.dug<1?`Taking ${name} to try in the ground`:p.grow>=1?`Going to reap the ${name}`:`Going to look after the ${name}`;
  if(!stop||dist(u,p)>PLOT.radius+3)return true;}
 u.facing=Math.atan2(p.x-u.x,p.z-u.z);u.stride+=dt*6;u.vx=0;u.vz=0;const job=(p.dug<1?PLOT.dig:p.grow>=1?PLOT.reap:PLOT.tend)*Math.max(.4,Math.min(1,yearScaleOf(g.state)))/* a short year brings less and asks less */,done=(p.dug<1?p.dug:progress.get(u)??0)+dt/job;
 u.workReason=p.dug<1?`Putting ${name} in the ground`:p.grow>=1?`Reaping the ${name}`:p.care<.3?`Weeding the ${name}`:`Looking after the ${name}`;
 if(p.dug<1){p.dug=Math.min(1,done);if(p.dug<1)return true;p.at=g.state.time;p.care=1;progress.delete(u);release(g,u,p);g.workBoard.reset();return true;}
 progress.set(u,done);if(done<1)return true;progress.delete(u);
 if(p.grow<1&&!p.dead){p.care=1;release(g,u,p);return true;}
 const over=reaped(g,p,u),f=g.state.foragers!;release(g,u,p);if(!over)p.care=1;else if(p.spill){delete p.left;p.grow=0;p.health=1;p.loss={};p.at=g.state.time;p.dug=1;delete p.ripeAt;p.care=0;/* some of it always falls */if(season(g)>.3)p.grow=-.2;}else{f.plots=f.plots!.filter(q=>q!==p);firstField(g,p);}
 if(u.carry>0){u.order='return';u.node=null;const h=g.campOf(u.team);u.tx=h.x;u.tz=h.z;u.workReason=`Bringing home the ${name}`;}g.workBoard.reset();return true;
}
/** Where it worked, there the first field is laid out: by a people that runs itself. The player is offered it. */
function firstField(g:Game,p:Plot){
 const t=g.tribe(p.team);if(!selfRun(g,p.team)||t.cultivated?.length!==1||t.cultivated[0]!==p.kind||(t.seeds||0)<4||g.state.buildings.some(b=>b.team===p.team&&b.type==='farm'&&b.hp>0))return;
 const c=buildingCost('farm',g,p.team);if(g.canAfford(p.team,c)&&!g.placementIssue('farm',p.x,p.z,p.team))g.placeBuilding('farm',p.x,p.z,p.team);
}
/** How far the present visit is. Short work, so it is not saved. */
const progress=new WeakMap<Unit,number>();

/* ---------- what falls, who sees it ---------- */
const dropped=new WeakMap<object,Map<string,number>>();
/** Seed that falls where food is carried in and cleaned. */
export function spillSeed(g:Game,team:number,kind:CropKind,food:number,at?:P,sure=false):Plot|null{
 if(!plotsOn(g)||g.tribe(team).cultivated?.includes(kind))return null;let m=dropped.get(g.state);if(!m)dropped.set(g.state,m=new Map());const key=team+kind,n=(m.get(key)??0)+food,from=at??g.campOf(team);
 const old=plotsOf(g,team).find(p=>p.spill&&p.kind===kind&&dist(p,from)<20);if(old){m.set(key,0);return null;}
 if(!sure&&n<PLOT.spillFood){m.set(key,n);return null;}m.set(key,0);
 const turn=((Math.imul(g.state.seed^team*7919^kind.length*131,0x45d9f3b)>>>0)%628)/100;
 for(const r of at?[2.5,4,6]:[7,8.5,10,12,15])for(let i=0;i<10;i++){const a=turn+i*Math.PI/5,p={x:from.x+Math.cos(a)*r,z:from.z+Math.sin(a)*r};if(plotIssue(g,p))continue;
  const plot:Plot={id:g.id(),team,kind,x:p.x,z:p.z,spill:1,seed:PLOT.spillSeed,dug:1,at:g.state.time,grow:0,health:1,care:0,loss:{}};(g.state.foragers!.plots??=[]).push(plot);return plot;}
 return null;
}
function idea(g:Game,team:number,kind:CropKind,how:IdeaHow,at:P,u?:Unit,from?:number):boolean{
 if(g.tribe(team).cultivated?.includes(kind))return false;const line=ensureLine(g,team,kind);if(line.idea)return false;
 line.idea={how,at:g.state.time,x:at.x,z:at.z,...(u?{who:personName(u)}:{}),...(from!==undefined?{from}:{})};
 // who has seen it done, or has done it, knows what to look out for
 if(from!==undefined)for(const l of cropLine(g,from,kind)?.lessons??[])if(!line.lessons.includes(l))line.lessons.push(l);
 if(from!==undefined&&how!=='midden')for(const l of ['weeds','cold'] as const)if(!line.lessons.includes(l))line.lessons.push(l);
 const name=cropName(g,team,kind),who=u?personName(u):'Somebody',head=team===0?'':g.tribe(team).name+': ',them=from!==undefined?g.tribe(from).name:'';
 lifeEvent(g,team,head+(how==='midden'?`${who} found ${name} growing by our heap, where it was spilled.`:how==='saw'?`${who} saw how ${them} grow ${name}.`:how==='came'?`${who} came from ${them} and knows how to grow ${name}.`:`${who} heard how ${them} grow ${name}.`),at.x,at.z);return true;
}
function lookRound(g:Game){
 const people=g.state.units.filter(u=>u.hp>0&&u.team!==3&&u.type==='worker'&&!isDependent(g,u));
 for(const p of plotsOf(g))if(p.spill&&!p.dead&&p.grow>PLOT.plain&&!cropLine(g,p.team,p.kind)?.idea&&!g.tribe(p.team).cultivated?.includes(p.kind)){const u=people.find(u=>u.team===p.team&&dist(u,p)<PLOT.notice);if(u)idea(g,p.team,p.kind,'midden',p,u);}
 // other peoples' fields and patches, seen on the way
 const blind=g.state.tribes.filter(t=>t&&t.alive&&t.id!==3).map(t=>({t:t.id,kinds:KINDS.filter(k=>!t.cultivated?.includes(k)&&!cropLine(g,t.id,k)?.idea)})).filter(q=>q.kinds.length);if(!blind.length)return;
 const grown:{x:number;z:number;team:number;kind:CropKind;r:number}[]=[];for(const p of plotsOf(g))if(!p.spill&&!p.dead&&p.grow>PLOT.plain)grown.push({x:p.x,z:p.z,team:p.team,kind:p.kind,r:PLOT.watch});
 for(const b of g.state.buildings)if(b.type==='farm'&&b.hp>0&&(b.crop?.planted??0)>.2&&season(g)>.12&&season(g)<.75)grown.push({x:b.x,z:b.z,team:b.team,kind:(b.crop?.kind??b.cropType??'grain') as CropKind,r:PLOT.watch+Math.max(b.w,b.d)/2});
 for(const q of blind)for(const u of people)if(u.team===q.t)for(const f of grown)if(f.team!==q.t&&q.kinds.includes(f.kind)&&Math.abs(f.x-u.x)<f.r&&Math.abs(f.z-u.z)<f.r&&idea(g,q.t,f.kind,'saw',f,u,f.team))q.kinds=q.kinds.filter(k=>k!==f.kind);
}
/** People carry seed and know-how: someone who marries in, a guest who comes home, a trade between friends. */
export function onSeedEvent(g:Game,ev:SocietyEvent){
 if(!plotsOn(g)||!('unitId'in ev))return;const u=g.state.units.find(u=>u.id===ev.unitId),pairs:[number,number,IdeaHow][]=ev.kind==='joined'?[[ev.team,ev.from,'came']]:ev.kind==='guestReturned'||ev.kind==='trade'||ev.kind==='meeting'?[[ev.team,ev.other,'told'],[ev.other,ev.team,'told']]:[];
 for(const [to,from,how] of pairs){const a=g.tribe(to),b=g.tribe(from);if(!a||!b||to===3||from===3||how==='told'&&(societiesAreFoes(g,to,from)||ev.kind==='meeting'&&!(g.state.foragers!.peoples[to])))continue;
  for(const k of KINDS){if(!b.cultivated?.includes(k)||a.cultivated?.includes(k))continue;const home=g.campOf(to);if(!idea(g,to,k,how,home,u?.team===to?u:undefined,from))continue;
   const give=Math.min(PLOT.seed[0]+1,Math.floor(Math.max(0,(b.seeds||0)-4)));if(give>0){b.seeds=(b.seeds||0)-give;(a.cropSamples??={})[k]=(a.cropSamples[k]||0)+give;a.seeds=(a.seeds||0)+give;const mine=ensureLine(g,to,k);mine.tame=Math.max(mine.tame,(cropLine(g,from,k)?.tame??.3)*.9);}
   break;}
 }
}

/** The player points at a wild stand: somebody free goes and brings some home. */
export function gatherSeed(g:Game,nodeId:number,unitIds:readonly number[]=[]):SowReply{
 const n=g.state.forage.find(n=>n.id===nodeId);if(!n?.cropCandidate||!g.exploredAt(n.x,n.z))return{accepted:false,reason:'Nothing to gather there'};if(n.amount<1)return{accepted:false,reason:`Not ripe yet: come back in ${RIPE_IN[n.cropCandidate]}`};
 const u=unitIds.map(id=>hand(g,0,n,id)).find(Boolean)??hand(g,0,n);if(!u)return{accepted:false,reason:'Nobody is free'};g.interruptMission(u);u.job='food';u.jobLock=true;u.node=n;u.order='gather';u.gatherT=0;u.tx=n.x;u.tz=n.z;u.workReason=`Gathering ${plantName(g,n.cropCandidate,n.x,n.z)}`;g.invalidateRoute(u);g.workBoard.reset();return{accepted:true,reason:`${personName(u)} goes to gather`};
}
export const RIPE_IN:Record<CropKind,string>={grain:'late summer',pulses:'summer',tubers:'summer'};
/** Where it stands with one plant, in one sentence of what really happened to these people. */
export function seedStory(g:Game,kind:CropKind,team=0):string{
 const l=cropLine(g,team,kind);if(!l)return '';const them=l.idea?.from!==undefined?g.tribe(l.idea.from)?.name??'neighbours':'neighbours';
 if(l.works)return `${l.works.who??'Somebody'} was the first here to grow it.`;
 if(l.fail&&!plotsOf(g,team).some(p=>p.kind===kind&&!p.spill&&!p.dead))return `The last try ${FAILED[l.fail.why]}. ${LEARNT[l.fail.why]}.`;
 if(l.idea)return l.idea.how==='midden'?`${l.idea.who??'Somebody'} found it growing by our heap.`:l.idea.how==='saw'?`${l.idea.who??'Somebody'} saw ${them} grow it.`:l.idea.how==='came'?`${l.idea.who??'Somebody'} came from ${them} and knows it.`:`We heard how ${them} grow it.`;
 return '';
}
export const plotNear=(g:Game,x:number,z:number,r=2.4)=>plotsOf(g).filter(p=>Math.hypot(p.x-x,p.z-z)<r&&(p.team===0?g.exploredAt(p.x,p.z):g.visibleAt(p.x,p.z))).sort((a,b)=>Math.hypot(a.x-x,a.z-z)-Math.hypot(b.x-x,b.z-z))[0];
/** How it looks to somebody who stands beside it. */
export function plotWord(p:Plot):string{return p.dead?'Dead':p.dug<1?'Being dug':p.grow<=.04?'Seed in the ground':p.grow<.3?'Shoots':p.grow<.86?'Growing':p.grow<1?'Nearly ripe':'Ripe';}

/* ---------- the round of the year ---------- */
const clock=new WeakMap<object,{grow:number;plan:number}>();
/** The heap by the first camp: a band arrives with a bag of the wild seed it lives on, and some of it falls. */
function firstHeap(g:Game,team:number){
 const f=g.state.foragers!,c=f.crops??={};if(c[team])return;const t=g.tribe(team);c[team]={};
 for(const k of KINDS){if(t.cultivated?.includes(k)){ensureLine(g,team,k);continue;}if((t.cropSamples?.[k]||0)>=PLOT.seed[0]+1&&yearOf(g.state)===0&&spillSeed(g,team,k,0,undefined,true))t.cropSamples![k]!-=1;}
}
export function wantToSow(g:Game,team:number):CropKind|null{
 const t=g.tribe(team);if(!selfRun(g,team)||g.state.weather==='storm'||reserveSeconds(g,team)<trialReserve(g,team))return null;const know=lessonsOf(g,team);
 if(!reasonToSow(g,team))return null;if(season(g)>(know.has('cold')?.3:.5))return null;
 for(const k of KINDS){if(t.cultivated?.includes(k)||(t.cropSamples?.[k]||0)<PLOT.seed[0]||plotsOf(g,team).filter(p=>p.kind===k&&!p.spill&&!p.dead).length>=(t.cultivated?.length?1:Math.min(PLOT.garden,Math.floor(g.popNow(team)/2))))continue;
  // the first plant needs somebody to have seen that it can be done; after that people try others by themselves
  if(cropLine(g,team,k)?.idea||t.cultivated?.length)return k;}
 return null;
}
function planTeam(g:Game,team:number){
 const mine=plotsOf(g,team);let busy=0;for(const p of mine)if(p.who!==undefined){const u=g.state.units.find(u=>u.id===p.who);if(!u||u.hp<=0||u.team!==team||u.studyCrop!==p.kind)delete p.who;else busy++;}
 if(busy<PLOT.hands&&reserveSeconds(g,team)>=20&&g.state.weather!=='storm'&&!g.isNight())for(const p of mine){
  if(busy>=PLOT.hands)break;if(p.who!==undefined||p.dead)continue;const sow=p.dug<1,reap=p.grow>=1&&(!p.spill||p.seed>0),weed=!p.spill&&p.dug>=1&&p.grow>.08&&p.grow<1&&p.care<.35;if(!sow&&!reap&&!weed)continue;
  const u=hand(g,team,p);if(!u)break;send(g,u,p,'Looking after a patch');busy++;}
 if(busy<PLOT.hands){const k=wantToSow(g,team);if(k)sowPlot(g,team,k);}
}
export function tickPlots(g:Game,dt:number){
 const f=g.state.foragers;if(!f||g.state.ended)return;let c=clock.get(g.state);if(!c)clock.set(g.state,c={grow:0,plan:0});c.grow+=dt;c.plan+=dt;
 if(c.grow>=1){const n=c.grow;c.grow=0;if(f.plots?.length){for(const p of f.plots){const gone=p.dead;growPlot(g,p,n);if(p.dead&&!gone&&!p.spill)fail(g,p,p.dead);}
   const now=g.state.time,Y=yearSecondsOf(g.state);f.plots=f.plots.filter(p=>{const u=p.who===undefined?undefined:g.state.units.find(u=>u.id===p.who);
    // a dead patch stays to be seen for a while; a clump on the heap stays while its people still live from the wild plant
    const keep=g.tribe(p.team)?.alive&&(p.dead?now-p.at<Y*(p.spill?.05:.15):!p.spill||now-p.at<Y*2&&!g.tribe(p.team).cultivated?.includes(p.kind))&&!g.state.buildings.some(b=>b.hp>0&&Math.abs(b.x-p.x)<b.w/2&&Math.abs(b.z-p.z)<b.d/2);if(!keep&&u?.studyCrop)release(g,u,p);return keep;});}}
 if(c.plan>=PLOT.review){c.plan=0;for(const t of g.state.tribes)if(t&&t.alive&&t.id!==3){firstHeap(g,t.id);planTeam(g,t.id);}lookRound(g);}
}

/* ---------- saves ---------- */
const num=(v:unknown,lo=0,hi=1e9):v is number=>typeof v==='number'&&Number.isFinite(v)&&v>=lo&&v<=hi,obj=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const les=(v:unknown):v is Lesson=>LESSONS.includes(v as Lesson),text=(v:unknown):v is string=>typeof v==='string'&&v.length>0&&v.length<=80;
export function cleanPlots(raw:unknown,time:number,team:(v:unknown)=>boolean,person:(id:number)=>{team:number;studyCrop?:CropKind}|undefined):Plot[]{
 const out:Plot[]=[],seen=new Set<number>();for(const p of Array.isArray(raw)?raw.slice(0,1024):[]){
  if(!obj(p)||!num(p.id,1)||seen.has(p.id)||!team(p.team)||!KINDS.includes(p.kind as CropKind)||!num(p.x,-1e5)||!num(p.z,-1e5)||!num(p.seed,0,1e4)||!num(p.dug,0,1)||!num(p.at,0,time+1)||!num(p.grow,-1,1)||!num(p.health,0,1)||!num(p.care,0,1))continue;seen.add(p.id);
  const u=num(p.who,1)?person(p.who):undefined;
  out.push({id:p.id,team:p.team as number,kind:p.kind as CropKind,x:p.x,z:p.z,seed:p.seed,dug:p.dug,at:Math.min(p.at,time),grow:p.grow,health:p.health,care:p.care,loss:obj(p.loss)?Object.fromEntries(Object.entries(p.loss).filter(([k,n])=>les(k)&&num(n,0,10))):{},...(p.spill===1?{spill:1 as const}:{}),...(p.fence===1?{fence:1 as const}:{}),...(u&&u.team===p.team&&u.studyCrop===p.kind?{who:p.who as number}:{}),...(text(p.by)?{by:p.by}:{}),...(num(p.ripeAt,0,time)?{ripeAt:p.ripeAt}:{}),...(les(p.dead)?{dead:p.dead}:{}),...(num(p.left,0,1e5)?{left:p.left}:{})});}
 return out;
}
export function cleanLines(raw:unknown,time:number,team:(v:unknown)=>boolean):Record<string,Partial<Record<CropKind,CropLine>>>{
 const out:Record<string,Partial<Record<CropKind,CropLine>>>={},told=(v:unknown):Told|undefined=>obj(v)&&num(v.at,0,time)&&num(v.x,-1e5)&&num(v.z,-1e5)?{at:v.at,x:v.x,z:v.z,...(text(v.who)?{who:v.who}:{})}:undefined;
 for(const [k,m] of Object.entries(obj(raw)?raw:{})){if(!team(+k)||!obj(m))continue;const row:Partial<Record<CropKind,CropLine>>=out[k]={};
  for(const kind of KINDS){const l=m[kind];if(!obj(l))continue;const i=told(l.idea),w=told(l.works),f=told(l.fail),how=obj(l.idea)?l.idea.how:undefined,why=obj(l.fail)?l.fail.why:undefined,from=obj(l.idea)?l.idea.from:undefined;
   row[kind]={tries:num(l.tries)?l.tries:0,lessons:Array.isArray(l.lessons)?[...new Set(l.lessons.filter(les))]:[],tame:num(l.tame,0,1)?l.tame:0,...(num(l.saved)?{saved:l.saved}:{}),...(text(l.name)?{name:l.name}:{}),...(i&&['midden','saw','came','told'].includes(how as string)?{idea:{...i,how:how as IdeaHow,...(team(from)?{from:from as number}:{})}}:{}),...(w?{works:w}:{}),...(f&&les(why)?{fail:{...f,why}}:{})};}
 }
 return out;
}
