/** When a people wants each building of the ages after steam, what it then makes there, and where it puts it. The same lists serve Auto and every rival; ages/runtime.ts reads them. */
import {lorriesWanted} from '../lorries';
import {machinesWanted} from './farmMachines';
import type {Look,Batch,Need} from '../ages/runtime';
import type {Game} from '../sim';
import {MORE_ROWS} from '../ages/rows';
import type {FutureBld} from './ages';
import {FUTURE_KW,FUTURE_SEAMS} from './ages';
import {ELECTRIC_RULES as E} from '../ladder/electric';
import {gridOf} from '../ladder/power';
import {deposit} from '../ladder/ground';
import {peoples,stock} from './future';
import {thirst} from './electric/index';
import {armsWanted} from './electric/air';
import {ATOMIC_NEEDS,ATOMIC_WORK} from './atomic/work';
import {INFORMATION_NEEDS,INFORMATION_WORK} from './information/work';
import {airportIssue,planesWanted,reaches,worthAnAirport} from '../liners';
import {SOLAR_NEEDS,SOLAR_WORK} from './solar/work';

const n=(c:Look,k:string)=>c.it[k]??0,flows=(c:Look)=>gridOf(c.g,c.team).supply>0,foes=(c:Look)=>peoples(c.g).some(t=>t.id!==c.team&&c.g.isFoe(c.team,t.id));
/** Current to spare for so much more. */
export const spareKw=(c:Look,kw:number)=>{const g=gridOf(c.g,c.team);return g.supply-g.demand>=kw;};
/** The first building that no wire reaches though there is current and wire: the reason for a switch house. */
export function outOfReach(g:Game,team:number){
 const grid=gridOf(g,team);if(!grid.stations.some(s=>s.kw>0)||stock(g,team,'copperWire')<3)return undefined;
 return g.state.buildings.find(b=>b.team===team&&b.hp>0&&g.finished(b)&&(b.type==='machineShop'||(FUTURE_KW[b.type]??0)>0)&&!grid.wired.has(b.id)&&!g.state.buildings.some(s=>s.team===team&&s.hp>0&&['powerStation','reactor','substation'].includes(s.type)&&Math.hypot(s.x-b.x,s.z-b.z)<=E.gridMetres));
}
const ELECTRIC_NEEDS={
 oilWell:c=>!!deposit(c.g,c.team,'oil'),
 refinery:c=>flows(c)&&(n(c,'crudeOil')>=8||n(c,'coal')>=40&&thirst(c.g,c.team)>.5),
 substation:c=>!!outOfReach(c.g,c.team),
 waterworks:c=>c.pop>=40&&spareKw(c,1),
 sewageWorks:c=>c.pop>=60&&spareKw(c,.8),
 nitrogenWorks:c=>c.has('farm')>=3&&n(c,'coal')>=12&&spareKw(c,1.5),
 coldStore:c=>(c.g.tribe(c.team).food||0)>=600&&spareKw(c,.8),
 radioStation:c=>c.pop>=30&&spareKw(c,.4),
 armourWorks:c=>c.done('barracks')&&n(c,'steel')>=10&&n(c,'motorFuel')>=4&&armsWanted(c.g,c.team)>0,
 airfield:c=>n(c,'motorFuel')>=4&&n(c,'steel')>=3&&(foes(c)||armsWanted(c.g,c.team)>0),
 airport:c=>c.pop>=40&&n(c,'steel')>=6&&n(c,'motorFuel')>=6&&worthAnAirport(c.g,c.team),
 arsenal:c=>n(c,'gunpowder')>=6&&(c.has('airfield')>0||c.has('armourWorks')>0),
 library:c=>n(c,'book')>=4&&c.pop>=30,
 observatory:c=>n(c,'paper')>=2&&c.pop>=40,
 golfCourse:c=>c.pop>=90&&c.done('waterworks')&&(c.g.tribe(c.team).food||0)>=c.g.stockCap(c.team)*.6,
} satisfies Record<string,Need>;
const ELECTRIC_WORK={
 oilWell:[{recipe:'pumpOil',want:c=>n(c,'crudeOil')<60}],
 refinery:[{recipe:'refineFuel',want:c=>n(c,'motorFuel')<60},{recipe:'fuelFromCoal',want:c=>n(c,'crudeOil')<8&&n(c,'coal')>=30&&thirst(c.g,c.team)>.3}],
 substation:[],coldStore:[],
 waterworks:[{recipe:'runPumps',want:()=>true}],
 sewageWorks:[{recipe:'cleanSewage',want:()=>true},{recipe:'drySludge',want:c=>n(c,'fertiliser')<12}],
 // bread or powder: with an enemy at the door and no powder, the fields go without
 nitrogenWorks:[{recipe:'fixPowder',want:c=>foes(c)&&n(c,'gunpowder')<8},{recipe:'fixNitrogen',want:c=>n(c,'fertiliser')<Math.max(12,c.has('farm')*3)},{recipe:'fixPowder',want:c=>n(c,'gunpowder')<16&&c.has('arsenal')>0}],
 radioStation:[{recipe:'broadcast',want:()=>true}],
 armourWorks:[{recipe:'buildTank',want:c=>n(c,'tank')<2&&armsWanted(c.g,c.team)>0&&n(c,'motorFuel')>=4}],
 airfield:[{recipe:'buildPlane',want:c=>n(c,'aeroplane')<Math.min(8,2+armsWanted(c.g,c.team))&&n(c,'motorFuel')>=4}],
 airport:[],
 arsenal:[{recipe:'fillShells',want:c=>n(c,'shell')<24}],
 library:[{recipe:'lendBooks',want:c=>n(c,'book')>=1}],
 observatory:[{recipe:'watchSky',want:()=>true}],
 golfCourse:[{recipe:'keepGreens',want:c=>(c.g.tribe(c.team).survival?.waterLiters??0)>=400}],
} satisfies Record<string,Batch[]>;
export const FUTURE_NEEDS:Record<FutureBld,Need>={...ELECTRIC_NEEDS,...ATOMIC_NEEDS,...INFORMATION_NEEDS,...SOLAR_NEEDS};
export const FUTURE_WORK:Record<FutureBld,Batch[]>={...ELECTRIC_WORK,...ATOMIC_WORK,...INFORMATION_WORK,...SOLAR_WORK};
/** Work these ages want in shops that are older than they are. */
export const OLDER_SHOPS:Readonly<Record<string,Batch[]>>={
 workshop:[{recipe:'drawCopperWire',want:c=>n(c,'copperWire')<18&&(c.g.tribe(c.team).copper||0)>=12}],
 ironworks:[{recipe:'buildReaper',want:c=>c.g.tribe(c.team).age>=6&&machinesWanted(c.g,c.team,'reaper')>0},{recipe:'castDynamo',want:c=>n(c,'dynamo')<c.has('powerStation')+1&&n(c,'copperWire')>=18}],
 machineShop:[{recipe:'buildTractor',want:c=>machinesWanted(c.g,c.team,'tractor')>0&&n(c,'motorFuel')>=2},{recipe:'buildEngineSet',want:c=>n(c,'engineSet')<2+planesWanted(c.g,c.team)*2+(foes(c)?2:0)+Math.min(4,lorriesWanted(c.g,c.team))+(machinesWanted(c.g,c.team,'tractor')>0?1:0)},{recipe:'makeArcLamp',want:c=>n(c,'arcLamp')<4}],
};
/** Nowhere level enough: not looked for again at once. */
const noStrip=new WeakMap<Game['state'],Map<number,number>>();
/** Where to look for a site: at the seam, out of the way of homes, or on the road the wire must go. */
export function futureHome(g:Game,team:number,type:string,camp:{x:number;z:number}):{x:number;z:number}|null{
 const seam=FUTURE_SEAMS[type];if(seam)return deposit(g,team,seam)??null;
 if(type==='substation'){const b=outOfReach(g,team);if(!b)return null;const hubs=g.state.buildings.filter(s=>s.team===team&&s.hp>0&&g.finished(s)&&['powerStation','reactor','substation'].includes(s.type)).sort((a,c)=>Math.hypot(a.x-b.x,a.z-b.z)-Math.hypot(c.x-b.x,c.z-b.z)),h=hubs[0];if(!h)return null;const d=Math.hypot(b.x-h.x,b.z-h.z),k=Math.min(.6,(E.gridMetres-18)/d);return{x:h.x+(b.x-h.x)*k,z:h.z+(b.z-h.z)*k};}
 if(type==='airport'){const no=noStrip.get(g.state)?.get(team);if(no!==undefined&&g.state.time<no&&no-g.state.time<=240)return null;for(const r of [62,84,110,140,48,170,200,235])for(let i=0;i<(r>120?24:16);i++){const a=i*Math.PI/(r>120?12:8)+team,p={x:Math.round(camp.x+Math.cos(a)*r),z:Math.round(camp.z+Math.sin(a)*r)};if(reaches(g,team,p.x,p.z)&&g.walkable(p.x,p.z)&&g.workBoard.connected(g,camp.x,camp.z,p.x,p.z)&&!airportIssue(g,p.x,p.z,team)&&!g.placementIssue('airport',p.x,p.z,team))return p;}let m=noStrip.get(g.state);if(!m)noStrip.set(g.state,m=new Map());m.set(team,g.state.time+240);return null;}
 if(APART.has(type)){for(let i=0;i<8;i++){const a=i*Math.PI/4+team,p={x:camp.x+Math.cos(a)*62,z:camp.z+Math.sin(a)*62};if(g.walkable(p.x,p.z)&&g.workBoard.connected(g,camp.x,camp.z,p.x,p.z))return p;}}
 return camp;
}
MORE_ROWS.needs=FUTURE_NEEDS;MORE_ROWS.work=FUTURE_WORK;MORE_ROWS.older=OLDER_SHOPS;MORE_ROWS.home=futureHome;
const APART=new Set(['arsenal','refinery','reactor','rocketBase','spaceport','wasteVault','weaponsLab','solarField','airfield','airport','golfCourse','windFarm']);
