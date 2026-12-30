/** Two peoples in one war. When an ally's host sets out against an enemy of both, the others raise a host of their own, march to the camp before the town, and go in when it goes in; the first host waits for them a while.
 *  This is how the great battles came about: Greeks at Plataea, all Gaul at Alesia, the allies against one who had grown too strong. The same for every people; the player's own only while his council rules. Saved as state.alliedHosts. */
import type {Game} from '../sim';
import type {Building,GameState,Unit} from '../types';
import {registerStateSanitizer,registerTickHook} from '../extensions';
import {fighter,isLeaving,orderAssault,strength,withdrawFighters} from '../battle';
import {isDependent,reserveSeconds} from '../settlement';
import {commandsInField,governsItself} from '../warLead';
import {activePact,alliesOf} from '../alliances';
import {declareSocietyHostility} from '../societyRelations';
import {knownSettlementSite} from '../barter';
import {armFromStock} from '../armingCall';
import {queueStandDown} from '../demobilization';
import type {InvasionCampaign} from '../rivalInvasion';
import {openAccount} from './account';
import {heartOfHost,leaveHost,ofHost,sendAll,stagesOf} from './host';
type P={x:number;z:number};
export type AlliedHost={id:number;team:number;/** the campaign it belongs to */with:number;target:number;hallId:number;ids:number[];levy:number[];first:number;stage:'gather'|'march'|'camp'|'fight';at:number;leg:number;x:number;z:number};
export const ALLIED={look:5,/** share of the grown people who go */share:.3,least:5,most:60,/** of its own fighters some stay at home */guard:.3,food:240,gather:50,together:20,wait:26,/** how long the first host holds back for them */patience:170,broken:.4,/** no coalition against a small village */playerAdults:22,hosts:8,/** what an ally's word counts for when a ruler reckons his chances */hope:.4} as const;
const R=ALLIED,dist=(a:P,b:P)=>Math.hypot(a.x-b.x,a.z-b.z);
type S=GameState&{alliedHosts?:AlliedHost[]};const st=(g:Game)=>g.state as S;
const LIVE:readonly string[]=['marching','siege'];
export const alliedHosts=(g:Pick<Game,'state'>)=>(g.state as S).alliedHosts??[];
const grown=(g:Game,team:number)=>g.state.units.filter(u=>u.team===team&&u.hp>0&&!u.prisoner&&u.type!=='leader'&&!isDependent(g,u));
/** Friends who would come against this enemy. */
export function wouldJoin(g:Game,team:number,target:number):number[]{
 const s=g.state.tribes,own=(t:number)=>t===0?governsItself(g.state,0):commandsInField(g.state,t),list=new Set(alliesOf(g,team));
 // the player's alliances are written on the neighbour's side
 if(team===0)for(const t of s){if(t.id!==0&&t.id!==3&&t.ally&&!t.hostile&&t.alive)list.add(t.id);}else if(g.tribe(team)?.ally&&!g.tribe(team).hostile)list.add(0);
 return [...list].filter(t=>t!==target&&t!==3&&!!g.tribe(t)?.alive&&own(t)&&!activePact(g,t,target)&&!(target===0&&g.tribe(t).ally)&&!(t===0&&g.tribe(target).ally)&&reserveSeconds(g,t)>=R.food&&(g.isFoe(t,target)||!!knownSettlementSite(g,target,t))&&!g.state.rivalInvasion?.campaigns.some(c=>LIVE.includes(c.phase)&&(c.team===t||c.target===t)));
}
/** What allies add to the reckoning of a ruler who thinks of war. */
export function alliedHope(g:Game,team:number,target:number,power:(team:number)=>number):number{let n=0;for(const t of wouldJoin(g,team,target))if(g.isFoe(t,target))n+=power(t)*R.hope;return n;}
const free=(g:Game,u:Unit)=>u.hp>=u.maxHp*.6&&!u.boat&&u.host===undefined&&!isLeaving(u)&&!u.standingGuard&&!u.selected&&!u.playerTactical&&u.escortId===undefined&&!u.societyMissionId&&!u.emergency&&!u.conflictIntent&&!u.expedition&&!u.envoy&&!u.visit&&!u.trade&&!u.foundingJourney&&!u.tributeJourney&&u.carry===0; // as for the first host: work in hand waits when a people goes to war
export function musterAllied(g:Game,team:number,c:InvasionCampaign,hall:Building):AlliedHost|null{
 const folk=grown(g,team),homes=g.state.buildings.filter(b=>b.team===team&&b.type==='townhall'&&b.hp>0&&g.finished(b));if(!homes.length)return null;const home=homes.sort((a,b)=>dist(a,hall)-dist(b,hall))[0];
 const door=g.nearestWalk(folk[0]??hall as unknown as Unit,hall.x,hall.z+hall.d*.5+6),able=folk.filter(u=>free(g,u)&&dist(u,home)<=110&&(!door||g.workBoard.connected(g,u.x,u.z,door.x,door.z)));
 const want=Math.min(R.most,Math.floor(folk.length*R.share)),arms=able.filter(fighter).sort((a,b)=>strength(b)-strength(a)||a.id-b.id),men=arms.slice(0,Math.min(want,Math.ceil(arms.length*(1-R.guard)))),levy:number[]=[];
 const more=able.filter(u=>!fighter(u)&&u.type==='worker').sort((a,b)=>(b.combatXP??0)-(a.combatXP??0)||a.id-b.id);if(men.length+more.length<R.least||want<R.least)return null;
 for(const u of more){if(men.length>=want)break;if(!armFromStock(g,u,team))u.militia=true;levy.push(u.id);men.push(u);}
 const to=heartOfHost(ofHost(g,c)),d=dist(to,home)||1,p=g.nearestWalk(men[0],home.x+(to.x-home.x)/d*28,home.z+(to.z-home.z)/d*28)??home;
 const h:AlliedHost={id:g.id(),team,with:c.id,target:c.target,hallId:hall.id,ids:men.map(u=>u.id),levy,first:men.length,stage:'gather',at:g.state.time,leg:0,x:p.x,z:p.z};for(const u of men){g.interruptMission(u);u.host=h.id;u.jobLock=true;u.workReason='Called to march with our allies';}
 (st(g).alliedHosts??=[]).push(h);if(!g.isFoe(team,c.target)){declareSocietyHostility(g,team,c.target);if(team===0||c.target===0)g.makeHostile(team||c.target);}openAccount(g,team,c.target);
 const name=(t:number)=>g.tribe(t)?.name??'The neighbours';
 if(c.target===0)g.banner(`${name(team)} marches with ${name(c.team)} against us: ${men.length} more fighters.`,10);else if(team===0)g.banner(`${men.length} of ours march with ${name(c.team)} against ${name(c.target)}.`,9);else if(c.team===0)g.banner(`${name(team)} marches with us: ${men.length} fighters.`,9);
 return h;
}
const men=(g:Game,h:AlliedHost)=>{const ids=new Set(h.ids);return g.state.units.filter(u=>ids.has(u.id)&&u.host===h.id&&u.hp>0&&!u.prisoner);};
function disband(g:Game,h:AlliedHost){st(g).alliedHosts=alliedHosts(g).filter(x=>x!==h);const l=men(g,h),levy=new Set(h.levy);for(const u of l)leaveHost(u);withdrawFighters(g,l.filter(u=>!isLeaving(u)&&!levy.has(u.id)),'order');for(const u of l)if(levy.has(u.id))queueStandDown(g,u);}
/** Should the first host stay in its camp a little longer? */
export function waitsForAllies(g:Game,c:InvasionCampaign,camp:P):boolean{if(c.stormAt!==undefined||g.state.time-(c.arrivedAt??g.state.time)>R.patience)return false;return alliedHosts(g).some(h=>h.with===c.id&&h.stage!=='fight'&&h.stage!=='camp'&&men(g,h).length>=h.first*R.broken&&dist(heartOfHost(men(g,h)),camp)<520);}
function lead(g:Game,h:AlliedHost){
 const now=g.state.time,l=men(g,h).filter(u=>!isLeaving(u)&&u.hp>u.maxHp*.2),c=g.state.rivalInvasion?.campaigns.find(c=>c.id===h.with&&LIVE.includes(c.phase)),hall=g.state.buildings.find(b=>b.id===h.hallId&&b.hp>0&&b.team===h.target);
 if(!c||!hall||!g.isFoe(h.team,h.target)||l.length<Math.max(2,h.first*R.broken)){disband(g,h);return;}
 const heart=heartOfHost(l),first=ofHost(g,c).filter(u=>!isLeaving(u)),before=c.camp&&(c.stage==='halt'||c.stage==='storm')?c.camp:first.length?heartOfHost(first):hall;
 // beside the others, not among them
 const d=dist(before,hall)||1,side=h.id%2?1:-1,camp={x:before.x+(hall.z-before.z)/d*16*side,z:before.z-(hall.x-before.x)/d*16*side},spot=g.nearestWalk(l[0],camp.x,camp.z)??before,up=(p:P)=>l.filter(u=>dist(u,p)<=R.together).length/l.length,since=now-h.at;
 const foes=g.state.units.filter(o=>o.team===h.target&&fighter(o)&&!isLeaving(o)&&dist(o,heart)<28&&g.workBoard.connected(g,heart.x,heart.z,o.x,o.z));
 if(h.stage!=='fight'&&(c.stage==='storm'&&dist(heart,hall)<90||foes.length>=2)){if(c.stage==='storm'){h.stage='fight';h.at=now;}orderAssault(g,l,foes.length?heartOfHost(foes):hall);return;}
 if(h.stage==='gather'){sendAll(g,l,h,'move','Gathering to march with our allies',hall);if(up(h)>=.8||since>R.gather&&up(h)>=.4||since>R.gather*2){h.stage='march';h.at=now;h.leg=0;}return;}
 if(h.stage==='march'){
  if(dist(heart,spot)<18){h.stage='camp';h.at=now;return;}
  const pts=stagesOf(g,h.id,h,spot),leg=Math.min(h.leg,pts.length-1),p=pts[leg];if(up(p)>=.7||since>R.wait&&up(p)>=.35||since>R.wait*3){h.leg=Math.min(pts.length-1,leg+1);h.at=now;}const to=h.leg>=pts.length-1?spot:pts[h.leg];sendAll(g,l,to,'attackmove','Marching with our allies',hall);return;
 }
 if(h.stage==='camp'){sendAll(g,l,spot,'move','Before the town with our allies',hall);if(dist(heart,spot)>60){h.stage='march';h.at=now;}return;}
 if(Math.floor(now)%4===0){// nobody hacks at the door of the hall while its people stand behind him with spears
  const near=foes.length>=2,idle=l.filter(u=>!(u.order==='attack'&&u.target&&u.target.hp>0&&!(near&&u.target.kind==='building'))&&u.order!=='attackmove'&&u.order!=='return'&&!u.wallStand&&!u.storm);if(idle.length)orderAssault(g,idle,near?heartOfHost(foes):hall);}
}
const looked=new WeakMap<Game,number>();
registerTickHook('war:allied',g=>{
 const now=g.state.time,w=Math.floor(now);if(looked.get(g)===w)return;looked.set(g,w);for(const h of [...alliedHosts(g)])lead(g,h);if(w%R.look!==0)return;
 for(const c of g.state.rivalInvasion?.campaigns??[]){if(c.phase!=='marching'||c.shore||c.stage!=='gather'&&c.stage!=='march')continue;const hall=g.state.buildings.find(b=>b.id===c.hallId&&b.hp>0&&b.team===c.target);if(!hall)continue;
  if(c.target===0&&grown(g,0).length<R.playerAdults)continue;
  for(const t of wouldJoin(g,c.team,c.target)){const asked=c.asked??=[];if(asked.includes(t)||alliedHosts(g).length>=R.hosts)continue;asked.push(t);musterAllied(g,t,c,hall);}}
});
registerStateSanitizer('war:allied',s=>{const x=s as S,n=s.tribes?.length??0,f=(v:unknown)=>typeof v==='number'&&Number.isFinite(v),ids=(v:unknown)=>Array.isArray(v)&&v.length<=96&&v.every(f);if(x.alliedHosts===undefined)return;
 x.alliedHosts=Array.isArray(x.alliedHosts)?x.alliedHosts.filter(h=>!!h&&f(h.id)&&[h.team,h.target].every(t=>Number.isInteger(t)&&t>=0&&t<n)&&f(h.with)&&f(h.hallId)&&ids(h.ids)&&ids(h.levy)&&f(h.first)&&['gather','march','camp','fight'].includes(h.stage)&&f(h.at)&&f(h.leg)&&f(h.x)&&f(h.z)).slice(0,R.hosts):[];});
