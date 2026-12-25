/** What a country offers, as far as a people's own eyes have seen: read from the ground its scouts have walked, never from the whole map.
 * Home is measured by the same yardstick, so that leaving can be weighed against staying. Facts only; what they are worth is the ruler's affair. */
import type {Game} from '../sim';
import type {Unit} from '../types';
import {LODE_MIN_AGE,type LodeKind} from '../ladder/tinLode';
import {saltHeld,saltNeed} from '../ladder/saltUses';
import {rivalKnowsFn} from '../rivalDevelopment';
import {knownSettlementSite} from '../barter';
import {habitatAt,soilQuality} from '../ecology';
import {settlementGround,settlementWater} from '../settlements/siteQuality';
import {reserveSeconds} from '../settlement';
import {shoreBy} from '../settlements/overseas';

export const LAND={reach:55,lodeReach:110,apart:140,clear:120,farthest:760,step:48,fishPerHead:260,foragePerHead:9,sites:5,every:90} as const;
type P={x:number;z:number};
/** People its fields could feed and its wild food could feed; ore, tin, stone and timber in the ground; whether boats can lie there. */
export type Offer=P&{land:number;wild:number;ore:number;tin:number;stone:number;wood:number;water:boolean;/** no dry way leads there, a ship does */sea?:true;away:number;best:string;/** worth of the salt, silver, dye, marble and the like a people of this age, or nearly, could sell */rich:number};
/** Which deposits this age or the next can use. What each is worth to dig, in goods. */
const RICHES:Partial<Record<LodeKind,readonly [string,number]>>={gold:['gold',6],silverLead:['silver',4],brine:['salt',2],resinPine:['pitch',1.5],hemp:['hemp',1.5],sulphur:['sulphur',2],woad:['blue dye',2],murex:['purple dye',5],marble:['marble',2],alum:['alum',3],sand:['glass sand',1.5],gall:['ink galls',1.5],coal:['coal',3]};
const near=(a:P,b:P,r:number)=>(a.x-b.x)**2+(a.z-b.z)**2<=r*r;
const sum=(l:readonly (P&{amount:number})[]|undefined,p:P,r:number,knows:(x:number,z:number)=>boolean)=>{let n=0;for(const q of l??[])if(q.amount>0&&near(q,p,r)&&knows(q.x,q.z))n+=q.amount;return n;};
export function offerOf(g:Game,team:number,p:P,home:P,metal:'copper'|'iron',knows:(x:number,z:number)=>boolean):Offer{
 const s=g.state,L=LAND,ground=settlementGround(g,p,knows),yieldOf=habitatAt(g,p.x,p.z).crops*(.65+soilQuality(g,p.x,p.z)*.5);
 const fish=sum(s.fish,p,L.reach+15,knows)/L.fishPerHead,forage=sum(s.forage,p,L.reach,knows)/L.foragePerHead,game=s.wildlife.filter(a=>a.hp>0&&near(a,p,90)&&knows(a.x,a.z)).length*.35;
 const ore=sum(s[metal],p,L.lodeReach,knows),tin=sum(s.lodes?.filter(l=>l.kind==='tin'),p,L.lodeReach,knows),land=Math.min(16,ground.open*1.1)*yieldOf,wild=Math.min(12,fish)+Math.min(5,forage)+Math.min(4,game);
 const age=g.tribe(team)?.age??0,riches:[string,number][]=[];for(const k of Object.keys(RICHES) as LodeKind[]){if(LODE_MIN_AGE[k]>age+1)continue;const n=sum(s.lodes?.filter(l=>l.kind===k),p,L.lodeReach,knows);if(n>0)riches.push([RICHES[k]![0],RICHES[k]![1]*(k==='brine'?1+Math.min(1,Math.max(0,saltNeed(g,team)-saltHeld(g,team))/12):1)*Math.min(1,n/12)*(LODE_MIN_AGE[k]>age?.5:1)]);}const rich=riches.reduce((a,b)=>a+b[1],0);
 const gifts:[string,number][]=[...riches.map(([k,n]):[string,number]=>[k,n/2]),['fish',Math.min(12,fish)/4],[metal,Math.min(60,ore)/15],['tin',Math.min(30,tin)/6],['good soil',land/8],['wild food and game',(Math.min(5,forage)+Math.min(4,game))/5]];
 return{x:p.x,z:p.z,land,wild,ore,tin,rich,stone:sum(s.stones,p,L.reach,knows),wood:s.trees.filter(t=>t.amount>0&&near(t,p,L.reach)).length,water:!!settlementWater(g,p,team,knows),away:Math.hypot(p.x-home.x,p.z-home.z),best:gifts.filter(x=>x[1]>=.6).sort((a,b)=>b[1]-a[1]).slice(0,2).map(x=>x[0]).join(' and ')||'open ground'};
}
const cache=new WeakMap<Game,Map<number,{at:number;state:object;offers:Offer[];home:Offer}>>();
/** What was found when the country was last looked over; nothing is looked at anew. */
export const lastSurvey=(g:Game,team:number)=>{const r=cache.get(g)?.get(team);return r?.state===g.state?r:undefined;};
/** The places worth talking about, no two of them neighbours, and home beside them. Looked over now and then, not every moment. */
export function survey(g:Game,team:number,home:P,walkers:readonly Unit[],metal:'copper'|'iron'):{home:Offer;offers:Offer[]}{
 let m=cache.get(g);if(!m)cache.set(g,m=new Map());const old=m.get(team),now=g.state.time;if(old&&old.state===g.state&&now>=old.at&&now-old.at<LAND.every)return old;
 const knows=team===0?(x:number,z:number)=>g.exploredAt(x,z):rivalKnowsFn(g,team),halls=g.state.buildings.filter(b=>b.hp>0&&b.type==='townhall'),others=g.state.tribes.filter(t=>t&&t.id!==team&&t.alive).map(t=>knownSettlementSite(g,t.id,team)).filter((x):x is NonNullable<typeof x>=>!!x);
 const L=LAND,fed=reserveSeconds(g,team)>=600,half=g.world.size/2,all:Offer[]=[],n=Math.floor(L.farthest/L.step);
 for(let i=-n;i<=n;i++)for(let j=-n;j<=n;j++){
  const p={x:home.x+i*L.step,z:home.z+j*L.step},d=Math.hypot(p.x-home.x,p.z-home.z);
  if(d<L.apart||d>L.farthest||Math.abs(p.x)>half-20||Math.abs(p.z)>half-20||!knows(p.x,p.z)||g.height(p.x,p.z)<g.waterAt(p.x,p.z)+.6)continue;
  if(halls.some(h=>h.team===team&&near(h,p,L.apart))||others.some(o=>near(o,p,L.clear)))continue;
  const dry=walkers.some(u=>g.workBoard.connected(g,u.x,u.z,p.x,p.z));if(!dry&&(!walkers.length||!g.walkable(p.x,p.z)))continue;
  const o=offerOf(g,team,p,home,metal,knows);if(!dry)o.sea=true;if((o.water||g.state.survivalVersion!==1)&&o.land+o.wild>=(fed&&(o.ore>=60||o.tin>=30||o.rich>=2)?1.5:5))all.push(o); // ore country can be poor in food when home can feed its diggers
 }
 // the best few of different kinds: a fishing shore, an ore hill and a broad valley are not rivals until a ruler compares them
 const offers:Offer[]=[],take=(f:(o:Offer)=>number)=>{for(const o of all.filter(q=>f(q)>0&&!offers.some(x=>near(x,q,L.apart))).sort((a,b)=>f(b)-f(a)).slice(0,6)){if(offers.length>=L.sites)return;if(o.sea&&!shoreBy(g,team,o))continue;offers.push(o);return;}};
 take(o=>o.land+o.wild-o.away/90);take(o=>o.wild-o.away/120);take(o=>o.ore-o.away/12);take(o=>o.tin-o.away/40);take(o=>o.rich-o.away/150);take(o=>o.land-o.away/120);
 const r={at:now,state:g.state,offers,home:offerOf(g,team,home,home,metal,knows)};m.set(team,r);return r;
}
