/** Whoever is weaker stays behind the wall. While the ring of a town is shut, its fighters go out to an enemy before it only when they are plainly stronger than all who stand there;
 *  bows shoot from inside, and whoever stands at the wall itself is answered over it. Once there is a way in, everybody fights. The same for every people. */
import type {Game} from '../sim';
import type {Unit} from '../types';
import {insideLoop} from '../wallRing';
import {strength} from '../battle';
type P={x:number;z:number};type Ring={cells:P[]};
type Mind={teams?:Record<number,{ring?:Ring;towns?:Record<string,{ring?:Ring}>}|undefined>};
export const SALLY={/** so much stronger than those outside */odds:1.3,/** those who count, round the one who asks */metres:80,/** one reckoning serves the whole town this long */seconds:2} as const;
const reckoned=new WeakMap<Game,Map<string,{at:number;go:boolean}>>();
const ringsOf=(g:Game,team:number):Ring[]=>{const t=(g.state as {mind?:Mind}).mind?.teams?.[team];return t?[t.ring,...Object.values(t.towns??{}).map(q=>q.ring)].filter((r):r is Ring=>!!r&&r.cells?.length>=8):[];};
/** Those of `foes` this fighter leaves alone, because they stand outside a shut wall and are too strong to go out to. */
export function leaveOutside(g:Game,u:Unit,foes:readonly Unit[]):Set<Unit>|null{
 if(!foes.length||u.range>=8||u.boat)return null;const rings=ringsOf(g,u.team),ring=rings.find(r=>insideLoop(r.cells,u.x,u.z));if(!ring)return null;
 const out=foes.filter(e=>!insideLoop(ring.cells,e.x,e.z)&&Math.hypot(e.x-u.x,e.z-u.z)>u.range+1.5&&!g.workBoard.connected(g,u.x,u.z,e.x,e.z));if(!out.length)return null;
 let m=reckoned.get(g);if(!m)reckoned.set(g,m=new Map());const key=`${u.team}:${rings.indexOf(ring)}`,now=g.state.time;let r=m.get(key);
 if(!r||now<r.at||now-r.at>=SALLY.seconds){let us=0,them=0;for(const o of g.state.units){if(o.hp<=0||o.prisoner||o.boat||!o.militia&&(o.type==='worker'||o.type==='leader'))continue;if(o.team===u.team){if(insideLoop(ring.cells,o.x,o.z))us+=strength(o);}else if(g.isFoe(u.team,o.team)&&Math.hypot(o.x-u.x,o.z-u.z)<=SALLY.metres&&!insideLoop(ring.cells,o.x,o.z))them+=strength(o);}
  m.set(key,r={at:now,go:us>=them*SALLY.odds});}
 return r.go?null:new Set(out);
}
