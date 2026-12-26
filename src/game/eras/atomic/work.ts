/** When a people wants the buildings of the Atomic Age, and what it does with them (read through eras/work.ts). */
import type {Look,Batch,Need} from '../../ages/runtime';
import {deposit} from '../../ladder/ground';
import {gridOf} from '../../ladder/power';
import {societyRelation} from '../../societyRelations';
import {peoples} from '../future';
import {armsWanted} from '../electric/air';
import {feared} from './rockets';
import {ATOMIC} from './index';
import {rocketsForShips} from '../solar/work';
import {leavingWants} from '../../strategy/destiny';
const n=(c:Look,k:string)=>c.it[k]??0,grid=(c:Look)=>gridOf(c.g,c.team),spare=(c:Look,kw:number)=>{const g=grid(c);return g.supply-g.demand>=kw;};
/** Does somebody this people does not trust hold the bomb? Nothing makes others want one more. */
const threatened=(c:Look)=>peoples(c.g).some(t=>t.id!==c.team&&feared(c.g,t.id)&&(c.g.isFoe(c.team,t.id)||societyRelation(c.g,c.team,t.id).trust<.6));
export const wantsBomb=(c:Look)=>threatened(c)||armsWanted(c.g,c.team)>=2;
export const ATOMIC_NEEDS={
 reactor:c=>n(c,'fuelRod')>=1&&(grid(c).demand>=grid(c).supply*.6||n(c,'coal')<20),
 uraniumMine:c=>!!deposit(c.g,c.team,'uranium'),
 enrichmentWorks:c=>n(c,'uraniumOre')>=8&&spare(c,3),
 weaponsLab:c=>wantsBomb(c)&&(n(c,'bombCore')>=1||n(c,'uraniumOre')>=30),
 rocketBase:c=>(wantsBomb(c)||rocketsForShips(c)>0)&&n(c,'steel')>=12&&n(c,'motorFuel')>=8,
 radarStation:c=>threatened(c)||armsWanted(c.g,c.team)>0,
 hotline:c=>c.done('radarStation')&&peoples(c.g).some(t=>t.id!==c.team&&feared(c.g,t.id)),
 wasteVault:c=>n(c,'spentFuel')>=2&&n(c,'lead')>=1,
} satisfies Record<string,Need>;
export const ATOMIC_WORK={
 reactor:[{recipe:'tendReactor',want:c=>(c.g.tribe(c.team).survival?.waterLiters??0)>=120&&n(c,'spentFuel')<ATOMIC.pond*c.has('reactor')*2}],
 uraniumMine:[{recipe:'digUranium',want:c=>n(c,'uraniumOre')<60}],
 enrichmentWorks:[{recipe:'enrichFuel',want:c=>n(c,'fuelRod')<leavingWants(c.g,c.team).rods},{recipe:'enrichCore',want:c=>wantsBomb(c)&&c.done('weaponsLab')&&n(c,'bombCore')+n(c,'warhead')<3}],
 weaponsLab:[{recipe:'buildWarhead',want:c=>n(c,'warhead')<3}],
 rocketBase:[{recipe:'buildRocket',want:c=>n(c,'rocket')<Math.max(2,Math.min(4,n(c,'warhead')+1),rocketsForShips(c))}],
 radarStation:[{recipe:'manRadar',want:()=>true}],
 hotline:[{recipe:'keepHotline',want:()=>true}],
 wasteVault:[{recipe:'sealWaste',want:c=>n(c,'spentFuel')>=3}],
} satisfies Record<string,Batch[]>;
