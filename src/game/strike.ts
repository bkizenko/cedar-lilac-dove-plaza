import type {Game} from './sim';
import type {Building,Unit} from './types';
import {roleOfType,type StrikeFacts} from './combatCounters';
import {isLeaving} from './battleState';
import {tuningOf} from './combatTuning';
import {atTip,backing,braced,covered as covering} from './heldRanks';
import {horseWeight} from './horseKinds';

/** How groups fight, for every people alike: whom to strike, where to stand, when nerve fails, how to get away,
 * and when a band's own leader judges the fight worth having. Everything is read from what stands in sight. */
export const BATTLE_RULES={
 /** Blows between people land this hard, so a fight lasts long enough to see, answer and leave. */fightPace:.3,/** a man who has turned his back and runs is cut down quickly */chasePace:.8,/** powder decides more in the few shots it gets before contact */shotPace:.42,/** an arrow that hits is a real wound; with a foe at arm's length a bow is a poor thing */arrowPace:1.25,armsLength:3.5,
 reviewSeconds:.5,/** how far a fighter feels the fight around them */senseMeters:22,hotSeconds:12,
 /** Nerve lost for the share of nearby friends just struck down, and won back for the enemy's. */
 friendFell:1.2,foeFell:1,leaderFell:.3,sideHit:.02,rearHit:.05,chargeHit:.1,
 /** Per second. */
 outnumbered:.03,outnumberedAt:1.4,outnumberedLimit:.07,/** being clearly more than they are lifts the heart */strong:.03,panic:.05,/** enemies past the end of our front, or behind it */flanked:.06,flankMeters:11,wounded:.015,calm:.05,
 homeGround:.6,levy:1.2,leader:.45,veteranStep:.09,
 rallyNerve:.45,rallyQuiet:4,rallyMeters:20,rallySeconds:90,
 homeSafeMeters:20,fleeMeters:34,
 retarget:.6,/** leaving a fight: how slow the first steps are, and slower still with nobody to cover them */breakSeconds:2.5,breakMeters:4.5,breakPace:.42,breakCovered:.7,/** shooters with their own foot this near, before them, are covered */coverMeters:9,crowdMelee:2,pursuitOfRouted:14,/** and nobody runs after one longer than this */chaseSeconds:9,rideDownSeconds:16,rideDownMeters:40,holdAnswerMeters:16,/** men on a post step up to a foe this near once blows fall */stepUpMeters:7,
 /** Band judgement for peoples that lead themselves. */
 judgeSeconds:1.5,bandMeters:32,/** companies this far apart are two bodies */bodyMeters:16,sightMeters:38,turnBackOdds:.55,breakOffOdds:.45,/** arms this much stronger than ours beat even greater numbers */hopelessArms:1.6,mostOne:4,waitOdds:1.1,waitSeconds:14,musterSeconds:40,/** a band turns back from a wall it cannot break after this long */barredSeconds:45,homeDutyMeters:55,/** a raiding band strikes for at least this long before it weighs the odds */raidTrySeconds:12,raiderHeart:.35,towerWeight:3,
 /** of those struck down, how many live: standing in the fight, and already hurt and running */woundedShare:.92,caughtShare:.35,woundedHp:.12,spentHp:.35,
 splashMeters:2.8,splashShare:.75,splashMost:8,chargeRun:7,/** and people on foot */rushRun:6,
 push:.05,chargePush:1.1,cannonPush:.8,
} as const;
const R=BATTLE_RULES;
type Point={x:number;z:number};
const dist=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z);

// -- who stands near whom, one shared index per tick ---------------------------------------------------------------
type Grid={time:number;units:Unit[];cells:Map<number,Unit[]>};
const CELL=6,grids=new WeakMap<Game,Grid>(),key=(x:number,z:number)=>(Math.floor(x/CELL)+4096)*8192+Math.floor(z/CELL)+4096;
function grid(g:Game):Grid{
 let ix=grids.get(g);if(ix&&ix.time===g.state.time&&ix.units===g.state.units)return ix;
 ix={time:g.state.time,units:g.state.units,cells:new Map()};
 for(const u of g.state.units){if(u.hp<=0||u.shelterId||u.boat?.phase==='aboard')continue;const k=key(u.x,u.z),c=ix.cells.get(k);if(c)c.push(u);else ix.cells.set(k,[u]);}
 grids.set(g,ix);return ix;
}
export function eachNear(g:Game,x:number,z:number,r:number,f:(u:Unit,d:number)=>void){
 const cells=grid(g).cells,far=r*r*1.000001,x0=Math.floor((x-r)/CELL),x1=Math.floor((x+r)/CELL),z0=Math.floor((z-r)/CELL),z1=Math.floor((z+r)/CELL);
 for(let i=x0;i<=x1;i++)for(let j=z0;j<=z1;j++){const c=cells.get((i+4096)*8192+j+4096);if(c)for(const u of c){if(u.hp<=0)continue;const dx=u.x-x,dz=u.z-z;if(dx*dx+dz*dz>far)continue;const d=Math.hypot(dx,dz);if(d<=r)f(u,d);}}
}

// -- the moment of a blow -------------------------------------------------------------------------------------------
export type Moment={bornAt:number;blowAt:number;hurtAt:number;hurtBy?:number;/** shot at, hit or not */shotAt?:number;shotBy?:number;run:number;px:number;pz:number;sideHits:number;rearHits:number;chargeHits:number;chargeWeight?:number;retargetAt:number};
export const moments=new WeakMap<Unit,Moment>();
export const moment=(u:Unit)=>{let m=moments.get(u);if(!m){m={bornAt:0,blowAt:-1e9,hurtAt:-1e9,run:0,px:u.x,pz:u.z,sideHits:0,rearHits:0,chargeHits:0,retargetAt:0};moments.set(u,m);}return m;};
export function strikeSide(target:Unit,from:Point):'front'|'side'|'rear'{
 const dx=from.x-target.x,dz=from.z-target.z,d=Math.hypot(dx,dz);if(d<.05)return 'front';
 const c=(Math.sin(target.facing)*dx+Math.cos(target.facing)*dz)/d;return c>=.3?'front':c>=-.5?'side':'rear';
}
/** An arrow or ball that goes by is answered like one that hits. */
export function noteShotAt(g:Game,t:Unit|Building|null|undefined,by?:number){if(t?.kind!=='unit'||t.hp<=0||by===undefined)return;const m=moment(t);m.shotAt=g.state.time;m.shotBy=by;}
export const inReach=(u:Unit,t:Unit,slack=0)=>Math.hypot(u.x-t.x,u.z-t.z)<=u.range+t.r+.35+slack;
export function strikeFacts(g:Game,a:Unit,t:Unit):StrikeFacts{
 const distance=dist(a,t);if(distance>a.range+t.r+3)return {};
 let packed=0,around=0;
 eachNear(g,t.x,t.z,4.5,(u,d)=>{
  if(u===t)return;if(u.team===t.team){if(d<=2.4)packed++;}
  else if(u.target===t&&u.range<8&&u.order==='attack'&&!isLeaving(u)&&inReach(u,t))around++;
 });
 const cavalry=roleOfType(a.type)==='mounted';let covered=false;
 if(a.range>=8)eachNear(g,a.x,a.z,R.coverMeters,(u,d)=>{if(!covered&&u.team===a.team&&u.range<8&&(u.militia||u.type!=='worker')&&!u.prisoner&&!isLeaving(u)&&d>.5&&((u.x-a.x)*(t.x-a.x)+(u.z-a.z)*(t.z-a.z))/(d*(distance||1))>.5&&d<distance)covered=true;});
 return {covered,backed:a.range<8?backing(g,a):0,shoulders:covering(g,t),tip:a.range<8&&atTip(g,a),rush:!cavalry&&a.range<8&&moment(a).run>=R.rushRun&&!braced(g,t),side:strikeSide(t,a),height:a.y-t.y,distance,packed,around,charge:cavalry&&moment(a).run>=R.chargeRun,weight:tuningOf(g,a.team).charge*horseWeight(a)};
}
export const hot=new WeakMap<Game,number>();
/** Struck so that no surgeon helps: set round one blow by whatever deals it (a cannon ball). */
export const pastHelp=new WeakSet<Unit>();
/** Who fell since nerve was last weighed; those near feel it. */
export const fallen=new WeakMap<Game,Unit[]>();
export function noteFallen(g:Game,u:Unit){const l=fallen.get(g);if(l)l.push(u);else fallen.set(g,[u]);hot.set(g,g.state.time);}
/** A blow landed: remember it for nerve and answer, and let the body show it. */
export function noteBlow(g:Game,attacker:Unit|Building|undefined,target:Unit,dead:boolean){
 hot.set(g,g.state.time);if(dead)noteFallen(g,target);const m=moment(target);m.hurtAt=g.state.time;
 if(attacker?.kind!=='unit'){return;}
 m.hurtBy=attacker.id;const a=attacker as Unit,side=strikeSide(target,a),charge=roleOfType(a.type)==='mounted'&&moment(a).run>=R.chargeRun;
 if(side==='side')m.sideHits++;else if(side==='rear')m.rearHits++;if(charge){m.chargeHits++;m.chargeWeight=tuningOf(g,a.team).charge*horseWeight(a);}else if(a.range<8&&moment(a).run>=R.rushRun&&!braced(g,target)){m.chargeHits+=.5;m.chargeWeight??=1;}
 if(dead)return;
 // Give ground: a small stagger away from the blow, a real one from a horse or a cannon ball.
 const cannon=roleOfType(a.type)==='artillery',push=(charge?R.chargePush*tuningOf(g,a.team).charge:cannon?R.cannonPush:a.range<8?R.push:0)*(roleOfType(target.type)==='mounted'?.4:1);
 if(push>0&&target.order!=='hold'||charge||cannon){const d=dist(a,target)||1,x=target.x+(target.x-a.x)/d*push,z=target.z+(target.z-a.z)/d*push;
  if(g.canStep(target,x,z)){target.x=x;target.z=z;target.y=g.travelHeight(x,z);}}
 if(charge)target.cd=Math.min(target.rof,Math.max(target.cd,.6));
}
/** After a swing the run-up is spent. */
export function noteSwing(g:Game,u:Unit){const m=moment(u);m.blowAt=g.state.time;m.run=0;}
/** Shot from a field gun tears through whoever stands close to the mark. */
export function cannonSplash(g:Game,a:Unit,t:Unit):Unit[]{
 if(roleOfType(a.type)!=='artillery')return [];
 const out:{u:Unit;d:number}[]=[];eachNear(g,t.x,t.z,R.splashMeters,(u,d)=>{if(u!==t&&u.team===t.team&&!u.prisoner)out.push({u,d});});
 return out.sort((p,q)=>p.d-q.d||p.u.id-q.u.id).slice(0,R.splashMost).map(o=>o.u);
}

