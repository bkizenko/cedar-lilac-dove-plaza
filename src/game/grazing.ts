import type {Game} from './sim';
import type {Building,Livestock,Unit} from './types';
import {newBeh} from './animalBehaviour';
import {herdRules,herdGestation} from './animalSpecies';
import {soilQuality,climateAt,cropWater} from './ecology';
import {PEN_RULES,insidePen} from './penGeometry';
import {PEN_WATER_RULES} from './penWater';
import {calendar} from './settlement';
import {grassAt,eatGrass} from './commons';
import {coldRisk,penColdAt,needsPlantFeed} from './penNutrition';

export const RANGE_RADIUS=4.4;
type Phase='home'|'outbound'|'grazing'|'returning';
type Point={x:number;z:number};
export type GrazingState=Point & {
 phase:Phase; condition:number; capacity:number; keeper?:number; animals:number[];
 departed:number; restUntil:number; checked:number;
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
function clear(g:Game,b:Building,p:Point){
 const start=gate(b),radius=RANGE_RADIUS;
 if(p.z-start.z<radius+1||distance(start,p)>16)return false;
 for(const other of g.state.buildings){
  if(other===b||other.hp<=0)continue;
  if(other.grazing&&distance(p,other.grazing)<2*radius)return false;
  if(Math.hypot(Math.max(0,Math.abs(p.x-other.x)-other.w/2),Math.max(0,Math.abs(p.z-other.z)-other.d/2))<radius+.4)return false;
 }
 for(let i=0;i<=12;i++){
  const t=i/12,x=start.x+(p.x-start.x)*t,z=start.z+1+(p.z-start.z-1)*t;
  if(!suitable(g,x,z)||g.state.buildings.some(o=>o!==b&&o.hp>0&&Math.abs(o.x-x)<o.w/2+.6&&Math.abs(o.z-z)<o.d/2+.6))return false;
 }
 for(let i=0;i<12;i++){
  const angle=i*Math.PI/6;
  if(!suitable(g,p.x+radius*Math.cos(angle),p.z+radius*Math.sin(angle)))return false;
 }
 return true;
}
function survey(g:Game,b:Building):GrazingState|undefined{
 const start=gate(b);
 let best:GrazingState|undefined;
 for(const [dx,dz] of [[0,8],[-6,8],[6,8],[-10,10],[10,10],[0,14]]){
  const x=start.x+dx,z=start.z+dz;
  if(!clear(g,b,{x,z}))continue;
  const quality=soilQuality(g,x,z)*.5+climateAt(g,x,z,0,'clear').humidity*.5;
  const capacity=Math.PI*RANGE_RADIUS**2*PEN_RULES.biomassFoodPerSquareMetre*quality*cropWater(g,x,z)*grassAt(g,x,z);
  if(capacity<8||best&&capacity<=best.capacity*1.08)continue;
  best={x,z,capacity,condition:1,phase:'home',animals:[],departed:0,restUntil:0,checked:g.state.time};
 }
 return best;
}
function daylight(g:Game){
 return typeof g.isNight==='function'&&!g.isNight()&&g.dayPhase()*24<g.daylight().sunset-.35&&calendar(g).phase!==3&&
  !['storm','flood','frost'].includes(g.state.weather);
}
const isKeeper=(u:Unit,b:Building)=>u.hp>0&&u.team===b.team&&u.order==='hold'&&!u.emergency&&!u.prisoner&&
 u.husbandryWork?.pen===b.id&&u.husbandryWork.action==='care'&&u.husbandryWork.phase==='pen'&&!u.husbandryWork.paused;
function returning(r:GrazingState){r.phase='returning';}
function rest(g:Game,r:GrazingState){
 r.phase='home';r.restUntil=g.state.time+28;r.animals=[];delete r.keeper;
}
export function grazingReport(g:Game,b:Building){
 const r=b.grazing,phase=r?.phase??'home',u=r&&g.state.units.find(u=>u.id===r.keeper);
 const herd=g.state.livestock?.filter(a=>a.pen===b.id&&a.hp>0&&a.ledBy===undefined&&grassEater(a))??[];
 const count=r?.animals.length??0,condition=r?.condition??0;
 const reason=phase==='outbound'?'Keeper leading the herd out':phase==='returning'?'Herd returning to the pen':
  phase==='grazing'?`${count} grazing · ${Math.round(condition*100)}% grass left`:
  !herd.length?'':!daylight(g)?'Sheltering in the pen':
  !g.state.units.some(u=>isKeeper(u,b))?'A keeper can lead the herd to pasture':
  !r&&g.state.time<(surveyAfter.get(b)??0)?'No open grass by the gate':
  r&&condition<.15?'Resting the pasture':'At the pen between grazing rounds';
 return{phase,count,condition,keeper:u?.name,x:r?.x,z:r?.z,reason};
}
/** Try a grazing round only after the keeper has reached the pen and satisfied urgent needs. */
export function startGrazing(g:Game,b:Building,u:Unit){
 const t=g.state.time;
 if(!isKeeper(u,b)||u.carry>0||t<(surveyAfter.get(b)??0))return;
 let r=b.grazing;
 if(r&&(r.phase!=='home'||r.restUntil>t||r.condition<.15)||!daylight(g))return;
 const herd=g.state.livestock?.filter(a=>a.hp>0&&a.pen===b.id&&a.ledBy===undefined&&grassEater(a)&&insidePen(b,a.x,a.z)&&
  (a.thirstSeconds??0)<5&&!g.state.units.some(p=>p.hp>0&&(p.husbandryWork?.animal===a.id||p.tamingWork?.animal===a.id)));
 if(!herd?.length)return;
 const {degrees}=penColdAt(g,b),members=herd.filter(a=>!coldRisk(a.species,degrees));
 if(!members.length)return;
 if(!r||!clear(g,b,r)){
  const replacement=survey(g,b);
  if(!replacement){surveyAfter.set(b,t+20);delete b.grazing;return;}
  r=b.grazing=replacement;
 }
 r.keeper=u.id;r.departed=t;r.checked=t;r.phase='outbound';r.animals=members.map(a=>a.id);
}
export function shepherdAI(g:Game,b:Building,u:Unit,dt:number){
 const r=b.grazing;if(!r||r.phase==='home'||u.id!==r.keeper||!isKeeper(u,b))return false;
 const opening=gate(b);
 const dest=r.phase==='returning'||u.z<opening.z+.35?{x:opening.x,z:opening.z+1}:r;
 u.tx=dest.x;u.tz=dest.z;
 if(distance(u,dest)>.35)g.steer(u,dt);
 else u.vx=u.vz=0;
 u.workReason=r.phase==='returning'?'Bringing the herd home':r.phase==='grazing'?'Watching the herd at pasture':'Leading the herd to grass';
 if(r.phase==='grazing'&&distance(u,r)<RANGE_RADIUS&&b.pasture)b.pasture.care=Math.min(1,b.pasture.care+.012*dt);
 return true;
}
// Distinct grazing stations around the keeper. They shift a little every few
// mouthfuls, without random teleports or an A* search per animal per frame.
function walk(g:Game,a:Livestock,p:Point,dt:number,graze:boolean){
 const d=distance(a,p),speed=graze?.48:herdRules(a.species).speed;
 const beh=a.beh??=newBeh(g,a);
 beh.gx=p.x;beh.gz=p.z;beh.until=g.state.time+1;beh.grp=-1;
 const step=Math.min(d,speed*dt,.6);
 const x=a.x+(p.x-a.x)*step/(d||1),z=a.z+(p.z-a.z)*step/(d||1);
 const moving=d>.2&&g.walkable(x,z)&&g.height(x,z)>g.waterAt(x,z)+.15;
 if(moving){
  a.vx=(x-a.x)/dt;a.vz=(z-a.z)/dt;a.x=x;a.z=z;a.y=g.height(x,z);a.facing=Math.atan2(a.vx,a.vz);
 }else a.vx=a.vz=0;
 beh.st=moving?'walk':graze?'graze':'rest';beh.hd=a.facing;beh.sp=Math.hypot(a.vx,a.vz);
}
/** Stock remain owned by their pen. Even a reassigned shepherd leaves a
 * physical return trip, and animals with explicit orders come home first. */
export function tickGrazing(g:Game,b:Building,herd:Livestock[],handlers:Set<number>,dt:number){
 const r=b.grazing;if(!r)return;
 const t=g.state.time;
 // Moisture and soil determine edible capacity and how quickly roots recover.
 // A worked pasture regrows more slowly than one left fallow.
 const fertility=r.capacity/(Math.PI*RANGE_RADIUS**2*PEN_RULES.biomassFoodPerSquareMetre);
 const recovery=r.phase==='home'?fertility:fertility*.25;
 r.condition=Math.min(1,r.condition+dt*recovery*PEN_RULES.springRegrowthPerSecond*PEN_RULES.seasonRegrowth[calendar(g).phase]*
  (g.state.weather==='drought'?PEN_RULES.droughtRegrowthFactor:1));
 if(r.phase==='home')return;
 const flock=herd.filter(a=>r.animals.includes(a.id)&&grassEater(a));
 if(!flock.length){rest(g,r);return;}
 const keeper=g.state.units.find(u=>u.id===r.keeper&&isKeeper(u,b)),opening=gate(b);
 if(r.phase!=='returning'){
  if(!keeper||!daylight(g)||t-r.departed>=65||r.condition<=.01||
     flock.some(a=>a.pregnancy>0&&a.pregnancy>=herdGestation(a.species,g.state)-10)||
     flock.some(a=>handlers.has(a.id)||(a.thirstSeconds??0)>55))returning(r);
  else if(t-r.checked>=4){
   r.checked=t;
   const {degrees}=penColdAt(g,b);
   if(!clear(g,b,r)||flock.some(a=>coldRisk(a.species,degrees)))returning(r);
  }
 }
 if(r.phase==='outbound'&&keeper&&distance(keeper,r)<2.5)r.phase='grazing';
 const kept:number[]=[];
 for(const [i,a] of flock.entries()){
  const home=r.phase==='returning';
  if(home&&insidePen(b,a.x,a.z,.25))continue;
  // If fresh construction blocks the route, release to the existing stray
  // recovery job. It can route an actual handler around a new obstacle.
  if(home&&t-r.departed>100)continue;
  kept.push(a.id);handlers.add(a.id);
  const offset=a.z-opening.z,angle=i*2.39996+.32*Math.floor((t+a.id%8)/9);
  const spread=1.25+2.35*Math.sqrt((i+1)/flock.length);
  const station={x:r.x+Math.sin(angle)*spread,z:r.z+Math.cos(angle)*spread};
  const inner={x:opening.x,z:opening.z-1.4},outer={x:opening.x,z:opening.z+1};
  const aim=home?(offset>1.2||Math.abs(a.x-opening.x)>.7?outer:inner):
    offset<-.2&&Math.abs(a.x-opening.x)>.65?inner:offset<.8||!keeper||keeper.z<opening.z+.35?outer:station;
  walk(g,a,aim,dt,!home&&aim===station&&distance(a,station)<1.5);
 }
 r.animals=kept;if(!kept.length)rest(g,r);
}
export function grazeOutside(b:Building,a:Livestock,need:number,g?:Game){
 const r=b.grazing;
 if(!r||r.phase!=='grazing'||!r.animals.includes(a.id)||!grassEater(a)||distance(r,a)>RANGE_RADIUS)return 0;
 const eaten=Math.min(need,r.condition*r.capacity);
 if(g&&eaten>0)eatGrass(g,r.x,r.z,eaten); // the same sward every people's herds eat
 r.condition=Math.max(0,r.condition-eaten/r.capacity);
 return eaten;
}
export function hydratedAtGrass(a:Livestock){
 return (a.thirstSeconds??0)<PEN_WATER_RULES.productiveThirstSeconds;
}
