import type {Game} from '../sim';
import type {GameState} from '../types';
import {registerStateSanitizer} from '../extensions';
import {AIRCRAFT,AIR_RULES as R,isAirKind,type AirKind} from './rules';
export type P={x:number;z:number};
export type Craft={/** running down a deck, or coming home to one */deck?:{ship:number;phase:'run'|'astern'|'glide'|'roll'|'stow';at:number;v:number;since:number};id:number;team:number;kind:AirKind;x:number;y:number;z:number;yaw:number;/** leaning into the turn, nose up: for the eye */bank:number;nose:number;speed:number;hp:number;/** flying, coming down, lying there */phase:'up'|'falling'|'wreck';
 /** where it circles when it has nothing to do, and where it fetches shot and bombs */station:P;home:P;rounds:number;bombs:number;/** what it is to attack; the ground when nobody is named */mark?:P&{unit?:number;building?:number;craft?:number;given?:true};
 /** looks for its own marks */free?:true;/** told to do nothing before the fight begins */quiet?:true;/** pulls away from the mark until then */awayUntil?:number;/** on its way home, or there until */homeward?:true;readyAt?:number;/** bombs of this pass still to go, and when the next one does */stick?:number;nextBomb?:number;
 /** 0..1: what this pilot has learned, by flying and most of all by fighting */flown?:number;burst?:number;firedAt?:number;hitAt?:number;wreckAt?:number;/** the carrier it belongs to, since when it flies, and until when it can without a deck */ship?:number;upAt?:number;adrift?:number;/** rockets sent since it was last at home, and when the last went */sent?:number;sentAt?:number;/** how it moves while it stands in the air: for its own ease only */drift?:P;/** picked by the player */picked?:boolean};
/** For the eye only: where bullets strike the ground, and flak in the sky. */
export type Speck={x:number;y:number;z:number;at:number;kind:'dirt'|'flak'};
/** a rocket on its way to another craft. Not kept in a save: it lives three seconds */
export type Dart={x:number;y:number;z:number;yaw:number;nose:number;to:number;team:number;at:number;bite:number};
export type Air={list:Craft[];specks:Speck[];darts?:Dart[]};
export const ensureAir=(g:Game):Air=>g.state.air??={list:[],specks:[]};
export const flying=(c:Craft)=>c.phase==='up'&&c.hp>0;
export const craftOf=(g:Game,team?:number):Craft[]=>(g.state.air?.list??[]).filter(c=>flying(c)&&(team===undefined||c.team===team));
export const pickedCraft=(g:Game):Craft[]=>(g.state.air?.list??[]).filter(c=>c.picked&&c.team===0&&flying(c));
export function speck(g:Game,x:number,y:number,z:number,kind:Speck['kind']){const l=ensureAir(g).specks;l.push({x,y,z,at:g.state.time,kind});if(l.length>90)l.splice(0,l.length-90);}
/** Is the fall of shot there seen from above by this people? */
export const spotted=(g:Game,team:number,p:P)=>!!g.state.air?.list.some(c=>c.team===team&&flying(c)&&(c.kind==='balloon'||c.kind==='biplane'||c.kind==='helicopter'||c.kind==='drone')&&Math.hypot(c.x-p.x,c.z-p.z)<(c.kind==='balloon'?R.eye:60));
export function hurtCraft(g:Game,c:Craft,dmg:number){
 if(!flying(c)||!(dmg>0))return;c.hp=Math.max(0,c.hp-dmg);c.hitAt=g.state.time;if(c.hp>0)return;c.phase='falling';c.mark=undefined;c.picked=false;g.onSfx('shellburst',{x:c.x,z:c.z});
}
const fin=(n:unknown,a=-1e5,b=1e9):n is number=>typeof n==='number'&&Number.isFinite(n)&&n>=a&&n<=b,point=(p:unknown):p is P=>!!p&&typeof p==='object'&&fin((p as P).x,-1e5,1e5)&&fin((p as P).z,-1e5,1e5);
registerStateSanitizer('air:schema',(s:GameState)=>{
 const raw=s.air as unknown as Air|undefined;if(raw===undefined)return;const ids=new Set<number>();
 const list=!raw||!Array.isArray(raw.list)?[]:raw.list.filter(c=>!!c&&typeof c==='object'&&isAirKind(c.kind)&&fin(c.id,1)&&!ids.has(c.id)&&(ids.add(c.id),true)&&fin(c.team,0,(s.tribes?.length??1)-1)&&point(c)&&point(c.station)&&point(c.home)&&[c.y,c.yaw,c.bank,c.nose].every(n=>fin(n,-1e4,1e4))&&fin(c.speed,0,200)&&fin(c.hp,0,1e4)&&fin(c.rounds,0,1e4)&&fin(c.bombs,0,1e3)&&['up','falling','wreck'].includes(c.phase)).slice(0,R.mostCraft)
  .map(c=>({id:c.id,team:c.team,kind:c.kind,x:c.x,y:c.y,z:c.z,yaw:c.yaw,bank:c.bank,nose:c.nose,speed:c.speed,hp:Math.min(c.hp,AIRCRAFT[c.kind].hp),phase:c.phase,station:{x:c.station.x,z:c.station.z},home:{x:c.home.x,z:c.home.z},rounds:c.rounds,bombs:c.bombs,...(c.free?{free:true as const}:{}),...(Number.isSafeInteger(c.ship)?{ship:c.ship}:{}),...(fin(c.upAt,0)?{upAt:c.upAt}:{}),...(fin(c.adrift,0)?{adrift:c.adrift}:{}),...(c.quiet?{quiet:true as const}:{}),...(fin(c.wreckAt)?{wreckAt:c.wreckAt}:{})}));
 if(list.length)s.air={list,specks:[]};else delete s.air;
});
