/** Trying something new, where everybody can see it (docs/DISCOVERY.md).
 *  Somebody with the right hands goes to the right place and works at it. A new way has two or three snags. A practised hand knows one or two of them beforehand, whoever has seen it done
 *  knows one more, somebody who learnt it elsewhere knows them all, and every failed try finds the next. No dice: what is left to find can be counted beforehand. */
import type {Game} from '../sim';
import type {BldType,Building,Unit} from '../types';
import type {MethodDef} from './schema';
import type {SkillId} from '../skills';
import {matchesWorkplace} from '../workplaceTypes';
import {canLend,giveBack,lend} from '../lend';
import {methodDef} from './defs';
import {methodRecord} from './state';
import {trialCost} from './trialCost';

export const TRY={/** share of full skill that spares one snag */skill:.3,/** snags before iron, and after */snags:[2,3],/** work-seconds of an evening's puzzling */puzzle:14,/** and how many days apart */every:4,/** room round an open place */open:7} as const;
/** What goes wrong, by the work it is. First come, first found. */
const FAULTS:Partial<Record<SkillId,readonly string[]>>={
 smithing:['the fire was too cool','the fire died too soon','it cracked as it cooled'],pottery:['it burst in the fire','the fire was too cool','it cracked as it dried'],building:['it sagged','the joints gave way','it leaned'],
 weaving:['the threads broke','the colour ran','it came out uneven'],toolmaking:['it came apart','the parts did not fit','it wore through'],farming:['it was done too late in the year','the ground was too hard','weeds came first'],
 herding:['the animals shied','they broke out','they went lame'],riding:['the horse threw its rider','it would not turn','it bolted'],fighting:['the line broke up','they stood in each other’s way','they tired too soon'],sailing:['the wind took it','the rope tore','it would not steer'],
 shipwright:['it took on water','it turned over','the planks opened'],cooking:['it went sour','it burnt','it spoiled in a week'],trading:['the weights did not agree','nobody trusted it','the count was wrong'],tanning:['it went stiff','it tore','it rotted'],mining:['the ground fell in','water came in','the tunnel missed'],
};
const OWN:Record<string,readonly string[]>={
 'metal.oreSmelting':['only black slag: the fire was too cool','earth was mixed with the green stone','the pot let the metal run out'],'metal.ironSmelting':['a lump full of slag, and it broke','it was hammered cold and split','the blast was too weak'],'metal.alloying':['too much tin: it was brittle','too little tin: it bent','it was poured too cool'],
 'metal.bronzeCasting':['the mould was damp and burst','the metal did not fill the point','it was poured too slowly'],'build.limeBurning':['the stone was only blackened','it was wetted too soon','the fire died in the night'],'build.stoneArch':['the frame was taken out too soon','the stones slid','the bank gave way'],
 'hull.dugout':['it rolled over'],'rig.sail':['the wind tore it','the mast split','it would not come about'],'record.papermaking':['it fell to pieces','the ink ran','it was thick as felt'],'arms.powder':['it only smouldered','it was damp','it burnt a hand'],'kiln.windowGlass':['it was cloudy','it cracked as it cooled','it stuck to the floor of the kiln'],
 'power.steamEngine':['the boiler leaked','the rod bent','it shook itself loose'],'arms.flight':['it did not leave the ground','a wing folded','it fell on its nose'],'food.brineBoiling':['it was bitter','the pan cracked','it stayed wet'],
};
export const faultsOf=(d:MethodDef):readonly string[]=>OWN[d.id]??FAULTS[d.skill]??['it did not hold','it came out wrong','it was too weak'];
export type Snag={text:string;/** how it was got past */by:'left'|'skill'|'seen'|'shown'|'found'};
/** What stands between these people and the new way, in the hands of this maker. */
export function snagsOf(g:Game,team:number,d:MethodDef,mastery:number):Snag[]{
 const m=methodRecord(g,team,d.id),n=d.eraHint<=2?TRY.snags[0]:TRY.snags[1],all=faultsOf(d),out:Snag[]=Array.from({length:n},(_,i)=>({text:all[i%all.length],by:'left'}));
 const shown=!!m?.provenance.some(p=>(p.kind==='captured'||p.kind==='inherited'||p.kind==='taught')&&p.sourceTeam!==team),seen=!!m?.provenance.some(p=>p.kind==='observed'||p.kind==='recorded'||p.kind==='experimented'&&p.sourceTeam!==undefined&&p.sourceTeam!==team);
 // what was found the hard way stands first; a skilled hand spares the last
 const found=Math.min(n,m?.failures??0);for(let i=0;i<found;i++)out[i].by='found';if(shown){for(const s of out)if(s.by==='left')s.by='shown';return out;}
 let spare=Math.min(2,Math.floor(mastery/TRY.skill+1e-9));for(let i=n-1;i>=0&&spare>0;i--)if(out[i].by==='left'){out[i].by='skill';spare--;}
 if(seen){const s=[...out].reverse().find(s=>s.by==='left');if(s)s.by='seen';}
 return out;
}
export const snagsLeft=(g:Game,team:number,d:MethodDef,mastery:number)=>snagsOf(g,team,d,mastery).filter(s=>s.by==='left').length;

/* ---------- the place and the person ---------- */
const HOUSE:Partial<Record<SkillId,readonly BldType[]>>={smithing:['forge','kiln','workshop'],pottery:['kiln','potter'],building:['workshop'],weaving:['fibreWorkshop','workshop'],toolmaking:['workshop'],farming:['farm'],herding:['pen'],riding:['stables','pen'],cooking:['hearth','oven'],sailing:['dock'],shipwright:['dock'],trading:['market','townhall'],tanning:['tanner','workshop'],mining:['quarry'],fighting:['barracks']} as never;
export type TryPlace={x:number;z:number;site?:Building};
/** Where it is tried: its own workplace, else a fitting one, else the open ground by the hall or the camp fire. */
export function tryPlace(g:Game,team:number,d:MethodDef):TryPlace{
 const need=d.needs.site??trialCost(d)?.site,mine=g.state.buildings.filter(b=>b.team===team&&b.hp>0&&g.finished(b));for(const t of [...(need?[need as string]:[]),...(HOUSE[d.skill]??[]),'workshop','hearth','townhall']){const b=mine.find(b=>matchesWorkplace(b.type,t as BldType));if(b)return{x:b.x,z:b.z,site:b};}
 const h=g.campOf(team);return{x:h.x+TRY.open*.6,z:h.z+TRY.open*.4};
}
/** Send this person to it. `puzzle` seconds: only thinking and fiddling; otherwise the real try that is under way. */
export function sendToTry(g:Game,u:Unit,d:MethodDef,puzzle?:number):boolean{
 if(!canLend(g,u,u.team,false,d.skill==='fighting'||d.skill==='riding'))return false;lend(g,u);u.tryWork={method:d.id,...(puzzle!==undefined?{left:puzzle}:{})};u.workReason=`Off to try ${d.name.toLowerCase()}`;return true;
}
export function dropTry(g:Game,u:Unit){if(!u.tryWork)return;delete u.tryWork;giveBack(g,u);}
/** One person at a try, for one step. Returns true while it has them. */
export function tryWorkAI(g:Game,u:Unit,dt:number):boolean{
 const w=u.tryWork;if(!w)return false;const d=methodDef(w.method),p=d&&methodRecord(g,u.team,d.id)?.pending,real=w.left===undefined;
 if(!d||u.order!=='hold'||real&&(!p||p.makerId!==u.id||p.need===undefined)){delete u.tryWork;if(u.order==='hold')giveBack(g,u);return false;}
 const at=tryPlace(g,u.team,d),name=d.name.toLowerCase(),spot=at.site?g.interactionSpot(u,at.site):g.nearestWalk(u,at.x,at.z);
 if(!spot){dropTry(g,u);return false;}
 const near=at.site?g.buildingWorkReached(u,at.site):Math.hypot(u.x-spot.x,u.z-spot.z)<=1.6;
 if(!near){u.tx=spot.x;u.tz=spot.z;u.workReason=`Off to try ${name}`;const stop=g.steer(u,dt);if(!stop||Math.hypot(u.x-spot.x,u.z-spot.z)>3.2)return true;}
 u.vx=0;u.vz=0;u.stride+=dt*5;if(at.site)u.facing=Math.atan2(at.site.x-u.x,at.site.z-u.z);u.workReason=real?`Trying ${name}`:`Puzzling over ${name}`;
 if(real){p!.work=Math.min(p!.need!,(p!.work??0)+dt);return true;}
 w.left!-=dt;if(w.left!<=0)dropTry(g,u);return true;
}
/** Who is at it now, if anybody. */
export const trierOf=(g:Game,team:number,id:string)=>g.state.units.find(u=>u.team===team&&u.hp>0&&u.tryWork?.method===id);
