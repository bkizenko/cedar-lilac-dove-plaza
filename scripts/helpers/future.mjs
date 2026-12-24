// A ready-made town of a late age: flat ground, real workers, a power station with coal, wire on the poles. The same for the player and for a rival.
import {ageFixture,run} from './age-buildings.mjs';
import {knows,work as begun,atStores} from './eras.mjs';
import {PRODUCTION_RECIPES} from '../../src/game/production.ts';
import {FUTURE_METHOD_DEFS} from '../../src/game/methods/defs-future.ts';
export {run,knows,atStores};
const open=(f,ok)=>f.g.state.production?.projects.find(p=>p.team===f.team&&!['complete','lost'].includes(p.phase)&&ok(p));
/** One real batch, to the end. A rival runs its own works too: the same batch already begun is followed, and another one holding the only bench is let finish first. */
export function work(f,recipe){
 for(let i=0;;i++){const p=open(f,p=>p.recipe===recipe);if(p){run(f.g,PRODUCTION_RECIPES[recipe].workSeconds*2+120,()=>p.phase==='complete');return p;}
  try{return begun(f,recipe);}catch(e){const other=/slots contain paid work/.test(e.message)&&i<3&&open(f,()=>true);if(!other)throw e;run(f.g,PRODUCTION_RECIPES[other.recipe].workSeconds*2+120,()=>['complete','lost'].includes(other.phase));}}
}
export {saved,batch} from './age-buildings.mjs';
export function town(team,age,people=16){
 const f=ageFixture(team,age,people),{g,t}=f;Object.assign(g.state,{ladderC:1,ladderD:1,ladderE:1,ladderF:1,ladderG:1,lodes:[]});
 for(const o of g.state.tribes)if(o.id!==team&&o.id!==0)o.alive=false;
 /** Current for the town: stations each give 4 kW. */
 f.power=(n=1)=>{for(let i=0;i<n;i++)f.add('powerStation');Object.assign(t.items,{dynamo:(t.items.dynamo??0)+n,steamEngine:1,coal:Math.max(t.items.coal??0,40),copperWire:(t.items.copperWire??0)+40});return f;};
 f.at=(type,x,z,who=team)=>{const b=g.makeBld(type,x,z,who);g.state.buildings.push(b);g.rebuildWalk();return b;};
 f.seam=(kind,x,z,amount=200)=>{const n={id:g.id(),kind,x,z,y:4,amount,maxAmt:amount,regenT:0,rich:1,scale:1};g.state.lodes.push(n);return n;};
 /** Somebody else in the same world, with a hall, a few people and goods. */
 f.other=(id,x,z,n=8,at=age)=>{const o=g.tribe(id);g.state.units=g.state.units.filter(u=>u.team!==id);g.state.buildings=g.state.buildings.filter(b=>b.team!==id);Object.assign(o,{alive:true,age:at,wood:900,stone:600,iron:50,copper:50,food:3000,foodLots:{provisions:3000},items:{},hostile:false,ally:false,trust:.5,tension:0});if(o.survival)o.survival.waterLiters=3000;const hall=g.makeBld('townhall',x,z,id);g.state.buildings.push(hall);for(let i=0;i<n;i++){const u=g.spawnUnit('worker',x-8+i*2,z+9,id);u.homeHall=hall.id;}g.rebuildWalk();return{t:o,hall,at:(type,dx,dz)=>f.at(type,x+dx,z+dz,id)};};
 /** These two know where the other lives. */
 f.meet=(a,b)=>{for(const[o,w]of[[a,b],[b,a]]){const h=g.state.buildings.find(x=>x.team===w&&x.type==='townhall'&&x.hp>0),u=g.state.units.find(u=>u.team===o&&u.hp>0);(g.state.observedSettlements??=[]).push({version:1,observer:o,owner:w,siteId:h.id,x:h.x,z:h.z,observedAt:g.state.time,witnessId:u.id,active:true});}};
 return f;
}
/** Let the clock of the slow systems pass without playing every step: only for rules that look every so many seconds. */
export function pass(g,seconds,tick){const end=g.state.time+seconds;while(g.state.time<end){g.state.time+=5;tick(g);}}
export const allCrafts=(f,upTo)=>knows(f,...FUTURE_METHOD_DEFS.filter(d=>d.eraHint<=upTo).map(d=>d.id));
