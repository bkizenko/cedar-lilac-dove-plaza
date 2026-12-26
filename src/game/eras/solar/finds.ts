/** WHAT IS OUT THERE. On every other world a few places are worth walking to: old ice, a tunnel the lava left, metal that fell from the sky. Which places and what they hold follow from the seed and the kind of world.
 *  Somebody has to go and stand there; on a world of cloud a probe goes instead. Each find eases life in the town. Sources: docs/eras/solar.md, "Going to look". */
import type {Game} from '../../sim';
import type {Unit} from '../../types';
import {registerStateSanitizer,registerTickHook} from '../../extensions';
import {isDependent} from '../../settlement';
import {hasTaskCommitment} from '../../workCommitments';
import {lifeEvent} from '../../communities';
import {registerCardNote} from '../hooks';
import {registerChoices} from '../choices';
import {itemsOf,stock} from '../future';
import {afloatKind,landformsOf} from './ground';
import {flareNow,hardOf,trialsOf} from './trials';
import type {WorldKind} from './system';

export type FindId='ice'|'tunnel'|'metal'|'gas'|'traces'|'warm'|'glow';
export type Finds={/** places seen, by number */seen:number[];/** clean ice found: the ice works give more */ice:number;/** who is on the way */who?:{id:number;place:number;until:number};/** no probe before this */probe?:number};
export const FINDS:Readonly<Record<FindId,string>>={
 ice:'Old, clean ice lies close under the ground here. The ice works will give more water',tunnel:'A tunnel that lava left, as high as a hall. Homes in it are safe from rays, heat and cold',metal:'A lump of iron that fell from the sky',
 gas:'Gas is caught under the rock here, and most of it is nitrogen',traces:'Patterns in the old mud, like mats that grew. If this was life, it is long gone. The gardeners learn from it',
 warm:'The ground is warm here, and the heat can be led to the homes',glow:'Rock that still gives off heat of its own: ore for the reactor',
};
export const FINDS_OF:Readonly<Record<WorldKind,readonly FindId[]>>={
 dustMoon:['ice','tunnel','metal','ice'],iceMoon:['ice','gas','metal','warm'],fireMoon:['tunnel','warm','metal','ice'],redDesert:['tunnel','ice','traces','metal'],furnace:['ice','tunnel','metal','glow'],
 greenhouse:['gas','ice','metal'],saltWorld:['traces','ice','tunnel','metal'],dwarf:['ice','metal','gas','glow'],frozenSea:['warm','ice','traces','glow'],hazeMoon:['ice','gas','warm','traces'],geyserMoon:['warm','ice','traces','gas'],
 dawnWorld:['ice','tunnel','metal','traces'],gasGiant:['gas','ice','metal'],iceGiant:['gas','ice','ice'],
};
export const LOOK={near:58,far:340,apart:75,reach:9,every:3,/** seconds an outing may take */outing:700,/** under Auto: people it takes, and the rest between two outings */crew:10,rest:260,/** probe */probe:2,probeRest:180,iceGain:.35,gas:16,iron:70,parts:4,soil:.06} as const;
const hash=(a:number,b:number)=>{let h=Math.imul(a^0x2f6b1a3d,0x85ebca6b)^Math.imul(b+0x3c6ef35f,0xc2b2ae35);h=Math.imul(h^(h>>>15),0x2c1b3c6d);return((h^(h>>>13))>>>0)/4294967296;};
export type Place={n:number;x:number;z:number;r:number;find:FindId};
export const findsOf=(g:Game):Finds|undefined=>g.state.away?(g.state.away.finds??={seen:[],ice:0}):undefined;
/** The places of this map, always the same ones. On a world of cloud they are only numbers for the probes. */
export function placesOf(g:Game):readonly Place[]{
 const a=g.state.away;if(!a?.kind||!a.at)return [];const list=FINDS_OF[a.kind];if(afloatKind(a.kind))return list.map((find,n)=>({n,x:a.at!.x,z:a.at!.z,r:0,find}));
 const s=g.state.seed|0,out:Place[]=[],rows=landformsOf(g).map((f,i)=>({f,d:Math.hypot(f.x-a.at!.x,f.z-a.at!.z),k:hash(s,i)})).filter(q=>q.f.kind!=='cloud'&&q.d>LOOK.near+q.f.r&&q.d<LOOK.far).sort((p,q)=>p.k*200+p.d-q.k*200-q.d);
 for(const {f} of rows){if(out.length>=list.length)break;if(out.every(p=>Math.hypot(p.x-f.x,p.z-f.z)>LOOK.apart))out.push({n:out.length,x:f.x,z:f.z,r:f.r,find:list[out.length]});}
 return out;
}
const WIND=['north','north-east','east','south-east','south','south-west','west','north-west'];
export const whereOf=(g:Game,p:{x:number;z:number})=>{const h=g.state.away!.at!,dx=p.x-h.x,dz=p.z-h.z;return `${Math.round(Math.hypot(dx,dz)/10)*10} m ${WIND[((Math.round(Math.atan2(dx,-dz)/(Math.PI/4))%8)+8)%8]}`;};
export function unseen(g:Game):Place[]{const f=findsOf(g),h=g.state.away?.at;return f&&h?placesOf(g).filter(p=>!f.seen.includes(p.n)).sort((p,q)=>Math.hypot(p.x-h.x,p.z-h.z)-Math.hypot(q.x-h.x,q.z-h.z)||p.n-q.n):[];}
/** Somebody stands there and sees what it is. */
export function discover(g:Game,p:Place){
 const a=g.state.away!,f=findsOf(g)!;if(f.seen.includes(p.n))return false;f.seen.push(p.n);const t=g.tribe(0),it=itemsOf(g,0),h=hardOf(g.state),done=(...l:('rays'|'heat'|'cold')[])=>{for(const k of l)if(trialsOf(g.state).includes(k))h.done[k]=true;};
 if(p.find==='ice')f.ice++;else if(p.find==='tunnel')done('rays','heat','cold');else if(p.find==='warm')done('cold');else if(p.find==='metal'){t.iron=(t.iron||0)+LOOK.iron;it.steel=(it.steel??0)+LOOK.parts;}
 else if(p.find==='gas')a.town.nitrogen+=LOOK.gas;else if(p.find==='traces')a.town.loops.soil=Math.min(.99,a.town.loops.soil+LOOK.soil);else it.fuelRod=(it.fuelRod??0)+2;
 g.banner(FINDS[p.find],9);lifeEvent(g,0,FINDS[p.find],p.x,p.z);return true;
}
const free=(g:Game,u:Unit)=>u.team===0&&u.hp>u.maxHp*.6&&u.type==='worker'&&!u.prisoner&&!u.jobLock&&!u.carry&&!u.selected&&!isDependent(g,u)&&!hasTaskCommitment(u)&&(hardOf(g.state).dose[String(u.id)]??0)<.3;
function spotBy(g:Game,u:{x:number;z:number},p:Place){const a0=Math.atan2(u.z-p.z,u.x-p.x);for(const r of [p.r+2.5,p.r+5,p.r+8])for(let i=0;i<16;i++){const a=a0+(i%2?1:-1)*Math.ceil(i/2)*Math.PI/8,x=p.x+Math.cos(a)*r,z=p.z+Math.sin(a)*r;if(g.walkable(x,z)&&g.workBoard.connected(g,u.x,u.z,x,z))return{x,z};}return null;}
export function outingIssue(g:Game,p:Place|undefined):string|null{
 const f=findsOf(g),a=g.state.away;if(!f||!a||!p)return 'Everything near has been seen';if(f.who)return 'Somebody is out already';
 if(afloatKind(a.kind))return stock(g,0,'steel')<LOOK.probe?`Needs ${LOOK.probe} parts`:g.state.time<(f.probe??0)?'The last probe is still falling':null;
 if(flareNow(g.state)!==null)return 'Not in a storm on the Sun';return g.state.units.some(u=>free(g,u))?null:'Nobody is free to go';
}
export function goAndLook(g:Game,p:Place):boolean{
 if(outingIssue(g,p))return false;const f=findsOf(g)!;
 if(afloatKind(g.state.away!.kind)){itemsOf(g,0).steel=stock(g,0,'steel')-LOOK.probe;f.probe=g.state.time+LOOK.probeRest;return discover(g,p);}
 for(const u of g.state.units.filter(u=>free(g,u)).sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z)||a.id-b.id).slice(0,4)){
  const s=spotBy(g,u,p);if(!s)continue;g.interruptMission(u);u.order='move';u.tx=s.x;u.tz=s.z;u.target=null;u.node=null;u.job=null;u.jobLock=true;u.stationOnArrival=true;u.workReason='Going to see what is there';g.invalidateRoute(u);f.who={id:u.id,place:p.n,until:g.state.time+LOOK.outing};return true;}
 return false;
}
function comeHome(g:Game,f:Finds){const u=f.who&&g.state.units.find(q=>q.id===f.who!.id&&q.hp>0),h=g.state.away!.at!;delete f.who;if(!u)return;u.jobLock=false;u.stationOnArrival=false;if(u.order==='move'||u.order==='hold'){u.order='move';u.tx=h.x+5;u.tz=h.z+7;u.workReason='Coming home with news';g.invalidateRoute(u);}}
const at=new WeakMap<Game,{look:number;out:number}>();
registerTickHook('away:finds',g=>{
 const a=g.state.away;if(!a?.kind)return;const now=g.state.time;let k=at.get(g);if(!k||now<k.look-LOOK.every*2)at.set(g,k={look:now,out:now+LOOK.rest});if(now<k.look)return;k.look=now+LOOK.every;
 const f=findsOf(g)!,rest=unseen(g);if(!afloatKind(a.kind))for(const p of rest)if(g.state.units.some(u=>u.team===0&&u.hp>0&&Math.hypot(u.x-p.x,u.z-p.z)<p.r+LOOK.reach))discover(g,p);
 if(f.who){const u=g.state.units.find(q=>q.id===f.who!.id);if(!u||u.hp<=0||f.seen.includes(f.who.place)||now>f.who.until||u.order!=='move'&&u.order!=='hold')comeHome(g,f);k.out=now+LOOK.rest;return;}
 if(g.state.autoWorkEnabled&&now>=k.out&&g.popNow(0)>=LOOK.crew&&!g.isNight()){k.out=now+LOOK.rest;const p=unseen(g)[0];if(p&&stock(g,0,'steel')>=LOOK.probe+4)goAndLook(g,p);}
});
registerCardNote('away:finds',(g,b)=>{if(b.type!=='townhall'||b.team!==0||!g.state.away?.kind)return null;const all=placesOf(g).length,n=findsOf(g)!.seen.length;return all?`Places seen: ${n} of ${all}`:null;});
registerChoices('finds',{list:(g,b)=>{const p=b.type==='townhall'&&g.state.away?.kind?unseen(g)[0]:undefined;return p?[{answer:String(p.n),label:afloatKind(g.state.away!.kind)?`Drop a probe into the clouds (${LOOK.probe} parts)`:`Send somebody to look, ${whereOf(g,p)}`,blocked:outingIssue(g,p)}]:[];},
 run:(g,_b,n)=>{const p=unseen(g).find(p=>String(p.n)===n);if(!p)return{ok:false,reason:'That has been seen'};const why=outingIssue(g,p);return why?{ok:false,reason:why}:goAndLook(g,p)?{ok:true,reason:afloatKind(g.state.away?.kind)?'The probe is falling':'Somebody is on the way'}:{ok:false,reason:'There is no way there on foot'};}});
registerStateSanitizer('away:finds',s=>{const a=s.away,f=a?.finds as Finds|undefined;if(!a||f===undefined)return;if(!f||!Array.isArray(f.seen)){delete a.finds;return;}f.seen=[...new Set(f.seen.filter(n=>Number.isSafeInteger(n)&&n>=0&&n<16))];f.ice=Number.isFinite(f.ice)?Math.max(0,Math.min(8,f.ice)):0;if(f.who&&![f.who.id,f.who.place,f.who.until].every(Number.isFinite))delete f.who;if(f.probe!==undefined&&!Number.isFinite(f.probe))delete f.probe;});
