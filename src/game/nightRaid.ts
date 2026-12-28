import {edge} from './eras/society/living';
import type {Game} from './sim';
import type {Building,ResKind,Unit} from './types';
import type {ItemKind} from './production';
import {BUILDINGS,UNITS} from './constants';
import {foodInventory,receiveFood,takeFoodLot} from './pantry';
import {setCarriedFood} from './tradeFood';
import {carryingCapacity} from './haulage';
import {PARCEL_ITEMS,beginLootReturn} from './stolenCargo';
import {acceptPrisonerSurrender} from './captivity';
import {nudgeSocietyRelation,recordedGrievance,recordSocietyContact} from './societyRelations';
import {villagePersonality} from './villagePersonality';
import {isDependent,reserveSeconds} from './settlement';
import {ensureFireState,igniteBuilding,isBurning,takesTorch} from './forces/fire';
import {FORCES} from './forces/rules';
import {markFatal} from './losses';
import {OWN_HAND} from './ownHand';
import {SPYING,fileReport,overhear,spyReport,type SpyNews} from './spies';
import {stepOf} from './strategy/state';

/** Theft and arson by a few people, without a war. Nobody knows who came unless somebody sees them; whoever is caught is locked up or killed, and what they carried goes back.
 * The same for every people: the hungry and the bold send thieves of their own. */
export const NIGHT_RAID={/** where they wait for the dark */lurk:46,workSeconds:5,/** metres at which people awake notice a stranger at the door */nightSight:9,watchSight:16,daySight:26,/** chance per second that one of them looks that way */notice:.16,
 /** who runs after a thief */hue:3,hueReach:45,chaseSeconds:28,chaseReach:95,grab:1.9,grabSeconds:1.4,
 /** what being seen, and being caught, does to how a people feels */seen:{trust:-.12,grievance:.12},fire:{trust:-.35,grievance:.35},
 /** how angry a people must be to kill a thief */killGrievance:.45,killBoldness:1.25,
 /** a hungry or bold people looks for a store once a day */everySeconds:420,hungrySeconds:240,far:420} as const;
const R=NIGHT_RAID;
/** Those who carry a burning torch in the hand (first person). */
export const TORCH=new WeakSet<Unit>();
export type Deed='steal'|'burn'|'spy';
export type Prowl={deed:Deed;/** what he heard */news?:SpyNews;building:number;owner:number;phase:'go'|'home';t:number;seen?:boolean};
export type Nab={thief:number;until:number;t:number};
const dist=(a:{x:number;z:number},b:{x:number;z:number})=>Math.hypot(a.x-b.x,a.z-b.z);
const hash=(a:number,b:number,c:number)=>{let h=(Math.imul(a+1,0x9e3779b1)^Math.imul(b+7,0x85ebca6b)^Math.imul(c+31,0xc2b2ae35))>>>0;h=Math.imul(h^(h>>>15),0x2c1b3c6d)>>>0;h=Math.imul(h^(h>>>12),0x297a2d39)>>>0;return((h^(h>>>15))>>>0)/4294967296;};
const armed=(u:Unit)=>!!u.militia||!['worker','leader'].includes(u.type);
const RES:readonly ResKind[]=['food','iron','copper','wood','stone'];
/** What is worth carrying from where: treasure houses hold treasure, stores hold stores. */
const TREASURE=new Set(['market','mint','countingHouse','silverYard','temple','townhall','monastery','guildHall','hut','house']);
const PLACES=new Set([...TREASURE,'warehouse','smokehouse','raisedGranary','titheBarn','coldStore','pen','forge','smithy','armoury','workshop','inn','weavingHall','dyeHouse','lumber','quarry','dock']);
export const canRob=(b:Building)=>PLACES.has(b.type)&&b.hp>0&&!b.plannedCost;

export type Load={kind:ResKind|ItemKind;amount:number};
/** What one person would find there and could carry. */
/** Those who live by raiding know what to take and how to carry it. */
export function lootAt(g:Game,u:Unit,b:Building):Load|null{const l=lootThere(g,u,b),k=1+edge(g,u.team,'raids');if(!l||k<=1)return l;const t=g.tribe(b.team),has=l.kind==='food'||(RES as readonly string[]).includes(l.kind)?t[l.kind as ResKind]??0:(t.items as Record<string,number>)?.[l.kind]??0;return{...l,amount:Math.max(l.amount,Math.min(Math.floor(l.amount*k),Math.floor(has)))};}
function lootThere(g:Game,u:Unit,b:Building):Load|null{
 const t=g.tribe(b.team),items=(t.items??{}) as Partial<Record<ItemKind,number>>;
 if(b.type==='pen')return (g.state.livestock??[]).some(a=>a.pen===b.id&&a.hp>0&&a.ledBy===undefined)?{kind:'food',amount:6}:null;
 const fine=PARCEL_ITEMS.filter(k=>(items[k]??0)>=1).sort((a,c)=>rank(a)-rank(c)||(items[c]??0)-(items[a]??0))[0];
 if(fine&&TREASURE.has(b.type))return{kind:fine,amount:Math.min(8,Math.floor(items[fine]!))};
 if(b.type==='hut'||b.type==='house')return (t.food??0)>=6?{kind:'food',amount:3}:null;
 const hungry=reserveSeconds(g,u.team)<R.hungrySeconds,kind=[...RES].filter(k=>(t[k]??0)>=8).sort((a,c)=>(hungry?+(c==='food')-+(a==='food'):0)||(t[c]??0)*worth(c)-(t[a]??0)*worth(a))[0];
 return kind?{kind,amount:Math.floor(Math.min(carryingCapacity(u,kind),t[kind]*.25,14))}:fine?{kind:fine,amount:Math.min(8,Math.floor(items[fine]!))}:null;
}
const rank=(k:string)=>{const i=['gold','silver','coins','purpleCloth','blueCloth','bronze','ironMetal','copperMetal','saltLoaf'].indexOf(k);return i<0?99:i;};
const worth=(k:ResKind)=>k==='iron'?4:k==='copper'?3:k==='food'?2:1;
export const loadWords=(l:Load)=>`${l.amount} ${({saltLoaf:'salt',ironMetal:'iron bars',copperMetal:'copper bars',purpleCloth:'purple cloth',blueCloth:'blue cloth'} as Record<string,string>)[l.kind]??l.kind}`;
/** Out of their store and into these hands. The same goods, nothing made. */
export function takeLoad(g:Game,u:Unit,b:Building):Load|null{
 if(u.carry>0||Object.values(u.itemCargo??{}).some(n=>(n??0)>0))return null;const l=lootAt(g,u,b);if(!l||l.amount<=0)return null;const t=g.tribe(b.team);
 if(b.type==='pen'){const a=g.state.livestock!.find(a=>a.pen===b.id&&a.hp>0&&a.ledBy===undefined)!;a.hp=0;a.carcass=undefined;setCarriedFood(u,{meat:l.amount});return l;}
 if(l.kind==='food'){const inv=foodInventory(t),k=(Object.keys(inv) as (keyof typeof inv)[]).filter(k=>inv[k]>0).sort((a,c)=>inv[c]-inv[a])[0];if(!k)return null;l.amount=Math.min(l.amount,Math.floor(inv[k]));if(l.amount<1||!takeFoodLot(g,b.team,k,l.amount))return null;setCarriedFood(u,{[k]:l.amount} as never);return l;}
 if((RES as readonly string[]).includes(l.kind)){t[l.kind as ResKind]-=l.amount;u.carry=l.amount;u.carryType=l.kind as ResKind;u.carryFood=undefined;return l;}
 const items=t.items as Record<string,number>;items[l.kind]-=l.amount;u.itemCargo={[l.kind]:l.amount} as Unit['itemCargo'];return l;
}
/** Set fire to a house by hand. Says why not, if it cannot be. */
export function torchIt(g:Game,b:Building):string|null{
 ensureFireState(g.state);if(isBurning(g,b.id))return 'It is burning already';if(!takesTorch(b)||!g.finished(b))return 'This will not take fire';if((g.state.forces?.wet??0)>=FORCES.fireGrid.torchWetFrom)return 'Too wet to burn';
 return igniteBuilding(g,b,'raid')?null:'It will not catch';
}
/** Those awake enough to see a stranger at the door. */
export function witnesses(g:Game,u:Unit,owner:number):Unit[]{
 const dark=g.isNight();return g.state.units.filter(o=>o.team===owner&&o.hp>0&&!o.shelterId&&!o.prisoner&&!isDependent(g,o)&&dist(o,u)<(dark?armed(o)?R.watchSight:R.nightSight:R.daySight));
}
/** Seen: they know whose people these are, and the nearest run after them. */
export function spotted(g:Game,u:Unit,owner:number,by:Unit,deed:Deed){
 const p=u.prowl;if(p?.seen)return;if(p)p.seen=true;
 const d=deed==='burn'?R.fire:R.seen;nudgeSocietyRelation(g,owner,u.team,d);recordSocietyContact(g,by,u);
 let n=g.state.units.filter(o=>o.nab?.thief===u.id).length;
 for(const o of g.state.units.filter(o=>o.team===owner&&o.hp>0&&!o.prisoner&&!o.boat&&o.type!=='leader'&&!o.nab&&!isDependent(g,o)&&!OWN_HAND.is(g,o)&&dist(o,u)<R.hueReach).sort((a,c)=>dist(a,u)-(armed(a)?15:0)-dist(c,u)+(armed(c)?15:0))){
  if(n>=R.hue)break;g.interruptMission(o);o.target=null;o.node=null;o.nab={thief:u.id,until:g.state.time+R.chaseSeconds,t:0};n++;}
 const what=BUILDINGS[g.state.buildings.find(b=>b.id===p?.building)?.type??'warehouse']?.name.toLowerCase();
 if(owner===0)g.banner(deed==='burn'?`Fire-raisers from ${g.tribe(u.team).name}!`:deed==='spy'?`A spy from ${g.tribe(u.team).name}!`:`Thief at the ${what}! ${g.tribe(u.team).name}`,5);
 else if(u.team===0)g.banner(`Seen by ${g.tribe(owner).name}!`,3);
}
/** Look round once: true when somebody has seen it. Called every second or so while a stranger is at work. */
export function lookRound(g:Game,u:Unit,owner:number,deed:Deed,seconds=1):boolean{
 const w=witnesses(g,u,owner);if(!w.length)return false;const chance=1-Math.pow(1-R.notice*(deed==='spy'?SPYING.quiet:1),w.length*seconds);
 if(hash(g.state.seed|0,u.id,Math.floor(g.state.time*4))>=chance)return false;spotted(g,u,owner,w[0],deed);return true;
}
/** Hands on the collar. Goods go back; the thief is locked up, or killed where hatred is old. */
function caught(g:Game,u:Unit,by:Unit){
 const owner=by.team,t=g.tribe(owner),fire=u.prowl?.deed==='burn',word=u.prowl?.deed==='spy'?'Spy':'Thief',mood=villagePersonality(g,owner);
 if(u.carry>0&&u.carryType){if(u.carryType==='food'){const lots=u.carryFoodLots??{[u.carryFood??'provisions']:u.carry};for(const [k,n] of Object.entries(lots))if((n as number)>0)receiveFood(g,owner,n as number,k as never);}else t[u.carryType]+=u.carry;}
 for(const [k,n] of Object.entries(u.itemCargo??{})){const i=(t.items??={}) as Record<string,number>;i[k]=(i[k]??0)+(n??0);}
 u.carry=0;u.carryType=null;u.carryFood=undefined;delete u.carryFoodLots;u.itemCargo=undefined;delete u.prowl;const who=u.name||'One of ours',from=u.team;
 const kill=owner!==0&&(recordedGrievance(g,owner,from)>=R.killGrievance||mood.boldness>=R.killBoldness)&&hash(g.state.seed|0,u.id,77)<(fire?.7:.4);
 if(!kill){
  if(armed(u)){const d=UNITS.worker;Object.assign(u,{type:'worker',militia:false,range:d.range,dmg:d.dmg,rof:d.rof,r:d.r,speed:d.speed});delete u.fullWeaponKit;delete u.firearm;delete u.bowAside;}
  by.order='hold';by.conflictIntent='capture';const r=acceptPrisonerSurrender(g,u,owner,true,true);delete by.conflictIntent;
  if(r.accepted){if(from===0)g.banner(`${who} is caught and locked up by ${t.name}`,6);else if(owner===0)g.banner(`${word} caught: ${who} of ${g.tribe(from).name}`,6);return;}
  // nobody there can hold a prisoner: beaten and thrown out
  u.hp=Math.max(1,Math.min(u.hp,u.maxHp*.45));u.order='idle';u.jobLock=false;if(from===0)g.banner(`${who} was beaten and thrown out by ${t.name}`,6);else if(owner===0)g.banner(`${word} beaten and thrown out: ${g.tribe(from).name}`,5);return;
 }
 u.hp=0;markFatal(u,'other');nudgeSocietyRelation(g,from,owner,{grievance:.15,trust:-.1});if(from===0)g.banner(`${who} was caught and killed by ${t.name}`,7);
}
function home(g:Game,u:Unit){
 const p=u.prowl;if(p){p.phase='home';p.t=0;}
 if(u.carry>0){u.order='return';u.workReason='Slipping home with the goods';return;}
 if(Object.values(u.itemCargo??{}).some(n=>(n??0)>0)&&beginLootReturn(g,u,u.team)){u.workReason='Slipping home with the goods';return;}
 const c=g.campOf(u.team),s=g.nearestWalk(u,c.x+4,c.z+4)??c;u.order='move';u.tx=s.x;u.tz=s.z;u.workReason='Slipping home';
}
/** One step of a thief or of somebody after one. True while it has charge of the person. */
export function nightRaidAI(g:Game,u:Unit,dt:number):boolean{
 if(u.nab)return hueAndCry(g,u,dt);
 const p=u.prowl;if(!p)return false;const b=g.state.buildings.find(o=>o.id===p.building);
 if(g.isFoe(u.team,p.owner)&&p.phase==='go'&&p.seen){delete u.prowl;return false;}
 if(p.phase==='home'){
  if(dist(u,g.campOf(u.team))<22||!u.carry&&u.order!=='move'&&u.order!=='return'&&!Object.values(u.itemCargo??{}).some(n=>(n??0)>0)){if(p.news&&dist(u,g.campOf(u.team))<40)fileReport(g,u,p.owner,p.news);delete u.prowl;u.jobLock=false;if(u.order==='move')u.order='idle';}
  else if(b&&!p.seen&&dist(u,b)<34){p.t+=dt;if(p.t>=1){p.t=0;lookRound(g,u,p.owner,p.deed);}}
  return false;
 }
 if(!b||b.hp<=0||b.team!==p.owner||u.stuckT>12){home(g,u);return false;}
 const away=g.attackDistance(u,b);u.target=null;u.node=null;u.order='move';u.pillage=-1;
 if(!g.isNight()&&away>R.lurk-6){
  // Out of sight until dark.
  const h=g.campOf(u.team),d=dist(h,b)||1,q={x:b.x+(h.x-b.x)/d*Math.min(d,R.lurk+4)+(u.id%5-2)*1.6,z:b.z+(h.z-b.z)/d*Math.min(d,R.lurk+4)+(u.id%3-1)*1.6};
  u.workReason='Waiting for dark';if(dist(u,q)>5&&u.stuckT<4){const s=g.nearestWalk(u,q.x,q.z)??q;u.tx=s.x;u.tz=s.z;g.steer(u,dt);}else{u.order='hold';u.stuckT=0;}return true;
 }
 if(away<34&&!p.seen){p.t+=0;const s=Math.floor(g.state.time),was=Math.floor(g.state.time-dt);if(s!==was&&lookRound(g,u,p.owner,p.deed)){home(g,u);return false;}}
 if(away>u.r+2.2&&!g.buildingWorkReached(u,b)){const s=g.interactionSpot(u,b);if(!s){home(g,u);return false;}u.tx=s.x;u.tz=s.z;u.workReason=p.deed==='burn'?'Running with a torch':'Creeping up in the dark';g.steer(u,dt);return true;}
 u.order='hold';u.facing=Math.atan2(b.x-u.x,b.z-u.z);u.workReason=p.deed==='burn'?'Setting the roof alight':p.deed==='spy'?'Listening at the door':'Going through their stores';p.t+=dt;if(p.t<(p.deed==='spy'?SPYING.listen:R.workSeconds))return true;
 if(p.deed==='spy'){p.news=overhear(g,p.owner);home(g,u);return false;}
 if(p.deed==='burn'){const why=torchIt(g,b);if(why&&u.team===0)g.banner(why,3);}
 else{const l=takeLoad(g,u,b);if(u.team===0)g.banner(l?`Got away with ${loadWords(l)}`:'Nothing worth taking',3);}
 home(g,u);return false;
}
function hueAndCry(g:Game,u:Unit,dt:number):boolean{
 const n=u.nab!,e=g.state.units.find(o=>o.id===n.thief);
 const stop=()=>{delete u.nab;u.order='idle';u.target=null;return false;};
 if(!e||e.hp<=0||e.prisoner||e.team===u.team||g.state.time>n.until||dist(e,g.campOf(u.team))>R.chaseReach||e.boat||u.prisoner)return stop();
 u.target=null;u.node=null;u.workReason='Stop, thief!';
 if(dist(u,e)>R.grab+e.r){n.t=Math.max(0,n.t-dt);u.order='move';u.tx=e.x;u.tz=e.z;g.steer(u,dt);return true;}
 u.order='hold';u.facing=Math.atan2(e.x-u.x,e.z-u.z);n.t+=dt;if(n.t<R.grabSeconds)return true;
 TORCH.delete(e);
 delete u.nab;for(const o of g.state.units)if(o.nab?.thief===e.id)delete o.nab;caught(g,e,u);return true;
}
/** Send the picked people at one house of another people. */
export function sendByNight(g:Game,buildingId:number,deed:Deed,us:readonly Unit[],team=0):{accepted:boolean;reason:string}{
 const b=g.state.buildings.find(o=>o.id===buildingId&&o.hp>0&&o.team!==team&&o.team!==3);if(!b)return{accepted:false,reason:'Nothing there'};
 if(deed==='steal'&&!canRob(b))return{accepted:false,reason:'Nothing to steal there'};
 if(deed==='burn'&&!takesTorch(b))return{accepted:false,reason:'This will not take fire'};
 const go=us.filter(u=>u.team===team&&u.hp>0&&!u.prisoner&&!u.boat&&u.type!=='leader'&&u.type!=='fieldGun'&&u.type!=='tank'&&!isDependent(g,u)&&!(deed!=='burn'&&u.carry>0)).sort((a,c)=>deed==='spy'?+armed(a)-+armed(c):0).slice(0,deed==='spy'?1:8);
 if(!go.length)return{accepted:false,reason:'Pick grown people with free hands'};
 for(const u of go){g.interruptMission(u);u.target=null;u.node=null;u.job=null;u.jobLock=true;u.prowl={deed,building:b.id,owner:b.team,phase:'go',t:0};g.invalidateRoute(u);}
 return{accepted:true,reason:`${go.length} sent${g.isNight()?'':', they wait for dark'}`};
}
/** A ruler who means to move against a neighbour wants to know first what waits there. */
function spyFirst(g:Game,team:number,h:{x:number;z:number}){
 const s=stepOf(g.state,team),to=s?.to;if(to===undefined||!['raid','take','demand'].includes(s!.v)||spyReport(g,team,to)||g.state.units.some(u=>u.team===team&&u.prowl))return;
 const b=g.state.buildings.filter(b=>b.team===to&&b.type==='townhall'&&b.hp>0&&g.finished(b)&&dist(b,h)<R.far*1.6&&g.workBoard.connected(g,h.x,h.z,b.x+b.w/2+2,b.z)).sort((a,c)=>dist(a,h)-dist(c,h))[0];if(!b)return;
 const u=g.state.units.filter(u=>u.team===team&&u.hp>u.maxHp*.8&&u.type==='worker'&&!u.carry&&!u.militia&&!u.trade&&!u.envoy&&!u.expedition&&!u.societyMissionId&&!isDependent(g,u)).sort((a,c)=>dist(a,b)-dist(c,b))[0];if(u)sendByNight(g,b.id,'spy',[u],team);
}
const asked=new WeakMap<Game,number>();
/** Hungry or bold peoples steal too, from whoever lives near and is no enemy yet. */
export function tickNightRaids(g:Game){
 if(g.state.raidWar!==1||!g.isNight()||g.fieldOnly)return;const slot=Math.floor(g.state.time/30);if(asked.get(g)===slot)return;asked.set(g,slot);
 for(const t of g.state.tribes){
  if(t.id===0||t.id===3||!t.alive||(Math.floor(g.state.time/30)+t.id*5)%Math.round(R.everySeconds/30)!==0)continue;spyFirst(g,t.id,g.campOf(t.id));
  const mood=villagePersonality(g,t.id),hungry=reserveSeconds(g,t.id)<R.hungrySeconds;if(!hungry&&mood.boldness<1.15||hash(g.state.seed|0,t.id,slot)>(hungry?.5:.22*mood.boldness/mood.caution))continue;
  if(g.state.units.some(u=>u.team===t.id&&u.prowl))continue;const h=g.campOf(t.id);
  const b=g.state.buildings.filter(b=>b.team!==t.id&&b.team!==3&&b.hp>0&&g.tribe(b.team)?.alive!==false&&!(t.ally&&b.team===0)&&['warehouse','market','pen','raisedGranary','titheBarn'].includes(b.type)&&g.finished(b)&&!g.isFoe(t.id,b.team)&&dist(b,h)<R.far&&g.workBoard.connected(g,h.x,h.z,b.x+b.w/2+2,b.z)).sort((a,c)=>dist(a,h)-dist(c,h))[0];if(!b)continue;
  const us=g.state.units.filter(u=>u.team===t.id&&u.hp>u.maxHp*.8&&u.type==='worker'&&!u.carry&&!u.militia&&!u.trade&&!u.envoy&&!u.expedition&&!u.societyMissionId&&!isDependent(g,u)).sort((a,c)=>dist(a,b)-dist(c,b)).slice(0,hungry?2:1);
  if(us.length)sendByNight(g,b.id,recordedGrievance(g,t.id,b.team)>.5&&mood.boldness>1.1?'burn':'steal',us,t.id);
 }
}
