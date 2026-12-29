/** UP ON THE WALL. When an enemy comes near a walled town, those with bows and guns go up by themselves and shoot from the walk behind the stakes or the parapet; when the danger has passed
 *  they come down and go back to what they did. The same for every people. Whoever the player has told where to stand stays there. */
import type {Game} from '../sim';
import type {Building,Unit} from '../types';
import {registerTickHook} from '../extensions';
import {manWall} from '../wallTop';
export const WATCH={/** seconds between looks */every:1.5,/** this near to the wall an enemy calls them up */sees:70,/** and no enemy within this for so long lets them down */far:95,calm:14,/** fewer pieces than this are no wall */pieces:4,/** they come from this near */from:75} as const;
const TOPS=new Set(['palisade','stonewall','gate']),next=new WeakMap<Game,number>(),quiet=new WeakMap<Game,Map<number,number>>();
const d=(a:{x:number;z:number},b:{x:number;z:number})=>Math.hypot(a.x-b.x,a.z-b.z);
/** Free to go: an archer or gunner without an order of the player's. */
const free=(u:Unit)=>u.hp>0&&!u.prisoner&&!u.wallStand&&!u.boat&&!u.rout&&!u.withdraw&&!u.assault&&!u.playerTactical&&!u.expedition&&u.pillage<0&&u.gunId===undefined&&u.type!=='cavalry'&&u.range>=8&&u.shelterId===undefined&&(u.team!==0||!u.selected||!!u.emergency)&&(!!u.emergency?.defending||(u.militia===true||u.type!=='worker')&&(u.order==='idle'||u.order==='hold'||u.order==='attack'&&!u.attackDestination));
export function tickWallWatch(g:Game){
 const now=g.state.time,at=next.get(g)??0;if(now<at&&at-now<9)return;next.set(g,now+WATCH.every);if(g.fieldOnly)return;
 const walls=new Map<number,Building[]>();for(const b of g.state.buildings)if(b.hp>0&&TOPS.has(b.type)&&g.finished(b)){const l=walls.get(b.team);if(l)l.push(b);else walls.set(b.team,[b]);}
 if(!walls.size)return;let calm=quiet.get(g);if(!calm)quiet.set(g,calm=new Map());
 const armed=g.state.units.filter(u=>u.hp>0&&!u.prisoner&&!u.rout&&!u.withdraw&&(u.militia||u.type!=='worker'));
 for(const [team,list] of walls){if(list.length<WATCH.pieces)continue;
  let foe:Unit|null=null,wall:Building|null=null,low:number=WATCH.far;for(const e of armed)if(e.team!==team&&g.isFoe(team,e.team))for(const b of list){const k=d(e,b);if(k<low){low=k;foe=e;wall=b;}}
  if(foe&&wall&&low<=WATCH.sees){calm.set(team,now);const spot=wall,go=g.state.units.filter(u=>u.team===team&&free(u)&&d(u,spot)<WATCH.from);if(!go.length)continue;
   const was=new Map(go.map(u=>[u,u.emergency]));manWall(g,go,spot);
   for(const u of go)if(u.wallStand){const e=was.get(u);u.wallStand.auto={job:e?e.job:u.job,lock:e?!!e.jobLock:!!u.jobLock,worker:u.type==='worker'&&!!e};}}
  else if(!foe){const since=calm.get(team)??now-WATCH.calm;if(now-since<WATCH.calm)continue;
   for(const u of g.state.units)if(u.team===team&&u.wallStand?.auto&&u.wallStand.down===undefined&&u.hp>0){const a=u.wallStand.auto;u.target=null;u.stationOnArrival=undefined;u.workReason='The danger is past';if(a.worker){u.job=a.job;u.jobLock=a.lock;u.emergency=undefined;}u.order='idle';if(!u.wallStand.top&&u.wallStand.rise===undefined)delete u.wallStand;}}}
}
registerTickHook('wall-watch',tickWallWatch);
