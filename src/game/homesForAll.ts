/** Nobody waits years for a roof while logs lie in the yard. A crowded town raises several homes at once: as many as the shortage asks, the hands allow and the stores can pay.
 *  Beds are also kept ahead of the people where there is food for more. Every people alike; the player's towns only on Auto. Each town looks after its own. */
import {buildsAlike} from './autoScope';
import type {Game} from './sim';
import type {BldType,Building} from './types';
import {buildingCost,orderConstruction} from './construction';
import {knowsHousing,housingAdoptionIssue} from './housing';
import {buildingEraIssue} from './methodGates';
import {BUILDINGS} from './constants';
import {aisleQuote} from './forces/buildings';
import {isDependent,reserveSeconds} from './settlement';
import {mindReserved} from './mind/runtime';
import {availableToPlanner} from './workCommitments';
import {buildingHousingPlaces} from './buildingFabric';
import {planHomeFloor} from './autoGrowth';
import {localAuto} from './settlements/localPolicy';
import {yearSecondsOf} from './calendarPacing';
export const HOMES={every:8,/** beds kept free beyond the people when food allows */ahead:.12,/** grown people per open home site */handsPerSite:9,most:8,woodLeft:24,crew:2,reach:[14,22,30,38,46,56,68]} as const;
const next=new WeakMap<object,Map<number,number>>();
const near=(a:{x:number;z:number},b:{x:number;z:number})=>Math.hypot(a.x-b.x,a.z-b.z);
export function tickHomes(g:Game):number{
 const s=g.state;if(s.away)return 0;let m=next.get(s);if(!m)next.set(s,m=new Map());let laid=0;
 for(const t of s.tribes){
  if(!t?.alive||t.id===3||t.id===0&&!s.autoWorkEnabled||(m.get(t.id)??0)>s.time)continue;m.set(t.id,s.time+HOMES.every);
  const own=s.buildings.filter(b=>b.team===t.id&&b.hp>0),halls=own.filter(b=>b.type==='townhall'&&g.finished(b));if(!halls.length)continue;
  const people=s.units.filter(u=>u.team===t.id&&u.hp>0&&!u.prisoner),fed=reserveSeconds(g,t.id)>yearSecondsOf(s)*.3;
  const townOf=(p:{x:number;z:number})=>halls.reduce((a,h)=>near(h,p)<near(a,p)?h:a),live=new Map<number,typeof people>(),stand=new Map<number,Building[]>();
  for(const u of people){const h=halls.find(q=>q.id===u.homeHall)??townOf(u),l=live.get(h.id);if(l)l.push(u);else live.set(h.id,[u]);}
  for(const b of own){const h=townOf(b),l=stand.get(h.id);if(l)l.push(b);else stand.set(h.id,[b]);}
  // the most crowded town first
  const towns=halls.map(h=>{const here=stand.get(h.id)??[],folk=live.get(h.id)??[],bed=(b:Building)=>buildingHousingPlaces(b);
   const beds=here.filter(b=>g.finished(b)).reduce((n,b)=>n+bed(b),0),coming=here.filter(b=>!g.finished(b)&&(b.type==='hut'||b.type==='house')),want=Math.ceil(folk.length*(fed?1+HOMES.ahead:1))+(fed?2:0);
   return{h,here,folk,coming,short:want-beds-coming.reduce((n,b)=>n+bed(b),0),crowd:folk.length-beds};}).sort((a,b)=>b.crowd-a.crowd);
  for(const q of towns){
   if(q.short<=0||t.id===0&&!!s.settlements&&s.settlements.halls.some(r=>r.hall===q.h.id)&&q.h.id!==s.settlements.capital&&!localAuto(g,q.h.id)||q.crowd<=0&&!fed)continue;
   const grown=q.folk.filter(u=>u.type==='worker'&&!isDependent(g,u)),room=Math.min(HOMES.most,Math.max(1,Math.floor(grown.length/HOMES.handsPerSite)))-q.coming.length;
   const type:BldType=!buildingEraIssue(g,'house',t.id)&&!housingAdoptionIssue(g,t.id)&&grown.some(u=>knowsHousing(u))?'house':'hut';
   let left=Math.min(room,Math.ceil(q.short/Math.max(1,BUILDINGS[type].pop||5)));
   if(left>0&&planHomeFloor(g,t.id,q.h))left--; // raise what stands as well as spreading out
   for(const kind of type==='house'?['house','hut'] as const:['hut'] as const){
    if(buildingEraIssue(g,kind,t.id))continue;
    // Storm orders become unpaid drawings. Automatic crews need a funded site.
    if(kind==='hut'&&t.id===0&&s.weather==='storm')continue;
    const c=buildingCost(kind,g,t.id);
    if(kind==='hut')c.wood=(c.wood??0)+(aisleQuote(g,kind,BUILDINGS.hut.w,BUILDINGS.hut.d,t.id)?.wood??0);
    while(left>0){if(!g.canAfford(t.id,c)||(t.wood||0)-(c.wood||0)<HOMES.woodLeft)break;
     const p=homeSpot(g,q.h,kind,t.id,(t.wood||0)-(c.wood||0)-HOMES.woodLeft,(t.stone||0)-(c.stone||0));if(!p)break;const n=s.buildings.length;
     if(!g.placeBuilding(kind,p.x,p.z,t.id,undefined,undefined,false,0,undefined,t.id===0)||s.buildings.length===n)break;
     const b=s.buildings.at(-1)!;left--;laid++;
     if(t.id===0){const crew=grown.filter(u=>!u.militia&&availableToPlanner(u)&&!(u.node&&'type'in u.node&&u.node.type==='farm')).sort((a,c)=>near(a,b)-near(c,b)).slice(0,HOMES.crew);
      if(crew.length){const said=s.banner,till=s.bannerT;orderConstruction(g,b,crew);s.banner=said;s.bannerT=till;}}
    }
   }
  }
 }
 return laid;
}
function homeSpot(g:Game,h:Building,type:BldType,team:number,spareWood:number,spareStone:number){
 // Only graded player huts pay site extras in placeBuilding. Timber homes
 // use their own renovation contract. Check the fallback on the same terms.
 const payable=(x:number,z:number)=>{
  if(!buildsAlike(g,team)||type!=='hut'||g.state.slopeModel!=='graded')return true;
  const {w,d}=BUILDINGS.hut,a=g.siteAssessment(type,x,z,w,d);
  return a.ok&&a.extraWood<=spareWood&&a.extraStone<=spareStone;
 };
 for(const r of HOMES.reach)for(let i=0;i<12;i++){const a=(i+(r%3)/3)*Math.PI/6,x=h.x+Math.cos(a)*r,z=h.z+Math.sin(a)*r;
  if(team===0&&!g.exploredAt(x,z)||g.placementIssue(type,x,z,team)||g.state.mind&&mindReserved(g,team,x,z,type)||!payable(x,z))continue;
  if(g.workBoard.connected(g,h.x+h.w/2+2,h.z,x+4,z)||g.workBoard.connected(g,h.x,h.z+h.d/2+2,x,z+4))return{x,z};}
 const spot=g.findOpenSpot(h.x,h.z,type,team);
 return spot&&payable(spot.x,spot.z)?spot:null;
}
