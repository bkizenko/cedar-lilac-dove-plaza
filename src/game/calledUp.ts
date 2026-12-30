import type {Game} from './sim';
import type {Unit} from './types';
import {standDownKeepArms} from './soldierLife';
import {dutyOf} from './guardDuty';
import {campaignsAgainst} from './rivalInvasion';
import {warUnderWay} from './warLead';
import {squadOfUnit} from './squads';
import {isDependent} from './settlement';
import {withdrawingFromDefense} from './demobilization';
import {passiveRaidScout,peacefulVisit} from './defenseVisitors';

/** People called to arms by the player, and the work they left. Whichever button called them, those who get no order and see no enemy go back to that work,
 * the weapon kept at home. A raid can carry this same assignment until the physical return. */
type CivilianWork=Pick<Unit,'job'|'foodRole'>&{jobLock:boolean};
export type CalledUp=CivilianWork&{since:number;/** absent in older saves */weaponSource?:'stock'|'reserve';/** already shown where to gather */told?:true};
export const CALLED_RULES={waitSeconds:45,foeMeters:75,gatherBeyond:14,reviewSeconds:1} as const;
const R=CALLED_RULES;
/** The work to come back to: remembered from an earlier call or the horn, otherwise what they do now. */
export function workOf(u:Unit):CivilianWork{
 const saved=u.called??u.emergency??u;
 const work:CivilianWork={job:saved.job??null,jobLock:!!saved.jobLock};
 if(work.job==='food'&&!u.huntOnly&&(u.called?.foodRole||u.foodRole))work.foodRole=true;
 return work;
}
export function callAway(g:Game,u:Unit,work:CivilianWork,weaponSource:NonNullable<CalledUp['weaponSource']>){if(u.team!==0)return;u.called={...work,since:g.state.time,weaponSource};u.jobLock=false;}
export function validCalledUp(u:Pick<Unit,'called'>):boolean{const c=u.called;return c===undefined||!!c&&typeof c==='object'&&(c.job===null||typeof c.job==='string'&&c.job.length<24)&&typeof c.jobLock==='boolean'&&Number.isFinite(c.since)&&(c.told===undefined||c.told===true)&&(c.foodRole===undefined||c.foodRole===true&&c.job==='food')&&(c.weaponSource===undefined||c.weaponSource==='stock'||c.weaponSource==='reserve');}
/** Reasons an armed villager carries when nobody has told them what to do next. Saves from before calls were remembered hold people stuck with one of these. */
const unasked=/^(Armed civilian|Back under arms|Danger passed|Returning to village work|Militia defending|Alarm|Defense horn|Gathering|Rallied)/;
const seen=new WeakMap<Unit,number>(),reviewed=new WeakMap<Game,number>();
const waiting=(g:Game,u:Unit)=>u.team===0&&u.hp>0&&!!u.militia&&u.type!=='leader'&&(u.order==='hold'||u.order==='idle')&&!u.emergency&&!u.prisoner&&!u.boat&&!u.standingGuard&&!u.drilling&&!u.demobilizing&&
 !u.job&&!u.target&&u.carry===0&&u.escortId===undefined&&u.shelterId===undefined&&!u.conflictIntent&&!u.townGoal&&!u.returnAfterCombat&&u.massRaidTarget===undefined&&!(u.pillage>=0)&&!u.withdraw&&!u.rout&&!u.playerTactical&&!u.expedition&&!u.scout&&!u.envoy&&!u.visit&&
 !isDependent(g,u)&&!dutyOf(g,u)&&!squadOfUnit(g,u.id);
export function tickCalledUp(g:Game,/** how many Auto keeps under arms */autoWants:(g:Game)=>number){
 const now=g.state.time;if(now<(reviewed.get(g)??0)&&(reviewed.get(g)??0)-now<=R.reviewSeconds)return;reviewed.set(g,now+R.reviewSeconds);
 const some=g.state.units.filter(u=>waiting(g,u)&&(u.called||(!u.stationOnArrival||u.workReason?.startsWith('Rallied'))&&unasked.test(u.workReason??'')));if(!some.length)return;
 const foes=g.state.units.filter(e=>e.hp>0&&e.team!==0&&!e.prisoner&&(e.team===3||e.militia||e.type!=='worker')&&g.isFoe(0,e.team)&&
  g.visibleAt(e.x,e.z)&&!withdrawingFromDefense(e)&&!passiveRaidScout(e)&&!peacefulVisit(g,e,0));
 const besieged=campaignsAgainst(g,0).some(c=>c.phase==='marching'||c.phase==='siege'),army=new Set(warUnderWay(g.state,0)?.armyIds??[]);
 const home:Unit[]=[];let spare=g.state.autoWorkEnabled===true?g.state.units.filter(u=>u.team===0&&u.hp>0&&u.militia&&!u.prisoner).length-autoWants(g):Infinity;
 for(const u of some){
  if(u.called&&!u.called.told){u.called.told=true;gather(g,u);}
  const last=u.called?.since??seen.get(u)??now;if(!u.called&&!seen.has(u))seen.set(u,now);
  if(u.selected||besieged||army.has(u.id)||foes.some(e=>Math.hypot(e.x-u.x,e.z-u.z)<R.foeMeters)||last>now){if(u.called)u.called.since=now;else seen.set(u,now);continue;}
  // Those Auto keeps under arms are its own to send home; people the player called are not.
  if(now-last<R.waitSeconds)continue;
  if(!u.called&&spare<=0)continue;
  home.push(u);spare--;
 }
 for(const u of home){const work=workOf(u);delete u.called;seen.delete(u);standDownKeepArms(g,[u],true);u.job=work.job;u.jobLock=!!work.job&&work.jobLock;u.foodRole=work.foodRole;u.workReason='Nobody to fight — back to work, arms kept ready';}
 if(home.length)g.banner(`${home.length} back to work, arms kept ready`,3);
}
/** An army waits together: a few steps from the barracks or the hall, in the open. */
function gather(g:Game,u:Unit){
 const own=g.state.buildings.filter(b=>b.team===0&&b.hp>0&&g.finished(b)),d=(b:{x:number;z:number})=>Math.hypot(b.x-u.x,b.z-u.z);
 const at=own.filter(b=>b.type==='barracks').sort((a,b)=>d(a)-d(b))[0]??own.filter(b=>b.type==='townhall').sort((a,b)=>d(a)-d(b))[0]??g.campOf(0);if(!at)return;
 const n=g.state.units.filter(v=>v!==u&&v.team===0&&v.called?.told).length,x=at.x+((n%6)-2.5)*2,z=at.z+R.gatherBeyond+Math.floor(n/6)*2;
 const spot=g.nearestWalk(u,x,z);if(!spot||!g.workBoard.connected(g,u.x,u.z,spot.x,spot.z))return;
 if(Math.hypot(spot.x-u.x,spot.z-u.z)<2)return;
 u.order='move';u.tx=spot.x;u.tz=spot.z;u.stationOnArrival=true;u.workReason='Gathering for your order';g.invalidateRoute(u);
}
