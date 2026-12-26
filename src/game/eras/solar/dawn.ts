/** DUSKGLASS. One world hardly turns. Along the line where its night ends a crystal grows out of the ground, for a few minutes only: the frost feeds it, the first light ripens it, and the full Sun bursts it.
 *  Whoever wants it goes out to the line, walks with it, and comes home before the burning side or the frozen side takes them. No ship can hold its course to another star without it (colony.ts STARS).
 *  Where the line stands and where crystals grow follows from the seed and the clock; only what was picked is kept in the save. */
import type {Game} from '../../sim';
import type {GameState,Unit} from '../../types';
import {registerStateSanitizer,registerTickHook} from '../../extensions';
import {isDependent} from '../../settlement';
import {hasTaskCommitment} from '../../workCommitments';
import {markFatal} from '../../losses';
import {registerCardNote} from '../hooks';
import {registerChoices} from '../choices';
import {itemsOf} from '../future';
import {OWN_HAND} from '../../ownHand';
import {landformsOf,stormNow} from './ground';
export const DAWN={/** seconds the line takes across the map, and how far beyond both edges it goes */cross:2100,over:140,cell:30,/** share of the cells that bear one */some:.42,
 /** metres ahead of the line at which a crystal shows, where it is ripe, and how far behind the line it bursts */shows:85,ripe:26,bursts:46,/** seconds of work, crystals to a carrier, glass from one */work:5,carry:3,gives:1,reach:2.6,
 /** beyond this many metres the Sun burns and the night freezes; share of health a second; no harm this near the hall */burn:75,freeze:170,burnRate:.012,freezeRate:.005,shade:55,/** glass in the wind */storm:.006,crew:6,every:.5,far:460} as const;
const D=DAWN;
export type Dawn={/** the harvest is on */go?:boolean;chosen?:boolean;/** passes of the line, and the cells picked in this one */pass:number;got:number[];all:number};
type A=NonNullable<GameState['away']>&{dawn?:Dawn};
const awayOf=(s:Pick<GameState,'away'>)=>s.away?.kind==='dawnWorld'?s.away as A:undefined;
const hash=(a:number,b:number,c:number)=>{let h=Math.imul(a^0x51ed270b,0x85ebca6b)^Math.imul(b+0x2545f491,0xc2b2ae35)^Math.imul(c+0x9e3779b1,0x27d4eb2f);h=Math.imul(h^(h>>>15),0x2c1b3c6d);return((h^(h>>>13))>>>0)/4294967296;};
/** Where the line stands now: it comes from the east (+x), and everything east of it lies in the Sun. */
export function dawnLine(g:Pick<Game,'world'>&{state:Pick<GameState,'time'>}):{x:number;pass:number}{const w=g.world.size+2*D.over,t=g.state.time/D.cross;return{x:g.world.size/2+D.over-(t-Math.floor(t))*w,pass:Math.floor(t)};}
/** Metres into the day (above 0) or into the night (below 0). */
export const intoDay=(g:Game,x:number)=>x-dawnLine(g).x;
export type Glass={cell:number;x:number;z:number;/** 0 a splinter to 1 ripe */grown:number;ripe:boolean};
/** Every crystal that stands now. */
export function duskglass(g:Game):Glass[]{
 const a=awayOf(g.state);if(!a)return [];const {x:line,pass}=dawnLine(g),n=Math.floor(g.world.size/D.cell),half=g.world.size/2,out:Glass[]=[],got=a.dawn?.pass===pass?new Set(a.dawn.got):undefined,s=g.state.seed|0;
 for(let i=Math.max(0,Math.floor((line-D.shows+half)/D.cell)-1);i<=Math.min(n-1,Math.floor((line+D.bursts+half)/D.cell)+1);i++)for(let j=0;j<n;j++){
  const cell=j*n+i;if(hash(s,cell,pass)>D.some||got?.has(cell))continue;const x=-half+(i+.15+.7*hash(s,cell,pass+101))*D.cell,z=-half+(j+.15+.7*hash(s,cell,pass+202))*D.cell,d=x-line;if(d<-D.shows||d>D.bursts||Math.abs(x)>half-10||Math.abs(z)>half-10)continue;
  if(landformsOf(g).some(f=>Math.hypot(f.x-x,f.z-z)<f.r+1.5))continue;out.push({cell,x,z,grown:Math.min(1,(d+D.shows)/(D.shows-D.ripe)),ripe:d>=-D.ripe});
 }
 return out;
}
const mine=(a:A,pass:number):Dawn=>{const d=a.dawn??={pass,got:[],all:0};if(d.pass!==pass){d.pass=pass;d.got=[];}return d;};
/** Break it off and take it along. */
export function pickGlass(g:Game,u:Unit,c:Glass):boolean{
 const a=awayOf(g.state);if(!a||!c.ripe||Math.hypot(u.x-c.x,u.z-c.z)>D.reach+1)return false;const d=mine(a,dawnLine(g).pass);if(d.got.includes(c.cell))return false;const has=(u.itemCargo as Record<string,number>|undefined)?.duskglass??0;if(u.carry>0||has>=D.carry)return false;
 d.got.push(c.cell);d.all++;u.itemCargo={...(u.itemCargo??{}),duskglass:has+D.gives} as Unit['itemCargo'];g.addFloater(u.x,u.y+2,u.z,'Duskglass','#ffd9a8');g.onSfx('place',{x:c.x,z:c.z});return true;
}
export const glassOn=(u:Unit)=>(u.itemCargo as Record<string,number>|undefined)?.duskglass??0;
const able=(g:Game,u:Unit)=>u.team===0&&u.hp>u.maxHp*.6&&u.type==='worker'&&!u.prisoner&&!u.jobLock&&!u.carry&&!u.selected&&!OWN_HAND.is(g,u)&&!isDependent(g,u)&&!hasTaskCommitment(u);
type Out={goal?:number;t:number};
const crews=new WeakMap<Game,Map<number,Out>>(),looked=new WeakMap<Game,number>();
const walk=(g:Game,u:Unit,x:number,z:number,why:string)=>{const s=g.nearestWalk(u,x,z)??{x,z};if(u.order!=='move'||Math.hypot(u.tx-s.x,u.tz-s.z)>1.5){u.order='move';u.tx=s.x;u.tz=s.z;g.invalidateRoute(u);}u.target=null;u.node=null;u.jobLock=true;u.stationOnArrival=true;u.workReason=why;};
const free=(u:Unit)=>{u.jobLock=false;u.stationOnArrival=undefined;u.order='idle';u.workReason='Back from the dawn';};
function deliver(g:Game,u:Unit){const n=glassOn(u);if(n>0){const it=itemsOf(g,0);it.duskglass=(it.duskglass??0)+n;delete (u.itemCargo as Record<string,number>).duskglass;if(!Object.keys(u.itemCargo!).length)u.itemCargo=undefined;g.banner(`${it.duskglass} duskglass in store`,3);}}
registerTickHook('away:dawn',g=>{
 const a=awayOf(g.state);if(!a?.at)return;const now=g.state.time,last=looked.get(g)??now;if(now-last<D.every&&now>=last){if(!looked.has(g))looked.set(g,now);return;}looked.set(g,now);const dt=Math.min(2,Math.max(0,now-last)),line=dawnLine(g),d=mine(a,line.pass),home=a.at,storm=stormNow(g.state);
 // Sun, frost and flying glass, for whoever is out in them
 for(const u of g.state.units){if(u.team!==0||u.hp<=0||u.shelterId)continue;const out=Math.hypot(u.x-home.x,u.z-home.z)>D.shade;if(!out){if(glassOn(u)>0&&(OWN_HAND.is(g,u)||!crews.get(g)?.has(u.id))&&Math.hypot(u.x-home.x,u.z-home.z)<14)deliver(g,u);continue;}
  const s=u.x-line.x,hurt=(s>D.burn?D.burnRate*Math.min(2,(s-D.burn)/60):s<-D.freeze?D.freezeRate*Math.min(2,(-D.freeze-s)/100):0)+storm*D.storm;if(hurt<=0)continue;u.hp-=u.maxHp*hurt*dt;if(u.hp<=0){u.hp=0;markFatal(u,'other');g.banner(`${u.name||'Somebody'} did not come back from the ${s>0?'burning':'frozen'} side`,6);}}
 const on=d.go??(g.state.autoWorkEnabled===true);let crew=crews.get(g);if(!crew)crews.set(g,crew=new Map());for(const id of [...crew.keys()]){const u=g.state.units.find(o=>o.id===id);if(!u||u.hp<=0||u.selected||OWN_HAND.is(g,u)){crew.delete(id);if(u&&u.hp>0)u.jobLock=false;}}
 const ripe=on&&storm<.25?duskglass(g).filter(c=>Math.hypot(c.x-home.x,c.z-home.z)<D.far):[];
 if(on&&ripe.length&&crew.size<Math.min(D.crew,Math.ceil(g.popNow(0)/4)))for(const u of g.state.units){if(crew.size>=Math.min(D.crew,Math.ceil(g.popNow(0)/4)))break;if(able(g,u)&&!crew.has(u.id)){g.interruptMission(u);crew.set(u.id,{t:0});}}
 const taken=new Set([...crew.values()].map(o=>o.goal));
 for(const [id,o] of crew){const u=g.state.units.find(q=>q.id===id)!,full=glassOn(u)>=D.carry,back=!on||storm>=.25||full||u.hp<u.maxHp*.55||u.x-line.x>D.burn-12||!ripe.length;let c=back?undefined:ripe.find(q=>q.cell===o.goal);
  if(!back&&!c){taken.delete(o.goal);c=ripe.filter(q=>!taken.has(q.cell)&&g.workBoard.connected(g,u.x,u.z,q.x,q.z)).sort((p,q)=>Math.hypot(p.x-u.x,p.z-u.z)-Math.hypot(q.x-u.x,q.z-u.z))[0];o.goal=c?.cell;o.t=0;if(c)taken.add(c.cell);}
  if(!c){if(Math.hypot(u.x-home.x,u.z-home.z)<13){deliver(g,u);if(!on||!ripe.length||storm>=.25||u.hp<u.maxHp*.55){crew.delete(id);free(u);}}else walk(g,u,home.x+5,home.z+8,glassOn(u)?'Bringing duskglass home':'Hurrying home before the Sun');continue;}
  if(Math.hypot(u.x-c.x,u.z-c.z)>D.reach){walk(g,u,c.x+1,c.z,'Walking with the dawn');continue;}
  u.order='hold';u.jobLock=true;u.facing=Math.atan2(c.x-u.x,c.z-u.z);u.workReason=c.ripe?'Cutting duskglass':'Waiting for the light';if(!c.ripe)continue;o.t+=dt;if(o.t>=D.work){pickGlass(g,u,c);o.goal=undefined;o.t=0;}
 }
});
registerChoices('dawn',{list:(g,b)=>{const a=awayOf(g.state);if(!a||b.type!=='townhall')return [];const on=a.dawn?.go??(g.state.autoWorkEnabled===true);return[{answer:on?'stay':'go',label:on?'Call the glass cutters home':'Send people out to follow the dawn'}];},
 run:(g,_b,k)=>{const a=awayOf(g.state);if(!a)return{ok:false,reason:'Not here'};mine(a,dawnLine(g).pass).go=k==='go';return{ok:true,reason:k==='go'?'They walk with the dawn':'They come home'};}});
registerCardNote('away:dawn',(g,b)=>{const a=awayOf(g.state);if(!a?.at||b.type!=='townhall')return null;const m=Math.round(a.at.x-dawnLine(g).x);return `${Math.floor(itemsOf(g,0).duskglass??0)} duskglass in store · ${m<0?`dawn comes in ${Math.round(-m/((g.world.size+2*D.over)/D.cross))}s`:`the Sun has been up for ${Math.round(m/((g.world.size+2*D.over)/D.cross))}s`}`;});
registerStateSanitizer('away:dawn',s=>{const a=s.away as A|undefined,d=a?.dawn as Dawn|undefined;if(!a||d===undefined)return;const n=(v:unknown)=>typeof v==='number'&&Number.isFinite(v)&&v>=0;if(!d||!n(d.pass)||!Array.isArray(d.got)){delete a.dawn;return;}a.dawn={pass:Math.floor(d.pass),got:d.got.filter(v=>Number.isSafeInteger(v)&&v>=0).slice(0,4000),all:n(d.all)?d.all:0,...(typeof d.go==='boolean'?{go:d.go}:{})};});
