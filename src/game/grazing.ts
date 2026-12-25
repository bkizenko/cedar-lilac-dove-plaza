import type {Game} from './sim';
import type {Building,Livestock,Unit} from './types';
import {knownTo} from './autoKnown';
import {carryingCapacity} from './haulage';
import {newBeh,noteAttack} from './animalBehaviour';
import {CARCASS_MEAT} from './hunting';
import {herdRules} from './animalSpecies';
import {soilQuality,climateAt,cropWater} from './ecology';
import {PEN_RULES,insidePen,penFeedCapacity} from './penGeometry';
import {PEN_WATER_RULES} from './penWater';
import {calendar} from './settlement';
import {grassAt,eatGrass,COMMONS} from './commons';
import {coldRisk,penColdAt,needsPlantFeed} from './penNutrition';

export const RANGE_RADIUS=4.4;
/** The herd walks to real grass, near the pen while it lasts and farther off as that wears out. */
export const RANGE_RULES={reach:110,/** seconds at grass before milk and water call them home */stay:130,/** bitten down to this, the place is left to rest and another is looked for */worn:.25,
 /** hay the keeper cuts beside the herd each second, and how much of it is carried home at most */hayPerSecond:.22,hayLoad:24,/** thirst comes slowly to beasts that eat green grass */greenThirst:.35,/** the keeper waits when the last of them is this far behind */lag:9,/** seconds for the walk home before stragglers count as strays */home:120,/** seconds of rest at home between rounds, and then of milking before they go out again */rest:28,milking:100} as const;
/** A bigger herd spreads over more ground. */
export const rangeRadius=(head:number)=>Math.min(13,Math.max(RANGE_RADIUS,2.5*Math.sqrt(head)));
type Phase='home'|'outbound'|'grazing'|'returning';
type Point={x:number;z:number};
export type GrazingState=Point & {
 phase:Phase; condition:number; capacity:number; keeper?:number; animals:number[];
 departed:number; restUntil:number; checked:number;
 /** how wide the herd spreads; hay cut so far; when it reached the grass; when it turned for home */radius?:number;hay?:number;since?:number;back?:number;
};
const surveyAfter=new WeakMap<Building,number>();
const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z);
const gate=(b:Building)=>({x:b.x,z:b.z+b.d/2});
export const grassEater=(a:Livestock)=>!needsPlantFeed(a.species);
function suitable(g:Game,x:number,z:number){
 return g.walkable(x,z)&&g.height(x,z)>g.waterAt(x,z)+.3&&
  Math.hypot(g.height(x+1,z)-g.height(x-1,z),g.height(x,z+1)-g.height(x,z-1))<=2*PEN_RULES.maximumGrade;
}
// Never reserve the same grass for two flocks or let crops count as pasture.
// Check the corridor from the actual two-metre opening in the front fence.
function open(g:Game,b:Building,p:Point,radius:number){
 if(Math.hypot(Math.max(0,Math.abs(p.x-b.x)-b.w/2),Math.max(0,Math.abs(p.z-b.z)-b.d/2))<radius+.4)return false;
 for(const other of g.state.buildings){
  if(other===b||other.hp<=0)continue;
  if(other.grazing&&distance(p,other.grazing)<radius+(other.grazing.radius??RANGE_RADIUS))return false;
  if(Math.hypot(Math.max(0,Math.abs(p.x-other.x)-other.w/2),Math.max(0,Math.abs(p.z-other.z)-other.d/2))<radius+.4)return false;
 }
 for(let i=0;i<12;i++){
  const angle=i*Math.PI/6;
  if(!suitable(g,p.x+radius*Math.cos(angle),p.z+radius*Math.sin(angle)))return false;
 }
 return true;
}
/** Whose ground it is: nobody drives a herd up to a stranger's hall. */
const foreign=(g:Game,b:Building,p:Point)=>g.state.tribes.some(t=>{if(t.id===b.team||t.id===3||!t.alive)return false;const h=g.campOf(t.id);return !!h&&distance(h,p)<COMMONS.theirs&&distance(h,p)<distance(b,p);});
const wolfNear=(g:Game,p:Point)=>g.state.wildlife.some(a=>a.species==='wolf'&&a.hp>0&&distance(a,p)<30);
function survey(g:Game,b:Building,head:number):GrazingState|undefined{
 const start=gate(b),radius=rangeRadius(head),R=RANGE_RULES,knows=knownTo(g,b.team),spots:{p:Point;score:number;capacity:number}[]=[];
 const offer=(x:number,z:number)=>{
  if(!g.withinWorld(x,z,radius+2)||!knows(x,z)||!suitable(g,x,z))return;
  const d=distance(start,{x,z}),grass=grassAt(g,x,z);if(d>R.reach||grass<R.worn)return;
  const quality=soilQuality(g,x,z)*.5+climateAt(g,x,z,0,'clear').humidity*.5;
  const capacity=Math.PI*radius**2*PEN_RULES.biomassFoodPerSquareMetre*quality*cropWater(g,x,z)*grass;
  if(capacity>=8)spots.push({p:{x,z},capacity,score:capacity*(1-.7*d/R.reach)});
 };
 for(const [dx,dz] of [[0,8],[-6,8],[6,8],[-10,10],[10,10],[0,14]])offer(start.x+dx,start.z+dz+radius-RANGE_RADIUS);
 const c=COMMONS.cell,n=Math.ceil(R.reach/c),ci=Math.floor(b.x/c),ck=Math.floor(b.z/c);
 for(let i=ci-n;i<=ci+n;i++)for(let k=ck-n;k<=ck+n;k++)offer((i+.5)*c,(k+.5)*c);
 spots.sort((a,b)=>b.score-a.score||a.p.x-b.p.x||a.p.z-b.p.z);
 let tried=0;
 for(const s of spots){
  // Houses and fields fill the ground beside a grown village: pass over all of it, and count only the ways walked in thought.
  if(!open(g,b,s.p,radius)||foreign(g,b,s.p)||wolfNear(g,s.p))continue;
  if(tried++>24)return;
  if(!g.workBoard.connected(g,start.x,start.z+1,s.p.x,s.p.z))continue;
  return {x:s.p.x,z:s.p.z,radius,capacity:s.capacity,condition:1,phase:'home',animals:[],departed:0,restUntil:0,checked:g.state.time};
 }
}
function daylight(g:Game){
 return typeof g.isNight==='function'&&!g.isNight()&&g.dayPhase()*24<g.daylight().sunset-.35&&calendar(g).phase!==3&&
  !['storm','flood','frost'].includes(g.state.weather);
}
const isKeeper=(u:Unit,b:Building)=>u.hp>0&&u.team===b.team&&u.order==='hold'&&!u.emergency&&!u.prisoner&&
 u.husbandryWork?.pen===b.id&&u.husbandryWork.action==='care'&&u.husbandryWork.phase==='pen'&&!u.husbandryWork.paused;
function returning(g:Game,r:GrazingState){r.phase='returning';r.back=g.state.time;}
function rest(g:Game,r:GrazingState){
 r.phase='home';r.restUntil=g.state.time+RANGE_RULES.rest;r.animals=[];delete r.keeper;delete r.since;delete r.back;delete r.hay;trails.delete(r);
}
export function grazingReport(g:Game,b:Building){
 const r=b.grazing,phase=r?.phase??'home',u=r&&g.state.units.find(u=>u.id===r.keeper);
 const herd=g.state.livestock?.filter(a=>a.pen===b.id&&a.hp>0&&a.ledBy===undefined&&grassEater(a))??[];
 const count=r?.animals.length??0,condition=r?.condition??0;
 const reason=phase==='outbound'?'Keeper leading the herd out':phase==='returning'?'Herd returning to the pen':
  phase==='grazing'?`${count} grazing · ${Math.round(condition*100)}% grass left${(r?.hay??0)>=1?` · ${Math.floor(r!.hay!)} hay cut`:''}`:
  !herd.length?'':!daylight(g)?'Sheltering in the pen':
  !g.state.units.some(u=>isKeeper(u,b))?'A keeper can lead the herd to pasture':
  !r&&g.state.time<(surveyAfter.get(b)??0)?'No grass in reach':
  r&&condition<RANGE_RULES.worn?'Resting the pasture':'At the pen between grazing rounds';
 return{phase,count,condition,keeper:u?.name,x:r?.x,z:r?.z,reason};
}
/** Dams are milked when they come home, not all day: until 2026-12-25 a big herd always had one with milk standing, and never left the pen again. */
export const milkingHour=(g:Game,b:Building)=>!!b.grazing&&g.state.time<b.grazing.restUntil+RANGE_RULES.milking;
/** Try a grazing round only after the keeper has reached the pen and satisfied urgent needs. */
export function startGrazing(g:Game,b:Building,u:Unit){
 const t=g.state.time;
 if(!isKeeper(u,b)||u.carry>0||t<(surveyAfter.get(b)??0))return;
 let r=b.grazing;
 if(r&&(r.phase!=='home'||r.restUntil>t)||!daylight(g))return;
 const herd=g.state.livestock?.filter(a=>a.hp>0&&a.pen===b.id&&a.ledBy===undefined&&grassEater(a)&&insidePen(b,a.x,a.z)&&
  (a.thirstSeconds??0)<20&&!g.state.units.some(p=>p.hp>0&&(p.husbandryWork?.animal===a.id||p.tamingWork?.animal===a.id)));
 if(!herd?.length)return;
 const {degrees}=penColdAt(g,b),members=herd.filter(a=>!coldRisk(a.species,degrees));
 if(!members.length)return;
 // Worn ground is left to rest; the herd is driven on to better grass, and may come back when it has grown.
 if(!r||r.condition<RANGE_RULES.worn||rangeRadius(members.length)>(r.radius??RANGE_RADIUS)*1.35||!open(g,b,r,r.radius??RANGE_RADIUS)){
  const replacement=survey(g,b,members.length);
  if(!replacement){surveyAfter.set(b,t+20);delete b.grazing;return;}
  r=b.grazing=replacement;
 }
 r.keeper=u.id;r.departed=t;r.checked=t;r.phase='outbound';r.animals=members.map(a=>a.id);delete r.since;delete r.back;r.hay=0;trails.delete(r);
}
/** The way the keeper walked. The herd follows it, so it goes round houses and water without a path of its own for every animal. Not saved: after loading they walk straight. */
type Trail={pts:Point[];/** the way home, marked afresh: on one trail there and back the herd would turn round half way */home:Point[];met:boolean};
const trails=new WeakMap<GrazingState,Trail>();
const trailOf=(r:GrazingState)=>{let t=trails.get(r);if(!t)trails.set(r,t={pts:[],home:[],met:r.phase==='grazing'});return t;};
function mark(pts:Point[],u:Point){const last=pts.at(-1);if(!last||distance(last,u)>1.5)pts.push({x:u.x,z:u.z});if(pts.length>260)pts.shift();}
/** Does the straight way from a to p lead over the fence, or close along it? */
function crosses(b:Building,a:Point,p:Point,room=1.4){
 let lo=0,hi=1;for(const [s,d,h] of [[a.x-b.x,p.x-a.x,b.w/2+room],[a.z-b.z,p.z-a.z,b.d/2+room]]){
  if(Math.abs(d)<1e-9){if(Math.abs(s)>=h)return false;continue;}
  const u=(-h-s)/d,v=(h-s)/d;lo=Math.max(lo,Math.min(u,v));hi=Math.min(hi,Math.max(u,v));}
 return hi-lo>1e-6;
}
/** The next point of the way round the pen. Until 2026-12-25 a keeper bound for grass behind the pen walked through its fence, and the herd stood at the gate all day. */
function roundPen(g:Game,b:Building,from:Point,to:Point,room=1.4):Point{
 if(!crosses(b,from,to,room))return to;
 const hx=b.w/2+2.6,hz=b.d/2+2.6,c=[[1,1],[1,-1],[-1,-1],[-1,1]].map(([i,k])=>({x:b.x+i*hx,z:b.z+k*hz})),ok=c.map(q=>g.walkable(q.x,q.z));let best:Point=to,least=Infinity;
 for(let i=0;i<4;i++)if(ok[i]&&!crosses(b,from,c[i],room))for(const turn of [1,3]){let d=distance(from,c[i]),k=i;
  for(let n=0;n<3;n++){if(!crosses(b,c[k],to,room)){d+=distance(c[k],to);if(d<least){least=d;best=c[i];}break;}
   const next=(k+turn)%4;if(!ok[next])break;d+=distance(c[k],c[next]);k=next;}}
 return best;
}
export function shepherdAI(g:Game,b:Building,u:Unit,dt:number){
 const r=b.grazing;if(!r||r.phase==='home'||u.id!==r.keeper||!isKeeper(u,b))return false;
 const opening=gate(b),out={x:opening.x,z:opening.z+1.6},t=trailOf(r),flock=(g.state.livestock??[]).filter(a=>r.animals.includes(a.id)&&a.hp>0);
 if(r.phase==='outbound'&&!t.met&&distance(u,out)<.9)t.met=true;
 const dest=r.phase==='returning'||!t.met?out:r;
 // Wait at the gate for all of them, and on the way for the last.
 const lagging=r.phase!=='grazing'&&t.met&&flock.some(a=>distance(a,u)>RANGE_RULES.lag+r.animals.length*.12)&&g.state.time-(r.back??r.departed)<RANGE_RULES.home;
 // in and out by the gate, and round the fence
 const step=insidePen(b,u.x,u.z)?Math.abs(u.x-opening.x)>.65&&u.z<opening.z-1.8?{x:opening.x,z:opening.z-1.4}:out:roundPen(g,b,u,dest);
 u.tx=step.x;u.tz=step.z;
 if(distance(u,dest)>.35&&!lagging)g.steer(u,dt);
 else u.vx=u.vz=0;
 if(t.met&&r.phase!=='grazing')mark(r.phase==='returning'?t.home:t.pts,u);
 u.workReason=r.phase==='returning'?'Bringing the herd home':r.phase==='grazing'?(r.hay??0)>=1?'Watching the herd and cutting hay':'Watching the herd at pasture':'Leading the herd to grass';
 if(r.phase==='grazing'&&distance(u,r)<(r.radius??RANGE_RADIUS)&&b.pasture){
  b.pasture.care=Math.min(1,b.pasture.care+.012*dt);
  // Hay for the nights and the winter, cut from the same grass while the herd feeds.
  const room=Math.min(RANGE_RULES.hayLoad,carryingCapacity(u,'food'),penFeedCapacity(b)-b.pasture.feed)-(r.hay??0);
  if(room>0){const cut=Math.min(room,RANGE_RULES.hayPerSecond*dt,r.condition*r.capacity);if(cut>0){const got=eatGrass(g,r.x,r.z,cut);r.hay=(r.hay??0)+got;r.condition=Math.max(0,r.condition-got/r.capacity);}}
 }
 // The armful goes into the trough when they are home.
 if(r.phase==='returning'&&(r.hay??0)>0&&b.pasture&&distance(u,out)<1.5){
  const n=Math.min(r.hay!,Math.max(0,penFeedCapacity(b)-b.pasture.feed));b.pasture.feed+=n;b.pasture.feedDelivered=(b.pasture.feedDelivered??0)+n;r.hay=0;
 }
 return true;
}
// Distinct grazing stations around the keeper. They shift a little every few
// mouthfuls, without random teleports or an A* search per animal per frame.
function walk(g:Game,a:Livestock,p:Point,dt:number,graze:boolean){
 const d=distance(a,p),speed=graze?.48:herdRules(a.species).speed;
 const beh=a.beh??=newBeh(g,a);
 beh.gx=p.x;beh.gz=p.z;beh.until=g.state.time+1;beh.grp=-1;
 const step=Math.min(d,speed*dt,1);
 const x=a.x+(p.x-a.x)*step/(d||1),z=a.z+(p.z-a.z)*step/(d||1);
 const moving=d>.2&&g.walkable(x,z)&&g.height(x,z)>g.waterAt(x,z)+.15;
 if(moving){
  a.vx=(x-a.x)/dt;a.vz=(z-a.z)/dt;a.x=x;a.z=z;a.y=g.height(x,z);a.facing=Math.atan2(a.vx,a.vz);
 }else a.vx=a.vz=0;
 beh.st=moving?'walk':graze?'graze':'rest';beh.hd=a.facing;beh.sp=Math.hypot(a.vx,a.vz);
}
/** Along the keeper's way: the nearest mark, then the one after it; back along it when they walk home alone. */
function follow(pts:readonly Point[],a:Point,back:boolean,end:Point,i:number):Point{
 if(!pts.length||distance(a,end)<6)return end;
 let k=-1,d=Infinity;for(const q of pts)d=Math.min(d,distance(q,a));
 // where the way crosses itself, the mark farther on: the loop is not walked again
 for(let j=0;j<pts.length;j++)if(distance(pts[j],a)<=d+1.6){k=j;if(back)break;}
 const n=back?k-2:k+2;if(n<0||n>=pts.length)return end;
 const side=((i%5)-2)*.35;return {x:pts[n].x+side,z:pts[n].z+side*.5};
}
/** A wolf takes a beast that strays from the herder. Close by, the herder drives it off. */
function wolves(g:Game,b:Building,r:GrazingState,a:Livestock,keeper:Unit|undefined,dt:number){
 if(a.hp<=0||Math.floor(g.state.time)===Math.floor(g.state.time-dt)||(Math.floor(g.state.time)+a.id)%3)return;
 const w=g.state.wildlife.find(w=>w.species==='wolf'&&w.hp>0&&distance(w,a)<6);if(!w)return;
 if(keeper&&distance(keeper,a)<radiusOf(r)+4){noteAttack(g,w,keeper.x,keeper.z);return;}
 a.hp=Math.max(0,a.hp-a.maxHp*.35);noteAttack(g,a,w.x,w.z);
 if(a.hp<=0){a.carcass={meat:CARCASS_MEAT[a.species]/2,diedAt:g.state.time};if(b.team===0)g.banner(`A wolf took a ${a.species} that strayed from the herd`,5);}
}
const radiusOf=(r:GrazingState)=>r.radius??RANGE_RADIUS;
/** Stock remain owned by their pen. Even a reassigned shepherd leaves a
 * physical return trip, and animals with explicit orders come home first. */
export function tickGrazing(g:Game,b:Building,herd:Livestock[],handlers:Set<number>,dt:number){
 const r=b.grazing;if(!r)return;
 const t=g.state.time;
 // Moisture and soil determine edible capacity and how quickly roots recover.
 // A worked pasture regrows more slowly than one left fallow.
 const radius=r.radius??RANGE_RADIUS,fertility=r.capacity/(Math.PI*radius**2*PEN_RULES.biomassFoodPerSquareMetre);
 const recovery=r.phase==='home'?fertility:fertility*.25;
 r.condition=Math.min(1,r.condition+dt*recovery*PEN_RULES.springRegrowthPerSecond*PEN_RULES.seasonRegrowth[calendar(g).phase]*
  (g.state.weather==='drought'?PEN_RULES.droughtRegrowthFactor:1));
 if(r.phase==='home')return;
 const flock=herd.filter(a=>r.animals.includes(a.id)&&grassEater(a));
 if(!flock.length){rest(g,r);return;}
 const keeper=g.state.units.find(u=>u.id===r.keeper&&isKeeper(u,b)),opening=gate(b);
 if(r.phase!=='returning'){
  if(!keeper||!daylight(g)||r.since!==undefined&&t-r.since>=RANGE_RULES.stay||t-r.departed>RANGE_RULES.stay+RANGE_RULES.home||r.condition<=.05||
     flock.some(a=>handlers.has(a.id)||(a.thirstSeconds??0)>90))returning(g,r);
  else if(t-r.checked>=4){
   r.checked=t;
   const {degrees}=penColdAt(g,b);
   if(!open(g,b,r,radius)||flock.some(a=>coldRisk(a.species,degrees)))returning(g,r);
  }
 }
 if(r.phase==='outbound'&&keeper&&distance(keeper,r)<2.5){r.phase='grazing';r.since=t;}
 const trail=trailOf(r),started=trail.met,left=r.phase==='returning'&&!keeper;
 const kept:number[]=[];
 for(const [i,a] of flock.entries()){
  const home=r.phase==='returning';
  if(home&&insidePen(b,a.x,a.z,.25))continue;
  // If fresh construction blocks the route, release to the existing stray
  // recovery job. It can route an actual handler around a new obstacle.
  if(home&&t-(r.back??r.departed)>RANGE_RULES.home)continue;
  kept.push(a.id);handlers.add(a.id);
  const offset=a.z-opening.z,angle=i*2.39996+.32*Math.floor((t+a.id%8)/9);
  const spread=1.25+(radius-2.05)*Math.sqrt((i+1)/flock.length);
  const station={x:r.x+Math.sin(angle)*spread,z:r.z+Math.cos(angle)*spread};
  const inner={x:opening.x,z:opening.z-1.4},outer={x:opening.x,z:opening.z+1};
  const inside=home?insidePen(b,a.x,a.z):Math.abs(a.x-b.x)<b.w/2+.1&&a.z-b.z>-b.d/2-.1&&offset<.5,nearGate=distance(a,outer)<2.5;
  let aim:Point;
  if(!home&&inside)aim=!started?a:Math.abs(a.x-opening.x)>.65&&offset<-1.6?inner:outer;
  else if(home&&(inside||nearGate))aim=offset>1.2||Math.abs(a.x-opening.x)>.7?outer:inner;
  else if(!home&&r.phase==='grazing'&&distance(a,r)<radius*1.6&&!inside)aim=station;
  else aim=follow(left||!home?trail.pts:trail.home,a,left,home?outer:keeper?{x:keeper.x+Math.sin(angle)*1.6,z:keeper.z+Math.cos(angle)*1.6}:r,i);
  const free=!inside&&!(home&&nearGate),way=free?roundPen(g,b,a,aim,.3):aim;
  walk(g,a,way,dt,!home&&way===station&&distance(a,station)<1.5);
  wolves(g,b,r,a,keeper,dt);
 }
 r.animals=kept;if(!kept.length)rest(g,r);
}
export function grazeOutside(b:Building,a:Livestock,need:number,g?:Game){
 const r=b.grazing;
 if(!r||r.phase!=='grazing'||!r.animals.includes(a.id)||!grassEater(a)||distance(r,a)>radiusOf(r)+.5)return 0;
 const eaten=Math.min(need,r.condition*r.capacity);
 if(g&&eaten>0)eatGrass(g,r.x,r.z,eaten); // the same sward every people's herds eat
 r.condition=Math.max(0,r.condition-eaten/r.capacity);
 return eaten;
}
export function hydratedAtGrass(a:Livestock){
 return (a.thirstSeconds??0)<PEN_WATER_RULES.productiveThirstSeconds;
}
