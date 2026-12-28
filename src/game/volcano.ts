/** THE BURNING MOUNTAIN. The maps have young volcanoes (mapgen/geology); now and then one wakes. It smokes first, so whoever lives there can go. Then lava runs down by the steepest way and burns what stands in it, and ash falls downwind: this year's crops die under it.
 *  Later the ash is the best soil there is, for many years: that is why people come back to such mountains. The same for every people.
 *  Sources: US Geological Survey, Volcano Hazards Program (ash fall, lava flows); soils on young ash: USDA Natural Resources Conservation Service, Andisols. */
import type {Game} from './sim';
import type {Unit} from './types';
import {registerFarmYieldModifier,registerStateSanitizer,registerTickHook} from './extensions';
import {yearSecondsOf} from './calendarPacing';
import {hash32} from './rulerCore';
import {lifeEvent} from './communities';
import {markBurst} from './guns/flight';
import {wreck} from './eras/strikes';
import {markFatal} from './losses';
import {gridFireOn,igniteGridAt} from './forces/fireGrid';
import {windHere} from './forces/wind';
export type Eruption={x:number;z:number;R:number;/** it smokes from here on */at:number;/** it breaks out */out:number;until:number;/** 0..1 */size:number;/** where the wind takes the ash */to:number;/** the way the lava goes, x and z by turns */way:number[]};
export type VolcanoState={v:1;next:number;n:number;last:Eruption[]};
export const VOLCANO={/** years to the first one, and between two */first:[2,6] as const,again:[5,13] as const,/** seconds of smoke before it breaks out, and seconds it lasts */warns:75,lasts:110,
 step:3,most:64,/** metres of lava a second */pace:1.9,wide:4.5,hot:70,/** metres the ash falls thick, downwind and against the wind */ash:190,against:70,cropLoss:.95,roofs:.22,
 /** the good years: when they begin and end, in years after it, and how much more grows */good:{from:1,full:2,until:18,more:.4},runs:34,keeps:4} as const;
const V=VOLCANO,st=(g:Pick<Game,'state'>)=>g.state as Game['state']&{volcano?:VolcanoState};
type Mark={tag:string;x:number;z:number;radius:number};
export const volcanoSites=(g:Pick<Game,'world'>):Mark[]=>((g.world as {mapgen?:{geology?:{landmarks?:Mark[]}}}).mapgen?.geology?.landmarks??[]).filter(l=>l.tag==='volcanic-cone'||l.tag==='caldera');
export const eruptionsOf=(g:Pick<Game,'state'>):readonly Eruption[]=>st(g).volcano?.last??[];
export const eruptingNow=(g:Pick<Game,'state'>):Eruption|undefined=>{const t=g.state.time;return eruptionsOf(g).find(e=>t>=e.at&&t<e.until);};
const roll=(g:Game,n:number,k:number)=>(hash32(g.state.seed>>>0,n*31+k,7919)>>>0)/4294967296;
/** Down the steepest way from the rim, till the water or the flat. */
function down(g:Game,x:number,z:number,R:number,a:number):number[]{
 let rim=0,top=-Infinity;for(let r=0;r<R*.55;r+=2){const h=g.height(x+Math.sin(a)*r,z+Math.cos(a)*r);if(h>top){top=h;rim=r;}}
 let px=x+Math.sin(a)*(rim+1),pz=z+Math.cos(a)*(rim+1),dir=a;const out=[+px.toFixed(2),+pz.toFixed(2)];
 for(let i=0;i<V.most;i++){let best=Infinity,bx=0,bz=0,ba=dir;
  for(let k=-4;k<=4;k++){const b=dir+k*.28,nx=px+Math.sin(b)*V.step,nz=pz+Math.cos(b)*V.step,h=g.height(nx,nz)+Math.abs(k)*.05;if(h<best){best=h;bx=nx;bz=nz;ba=b;}}
  if(!g.withinWorld(bx,bz,6)||best>g.height(px,pz)+.7)break;px=bx;pz=bz;dir=ba;out.push(+px.toFixed(2),+pz.toFixed(2));if(g.height(px,pz)<g.waterAt(px,pz)+.05)break;}
 return out;
}
/** The side it breaks out on: this way, or the nearest to it where it finds a real way down. */
export function lavaWay(g:Game,x:number,z:number,R:number,a:number):number[]{
 let best:number[]=[];for(const o of [0,.8,-.8,1.6,-1.6,2.4,-2.4,Math.PI]){const w=down(g,x,z,R,a+o);if(w.length>best.length)best=w;if(best.length>=70)break;}return best;
}
/** How thick the ash of this one lies here, 0..1. */
export function ashAt(e:Eruption,x:number,z:number):number{
 const dx=x-e.x,dz=z-e.z,d=Math.hypot(dx,dz)||1,with_=(dx*Math.sin(e.to)+dz*Math.cos(e.to))/d,reach=(V.against+(V.ash-V.against)*Math.max(0,with_)**1.5)*(.6+.4*e.size)+e.R*.5;return Math.max(0,Math.min(1,(1-d/reach)*1.8));
}
/** What the old ash gives a field: nothing at first, then more than any other soil, then less year by year. */
export function ashSoil(g:Pick<Game,'state'>,x:number,z:number):number{
 let most=0;const Y=yearSecondsOf(g.state),G=V.good;for(const e of eruptionsOf(g)){const y=(g.state.time-e.until)/Y;if(y<G.from||y>G.until)continue;most=Math.max(most,ashAt(e,x,z)*(y<G.full?(y-G.from)/(G.full-G.from):1-(y-G.full)/(G.until-G.full)));}
 return most;
}
registerFarmYieldModifier('volcano:soil',(g,b)=>1+V.good.more*ashSoil(g,b.x,b.z));
/** Wake one now. */
export function wake(g:Game,site:Mark,size:number,n=0):Eruption{
 const s=st(g).volcano??={v:1,next:1e12,n:0,last:[]},now=g.state.time,way=lavaWay(g,site.x,site.z,site.radius,roll(g,n,3)*Math.PI*2);
 const e:Eruption={x:site.x,z:site.z,R:site.radius,at:now,out:now+V.warns,until:now+V.warns+V.lasts*(.6+.4*size),size,to:windHere(g,site.x,site.z).toward,way};s.last.push(e);while(s.last.length>V.keeps)s.last.shift();
 const near=g.state.buildings.some(b=>b.team===0&&b.hp>0&&Math.hypot(b.x-e.x,b.z-e.z)<e.R+V.ash);
 if(near){g.banner('The mountain smokes and the ground shakes. Get away from it',8);lifeEvent(g,0,'The mountain began to smoke',e.x,e.z);}return e;
}
/** Nobody stands and watches the lava come. Soldiers under orders do. */
function run(g:Game,u:Unit,fx:number,fz:number){
 if(u.prisoner||u.boat||u.militia||u.type!=='worker'||u.workReason==='Running from the mountain'&&u.order==='move'&&Math.hypot(u.tx-u.x,u.tz-u.z)>3)return;const a=Math.atan2(u.x-fx,u.z-fz);
 for(const o of [0,.6,-.6,1.2,-1.2]){const x=u.x+Math.sin(a+o)*45,z=u.z+Math.cos(a+o)*45;if(!g.withinWorld(x,z,4)||!g.walkable(x,z)||!g.workBoard.connected(g,u.x,u.z,x,z))continue;g.interruptMission(u);u.order='move';u.target=null;u.node=null;u.tx=x;u.tz=z;u.workReason='Running from the mountain';g.invalidateRoute(u);return;}
}
/** How far down the lava has come, in points of its way. */
export const lavaAt=(e:Eruption,now:number)=>Math.max(0,Math.min(e.way.length/2,Math.floor((now-e.out)*V.pace/V.step)));
function burnAlong(g:Game,e:Eruption,from:number,to:number){
 const now=g.state.time;for(let i=from;i<to;i++){const x=e.way[i*2],z=e.way[i*2+1];for(const b of [...g.state.buildings])if(b.hp>0&&Math.hypot(Math.max(0,Math.abs(b.x-x)-b.w/2),Math.max(0,Math.abs(b.z-z)-b.d/2))<V.wide*.85){b.charred=1;wreck(g,b,b.maxHp,'lava ran over it');}if(i%5===2&&gridFireOn(g.state))igniteGridAt(g,x+Math.sin(i)*7,z+Math.cos(i)*7,'lightning',undefined,true);}
 const head=lavaAt(e,now);for(const u of g.state.units){if(u.hp<=0||u.boat)continue;let near=Infinity;for(let i=0;i<head;i++){if(now-e.out-i*V.step/V.pace>V.hot)continue;const d=Math.hypot(u.x-e.way[i*2],u.z-e.way[i*2+1]);if(d<near)near=d;}
  if(near<V.wide*.5){u.hp-=u.maxHp*.35;if(u.hp<=0){u.hp=0;markFatal(u,'combat');}}if(near<V.wide+16){const k=Math.max(0,head-1);run(g,u,e.way[k*2],e.way[k*2+1]);}}
}
/** The ash comes down once, as it breaks out. */
function ashFalls(g:Game,e:Eruption){
 let fields=0,own=0;for(const b of g.state.buildings){if(b.hp<=0)continue;const k=ashAt(e,b.x,b.z)*(.5+.5*e.size);if(k<=.02)continue;if(b.team===0)own++;
  if(b.type==='farm'){if(b.crop&&b.crop.remaining>0){b.crop.remaining=Math.floor(b.crop.remaining*(1-V.cropLoss*k));if(b.team===0)fields++;}}else if(g.finished(b))b.hp=Math.max(b.maxHp*.15,b.hp-b.maxHp*V.roofs*k);}
 for(const u of g.state.units)if(u.hp>0&&!u.shelterId&&!u.boat)u.hp=Math.max(1,u.hp-u.maxHp*.3*ashAt(e,u.x,u.z)**2);
 if(own)lifeEvent(g,0,fields?'The mountain broke open. Ash buried our crops':'The mountain broke open and ash fell on our roofs',e.x,e.z);
 g.banner(own?`Ash falls on the town${fields?'. The crops under it are lost':''}`:'Far off a mountain is burning',7);
}
const tick=new WeakMap<Game,number>();
export function tickVolcano(g:Game){
 if(g.fieldOnly||g.state.away)return;const now=g.state.time,before=tick.get(g);if(before!==undefined&&now>=before&&now-before<1)return;tick.set(g,now);const was=before!==undefined&&now-before<30&&now>=before?before:now;
 let s=st(g).volcano;const Y=yearSecondsOf(g.state);
 if(!s){const sites=volcanoSites(g);if(!sites.length||g.state.buildings.length<1)return;s=st(g).volcano={v:1,n:0,last:[],next:now+Y*(V.first[0]+(V.first[1]-V.first[0])*roll(g,0,1))};}
 if(now>=s.next){const sites=volcanoSites(g);s.n++;s.next=now+Y*(V.again[0]+(V.again[1]-V.again[0])*roll(g,s.n,1));if(sites.length)wake(g,sites[Math.floor(roll(g,s.n,2)*sites.length)%sites.length],roll(g,s.n,4),s.n);}
 for(const e of s.last){if(now<e.at||now>e.until+V.hot)continue;
  if(now<e.out){for(const u of g.state.units)if(u.hp>0&&Math.hypot(u.x-e.x,u.z-e.z)<V.runs+e.R*.4)run(g,u,e.x,e.z);continue;}
  if(was<e.out)ashFalls(g,e);
  if(now<e.until&&Math.floor(now/2)!==Math.floor(was/2)){const a=now*2.4,o=e.R*.05;markBurst(g,e.x+Math.sin(a)*o,e.z+Math.cos(a)*o,10+8*e.size);}
  burnAlong(g,e,was<e.out?0:lavaAt(e,was),lavaAt(e,now));
 }
}
registerTickHook('volcano',g=>tickVolcano(g));
registerStateSanitizer('volcano',(s:object)=>{const o=s as {volcano?:VolcanoState};const v=o.volcano;if(v===undefined)return;const n=(x:unknown)=>typeof x==='number'&&Number.isFinite(x);
 if(!v||v.v!==1||!n(v.n)||!Array.isArray(v.last)){delete o.volcano;return;}if(!n(v.next))v.next=1e12;v.last=v.last.filter(e=>e&&[e.x,e.z,e.R,e.at,e.out,e.until,e.size,e.to].every(n)&&Array.isArray(e.way)&&e.way.length<=2*(V.most+1)&&e.way.length%2===0&&e.way.every(n)).slice(-V.keeps);});
