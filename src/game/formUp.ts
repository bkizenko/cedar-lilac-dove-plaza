import type {Game} from './sim';
import type {Unit} from './types';
import {formationOf,setPreferredFormation,unitCombatRole} from './combatDoctrine';
import type {FormationKind} from './formations';

/** Take this shape. Men at rest step into it where they stand; men already moving or fighting take it as they go. */
/** Riders have no shield wall and no phalanx: told to, they ride in line. */
const forWhom=(u:Unit,kind:FormationKind):FormationKind=>unitCombatRole(u)==='mounted'&&(kind==='shieldWall'||kind==='phalanx')?'line':kind;
export function formUp(g:Game,units:readonly Unit[],kind:FormationKind):boolean{
 if(!setPreferredFormation(g,kind))return false;
 for(const u of units){const gr=formationOf(g,u);if(gr)gr.kind=forWhom(u,kind);} // every company of them, whatever they are doing
 const still=units.filter(u=>['hold','idle'].includes(u.order)&&!u.drilling);
 if(still.length>=4){
  let x=0,z=0,sx=0,sz=0;for(const u of still){x+=u.x;z+=u.z;sx+=Math.sin(u.facing);sz+=Math.cos(u.facing);}
  x/=still.length;z/=still.length;const l=Math.hypot(sx,sz)||1;
  g.clearSelect();for(const u of still)g.selectEntity(u,true);g.issueMove(x+sx/l*2,z+sz/l*2);
  g.clearSelect();for(const u of units)g.selectEntity(u,true);
 }
 for(const u of units){const gr=formationOf(g,u);if(gr)gr.kind=forWhom(u,kind);}
 return true;
}
