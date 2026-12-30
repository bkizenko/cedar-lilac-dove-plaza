import {armNow} from './fighterHands';
import type {Game} from './sim';
import type {Building,Critter,ResourceNode,Unit} from './types';
import {BUILDINGS} from './constants';
import {atSupplyDrop} from './campAnchor';
import {arrowsOf,bowman,giveArrows,QUIVER_RULES} from './arms/quiver';
import {carcassAvailable,type HuntableCritter} from './hunting';
import {meetableIssue} from './firstPersonInteract';
import {hasConstructionWork} from './constructionTargets';
import {isDependent} from './settlement';
import {PRISONER_RULES,acceptPrisonerSurrender} from './captivity';
import {isRouted} from './battleState';
import {DAWN,duskglass,glassOn,pickGlass} from './eras/solar/dawn';
import {armName,armNear,armOnRack,armsBearer,rackTakeWords,takeArm,takeFromRack} from './arms/spoils';
import {fallenFlag,raiseFlag} from './fallenFlag';
import {kindle,kindlingOf,KINDLE_WORDS,willNotBurn} from './forces/kindling';
import {TORCH,canRob,lootAt,loadWords,takeLoad,lookRound} from './nightRaid';
import {atDoor,canEnter} from './roomPlan';
import {beginLootReturn} from './stolenCargo';
import {isBurning,takesTorch} from './forces/fire';
import {bankWork,campWork,beastWork,houseWork,type HandOffer,type HandWork} from './handDeeds';
import {facePlaces,IRON_FACE_FULL} from './rockFace';
import {gathererOccupants,onGuardDuty} from './guardDuty';
import {livePrisonerGuardIds} from './prisonerGuardQueries';
import {availableToPlanner} from './workCommitments';

/** What the player's own person has before the eye, and the one plain thing E does with it. Every deed goes through the game's ordinary orders: same goods, tools, time and skill. */
export const LOOK_RULES={/** arm's length and a step */reach:3.4,/** names are read from farther */names:22,/** a word needs no arm */talk:5.5,piece:.22,/** things on the ground need no exact eye */floor:1.5} as const;
const R=LOOK_RULES;
type P3={x:number;y:number;z:number};
export type Deed='aboard'|'plane'|'train'|'cab'|'talk'|'chop'|'quarry'|'mine'|'gather'|'fish'|'work'|'build'|'store'|'butcher'|'arrows'|'arm'|'rack'|'flag'|'glass'|'steal'|'fire'|'take'|'name'|'enter'|HandWork;
export type Seen={deed:Deed;/** what the words in the middle say */word:string;/** false: only a name, too far or nothing to do */can:boolean;id:number;unit?:Unit;node?:ResourceNode|Building|Critter;/** a longer piece of work, with its own way to begin and to tell when it is over */offer?:HandOffer};
type Cast=Seen;
const NODE:Partial<Record<string,[Deed,string]>>={tree:['chop','Chop'],stone:['quarry','Quarry'],flint:['quarry','Pick flint'],gold:['mine','Mine gold'],copper:['mine','Mine copper'],iron:['mine','Mine iron'],forage:['gather','Gather'],berry:['gather','Gather'],fish:['fish','Fish']};
const isIronSeam=(node:Seen['node']):node is ResourceNode=>!!node&&'kind' in node&&node.kind==='iron';
/** Orders can fill or free a place between ticks, so read the current crew. */
export function ironHandIssue(g:Game,node:Seen['node']):string|null{
 if(!isIronSeam(node))return null;
 const requirement=g.ironMiningIssue();
 if(requirement!==null)return requirement;
 if(node.amount<1)return 'This iron seam is depleted';
 return gathererOccupants(g,node)>=facePlaces(g,node,0)?IRON_FACE_FULL:null;
}
/** the weapon on the ground the eye rests on */const meant=new WeakMap<Unit,NonNullable<ReturnType<typeof armNear>>>();
/** What the eye meets first within `names` metres. */
export function lookedAt(g:Game,u:Unit,eye:P3,yaw:number,pitch:number):Seen|null{
 const c=Math.cos(pitch),dx=-Math.sin(yaw)*c,dy=Math.sin(pitch),dz=-Math.cos(yaw)*c,s=g.state;let best:Cast|null=null,at:number=R.names;
 const cross=(x:number,z:number,y0:number,y1:number,hw:number,hd:number,round:boolean,far:number)=>{
  const q=Math.hypot(x-eye.x,z-eye.z)-Math.max(hw,hd)*1.5;if(q>Math.min(far,at))return Infinity;
  for(let t=Math.max(0,q);t<=Math.min(far,at);t+=R.piece){const px=eye.x+dx*t-x,py=eye.y+dy*t,pz=eye.z+dz*t-z;if(py<y0||py>y1)continue;if(round?px*px+pz*pz<=hw*hw:Math.abs(px)<=hw&&Math.abs(pz)<=hd)return t;}
  return Infinity;
 };
 const put=(t:number,seen:()=>Cast|null)=>{if(t<at){const v=seen();if(v){at=t;best=v;}}};
 for(const o of s.units){if(o===u||o.hp<=0||o.shelterId||o.team!==0&&!g.visibleAt(o.x,o.z))continue;put(cross(o.x,o.z,o.y-.1,o.y+2,.5,.5,true,R.names),()=>personSeen(g,u,o,Math.hypot(o.x-u.x,o.z-u.z)));}
 const hands=u.type==='worker'&&!isDependent(g,u);
 for(const o of s.wildlife){if(o.hp>0||!carcassAvailable(g,o as HuntableCritter))continue;put(cross(o.x,o.z,o.y-.3,o.y+1.1,.95,.95,true,R.reach+.6),()=>hands?{deed:'butcher',word:'Cut up '+o.species,can:true,id:o.id,node:o}:null);}
 if(hands)for(const o of s.wildlife){if(o.hp<=0||Math.abs(o.x-eye.x)>9||Math.abs(o.z-eye.z)>9||!g.visibleAt(o.x,o.z))continue;put(cross(o.x,o.z,o.y-.2,o.y+1.7,.9,.9,true,8),()=>{const w=beastWork(g,u,o as Critter);return w?{deed:w.deed,word:w.word,can:true,id:o.id,node:o as Critter,offer:w}:null;});}
 if(hands)for(const list of [s.trees,s.stones,s.copper,s.iron,s.forage,s.fish])for(const o of list??[]){
  if(o.amount<1||Math.abs(o.x-eye.x)>8||Math.abs(o.z-eye.z)>8||!g.exploredAt(o.x,o.z))continue;const w=NODE[o.kind];if(!w)continue;
  const tall=o.kind==='tree'?6:o.kind==='fish'?1:1.7,wide=o.kind==='tree'?.6:o.kind==='fish'?1.6:1.15;put(cross(o.x,o.z,o.y-.6,o.y+tall,wide,wide,true,o.kind==='fish'?7:R.reach+.4),()=>{
   const issue=ironHandIssue(g,o);
   return{deed:w[0],word:issue??w[1],can:issue===null,id:o.id,node:o};
  });
 }
 for(const b of s.buildings){if(b.hp<=0||b.team!==0&&!g.visibleAt(b.x,b.z))continue;const flat=b.type==='farm'||b.type==='trench'||b.type==='bridge';put(cross(b.x,b.z,b.y-.8,b.y+(flat?.8:4.5),b.w*.5,b.d*.5,false,flat?R.reach+1:R.names),()=>houseSeen(g,u,b,hands,Math.max(Math.abs(u.x-b.x)-b.w*.5,Math.abs(u.z-b.z)-b.d*.5)));}
 // A flag that has fallen, and the arms of the fallen.
 const down=(x:number,z:number)=>cross(x,z,g.height(x,z)-.3,g.height(x,z)+.9,R.floor*.6,R.floor*.6,true,R.reach+1)<Infinity;
 if(!best||!(best as Cast).can){
  const c=fallenFlag(g,u.x,u.z,R.reach);if(c&&armsBearer(g,u)&&down(c.lastSeen!.x,c.lastSeen!.z))best={deed:'flag',word:c.team===u.team?'Raise the flag':'Take their flag',can:true,id:c.id};
  else{const t=dy<-.05?Math.min(R.reach+1,(eye.y-g.height(u.x,u.z))/-dy):R.reach,a=armsBearer(g,u)?armNear(g,u.x,u.z,R.reach,{x:eye.x+dx*t,z:eye.z+dz*t}):undefined;if(a)meant.set(u,a);if(a&&(!best||down(a.x,a.z)))best={deed:'arm',word:'Pick up '+armName(a).toLowerCase(),can:true,id:-2};}
 }
 if(s.away?.kind==='dawnWorld'&&(!best||!(best as Cast).can))for(const c of duskglass(g)){if(Math.hypot(c.x-u.x,c.z-u.z)>R.reach||!(cross(c.x,c.z,g.height(c.x,c.z)-.3,g.height(c.x,c.z)+2.4,.7,.7,true,R.reach+1)<Infinity))continue;const full=glassOn(u)>=DAWN.carry||u.carry>0;best={deed:c.ripe&&!full?'glass':'name',word:full?'Hands full':c.ripe?'Break off duskglass':'Not ripe yet',can:c.ripe&&!full,id:c.cell};break;}
 // Arrows in the grass: near the feet of whoever looks down at them.
 if(bowman(u)&&arrowsOf(u)<QUIVER_RULES.full&&(!best||!(best as Cast).can))for(const f of s.fallenArrows??[]){const d=Math.hypot(f.x-u.x,f.z-u.z);if(d<R.reach&&f.n>=1&&cross(f.x,f.z,g.height(f.x,f.z)-.3,g.height(f.x,f.z)+.9,R.floor*.6,R.floor*.6,true,R.reach+1)<Infinity){best={deed:'arrows',word:`Pick up ${Math.floor(f.n)} arrow${f.n<2?'':'s'}`,can:true,id:-1};break;}}
 // Water before one's feet, looked down at.
 if(hands&&!best&&pitch<-.25){const t=Math.min(R.reach+1,(eye.y-g.waterAt(eye.x+dx*2,eye.z+dz*2))/-dy),x=eye.x+dx*t,z=eye.z+dz*t;if(t>0&&g.height(x,z)<g.waterAt(x,z)){const w=bankWork(g,u,x,z);if(w)best={deed:w.deed,word:w.word,can:true,id:-3,offer:w};}}
 if(hands&&!best&&pitch<-.6&&!s.away){const w=campWork(g,u);if(w)best={deed:w.deed,word:w.word,can:true,id:-4,offer:w};}
 return best;
}
function personSeen(g:Game,u:Unit,o:Unit,d:number):Cast{
 const name=o.name||(o.team===0?'':g.tribe(o.team)?.name)||'Stranger';
 if(o.team!==0&&g.isFoe(0,o.team)&&!o.prisoner&&d<=R.reach&&(u.militia||u.type!=='worker')&&(o.type==='worker'&&!o.militia&&!isDependent(g,o)||isRouted(o)||o.hp<=o.maxHp*PRISONER_RULES.beatenHealth)&&o.type!=='leader')return{deed:'take',word:'Take prisoner',can:true,id:o.id,unit:o};
 if(o.team===0||g.isFoe(0,o.team))return{deed:'name',word:o.team===0?name:g.tribe(o.team)?.name??'Enemy',can:false,id:o.id,unit:o};
 return{deed:'talk',word:'Talk to them',can:d<=R.talk&&meetableIssue(g,o)===null,id:o.id,unit:o};
}
/** Nobody under arms keeps the door of a hostile house. */
const unguarded=(g:Game,b:Building)=>!g.state.units.some(o=>o.team===b.team&&o.hp>0&&!o.prisoner&&!o.shelterId&&(o.militia||o.type!=='worker')&&Math.hypot(o.x-b.x,o.z-b.z)<b.w/2+9);
function houseSeen(g:Game,u:Unit,b:Building,hands:boolean,d:number):Cast{
 const name=b.ownCamp?'Camp':b.type==='temple'&&b.team!==0?'Temple':BUILDINGS[b.type]?.name??b.type,only:Cast={deed:'name',word:name,can:false,id:b.id,node:b};
 if(d<=R.reach&&TORCH.has(u)&&takesTorch(b)&&g.finished(b)&&!isBurning(g,b.id))return{deed:'fire',word:(kindlingOf(g,b.id)?'Go on with the fire':'Set fire to the '+name.toLowerCase()),can:true,id:b.id,node:b,offer:torchWork(g,u,b)};
 // before the door one goes in; the work of the house is taken up at any other side
 if(atDoor(g,u,b)&&canEnter(g,b)&&!isBurning(g,b.id)&&(b.team===0||!g.isFoe(0,b.team)||unguarded(g,b))&&!(u.carry>0&&atSupplyDrop(g,u)))return{deed:'enter',word:'Go in',can:true,id:b.id,node:b};
 if(b.team!==0&&g.isFoe(0,b.team)&&d<=R.reach+1&&!TORCH.has(u)&&takesTorch(b)&&g.finished(b)&&!canRob(b)&&!isBurning(g,b.id))return{...only,word:`${name} · T for a torch, then E burns it`};
 if(b.team!==0&&d<=R.reach&&canRob(b)&&!u.carry&&!Object.values(u.itemCargo??{}).some(n=>(n??0)>0)){const l=lootAt(g,u,b);return l?{deed:'steal',word:'Steal '+loadWords(l)+(g.isFoe(0,b.team)&&takesTorch(b)?' · T torch':''),can:true,id:b.id,node:b}:only;}
 if(b.team===0&&hands&&d<=R.reach&&isBurning(g,b.id)){const w=houseWork(g,u,b);if(w)return{deed:w.deed,word:w.word,can:true,id:b.id,node:b,offer:w};}
 if(b.team===0&&d<=R.reach&&g.finished(b)&&!(hands&&(u.carry>0||Object.values(u.itemCargo??{}).some(n=>(n??0)>0)))){const a=armOnRack(g,u,b.type);if(a)return{deed:'rack',word:rackTakeWords(a),can:true,id:b.id,node:b};}
 if(b.team!==0||!hands||d>R.reach)return only;
 if(!u.carry&&Object.values(u.itemCargo??{}).some(n=>(n??0)>0)&&['warehouse','townhall'].includes(b.type))return{deed:'store',word:'Put down the goods',can:true,id:b.id,node:b};
 if(hasConstructionWork(b)&&!b.plannedCost)return{deed:'build',word:'Build '+name.toLowerCase(),can:true,id:b.id,node:b};
 if(u.carry>0&&u.carryType&&atSupplyDrop(g,u))return{deed:'store',word:`Put down ${Math.round(u.carry)} ${u.carryType}`,can:true,id:b.id,node:b};
 if(b.type==='farm'&&g.finished(b))return{deed:'work',word:b.crop?.ripened?'Reap':'Work the field',can:true,id:b.id,node:b};
 const w=houseWork(g,u,b);if(w)return{deed:w.deed,word:w.word,can:true,id:b.id,node:b,offer:w};
 return only;
}
/** The torch is held to the house until it burns. Whoever of one's own stands by with nothing better to do holds theirs to it too. */
function torchWork(g:Game,u:Unit,b:Building):NonNullable<Seen['offer']>{
 let last=0;return{deed:'fire',word:'Set fire to it',begin:()=>{const why=willNotBurn(g,b);if(why){g.banner(why,2);return false;}last=g.state.time;return true;},busy:()=>{
  if(b.hp<=0||isBurning(g,b.id)||Math.hypot(u.x-b.x,u.z-b.z)>Math.hypot(b.w,b.d)/2+4)return false;const now=g.state.time,dt=Math.max(0,Math.min(.5,now-last));last=now;if(u.order!=='hold'){u.order='hold';u.target=null;}u.stationOnArrival=true;if(dt<=0)return true;
  const reach=Math.max(b.w,b.d)/2+7;for(const o of g.state.units)if(o!==u&&o.team===u.team&&o.hp>0&&!o.prisoner&&!o.boat&&!o.rout&&!o.withdraw&&(!o.target||o.target.kind==='building')&&!isDependent(g,o)&&(o.militia||o.type!=='worker')&&Math.hypot(o.x-b.x,o.z-b.z)<reach&&Math.hypot(o.vx,o.vz)<.6){o.facing=Math.atan2(b.x-o.x,b.z-o.z);o.workReason=KINDLE_WORDS;kindle(g,o.id,b,dt);if(isBurning(g,b.id))break;}
  if(isBurning(g,b.id)||kindle(g,u.id,b,dt)){if(b.team!==0){u.prowl={deed:'burn',building:b.id,owner:b.team,phase:'home',t:0};lookRound(g,u,b.team,'burn',4);}return false;}return !willNotBurn(g,b);}};
}
const CALL:ReadonlySet<Deed>=new Set<Deed>(['chop','quarry','mine','gather','fish','build','work','butcher']);
export const canCall=(s:Seen|null)=>!!s?.node&&s.can&&!s.offer&&CALL.has(s.deed);
/** "Over here!" The nearest villagers with nothing better to do come and work on what one looks at. Returns how many. */
export function callHands(g:Game,u:Unit,seen:Seen,most=3):number{
 if(!canCall(seen)||ironHandIssue(g,seen.node)!==null)return 0;
 const iron=isIronSeam(seen.node);
 const custodyGuards=iron?livePrisonerGuardIds(g.state.units):null;
 const free=g.state.units.filter(o=>o!==u&&o.team===u.team&&o.hp>0&&o.type==='worker'&&!o.prisoner&&!o.boat&&!o.militia&&!o.jobLock&&!isDependent(g,o)&&!o.emergency&&(o.order==='idle'||o.order==='gather'&&o.carry<=0||o.order==='hold'&&!o.stationOnArrival)&&Math.hypot(o.x-u.x,o.z-u.z)<70&&
  (!iron||availableToPlanner(o)&&!o.standingGuard&&!onGuardDuty(g,o)&&!custodyGuards?.has(o.id)&&!o.demobilizing&&!o.returnAfterCombat&&(o.order!=='gather'||o.node!==seen.node)));
 const l=free.sort((a,b)=>Number(a.order!=='idle')-Number(b.order!=='idle')||Math.hypot(a.x-u.x,a.z-u.z)-Math.hypot(b.x-u.x,b.z-u.z)).slice(0,most);if(!l.length)return 0;
 const picked=g.state.units.filter(o=>o.selected);for(const o of picked)o.selected=false;for(const o of l)o.selected=true;
 try{
  if(seen.deed==='build')return g.orderConstruction(seen.node as Building)?l.length:0;
  return g.issueGather(seen.node as ResourceNode|Building|Critter);
 }finally{for(const o of l)o.selected=false;for(const o of picked)o.selected=true;}
}
/** Set the hands to it. True when the person has begun (or is done at once). `begin` gives the ordinary rules their turn. */
export function doDeed(g:Game,u:Unit,seen:Seen,begin:()=>void):boolean{
 if(!seen.can)return false;
 if(seen.offer){if(!seen.offer.begin())return false;begin();return true;}
 if(seen.deed==='arrows'){
  const f=(g.state.fallenArrows??[]).filter(f=>f.n>=1&&Math.hypot(f.x-u.x,f.z-u.z)<R.reach).sort((a,b)=>Math.hypot(a.x-u.x,a.z-u.z)-Math.hypot(b.x-u.x,b.z-u.z))[0];if(!f)return false;
  const n=Math.min(Math.floor(f.n),QUIVER_RULES.full-arrowsOf(u));if(n<1)return false;giveArrows(u,n);f.n-=n;if(f.n<1)g.state.fallenArrows=g.state.fallenArrows!.filter(o=>o!==f);g.onSfx('drop',{x:u.x,z:u.z});return true;
 }
 if(seen.deed==='glass'){const c=duskglass(g).find(c=>c.cell===seen.id);return !!c&&pickGlass(g,u,c);}
 if(seen.deed==='arm'){const m=meant.get(u),a=m&&(g.state as {fallenArms?:unknown[]}).fallenArms?.includes(m)?m:armNear(g,u.x,u.z,R.reach);if(!a||!takeArm(g,u,a))return false;armNow(u);g.onSfx('drop',{x:u.x,z:u.z});return true;}
 if(seen.deed==='rack'){if(!takeFromRack(g,u,(seen.node as Building).type))return false;armNow(u);g.onSfx('drop',{x:u.x,z:u.z});return true;}
 if(seen.deed==='flag'){const r=raiseFlag(g,u,seen.id);if(!r)return false;g.onSfx('fight:horn',{x:u.x,z:u.z});g.banner(r,4);return true;}
 if(seen.deed==='take'){const o=seen.unit!,was=u.conflictIntent;u.conflictIntent='capture';const r=acceptPrisonerSurrender(g,o,u.team,true);if(was)u.conflictIntent=was;else delete u.conflictIntent;g.banner(r.accepted?`${o.name||'The prisoner'} walks with you. Lead them home`:r.reason,3);return r.accepted;}
 if(!seen.node)return false;
 if(seen.deed==='steal'){
  const b=seen.node as Building;const l=takeLoad(g,u,b);if(!l)return false;g.onSfx('drop',{x:u.x,z:u.z});
  if(b.team!==0){u.prowl={deed:'steal',building:b.id,owner:b.team,phase:'home',t:0};lookRound(g,u,b.team,u.prowl.deed,4);}return true;
 }
 if(seen.deed==='store'&&!u.carry){begin();return beginLootReturn(g,u,0);}
 // Orders go to whoever is picked: that is this one person, for the length of the order.
 const picked=g.state.units.filter(o=>o.selected);for(const o of picked)o.selected=false;u.selected=true;
 try{
  if(seen.deed==='store'){begin();u.order='return';u.node=null;return true;}
  if(seen.deed==='build'){if(!g.orderConstruction(seen.node as Building))return false;}
  else if(!g.issueGather(seen.node as ResourceNode|Building|Critter))return false;
  if(u.order==='hold'||u.order==='idle')return false;
  begin();return true;
 }finally{for(const o of g.state.units)o.selected=false;for(const o of picked)o.selected=true;}
}
