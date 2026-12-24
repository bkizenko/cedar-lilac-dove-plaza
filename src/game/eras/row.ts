/** One line per building of an age, in the shape ages/table.ts uses. Types only, so any table may import it. */
import type {AgeBuildingDef} from '../ages/table';
/** Footprints of the buildings whose drawings are borrowed; must equal those of the building named in `look`. */
const SIZE={forge:[6.4,6],smokehouse:[4,4],workshop:[5.4,4.8],warehouse:[6.6,6],barracks:[8.8,8.2],fibreWorkshop:[4,4],university:[10,8.6],greatCistern:[7,7],kiln:[4,4]} as const;
export const row=(name:string,cost:{wood:number;stone:number;copper?:number;iron?:number},hp:number,age:number,build:number,look:keyof typeof SIZE,category:AgeBuildingDef['category'],slots:number,slope:AgeBuildingDef['slope'],hint:string):AgeBuildingDef=>
 ({name,w:SIZE[look][0],d:SIZE[look][1],food:0,...cost,pop:0,hp,age,hint,build,look,category,slots,slope});
