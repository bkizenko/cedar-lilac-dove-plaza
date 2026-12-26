/** When a people wants the buildings of the Solar Age, and what it does with them (read through eras/work.ts). */
import {bedless} from './trials';
import type {Look,Batch,Need} from '../../ages/runtime';
import {gridOf} from '../../ladder/power';
import {GRID} from '../grid';
import {heatOf} from '../information/index';
import {coloniesOf,crewSize} from './colony';
import {leavingWants} from '../../strategy/destiny';
const n=(c:Look,k:string)=>c.it[k]??0,spare=(c:Look,kw:number)=>{const g=gridOf(c.g,c.team);return g.supply-g.demand>=kw;};
const leaving=(c:Look)=>c.done('spaceport')&&c.pop>=crewSize(c.g,c.team)*4&&coloniesOf(c.g,c.team).filter(x=>!x.free).length<leavingWants(c.g,c.team).towns;
/** Ships still to be built: one for the next world, or all that the last journey takes. */
const shipsShort=(c:Look)=>{const w=leavingWants(c.g,c.team);return(leaving(c)||w.ships>1)&&n(c,'starship')<w.ships;};
export const rocketsForShips=(c:Look)=>shipsShort(c)?leavingWants(c.g,c.team).rockets+1:0;
export const SOLAR_NEEDS={
 spaceport:c=>c.pop>=60&&n(c,'microchip')>=6&&n(c,'steel')>=16&&spare(c,2),
 solarField:c=>n(c,'solarPanel')>=GRID.panelsPerField*(c.has('solarField')+1),
 batteryHouse:c=>n(c,'battery')>=2&&(c.has('solarField')>0||c.has('windFarm')>0),
 panelWorks:c=>n(c,'microchip')>=1&&n(c,'glassPane')>=2&&(heatOf(c.g)>.1||c.has('spaceport')>0||n(c,'coal')<10),
 closedGarden:c=>leaving(c)||coloniesOf(c.g,c.team).length>0,
 dome:c=>!!c.g.state.away&&(c.pop>=c.g.popCap(c.team)-1||bedless(c.g)>0),
 airWorks:c=>!!c.g.state.away,iceWorks:c=>!!c.g.state.away,growHouse:c=>!!c.g.state.away,
} satisfies Record<string,Need>;
export const SOLAR_WORK={
 spaceport:[{recipe:'fillAirTanks',want:c=>n(c,'airTank')<leavingWants(c.g,c.team).tanks},{recipe:'buildShip',want:shipsShort}],
 solarField:[],batteryHouse:[],
 panelWorks:[{recipe:'makePanels',want:c=>n(c,'solarPanel')<GRID.panelsPerField*(c.has('solarField')+1)+(c.has('spaceport')?8:0)},{recipe:'makeBatteries',want:c=>c.has('solarField')+c.has('windFarm')>0&&n(c,'battery')<8}],
 closedGarden:[{recipe:'liveSealed',want:c=>n(c,'airTank')>=2}],
 dome:[],
 airWorks:[{recipe:'makeAir',want:c=>(c.g.state.away?.town.air??0)<c.pop*8},{recipe:'bindCarbon',want:c=>['greenhouse','gasGiant','iceGiant'].includes(c.g.state.away?.kind??'')&&((c.g.tribe(c.team).stone||0)<140||(c.g.tribe(c.team).iron||0)<50)}],
 iceWorks:[{recipe:'meltIce',want:c=>(c.g.tribe(c.team).survival?.waterLiters??0)<60+c.pop*8}],
 growHouse:[{recipe:'growGreens',want:c=>(c.g.tribe(c.team).food||0)<c.g.stockCap(c.team)*.8}],
} satisfies Record<string,Batch[]>;
