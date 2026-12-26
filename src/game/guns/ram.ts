/** The ram: brought to a gate or a wall by its people, swung until the way is open. It hits nothing but what it touches, so it takes orders and hands like any piece, but goes right up. */
import type {Game} from '../sim';
import type {Building,Unit} from '../types';
import {inward} from '../wallTop';
import {matterOfWall} from '../siege/rules';
import {GUNS,GUN_RULES} from './rules';
import type {Gun,P} from './state';
const dist=(a:P,b:P)=>Math.hypot(a.x-b.x,a.z-b.z),BARS=new Set(['gate','palisade','stonewall']);
/** Where it stands to strike: outside, square to the wall. */
export function ramSpot(g:Game,b:Building):P&{facing:number}{const i=inward(g,b),k=Math.max(b.w,b.d)*.4+3.4;return{x:b.x-i.x*k,z:b.z-i.z*k,facing:Math.atan2(i.x,i.z)};}
function target(g:Game,q:Gun):Building|undefined{
 const all=g.state.buildings.filter(b=>b.hp>0&&BARS.has(b.type)&&g.isFoe(q.team,b.team)),m=q.mark;if(m?.building!==undefined)return all.find(b=>b.id===m.building);
 if(!m&&!q.advance)return undefined;const at=m??q;return all.filter(b=>!m||dist(b,at)<30).sort((a,b)=>dist(a,at)-(a.type==='gate'?25:0)-dist(b,at)+(b.type==='gate'?25:0)||a.id-b.id)[0];
}
export function serveRam(g:Game,q:Gun,crew:readonly Unit[],quick:number,dt:number){
 const def=GUNS[q.kind];if(q.quiet){q.why='Told to wait';return;}const b=target(g,q);
 if(!b){q.why=q.fired?'The way is open':'Click a gate to break it';q.mark=undefined;delete q.advance;return;}
 if(q.mark?.building!==b.id)q.mark={x:b.x,z:b.z,building:b.id,...(q.mark?.given?{given:true as const}:{})};
 const p=ramSpot(g,b);if(dist(q,p)>1.6){q.want=p;q.phase='travel';return;}
 q.facing=p.facing;q.why=undefined;q.load=Math.min(1,q.load+quick*dt/def.load);if(q.load<1)return;
 q.load=0;q.fired++;q.firedAt=g.state.time;const m=matterOfWall(b);g.applyCombatDamage(q.team,b,def.wall[m==='wood'?0:m==='stone'?1:2],q.id);for(const u of crew)u.combatXP=Math.min(150,(u.combatXP||0)+.1);g.onSfx('stonefall',{x:q.x,z:q.z});
 if(b.hp<=0){q.mark=undefined;delete q.advance;}
}
/** What of an arrow gets through to those who work under the roof. */
export function roofed(g:Game,source:Pick<Unit,'range'>,t:Unit):number{if(t.gunId===undefined||source.range<8)return 1;const q=g.state.guns?.list.find(q=>q.id===t.gunId);return q&&GUNS[q.kind].touch&&q.phase!=='wreck'&&dist(q,t)<4.5?GUN_RULES.roof:1;}
