/** Families follow land. When fields, game and ore by a daughter town could keep more people than live there, and the mother town is the fuller one, a household packs up and goes.
 *  This is how colonies outgrew their founders: not by being told to, but because a family lived better there. Same rule for every people; the player's only on full autonomy. */
import type {Game} from '../sim';
import type {Unit} from '../types';
import {isRivalTeam} from '../factions';
import {isDependent,reserveSeconds} from '../settlement';
import {availableToPlanner} from '../workCommitments';
import {hearthLedger} from './hearthCap';
import {offerOf} from '../strategy/land';
import {rivalKnowsFn} from '../rivalDevelopment';

export const FAMILIES={every:60,/** how much better a life must look to be worth the walk */pull:1.25,/** a town that small lets nobody go */keep:9,/** ready food the realm must have to feed people on the move */larder:200,/** share of a town that may go at once */share:.2} as const;
const due=new WeakMap<object,Map<number,number>>(),lands=new WeakMap<object,Map<number,{at:number;v:number}>>();
/** People the country round a hall can keep: soil, wild food and things worth digging. */
export function livingAt(g:Game,team:number,hall:{id:number;x:number;z:number}):number{
 let m=lands.get(g.state);if(!m)lands.set(g.state,m=new Map());const old=m.get(hall.id);if(old&&g.state.time-old.at<300)return old.v;
 const o=offerOf(g,team,hall,hall,(g.tribe(team)?.age??0)>=2?'iron':'copper',team===0?()=>true:rivalKnowsFn(g,team)),v=8+2.2*o.land+1.5*o.wild+Math.min(8,o.ore/15)+Math.min(6,o.tin/20)+2*o.rich;m.set(hall.id,{at:g.state.time,v});return v;
}
export function familiesMove(g:Game,team:number):boolean{
 if(!(isRivalTeam(team)||team===0&&g.state.fullAutonomy)||!g.tribe(team)?.alive||!g.state.settlements)return false;
 let m=due.get(g.state);if(!m)due.set(g.state,m=new Map());if((m.get(team)??0)>g.state.time)return false;m.set(team,g.state.time+FAMILIES.every);
 const rows=hearthLedger(g,team);if(rows.length<2||reserveSeconds(g,team)<FAMILIES.larder)return false;
 const life=rows.map(r=>({r,each:livingAt(g,team,{id:r.hall,x:r.x,z:r.z})/Math.max(1,r.residents)})),to=life.filter(x=>x.r.room>=3).sort((a,b)=>b.each-a.each)[0];if(!to)return false;
 const from=life.filter(x=>x!==to&&x.r.residents>=FAMILIES.keep&&to.each>x.each*FAMILIES.pull&&g.workBoard.connected(g,x.r.x,x.r.z,to.r.x,to.r.z)).sort((a,b)=>a.each-b.each)[0];if(!from)return false;
 const local=g.state.units.filter(u=>u.team===team&&u.hp>0&&!u.prisoner&&u.homeHall===from.r.hall&&u.type==='worker'&&!u.militia),adults=local.filter(u=>!isDependent(g,u)&&availableToPlanner(u)&&!u.trade&&u.tradeNeedsId===undefined).sort((a,b)=>a.ageT-b.ageT);
 // a couple, with their own children if they have any at home
 const going:Unit[]=[];for(const a of adults){const kids=local.filter(u=>isDependent(g,u)&&u.parents?.includes(a.id)),mate=adults.find(b=>b!==a&&kids.some(k=>k.parents?.includes(b.id)))??adults.find(b=>b!==a);if(!mate)break;going.push(a,mate,...kids);break;}
 if(going.length<2||going.length>Math.max(2,Math.min(to.r.room,from.r.residents*FAMILIES.share+1)))return false;
 for(const u of going){g.interruptMission(u);u.homeHall=to.r.hall;u.node=null;u.target=null;u.job=null;u.order='move';u.tx=to.r.x+4;u.tz=to.r.z+4;u.workReason='Moving to the assigned town';}
 return true;
}
