/** When a people wants the buildings of the Information Age, and what it does with them (read through eras/work.ts). */
import {leavingWants} from '../../strategy/destiny';
import type {Look,Batch,Need} from '../../ages/runtime';
import {gridOf} from '../../ladder/power';
import {peoples,standing} from '../future';
import {wornOf} from '../electric/index';
import {chipMaster,heatOf} from './index';
const n=(c:Look,k:string)=>c.it[k]??0,spare=(c:Look,kw:number)=>{const g=gridOf(c.g,c.team);return g.supply-g.demand>=kw;};
const worn=(c:Look)=>c.g.state.buildings.some(b=>b.team===c.team&&b.type==='farm'&&b.hp>0&&wornOf(c.g,b)>.2);
export const INFORMATION_NEEDS={
 // where somebody far ahead sells them, making one's own chips is a costly pride; without a seller there is no choice
 chipWorks:c=>n(c,'glassSand')>=8&&spare(c,3)&&(chipMaster(c.g)===undefined||chipMaster(c.g)===c.team||n(c,'microchip')<2),
 dataHall:c=>n(c,'microchip')>=2&&spare(c,2),
 cableHouse:c=>c.done('dataHall')&&n(c,'copperWire')>=10,
 newsroom:c=>c.done('dataHall')&&n(c,'paper')>=2,
 robotWorks:c=>c.done('dataHall')&&n(c,'microchip')>=4&&n(c,'engineSet')>=1,
 windFarm:c=>(heatOf(c.g)>.15||n(c,'coal')<10)&&gridOf(c.g,c.team).demand>=gridOf(c.g,c.team).supply*.7,
 soilWorks:c=>worn(c)&&n(c,'straw')>=6,
} satisfies Record<string,Need>;
export const INFORMATION_WORK={
 chipWorks:[{recipe:'drawChips',want:c=>n(c,'microchip')<16+(standing(c.g,c.team,'spaceport').length?16+leavingWants(c.g,c.team).chips:0)+4*Math.max(0,peoples(c.g).length-1)}],
 dataHall:[{recipe:'runMachines',want:()=>true}],
 cableHouse:[{recipe:'tendCable',want:()=>true}],
 newsroom:[{recipe:'checkNews',want:()=>true}],
 robotWorks:[{recipe:'buildRobot',want:c=>n(c,'robot')<Math.max(2,Math.floor(c.pop/20))}],
 windFarm:[],
 soilWorks:[{recipe:'mendFields',want:c=>worn(c)||heatOf(c.g)>.2},{recipe:'makeSoil',want:c=>n(c,'livingSoil')<8}],
} satisfies Record<string,Batch[]>;
