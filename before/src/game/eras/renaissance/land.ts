/** What the land allows: cotton wants warmth, coal pits want a seam. */
import type {Game} from '../../sim';
import {provinceAt,type ProvinceKind} from '../../ecologicalProvinces';
import {INDUSTRY_RULES} from '../../ladder/industry';
import {registerPlace} from '../seams';
export type Province=ProvinceKind;
/** null where the world keeps no account of its climates. */
export const provinceOf=(g:Pick<Game,'world'>,x:number,z:number):Province|null=>g.world.ecology?provinceAt(g.world.ecology,x,z).kind:null;
const WARM=new Set<Province>(['warm-coast','dry-scrub','arid']);
export const warmGround=(g:Pick<Game,'world'>,x:number,z:number)=>{const p=provinceOf(g,x,z);return!!p&&WARM.has(p);};
/** Nearest spot round the halls that answers, in widening rings. */
export function nearHome(g:Game,team:number,fits:(x:number,z:number)=>boolean,reach=170):{x:number;z:number}|null{
 const c=g.campOf(team);for(let r=0;r<=reach;r+=17)for(let i=0;i<(r?16:1);i++){const a=i*Math.PI/8,x=c.x+Math.cos(a)*r,z=c.z+Math.sin(a)*r;if(g.withinWorld(x,z,6)&&fits(x,z)&&g.workBoard.connected(g,c.x,c.z,x,z))return{x,z};}return null;
}
registerPlace('cottonGround',(g,x,z)=>warmGround(g,x,z)?null:'Cotton needs warm or dry country',(g,team)=>nearHome(g,team,(x,z)=>warmGround(g,x,z)));
const seam=(g:Pick<Game,'state'>,x:number,z:number,reach:number)=>(g.state.lodes??[]).find(n=>n.kind==='coal'&&Math.hypot(n.x-x,n.z-z)<=reach);
registerPlace('coalPit',(g,x,z)=>seam(g,x,z,INDUSTRY_RULES.collierySeamMetres)?null:`A coal pit must stand within ${INDUSTRY_RULES.collierySeamMetres} m of a coal seam`,
 (g,team)=>{const c=g.campOf(team);let best=null,bd=170;for(const n of g.state.lodes??[])if(n.kind==='coal'){const d=Math.hypot(n.x-c.x,n.z-c.z);if(d<bd&&g.workBoard.connected(g,c.x,c.z,n.x,n.z)){bd=d;best={x:n.x,z:n.z};}}return best;});
