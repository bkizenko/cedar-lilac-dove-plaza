/** The heavy arms of a village: pieces with their crews, balloons and planes, light horse and lancers. The arms themselves are those of the battle page (guns/, air/, horseKinds.ts);
 *  here they are paid for, manned from the people, resupplied from the stores and, for every other people, ordered by need. The player orders them on the card of the barracks, the stables and the airfield. */
import {ecologicalConditionsAt} from './ecologicalProvinces';
import type {Game} from './sim';
import type {Building,GameState,Unit} from './types';
import {GUNS,GUN_KINDS,gunsAt,type GunKind} from './guns/rules';
import {alive,type Gun} from './guns/state';
import {callCrewsBy,crewOf,join,leave,placeGun} from './guns/work';
import {AIRCRAFT,type AirKind} from './air/rules';
import {craftOf,flying,type Craft} from './air/state';
import {launchCraft} from './air/work';
import {HORSES,type HorseKind} from './horseKinds';
import {AGE_STAT,UNITS} from './constants';
import {registerChoices} from './eras/choices';
import {registerStateSanitizer,registerTickHook} from './extensions';
import {isDependent} from './settlement';
import {availableToPlanner} from './workCommitments';
import {activeCampaign} from './rivalInvasion';
import {isNomad} from './nomads';
type Cost=Partial<Record<'wood'|'stone'|'copper'|'iron'|'gunpowder'|'fieldGun'|'shell'|'motorFuel'|'aeroplane'|'microchip'|'battery',number>>;
const BASE=['wood','stone','copper','iron'] as const;
export const ORDNANCE={every:2,/** AI looks this often */plan:20,/** soldiers for each piece, and the most */perPiece:9,mostPieces:6,/** at peace so many people keep one piece against raiders */peacePeople:30,mostPlayer:16,/** hands that must stay at work for each one taken */stay:3,/** the store reaches this far, and one round comes up each step */supply:46,/** an enemy with arms this near calls the crews to their pieces */alarm:150,
 /** seconds in the air for one motor fuel */fuel:60,/** planes sent up at once */flight:3} as const;
const R=ORDNANCE;
/** What a piece costs. From the age of works on, the barrel is a real gun from the foundry. */
export function pieceCost(g:Game,k:GunKind):Cost{
 const cast=g.state.ladderE===1;
 const c:Record<GunKind,Cost>={ram:{wood:40},boltThrower:{wood:30,iron:4},stoneThrower:{wood:60,stone:15},trebuchet:{wood:120,stone:40,iron:6},bombard:{wood:40,copper:30,gunpowder:6},mortar:{wood:15,copper:16,gunpowder:4},cannon:{wood:35,copper:24,gunpowder:6},
  howitzer:{wood:35,iron:24,gunpowder:6},quickGun:cast?{fieldGun:1,iron:6,gunpowder:4}:{iron:40,gunpowder:6},heavyHowitzer:cast?{fieldGun:2,iron:10,gunpowder:6}:{iron:70,gunpowder:8},modernHowitzer:cast?{fieldGun:2,iron:12,gunpowder:6}:{iron:80,gunpowder:8},airGun:cast?{fieldGun:1,iron:8,gunpowder:4}:{iron:40,gunpowder:6}};
 return c[k];
}
const has=(g:Game,team:number,k:string)=>{const t=g.tribe(team);return(BASE as readonly string[]).includes(k)?(t as unknown as Record<string,number>)[k]??0:((t.items??{}) as Record<string,number>)[k]??0;};
const add=(g:Game,team:number,k:string,n:number)=>{const t=g.tribe(team);if((BASE as readonly string[]).includes(k)){const o=t as unknown as Record<string,number>;o[k]=Math.max(0,(o[k]??0)+n);}else{const o=(t.items??={}) as Record<string,number>;o[k]=Math.max(0,(o[k]??0)+n);}};
const WORD:Record<string,string>={gunpowder:'gunpowder',fieldGun:'cast gun',motorFuel:'motor fuel',aeroplane:'plane',shell:'shells',microchip:'chip',battery:'battery'};
const words=(c:Cost)=>Object.entries(c).map(([k,n])=>`${n} ${WORD[k]??k}`).join(', ');
const shortOf=(g:Game,team:number,c:Cost)=>{for(const[k,n]of Object.entries(c))if(has(g,team,k)<n)return`Needs ${Math.ceil(n-has(g,team,k))} more ${WORD[k]??k}`;return null;};
const spend=(g:Game,team:number,c:Cost)=>{for(const[k,n]of Object.entries(c))add(g,team,k,-n);};
const dist=(a:{x:number;z:number},b:{x:number;z:number})=>Math.hypot(a.x-b.x,a.z-b.z);
const armed=(u:Unit)=>!!u.militia||!['worker','leader'].includes(u.type);
const of=(g:Game,team:number,type:string)=>g.state.buildings.filter(b=>b.team===team&&b.type===type&&b.hp>0&&g.finished(b));
export const piecesOf=(g:Game,team:number):Gun[]=>(g.state.guns?.list??[]).filter(q=>q.team===team&&alive(q));
/** Grown people with nothing pressing to do, nearest first. */
const hands=(g:Game,team:number,at:Building)=>g.state.units.filter(u=>u.team===team&&u.hp>u.maxHp*.5&&u.type==='worker'&&!u.militia&&!u.standingGuard&&!u.prisoner&&u.enslavedFrom===undefined&&!u.boat&&u.carry<=0&&!isDependent(g,u)&&availableToPlanner(u)).sort((a,b)=>dist(a,at)-dist(b,at));
export function pieceIssue(g:Game,b:Building,k:GunKind):string|null{
 const age=g.tribe(b.team)?.age??0,d=GUNS[k];if(age<d.age||age>d.until)return'Not in this age';if(piecesOf(g,b.team).length>=(b.team===0?R.mostPlayer:R.mostPieces))return'No room for more pieces';
 const why=shortOf(g,b.team,pieceCost(g,k));if(why)return why;const free=hands(g,b.team,b).length;return free<d.min?`Needs ${d.min} free people`:null;
}
/** Built and manned at once at the barracks: its crew are people of this place. */
export function buildPiece(g:Game,b:Building,k:GunKind):Gun|null{
 if(pieceIssue(g,b,k))return null;const d=GUNS[k],n=piecesOf(g,b.team).length;let at:{x:number;z:number}|null=null;
 for(let r=8;r<34&&!at;r+=4)for(let i=0;i<10&&!at;i++){const a=(i+n*3)*.63,p={x:b.x+Math.sin(a)*(b.w/2+r),z:b.z+Math.cos(a)*(b.d/2+r)};if(g.walkable(p.x,p.z)&&g.workBoard.connected(g,b.x,b.z+b.d/2+2,p.x,p.z)&&!piecesOf(g,b.team).some(q=>dist(q,p)<5)&&!g.state.buildings.some(o=>o.hp>0&&Math.abs(o.x-p.x)<o.w/2+3&&Math.abs(o.z-p.z)<o.d/2+3))at=p;}
 if(!at)return null;const all=hands(g,b.team,b),keep=Math.max(d.min,Math.min(d.crew,Math.floor(all.length/2))),crew=all.slice(0,keep),stat=AGE_STAT[g.tribe(b.team).age];spend(g,b.team,pieceCost(g,k));
 const where=crew.map(u=>({x:u.x,z:u.z}));for(const u of crew){g.interruptMission(u);const share=u.hp/u.maxHp;u.type='gunner';u.caravanArmed=undefined;u.militia=true;u.maxHp=Math.round(UNITS.gunner.hp*stat);u.hp=Math.max(1,u.maxHp*share);u.range=UNITS.gunner.range;u.dmg=UNITS.gunner.dmg*stat;u.rof=UNITS.gunner.rof;u.speed=UNITS.gunner.speed;u.job=null;u.jobLock=false;}
 const hall=g.campOf(b.team),q=placeGun(g,k,b.team,at,Math.atan2(at.x-hall.x,at.z-hall.z),crew);crew.forEach((u,i)=>{u.x=where[i].x;u.z=where[i].z;u.y=g.travelHeight(u.x,u.z);});q.phase='setting';q.set=0;q.load=0;return q;
}
/** Somebody with weapons is near a piece, or it has something to do. Otherwise the crew live like other soldiers. Asked by crewAI. */
const near=new WeakMap<Gun,{at:number;yes:boolean}>();
export function pieceCalls(g:Game,q:Gun):boolean{
 if(q.want||q.phase==='travel'||q.mark)return true;const now=g.state.time,old=near.get(q);if(old&&now>=old.at&&now-old.at<1.5)return old.yes;
 const yes=g.state.units.some(u=>u.hp>0&&u.team!==q.team&&!u.prisoner&&armed(u)&&dist(u,q)<R.alarm&&g.isFoe(q.team,u.team))||q.phase==='setting';near.set(q,{at:now,yes});return yes;
}
callCrewsBy(pieceCalls);
// -- in the air ---------------------------------------------------------------------------------------------------------
export const planeKinds=(age:number):AirKind[]=>age>=10?['jet','wingBomber','helicopter','drone']:age===9?['jet','wingBomber','helicopter']:age===8?['fighter','bomber','helicopter']:age===7?['biplane','biplaneBomber']:[];
const airCost=(k:AirKind):Cost=>k==='balloon'?{wood:30,copper:4}:k==='drone'?{microchip:1,battery:1}:AIRCRAFT[k].bombs?{aeroplane:1,motorFuel:2,shell:2}:{aeroplane:1,motorFuel:1};
export function planeIssue(g:Game,b:Building,k:AirKind):string|null{const up=craftOf(g,b.team);if(k==='balloon'&&up.some(c=>c.kind==='balloon'))return'One is up';if(up.length>=8)return'Enough in the air';if(k!=='balloon'&&g.state.weather==='storm')return'Not in this storm';return shortOf(g,b.team,airCost(k));}
export function sendUp(g:Game,b:Building,k:AirKind,free=false,station?:{x:number;z:number}):Craft|null{
 if(planeIssue(g,b,k))return null;const c=launchCraft(g,k,b.team,{x:b.x,z:b.z},(b.id%6),{x:b.x,z:b.z});if(!c)return null;spend(g,b.team,airCost(k));c.y=g.height(b.x,b.z)+5;/* whoever flies it finds the enemy himself; an order names the mark */c.free=true;if(station)c.station={...station};return c;
}
/** Down again: the plane goes back into its shed. */
export function land(g:Game,c:Craft){if(!g.state.air)return;g.state.air.list=g.state.air.list.filter(o=>o!==c);if(c.kind==='drone'){add(g,c.team,'microchip',1);add(g,c.team,'battery',1);}else if(c.kind!=='balloon')add(g,c.team,'aeroplane',1);}
// -- horsemen -----------------------------------------------------------------------------------------------------------
type Kept=GameState&{riders?:Record<string,HorseKind>};
const statOf=(k:HorseKind|undefined)=>k==='light'?HORSES.lightHorse:k==='lancer'?HORSES.lancer:k==='chariot'?HORSES.chariot:k==='bow'?HORSES.horseArcher:k==='elephant'?HORSES.elephant:UNITS.cavalry;
/** hot plains all the year; elsewhere the warmest quarter of the land */
const warmGround=(g:Game,x:number,z:number)=>(g.state.worldOptions?.region??g.state.worldOptions?.preset)==='desert'||!!g.world.ecology&&ecologicalConditionsAt(g.world.ecology,x,z).temperatureOffsetCelsius-Math.max(0,g.height(x,z)-4)*.18>=-.5;
/** nobody rides out with a bow once there are rifles */
const BOWS_TILL=5;const warm=new WeakMap<object,Map<number,boolean>>();
/** Elephants live, and are caught, where it is warm; and they go to war until guns are common. */
export function elephantLand(g:Game,team:number){const age=g.tribe(team)?.age??0;if(age<HORSES.elephant.age||age>4)return false;let m=warm.get(g.world);if(!m)warm.set(g.world,m=new Map());let is=m.get(team);if(is===undefined){const c=g.campOf(team);m.set(team,is=warmGround(g,c.x,c.z));}return is;}
export function asHorse(u:Unit,k:HorseKind|undefined){if(u.horse===k)return;const a=statOf(u.horse),b=statOf(k),share=u.hp/Math.max(1,u.maxHp);u.maxHp=Math.max(1,Math.round(u.maxHp*b.hp/a.hp));u.hp=u.maxHp*share;u.speed*=b.speed/a.speed;u.dmg*=b.dmg/a.dmg;u.range*=b.range/a.range;u.rof*=b.rof/a.rof;if(k==='elephant')u.r=1.7;else if(k==='chariot')u.r=1.2;else if(u.horse==='elephant'||u.horse==='chariot')u.r=UNITS.cavalry.r??.9;if(k)u.horse=k;else delete u.horse;}
/** Two knights to one light horseman where there are irons for lances; light horse alone before that, and chariots before anybody fights from a horse's back. The player may ask for one kind. */
export function horseFor(g:Game,u:Unit):HorseKind|undefined{
 if(isNomad(g,u.team))return u.id%2?'bow':'light';if(u.team===3)return'light';const age=g.tribe(u.team)?.age??0,want=(g.state as Kept).riders?.[u.team];if(want)return want==='lancer'&&age<HORSES.lancer.age||want==='chariot'&&age>3||want==='bow'&&(age<HORSES.horseArcher.age||age>BOWS_TILL)||want==='elephant'&&!elephantLand(g,u.team)?'light':want;
 // left to themselves, warm countries bring an elephant or two among their riders, and one rider in five carries a bow
 if(u.id%8===3&&elephantLand(g,u.team))return'elephant';if(u.id%5===1&&age>=HORSES.horseArcher.age&&age<=BOWS_TILL)return'bow';
 return age>=HORSES.lancer.age?(u.id%3?'lancer':'light'):age>=HORSES.lightHorse.age?'light':age>=HORSES.chariot.age?'chariot':undefined;
}
// -- every people by the same rules ---------------------------------------------------------------------------------------
const soldiers=(g:Game,team:number)=>g.state.units.filter(u=>u.team===team&&u.hp>0&&armed(u)&&!u.prisoner).length;
const DEFENCE:readonly GunKind[]=['modernHowitzer','quickGun','howitzer','cannon','stoneThrower','boltThrower','mortar'];
function plan(g:Game,team:number){
 const t=g.tribe(team),foes=g.state.tribes.filter(o=>o.alive&&o.id!==team&&o.id!==3&&g.isFoe(team,o.id)),b=of(g,team,'barracks')[0],mine=piecesOf(g,team),war=activeCampaign(g,team);
 if(b&&t.age>=3&&mine.length<(foes.length?Math.min(R.mostPieces,Math.floor(soldiers(g,team)/R.perPiece)):Math.min(1,Math.floor(g.popNow(team)/R.peacePeople)))){
  const skies=(g.state.air?.list??[]).some(c=>flying(c)&&g.isFoe(team,c.team)),can=gunsAt(t.age),kind=skies&&can.includes('airGun')&&!mine.some(q=>q.kind==='airGun')?'airGun':DEFENCE.filter(k=>can.includes(k)).sort((x,y)=>mine.filter(q=>q.kind===x).length-mine.filter(q=>q.kind===y).length)[0];
  const cost=kind&&pieceCost(g,kind);if(kind&&Object.entries(cost!).every(([k,n])=>has(g,team,k)>=n*(k==='wood'||k==='stone'?2:1.3))&&hands(g,team,b).length>=GUNS[kind].min*R.stay)buildPiece(g,b,kind);
 }
 // the pieces that can be drawn go with the host, and home again
 const on=war&&war.target!==undefined&&(war.phase==='marching'||war.phase==='siege')?g.state.buildings.find(o=>o.id===war.hallId&&o.hp>0):undefined,home=b??g.campOf(team);
 mine.forEach((q,i)=>{const d=GUNS[q.kind],crew=crewOf(g,q);if(q.want||!crew.length||!(d.team||d.hand>.9))return;
  if(on&&d.lay!==undefined){const far=dist(q,on),stop=Math.max(30,d.range*.75);if(far>stop+25&&g.workBoard.connected(g,q.x,q.z,on.x,on.z+on.d/2+3)){const k=stop/far,p=g.nearestWalk(crew[0],on.x+(q.x-on.x)*k+(i-1)*6,on.z+(q.z-on.z)*k);if(p)q.want={x:p.x,z:p.z,facing:Math.atan2(on.x-p.x,on.z-p.z)};}q.advance=true;}
  else{delete q.advance;if(dist(q,home)>70&&!pieceCallsNear(g,q)){const p=g.nearestWalk(crew[0],home.x+10+i*5,home.z+14);if(p)q.want={x:p.x,z:p.z,facing:0};}}
 });
 const field=of(g,team,'airfield')[0];if(!field||t.age<7)return;const hall=g.campOf(team),up=craftOf(g,team),kinds=planeKinds(t.age),
  threat=g.state.units.find(u=>u.hp>0&&!u.prisoner&&armed(u)&&g.isFoe(team,u.team)&&dist(u,hall)<190)??(g.state.air?.list??[]).find(c=>flying(c)&&g.isFoe(team,c.team)&&dist(c,hall)<260),goal=on??threat;
 if(goal&&up.length<R.flight){/* the kind they have fewest of that the stores can pay for; first of all the one that clears the sky */const n=(k:AirKind)=>up.filter(c=>c.kind===k).length,k=[...kinds].sort((a,b)=>n(a)-n(b)).find(k=>!planeIssue(g,field,k));if(k)sendUp(g,field,k,true,{x:goal.x,z:goal.z});}
 else for(const c of up){if(c.kind==='balloon'||c.mark)continue;if(goal)c.station={x:goal.x,z:goal.z};else land(g,c);}
}
const pieceCallsNear=(g:Game,q:Gun)=>g.state.units.some(u=>u.hp>0&&!u.prisoner&&armed(u)&&g.isFoe(q.team,u.team)&&dist(u,q)<70);
/** Rounds from the store at home, one at a time: powder for guns, stones and bolts for engines. */
function supply(g:Game,q:Gun){
 const d=GUNS[q.kind],kind=(Object.keys(d.shots) as (keyof typeof d.shots)[]).find(k=>(q.shots[k]??0)<(d.shots[k]??0));if(!kind||!g.state.buildings.some(b=>b.team===q.team&&b.hp>0&&['barracks','warehouse','townhall','arsenal'].includes(b.type)&&g.finished(b)&&dist(b,q)<R.supply))return;
 const cost:[string,number]=d.powder?['gunpowder',.12]:kind==='bolt'?['wood',.5]:['stone',.6];if(has(g,q.team,cost[0])<cost[1]+(d.powder?0:20))return;add(g,q.team,cost[0],-cost[1]);q.shots[kind]=(q.shots[kind]??0)+1;
}
type Clock={at:number;plan:number;fuel:number};const clocks=new WeakMap<object,Clock>();
registerTickHook('ordnance',g=>{
 if(g.fieldOnly||g.state.worldOptions?.flowFieldVersion!==1)return;const now=g.state.time;let c=clocks.get(g.state);if(!c||now<c.at-R.every)clocks.set(g.state,c={at:now,plan:now+R.plan/2,fuel:now+R.fuel});if(now<c.at)return;c.at=now+R.every;
 for(const u of g.state.units)if(u.type==='cavalry'){if(u.hp>0)asHorse(u,horseFor(g,u));}else if(u.horse)delete u.horse;
 for(const q of g.state.guns?.list??[]){if(!alive(q))continue;for(const u of crewOf(g,q))if(u.demobilizing||u.disbanding||u.type==='worker'&&!u.militia)leave(g,u);supply(g,q);
  // gunners at home whose piece has too few hands go back to it
  if(q.crew.length<GUNS[q.kind].min)for(const u of g.state.units)if(u.team===q.team&&u.type==='gunner'&&u.gunId===undefined&&u.hp>0&&!u.prisoner&&!u.demobilizing&&!u.disbanding&&dist(u,q)<60&&q.crew.length<GUNS[q.kind].crew)join(g,q,u);}
 if(now>=c.fuel){c.fuel=now+R.fuel;for(const f of craftOf(g))if(f.kind!=='balloon'&&f.kind!=='drone'){if(has(g,f.team,'motorFuel')>=1)add(g,f.team,'motorFuel',-1);else{land(g,f);if(f.team===0)g.banner('No fuel left: a plane has landed',4);}}}
 if(now>=c.plan){c.plan=now+R.plan;for(const t of g.state.tribes)if(t.alive&&t.id!==0&&t.id!==3&&!isNomad(g,t.id))plan(g,t.id);}
});
registerStateSanitizer('ordnance',(s:object)=>{const o=s as Kept;if(o.riders===undefined)return;const r=o.riders;if(!r||typeof r!=='object'||Array.isArray(r)){delete o.riders;return;}for(const[k,v]of Object.entries(r))if(!/^\d+$/.test(k)||!['light','lancer','chariot','bow','elephant'].includes(v as string))delete r[k];});
// -- the player's cards -----------------------------------------------------------------------------------------------
registerChoices('pieces',{
 list:(g,b)=>{const age=g.tribe(0).age;if(b.type!=='barracks')return[];const out:{answer:string;label:string;blocked?:string|null}[]=gunsAt(age).map(k=>({answer:k,label:`${GUNS[k].name} · ${words(pieceCost(g,k))} · crew ${GUNS[k].crew}`,blocked:pieceIssue(g,b,k)}));
  if(age===6||age===7)out.push({answer:'balloon',label:`Balloon · ${words(airCost('balloon'))}`,blocked:planeIssue(g,b,'balloon')});return out;},
 run:(g,b,a)=>{if(!b)return{ok:false,reason:'Nothing is left there'};if(a==='balloon')return sendUp(g,b,'balloon')?{ok:true,reason:'The balloon is up'}:{ok:false,reason:'It cannot go up now'};
  const k=GUN_KINDS.find(k=>k===a);if(!k)return{ok:false,reason:'Nobody knows that piece'};const why=pieceIssue(g,b,k);if(why)return{ok:false,reason:why};return buildPiece(g,b,k)?{ok:true,reason:`${GUNS[k].name} ready beside the barracks`}:{ok:false,reason:'No room beside the barracks'};}});
registerChoices('planes',{
 list:(g,b)=>{if(b.type!=='airfield')return[];const up=craftOf(g,0).filter(c=>c.kind!=='balloon');return[...planeKinds(g.tribe(0).age).map(k=>({answer:k,label:`Send up a ${AIRCRAFT[k].name.toLowerCase()} · ${words(airCost(k))}`,blocked:planeIssue(g,b,k)})),...(up.length?[{answer:'land',label:`Land all planes (${up.length})`,blocked:null}]:[])];},
 run:(g,b,a)=>{if(!b)return{ok:false,reason:'Nothing is left there'};if(a==='land'){for(const c of craftOf(g,0))if(c.kind!=='balloon')land(g,c);return{ok:true,reason:'The planes are down'};}const k=planeKinds(g.tribe(0).age).find(k=>k===a);if(!k)return{ok:false,reason:'Nobody knows that plane'};return sendUp(g,b,k)?{ok:true,reason:`${AIRCRAFT[k].name} up. Pick it and click a target`}:{ok:false,reason:planeIssue(g,b,k)??'Not now'};}});
registerChoices('riders',{
 list:(g,b)=>{const age=g.tribe(0).age;if(b.type!=='stables'||age<HORSES.lightHorse.age)return[];const now=(g.state as Kept).riders?.[0]??'both';return([['both',age>=HORSES.lancer.age?'Riders: knights and light horse':'Riders: light horse'],['lancer','Riders: knights only'],['light','Riders: light horse only'],['chariot','Chariots'],['bow','Riders: horse archers'],['elephant','War elephants']] as const).filter(([k])=>k!==now&&(k!=='chariot'||age<=3)&&(k!=='bow'||age<=BOWS_TILL)&&(k!=='elephant'||elephantLand(g,0))&&(k!=='lancer'||age>=HORSES.lancer.age)&&(k!=='light'||age>=HORSES.lancer.age)).map(([answer,label])=>({answer,label,blocked:null}));},
 run:(g,_b,a)=>{const s=g.state as Kept;if(a==='both'){if(s.riders)delete s.riders[0];}else if(a==='lancer'||a==='light'||a==='chariot'||a==='bow'||a==='elephant')(s.riders??={})[0]=a;else return{ok:false,reason:'Unknown'};return{ok:true,reason:'The riders change their arms'};}});
