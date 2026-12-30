import type {Unit} from './types';
/** Has somebody come as near to his work as he can? A hut or a kiln set down beside the spot used to leave him a hand's breadth short, standing there for years. */
export const REACHED={/** seconds without getting any nearer */stands:4,/** then this much further off still counts as there */stretch:4,/** seconds after which he gives up from further away */givesUp:40} as const;
type Walk={x:number;z:number;best:number;since:number};
const walks=new WeakMap<Unit,Walk>();
export function reached(u:Unit,at:{x:number;z:number},radius:number,now:number):'there'|'going'|'blocked'{
 const d=Math.hypot(u.x-at.x,u.z-at.z);if(d<=radius){walks.delete(u);return 'there';}
 const w=walks.get(u);if(!w||w.x!==at.x||w.z!==at.z||now<w.since||d<w.best-.4){walks.set(u,{x:at.x,z:at.z,best:d,since:now});return 'going';}
 const stood=now-w.since;if(stood>=REACHED.stands&&d<=radius+REACHED.stretch)return 'there';
 return stood>=REACHED.givesUp?'blocked':'going';
}
