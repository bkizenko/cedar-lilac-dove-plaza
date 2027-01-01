import {seatUp} from './horseKinds';
import {onTop} from './wallTop';
import {solidAt} from './wallStairs';
import {endLead,setLead} from './leadFront';
import {sunBladeOf} from './arms/heavy';
import {ESCORT,OWN_HAND} from './ownHand';
import {tellPace} from './looseBody';
import {gunOf as crewGun} from './guns/state';
import {GUNS} from './guns/rules';
import type {Game} from './sim';
import type {Unit} from './types';
import {fighter,nearestEnemy,orderAssault,withdrawFighters} from './battle';
import {isLeaving} from './battleState';
import {assignFormation,doctrineOf,formationOf} from './combatDoctrine';
import {eachNear,noteSwing,strikeSide} from './strike';
import {strikeRecovery} from './combatSpacing';
import {swingCue} from './fightCues';
import {hasShield} from './arms/shields';
import {armName,swapArm} from './arms/spoils';
import {arrowsOf,bowman,drawKnife,gatherHere,takeUpBow} from './arms/quiver';
import {FORMATION_RULES} from './formations';
import {armsLevel} from './armsSkill';
import {FLIGHT} from './archery';
import {aimNow} from './arms/aim';
import {FIREARMS,gunOf} from './arms/firearms';
import {pistolOf,sideArmOf} from './arms/sideArms';
import {shootAlong} from './arms/gunfire';
import {strikeFriend} from './arms/friendly';
import {tire,windOf} from './running';
import {HUNTING_WEAPONS,fireHuntingProjectile,huntable,huntingWeapon,strikeAnimal} from './hunting';
import {BARE_HANDS,chooseTool,heldTool,toolArms,toolBlow} from './toolWeapons';
import type {Critter} from './types';
import {bodyTall} from './arms/cover';

/** One person, fighter or not, moved by the player's own hands, eye to eye with the enemy, and the company that goes with them. The body, the arms, the breath,
 * the wounds and what a blow does are those of the village: only the deciding is the player's. Nothing here is saved. */
export const HAND_RULES={/** a hand that has not moved for this long lets go */letGo:.8,/** half the width a blow sweeps, as a cosine */sweep:.55,/** how near the middle of the view a mark must be to be shot at */aim:.965,
 /** what a raised guard lets through from the front: with a shield, without */shield:.18,guard:.42,guardPace:.55,missRecovery:.65,
 /** a blow held this long is a heavy one: harder, slower to recover from, dear in breath, and it staggers */heavySeconds:.42,/** a blow of the player's own hand that lands is felt: a clean one fells an ordinary man, a heavy one nearly anybody */ownForce:20,heavyForce:40,arrowForce:6,/** a bullet the player himself has laid */gunForce:3,/** from the saddle: longer reach, a harder blow, harder still at a gallop */saddleReach:1,saddle:1.6,gallop:2,heavyRest:1.5,heavyBreath:.13,blowBreath:.03,missBreath:.02,blockBreath:.05,staggerMeters:.9,staggerSeconds:.8,/** a click this shortly before the arm is ready still counts */early:.4,/** below this breath no heavy blow */spent:.12,
 /** a bow: share of the pause between shots spent drawing, least draw that lets an arrow go, what a short draw is worth, how far the eye aims, how wide a beginner's hand wanders */drawShare:.5,drawLeast:.25,drawFloor:.4,aimMeters:55,wander:.02,/** an arrow of a full bow, metres a second; it is held just high enough for this many metres and falls short beyond */arrowSpeed:60,flatMeters:35,/** how much steadier with the eye along the weapon */steady:.4,
 /** a punch: reach, weight, pause, and how far a blow by hand sets the other back */fist:{range:1.6,dmg:15,rof:.85},shoveMeters:.28,friendCone:.97,
 /** metres a second upward, and what pulls down */jump:4.3,fall:12.5,jumpBreath:.06,/** crouched: pace, and at what share of the usual distance man and beast take notice */crouchPace:.5,pronePace:.2,unseen:.4,
 /** the company */companyMeters:26,followBack:8,/** the enemy this near to him is theirs too, and so far they go after them */joinMeters:15,strayMeters:26,followAhead:7,lineAhead:4,refreshSeconds:.6} as const;
const R=HAND_RULES;
type Point={x:number;z:number};
export type Hand={/** nothing in them, and ready to punch */fists:boolean;/** the eye along the bow or the barrel */aim:boolean;/** up and down, as the eye looks */pitch:number;/** height above the ground in a jump, and speed upward */lift:number;up:number;/** flat on the ground; only while crouch is on */prone:boolean;crouch:boolean;/** weapon drawn or put away */out:boolean;/** when the button went down, for a heavy blow or a drawn bow */heldAt:number;/** a blow asked for before the arm was ready */next:{heavy:boolean;until:number}|null;/** how hard the blow now falling is */force:number;/** the ordinary rules move this one for a while: a piece of work the player began */work:boolean;/** where they stood and what they did before */was:{order:Unit['order'];x:number;z:number;job:Unit['job'];jobLock:Unit['jobLock'];hunts:Unit['huntOnly']};heavy:boolean;yaw:number;run:boolean;guard:boolean;strike:boolean;at:number;moved:number;px:number;pz:number;/** last blow that met someone, for the picture */hitAt:number;swungAt:number;said:string;/** whom the last blow that landed struck, and what it took */struck?:{unit:Unit;at:number;took:number}};
const hands=new WeakMap<Unit,Hand>();
/** What a person moved by hand is said to be doing. If it is ever found without a hand (a save made on the way), that person goes back to work. */
export const BY_HAND='You';
const fightsFor=(u:Unit)=>u.type!=='worker'||!!u.militia;
/** Unit.facing of someone looking along this camera turn. */
export const facingOf=(yaw:number)=>Math.atan2(-Math.sin(yaw),-Math.cos(yaw));
export const handOf=(u:Unit)=>hands.get(u);
/** A weapon just taken up is in the hand and ready, whatever the hands did before. */
export function armNow(u:Unit){const h=hands.get(u);if(h){h.fists=false;h.out=true;h.next=null;h.heldAt=-1;}}
export const byHand=(g:Game,u:Unit)=>{const h=hands.get(u);return !!h&&g.state.time-h.at<=R.letGo&&h.at<=g.state.time;};
OWN_HAND.is=(g,u)=>byHand(g,u)&&!hands.get(u)!.work;
export function takeHand(g:Game,u:Unit):Hand{setLead(g,u);
 const old=hands.get(u),was=old?.was??{order:u.order,x:u.x,z:u.z,job:u.job,jobLock:u.jobLock,hunts:u.huntOnly};
 const h:Hand={fists:old?.fists??false,aim:false,pitch:0,lift:0,up:0,crouch:old?.crouch??false,prone:old?.prone??false,out:old?.out??fightsFor(u),heldAt:-1,next:null,force:1,work:false,was,heavy:false,yaw:old?.yaw??0,run:false,guard:false,strike:false,at:g.state.time,moved:0,px:u.x,pz:u.z,hitAt:-1e9,swungAt:-1e9,said:''};hands.set(u,h);
 if(old)sameTrade(u,was);g.interruptMission(u);delete u.rout;u.target=null;u.node=null;u.pillage=-1;u.order='hold';u.stationOnArrival=true;u.tx=u.x;u.tz=u.z;u.workReason=BY_HAND;return h;
}
/** Back to their own life: who works finds work again, who fights stands and waits, at the old post if one was left. */
export function dropHand(g:Game,u:Unit){endLead(g,u);
 const h=hands.get(u);if(!h)return;hands.delete(u);chooseTool(u,null);const w=h.was;if(u.hp<=0)return;sameTrade(u,w);if(h.work&&u.workReason!==BY_HAND)return;letGo(g,u);
 if(!fightsFor(u)||g.fieldOnly||w.order!=='hold'||Math.hypot(u.x-w.x,u.z-w.z)<3)return;
 u.order='move';u.tx=w.x;u.tz=w.z;u.workReason='Back to the post';g.invalidateRoute(u);
}
/** A tree felled by hand does not make a farmer a woodcutter. */
function sameTrade(u:Unit,w:Hand['was']){u.job=w.job;u.jobLock=w.jobLock;u.huntOnly=w.hunts;}
function letGo(g:Game,u:Unit){
 u.target=null;u.tx=u.x;u.tz=u.z;
 if(fightsFor(u)){u.order='hold';u.stationOnArrival=true;u.workReason='Waiting for orders';return;}
 u.order=u.carry>0?'return':'idle';u.stationOnArrival=undefined;u.workReason='';u.workCheckAt=0;g.invalidateRoute(u);
}
/** The player lets this person do a piece of work by the ordinary rules, or takes the hands back. */
export function handToWork(u:Unit){const h=hands.get(u);if(h){h.work=true;h.strike=h.guard=false;h.next=null;h.heldAt=-1;}}
/** Share of a blow that comes through a raised guard. 1 when nobody holds one up. */
export function guardTurns(g:Game,u:Unit,from:Point):number{const h=hands.get(u);if(!h?.guard||!byHand(g,u)||strikeSide(u,from)!=='front')return 1;h.said='Blocked';h.hitAt=g.state.time;tire(g,u,R.blockBreath);return hasShield(u)?R.shield:R.guard;}
export const guarding=(g:Game,u:Unit)=>byHand(g,u)&&!!hands.get(u)!.guard;

/** The foe this one would strike or shoot now: for a blow whoever stands before them, for a shot whoever the middle of the view rests on. */
export function markOf(g:Game,u:Unit,yaw:number):Unit|null{
 const fx=-Math.sin(yaw),fz=-Math.cos(yaw),far=u.range>=8;let best:Unit|null=null,low=Infinity;
 for(const f of g.state.units){
  if(f.hp<=0||f.team===u.team||f.prisoner||f.shelterId||!g.isFoe(u.team,f.team)||!g.visibleAt(f.x,f.z))continue;
  const dx=f.x-u.x,dz=f.z-u.z,d=Math.hypot(dx,dz)||.01;if(d>u.range+f.r+(far?0:.9+(u.type==='cavalry'?R.saddleReach:0)))continue;
  const c=(dx*fx+dz*fz)/d;if(c<(far?d<4?.8:R.aim:R.sweep))continue;
  const s=(far?(1-c)*60+d*.05:d-(c-R.sweep))+(f.floored?20:0)/* whoever still stands comes first */;if(s<low){low=s;best=f;}
 }
 // Nobody at war stands there: then whoever does, a neighbour, a prisoner, one who gave up. It is the player's hand.
 if(!best&&!far)for(const f of g.state.units){if(f===u||f.hp<=0||f.team===u.team||f.shelterId)continue;const dx=f.x-u.x,dz=f.z-u.z,d=Math.hypot(dx,dz)||.01;if(d>u.range+f.r+.5||(dx*fx+dz*fz)/d<.86||d>=low)continue;low=d;best=f;}
 return best;
}
const bodyless=(u:Unit)=>u.prisoner||u.hp<=0||u.rout;
/** Whoever this is asked for goes on by hand. True: no other thinking for this one in this tick. */
export function handAI(g:Game,u:Unit,dt:number):boolean{
 const h=hands.get(u);if(!h){if(u.workReason===BY_HAND&&u.order==='hold')letGo(g,u);return false;}
 if(!byHand(g,u)||bodyless(u)){hands.delete(u);if(!bodyless(u)&&u.workReason===BY_HAND)letGo(g,u);return false;}
 if(h.work){h.px=u.x;h.pz=u.z;return false;}
 u.cd=h.strike?Math.max(-dt,u.cd-dt):Math.max(0,u.cd-dt);u.facing=facingOf(h.yaw);u.order='hold';u.target=null;u.workReason=BY_HAND;
 const step=Math.hypot(u.x-h.px,u.z-h.pz);if(dt>0){u.vx=(u.x-h.px)/dt;u.vz=(u.z-h.pz)/dt;}u.stride+=step*3.6;h.moved=dt>0?step/dt:0;h.px=u.x;h.pz=u.z;u.tx=u.x;u.tz=u.z;if(step>0)gatherHere(g,u);
 if(h.next&&g.state.time>h.next.until)h.next=null;
 if(h.next&&u.cd<=0){const n=h.next;h.next=null;blow(g,u,h,n.heavy,1);}
 else if(h.strike&&!h.guard){if(holdsGun(g,u))for(let n=0;n<6&&u.cd<=0;n++){const late=u.cd;blow(g,u,h,false,0);if(u.cd<=late)break;u.cd+=late;}else if(u.cd<=0)blow(g,u,h,false,0);} // a quick gun fires as often as its time allows, however slow the picture
 u.cd=Math.max(u.cd,h.strike?-dt:0);
 return true;
}
const shoots=(u:Unit)=>u.type==='archer'||u.type==='ranger';
/** Bow in the hand and an arrow to it. */
export const drawsBow=(u:Unit)=>handRange(u)>=8&&shoots(u);
/** How far they reach with what the hands hold now. */
export const handRange=(u:Unit)=>hands.get(u)?.fists?R.fist.range:u.range;
/** A gun in the hands. */
export const holdsGun=(g:Game,u:Unit)=>handRange(u)>=8&&!!gunOf(g,u);
/** A friend stands right in the way of the blow. */
function friendBefore(g:Game,u:Unit,yaw:number,nearer:number):Unit|null{
 const fx=-Math.sin(yaw),fz=-Math.cos(yaw);let best:Unit|null=null,low=nearer;
 eachNear(g,u.x,u.z,u.range+1,(o,d)=>{if(o===u||o.team!==u.team||o.hp<=0||d>u.range+o.r||d>=low||((o.x-u.x)*fx+(o.z-u.z)*fz)/(d||1)<R.friendCone)return;low=d;best=o;});return best;
}
/** An animal before them, within reach of the arm. */
function preyOf(g:Game,u:Unit,yaw:number,reach:number):Critter|null{
 const fx=-Math.sin(yaw),fz=-Math.cos(yaw);let best:Critter|null=null,low=Infinity;
 for(const c of g.state.wildlife){if(c.hp<=0||c.species==='bird')continue;const dx=c.x-u.x,dz=c.z-u.z;if(Math.abs(dx)>reach+2||Math.abs(dz)>reach+2)continue;const d=Math.hypot(dx,dz)||.01;if(d>reach+.9||(dx*fx+dz*fz)/d<R.sweep||d>=low||!huntable(g,c,0))continue;low=d;best=c;}
 return best;
}
/** One blow or shot, by the game's own rules of reach, arms, armour, side and skill. draw: 1 for a hand weapon, 0 for a shot at whoever is nearest the middle. */
function blow(g:Game,u:Unit,h:Hand,heavy:boolean,draw:number){
 if(!h.fists)return strike(g,u,h,heavy,draw);
 // For the length of a punch there is nothing in the hand.
 const {range,dmg,rof}=u;u.range=R.fist.range;u.dmg=R.fist.dmg;u.rof=R.fist.rof;try{strike(g,u,h,heavy,draw);}finally{u.range=range;u.dmg=dmg;u.rof=rof;}
}
function strike(g:Game,u:Unit,h:Hand,heavy:boolean,draw:number){
 const t=markOf(g,u,h.yaw),far=u.range>=8,now=g.state.time;h.heavy=heavy;
 if(drawsBow(u)&&draw>0)return;
 if(far&&gunOf(g,u)){h.force=R.gunForce;h.said='';try{const had=u.cd<=0&&arrowsOf(u)>0,off=shootAlong(g,u,facingOf(h.yaw),h.aim?R.steady:1,(side,up,most,past)=>aimPoint(g,u,eyeOf(u,h),h.yaw+side,h.pitch+up,most,true,past).unit);if(had&&!off){h.said='It did not go off';h.hitAt=now;}}finally{h.force=1;}noteSwing(g,u);h.swungAt=now;return;}
 const mate=far?null:friendBefore(g,u,h.yaw,t?Math.hypot(t.x-u.x,t.z-u.z):Infinity);
 if(mate){h.swungAt=now;u.cd=u.rof*(heavy?R.heavyRest:1);swingCue(g,u);noteSwing(g,u);tire(g,u,heavy?R.heavyBreath:R.blowBreath);strikeFriend(g,mate,u.dmg*(heavy?1.9:1));mark(g,u,mate);return;}
 if(t){
  u.target=t;u.cd=strikeRecovery(g,u,t)*(heavy?R.heavyRest:1);const before=t.hp;h.force=(heavy?R.heavyForce:R.ownForce)*(!far&&u.type==='cavalry'?R.saddle*(h.moved>7?R.gallop:1):1);
  try{if(shoots(u)&&far)g.fireArrow(u,t);else g.dealDamage(u,t);}finally{h.force=1;}
  noteSwing(g,u);swingCue(g,u);h.swungAt=now;if(!far)tire(g,u,heavy?R.heavyBreath:R.blowBreath);
  if(t.hp<before)h.struck={unit:t,at:now,took:before-Math.max(0,t.hp)};if(!far&&t.hp<before){h.hitAt=now;if(heavy&&t.hp>0)stagger(g,u,t);mark(g,u,t);}
  return;
 }
 if(far){if(!shoots(u)){u.cd=u.rof;swingCue(g,u);noteSwing(g,u);h.swungAt=now;h.said='';}return;} // a gun goes off whether or not anybody stands before it
 const c=preyOf(g,u,h.yaw,u.range);h.swungAt=now;swingCue(g,u);noteSwing(g,u);
 if(c){const w=huntingWeapon(u),spec=HUNTING_WEAPONS[w];u.cd=u.rof*(heavy?R.heavyRest:1);const before=c.hp;strikeAnimal(g,c,spec.damage*(u.type==='worker'?Math.min(2,toolBlow(g,u)):1)*(heavy?1.9:1),u);tire(g,u,heavy?R.heavyBreath:R.blowBreath);if(c.hp<before)h.hitAt=now;return;}
 u.cd=u.rof*R.missRecovery*(heavy?R.heavyRest:1);tire(g,u,heavy?R.heavyBreath*.7:R.missBreath);h.said='';
}
/** A blow that lands is seen on the one it landed on: blood, and a step back. */
function mark(g:Game,u:Unit,t:Unit){
 g.addBurst(t.x+(u.x-t.x)*.2,t.y+1.25,t.z+(u.z-t.z)*.2,'#a31515',9);if(t.hp<=0)return;const d=Math.hypot(t.x-u.x,t.z-u.z)||1,x=t.x+(t.x-u.x)/d*R.shoveMeters,z=t.z+(t.z-u.z)/d*R.shoveMeters;t.cd=Math.max(t.cd,.25);if(g.canStep(t,x,z)){t.x=x;t.z=z;t.y=g.travelHeight(x,z);}
}
function stagger(g:Game,u:Unit,t:Unit){
 const d=Math.hypot(t.x-u.x,t.z-u.z)||1,k=hasShield(t)?.5:1,x=t.x+(t.x-u.x)/d*R.staggerMeters*k,z=t.z+(t.z-u.z)/d*R.staggerMeters*k;
 t.cd=Math.max(t.cd,R.staggerSeconds*k);if(g.canStep(t,x,z)){t.x=x;t.z=z;t.y=g.travelHeight(x,z);}
}
/** How hard the blow that is falling just now was meant. */
export const handForce=(u:Unit)=>hands.get(u)?.force??1;

// -- what the player's fingers ask for -----------------------------------------------------------------------------------
/** Whoever serves a cannon lays it where he looks: it fires there as soon as it is loaded. */
function layGun(g:Game,u:Unit,h:Hand):boolean{
 const q=crewGun(g,u);if(!q)return false;const at=aimPoint(g,u,eyeOf(u,h),h.yaw,h.pitch,GUNS[q.kind].range*.95);q.mark={x:at.x,z:at.z,...(at.unit?{unit:at.unit.id}:{}),given:true};q.quiet=undefined;return true;
}
/** The button goes down: the arm goes back, or the bow is drawn. A weapon put away is taken out first. */
export function pressStrike(g:Game,u:Unit):'drawn'|'ready'|null{
 const h=hands.get(u);if(!h||h.work||g.state.paused)return null;const drew=!h.out;if(drew){h.out=true;if(handRange(u)>=8&&!holdsGun(g,u))return'drawn';}if(h.guard)return null;if(layGun(g,u,h))return'ready';if(holdsGun(g,u)){h.strike=true;if(u.cd<=0)blow(g,u,h,false,0);return'ready';} // a gun goes off at the press, and a quick one again and again
 if(drawsBow(u)&&arrowsOf(u)<=0){h.said='No arrows';h.hitAt=g.state.time;return null;} // nothing to lay on the string
 h.heldAt=g.state.time;return drew?'drawn':'ready';
}
const drawTime=(u:Unit)=>Math.max(.45,u.rof*R.drawShare);
/** 0 to 1: how far the bow is drawn, or how ready the heavy blow is. */
export function drawnOf(g:Game,u:Unit):number{const h=hands.get(u);if(!h||h.heldAt<0)return 0;const t=g.state.time-Math.max(h.heldAt,drawsBow(u)?h.heldAt+u.cd:h.heldAt);return Math.max(0,Math.min(1,t/(drawsBow(u)?drawTime(u):R.heavySeconds)));}
/** The button comes up: strike or loose. The blow falls now if the arm is ready, else as soon as it is. */
export function releaseStrike(g:Game,u:Unit):boolean{
 const h=hands.get(u);if(h)h.strike=false;if(!h||h.heldAt<0)return false;const k=drawnOf(g,u),held=g.state.time-h.heldAt;h.heldAt=-1;
 if(h.guard||h.work||g.state.paused||bodyless(u))return false;
 if(drawsBow(u)){if(k<R.drawLeast||u.cd>0)return false;return loose(g,u,h,k);}
 if(handRange(u)>=8){if(u.cd<=0)blow(g,u,h,false,0);return true;}
 const heavy=held>=R.heavySeconds&&windOf(g,u)>R.spent;
 if(u.cd<=0)blow(g,u,h,heavy,1);else if(u.cd<=R.early||heavy)h.next={heavy,until:g.state.time+Math.max(R.early,u.cd+.1)};
 return true;
}
/** Let the string down without a shot. */
export const relax=(u:Unit)=>{const h=hands.get(u);if(h)h.heldAt=-1;};
type P3={x:number;y:number;z:number};
/** First thing the eye rests on: somebody, at war with us or not (a ball asks nobody), or the ground. */
export function aimPoint(g:Game,u:Unit,eye:P3,yaw:number,pitch:number,most:number=R.aimMeters,friends=false,/** whom the ball has already gone through */past?:ReadonlySet<Unit>):P3&{unit?:Unit;prey?:Critter}{
 const c=Math.cos(pitch),dx=-Math.sin(yaw)*c,dy=Math.sin(pitch),dz=-Math.cos(yaw)*c;let at:number=most,unit:Unit|undefined,prey:Critter|undefined;
 const meet=(x:number,y:number,z:number,r:number,tall:number)=>{const s=(x-eye.x)*dx+(y+tall/2-eye.y)*dy+(z-eye.z)*dz;if(s<.15||s>=at)return false;const px=eye.x+dx*s,py=eye.y+dy*s,pz=eye.z+dz*s;return Math.hypot(px-x,pz-z)<=r&&py>=y-.15&&py<=y+tall+.15;};
 for(const o of g.state.units){if(o===u||o.hp<=0||o.shelterId||past?.has(o)||(o.team===u.team?!friends:!g.visibleAt(o.x,o.z)))continue;if(meet(o.x,o.y,o.z,o.floored?.75:o.r*.8+.2,o.floored?.8:bodyTall(o))){at=(o.x-eye.x)*dx+(o.y+.95-eye.y)*dy+(o.z-eye.z)*dz;unit=o;prey=undefined;}}
 for(const o of g.state.wildlife){if(o.hp<=0||o.species==='bird')continue;if(meet(o.x,o.y,o.z,.75,1.3)){at=(o.x-eye.x)*dx+(o.y+.65-eye.y)*dy+(o.z-eye.z)*dz;prey=o;unit=undefined;}}
 for(let s=1;s<at;s+=s<12?.6:1.5){const x=eye.x+dx*s,z=eye.z+dz*s;if(eye.y+dy*s<=g.height(x,z)||s>(onTop(u)?2.8:.9)&&solidAt(g,x,eye.y+dy*s,z)){at=s;unit=prey=undefined;break;}}
 return{x:eye.x+dx*at,y:eye.y+dy*at,z:eye.z+dz*at,...(unit?{unit}:{}),...(prey?{prey}:{})};
}
/** Eye height of someone this tall, standing or crouched. */
export const EYE={stand:1.66,crouch:1.08,prone:.46} as const;
export const eyeOf=(u:Unit,h:Hand):P3=>({x:u.x,y:u.y+(h.crouch?h.prone?EYE.prone:EYE.crouch:EYE.stand)+seatUp(u).up+h.lift,z:u.z});
/** A real arrow of the game, sent where the eye looks: the earth pulls it, friends and walls stop it, and the hand wanders as much as its skill allows. */
function loose(g:Game,u:Unit,h:Hand,k:number):boolean{
 const eye=eyeOf(u,h),to=aimPoint(g,u,eye,h.yaw,h.pitch),now=g.state.time;
 if(to.prey){u.cd=u.rof-drawTime(u);const ok=(u.arrows??1)>0&&fireHuntingProjectile(g,u,to.prey);h.swungAt=now;return ok;}
 const F=FLIGHT,power=R.drawFloor+(1-R.drawFloor)*k,y=eye.y-.25,skill=armsLevel(u,'bow'),d0=Math.hypot(to.x-u.x,to.z-u.z)||.01,wide=R.wander*(1.15-skill)/Math.max(.3,aimNow(g,u))*(h.crouch?h.prone?.5:.7:1)*(h.aim?R.steady:1)*d0;
 // The same luck for the same shot: no dice outside the seed.
 const luck=(n:number)=>{const v=Math.sin((u.id*12.9898+now*78.233+n*37.719+g.state.seed%997))*43758.5453;return(v-Math.floor(v))*2-1;};
 const ax=to.x+(-(to.z-u.z)/d0)*luck(1)*wide,az=to.z+((to.x-u.x)/d0)*luck(1)*wide,ay=to.y+luck(2)*wide*.6,pace=R.arrowSpeed,flat=Math.min(d0,R.flatMeters)/pace,T=Math.max(.1,Math.hypot(ax-u.x,az-u.z)/pace);
 const n=g.state.projectiles.length;u.cd=Math.max(.1,u.rof-drawTime(u));g.fireArrow(u,to.unit??null,{tx:ax,ty:ay,tz:az,vx:(ax-u.x)/T*power,vz:(az-u.z)/T*power,vy:((ay-y)/T+.5*F.gravity*flat)*power,life:T+4,y,share:power*R.arrowForce});
 if(g.state.projectiles.length<=n){h.said='No arrows';h.hitAt=now;return false;}
 noteSwing(g,u);swingCue(g,u);h.swungAt=now;return true;
}
/** Weapon in the hand, or put away. */
export function sheathe(u:Unit){const h=hands.get(u);if(!h||h.work)return;h.out=!h.out;if(!h.out){h.guard=h.strike=false;h.heldAt=-1;h.next=null;}}
export function leap(g:Game,u:Unit):boolean{const h=hands.get(u);if(!h||h.work||h.lift>0||h.up>0||g.state.paused||windOf(g,u)<R.jumpBreath)return false;h.crouch=false;h.up=R.jump;tire(g,u,R.jumpBreath);return true;}
/** The leap and the fall, once a picture. True in the moment the feet touch the ground again. */
export function tickLeap(u:Unit,dt:number):boolean{const h=hands.get(u);if(!h||h.lift<=0&&h.up<=0)return false;h.lift+=h.up*dt-.5*R.fall*dt*dt;h.up-=R.fall*dt;if(h.lift>0)return false;h.lift=0;h.up=0;return true;}
/** Share of the usual distance at which others take notice of this one. */
export const noticeShare=(u:Unit)=>{const h=hands.get(u);return h?.crouch&&!h.work?R.unseen:1;};

// -- what can be taken in the hand -----------------------------------------------------------------------------------------
/** What a gun in the hand looks like. */
export const GUN_ITEM=(u:Unit)=>'gun:'+(u.firearm??'matchlock');
const PISTOL_NAME={pistol:'Pistol',revolver:'Revolver',autoPistol:'Pistol'} as const;
export type Held={key:string;name:string;/** item to draw, a rig item id */item:string|null;on:boolean};
const ARM:Partial<Record<string,[string,string]>>={archer:['Bow','bow'],ranger:['Bow','bow'],swordsman:['Sword','blade'],cavalry:['Sword','blade'],warden:['Axe','axe'],pikeman:['Pike','pike'],arquebusier:['Gun','gun'],rifleman:['Rifle','gun'],fieldGun:['Gun','gun'],leader:['Staff','staff']};
const TOOL_ITEM:Record<string,string|null>={axe:'axe',pick:'pick',hoe:'hoe',sickle:'sickle',spear:'spear',knife:'knife',mallet:'hammer',stick:'club',stone:null,hands:null};
/** The things this person could take in the hand, in the order of the keys 1 to 9. */
export function heldThings(g:Game,u:Unit):Held[]{
 if(u.type==='tank')return[{key:'arm',name:'Tank gun',item:null,on:true}];
 const h=hands.get(u),out=h?.out??true;
 if(u.type==='worker'&&!(u.militia&&u.range>1.8)){
  const age=g.tribe(u.team)?.age??0,all=toolArms(u,age),now=heldTool(u,age);
  return all.map(a=>({key:a.kind,name:a.name,item:TOOL_ITEM[a.kind]??null,on:out?a===now||a.kind===now?.kind&&a.name===now.name:a.kind==='hands'}));
 }
 const fists=out&&!!h?.fists,gun=u.firearm&&gunOf(g,u)?FIREARMS[u.firearm]:undefined,[name,item]=gun?[gun.name,GUN_ITEM(u)]:sunBladeOf(g,u)?['Light blade','sunBlade']:u.make==='long'?['Long spear','pike']:u.make==='curved'?['Curved sword','blade']:ARM[u.type]??['Spear','spear'],l:Held[]=[{key:'arm',name,item,on:out&&!fists&&!u.bowAside}];
 const side=gun?pistolOf(g,u)?.gun:undefined;if(side)l.push({key:'pistol',name:PISTOL_NAME[side],item:'gun:'+side,on:out&&!fists&&!!u.bowAside?.gun});
 if(gun||bowman(u))l.push({key:'knife',...(gun?u.firearm==='matchlock'?{name:'Sword',item:'blade'}:u.firearm==='flintlock'||u.firearm==='rifledMusket'||u.firearm==='boltRifle'?{name:'Bayonet',item:'bayonet:'+u.firearm}:{name:'Butt',item:'bayonet:'+u.firearm}:{name:'Knife',item:'knife'}),on:out&&!fists&&!!u.bowAside&&!u.bowAside.gun});l.push({key:'hands',name:BARE_HANDS.name,item:null,on:fists});return l;
}
/** The same, and then what is on the back. */
export function allThings(g:Game,u:Unit):Held[]{return[...heldThings(g,u),...(u.pack??[]).map((p,i)=>({key:'pack:'+i,name:armName(p),item:p.gun?'gun:'+p.gun:PACK_ITEM[p.type]??'spear',on:false}))];}
const PACK_ITEM:Record<string,string>={spearman:'spear',swordsman:'blade',archer:'bow',pikeman:'pike',warden:'axe'};
/** Take the n-th of them in the hand. */
export function takeThing(g:Game,u:Unit,n:number):boolean{
 const h=hands.get(u),t=allThings(g,u)[n];if(!h||h.work||!t)return false;h.heldAt=-1;h.next=null;h.strike=false;
 if(t.key.startsWith('pack:')){if(!swapArm(g,u,+t.key.slice(5)))return false;h.fists=false;h.out=true;return true;}
 if(u.type==='worker'&&!(u.militia&&u.range>1.8)){chooseTool(u,t.key);h.out=true;return true;}
 h.fists=t.key==='hands';if(h.fists){h.out=true;return true;}
 if(t.key==='knife')drawKnife(u,sideArmOf(g,u));else if(t.key==='pistol')drawKnife(u,pistolOf(g,u)!);else if(u.bowAside){if(arrowsOf(u)<=0)return false;takeUpBow(u);}
 h.out=true;return true;
}

// -- the company ------------------------------------------------------------------------------------------------------------
export type CompanyOrder='follow'|'hold'|'charge'|'back'|'line';
/** On the battle page each order has a key of its own. */
export const FIELD_KEYS:Readonly<Record<CompanyOrder,string>>={follow:'F',charge:'G',hold:'H',line:'L',back:'B'};
export const COMPANY_ORDERS:readonly [CompanyOrder,string][]=[['follow','Follow me'],['hold','Hold'],['charge','Charge'],['back','Fall back'],['line','Form line']];
export type Company={leader:Unit;ids:Set<number>;order:CompanyOrder;slots:Map<number,Point>|null;at:number};
const able=(u:Unit)=>u.hp>0&&u.team===0&&fighter(u)&&!u.rout; // those falling back in order still listen
/** Those who go with this fighter: the ones picked together with them, else their own company, else whoever stands near. */
export function companyFor(g:Game,leader:Unit,picked:readonly Unit[]=[]):Company{
 const group=formationOf(g,leader)?.memberIds,near=(l:Unit[])=>l.sort((a,b)=>Math.hypot(a.x-leader.x,a.z-leader.z)-Math.hypot(b.x-leader.x,b.z-leader.z)).slice(0,FORMATION_RULES.maximumMembers-1);
 const all=g.state.units.filter(u=>u!==leader&&able(u)),chosen=picked.length>1?all.filter(u=>picked.includes(u)):group&&!g.fieldOnly?all.filter(u=>group.includes(u.id)):all.filter(u=>Math.hypot(u.x-leader.x,u.z-leader.z)<R.companyMeters*(g.fieldOnly?1.6:1));
 return{leader,ids:new Set(near(chosen).map(u=>u.id)),order:'hold',slots:null,at:-1e9};
}
export const companyOf=(g:Game,c:Company)=>g.state.units.filter(u=>c.ids.has(u.id)&&u!==c.leader&&able(u));
const ahead=(yaw:number)=>({x:-Math.sin(yaw),z:-Math.cos(yaw)});
/** Ranks round the leader, looking where the leader looks. */
function ranks(g:Game,c:Company,yaw:number,us:Unit[],by:number):void{
 const f=ahead(yaw),x=c.leader.x+f.x*by,z=c.leader.z+f.z*by,slots=us.length>=FORMATION_RULES.minimumMembers?assignFormation(g,us,x,z,false,doctrineOf(g)?.preferred,true,facingOf(yaw)):undefined;
 const right={x:-f.z,z:f.x};c.slots=new Map(us.map((u,i)=>[u.id,slots?{x:slots[i].ox,z:slots[i].oz}:{x:right.x*(i-(us.length-1)/2)*2,z:right.z*(i-(us.length-1)/2)*2}]));
}
function go(g:Game,u:Unit,x:number,z:number,fight:boolean,why:string){
 const p=g.nearestWalk(u,x,z)??{x,z};u.assault=undefined;u.pillage=-1;u.target=null;u.node=null;u.stationOnArrival=true;u.tx=p.x;u.tz=p.z;u.order=fight?'attackmove':'move';u.attackDestination=fight?{x:p.x,z:p.z}:null;u.workReason=why;g.invalidateRoute(u);
}
/** Give the company one plain order. Returns how many heard it. */
export function orderCompany(g:Game,c:Company,order:CompanyOrder,yaw:number):number{
 const us=companyOf(g,c);if(!us.length)return 0;c.order=order;c.slots=null;c.at=g.state.time;
 if(order==='back')return withdrawFighters(g,us,'order');
 for(const u of us)g.interruptMission(u);
 if(order==='charge'){
  // At those the leader looks at, else at whoever is nearest.
  const f=ahead(yaw),l=c.leader;let mark:Unit|null=null,low=Infinity;
  for(const e of g.state.units){if(e.hp<=0||e.team===0||e.prisoner||isLeaving(e)||!g.isFoe(0,e.team)||!g.visibleAt(e.x,e.z))continue;const dx=e.x-l.x,dz=e.z-l.z,d=Math.hypot(dx,dz);if(d>60)continue;const s=d*(1.6-(dx*f.x+dz*f.z)/(d||1));if(s<low){low=s;mark=e;}}
  const at=mark??nearestEnemy(g,us);if(!at){c.order='follow';return orderCompany(g,c,'follow',yaw);}
  return orderAssault(g,us,{x:at.x,z:at.z});
 }
 if(order==='hold'){for(const u of us){u.order='hold';u.stationOnArrival=true;u.target=null;u.assault=undefined;u.attackDestination=null;u.tx=u.x;u.tz=u.z;u.workReason='Holding here';g.invalidateRoute(u);}return us.length;}
 ranks(g,c,yaw,us,order==='line'?R.lineAhead:-R.followBack);
 for(const u of us){const s=c.slots!.get(u.id)!,by=order==='line'?R.lineAhead:-R.followBack,f=ahead(yaw);go(g,u,c.leader.x+f.x*by+s.x,c.leader.z+f.z*by+s.z,true,order==='line'?'Forming a line':'Following');}
 return us.length;
}
/** While they follow: keep the ranks behind the leader. Whoever is in a fight finishes it. */
export function tickCompany(g:Game,c:Company,yaw:number){
 if(c.order!=='follow'||g.state.time-c.at<R.refreshSeconds&&g.state.time>=c.at)return;c.at=g.state.time;
 const l=c.leader,all=companyOf(g,c),rides=l.type==='cavalry';for(const u of all)escorts.set(u,g.state.time);
 // Where he fights they fight: everybody takes the foe nearest to himself among those about the leader.
 const foes=g.state.units.filter(e=>e.hp>0&&e.team!==0&&!e.prisoner&&!isLeaving(e)&&g.isFoe(0,e.team)&&g.visibleAt(e.x,e.z)&&Math.hypot(e.x-l.x,e.z-l.z)<R.joinMeters*(rides?1.5:1));
 if(foes.length){for(const u of all){if(u.gunId!==undefined||u.wallStand||u.order==='attack'&&u.target&&u.target.hp>0&&Math.hypot(u.target.x-l.x,u.target.z-l.z)<R.strayMeters)continue;
   let t=foes[0],low=Infinity;for(const e of foes){const d=Math.hypot(e.x-u.x,e.z-u.z);if(d<low){low=d;t=e;}}u.assault=undefined;u.playerTactical=undefined;u.attackDestination=null;u.target=t;u.order='attack';u.workReason='With you';g.invalidateRoute(u);}
  tellPace(g,all,true);return;}
 for(const u of all)if(u.order==='attack'&&(!u.target||u.target.hp<=0||Math.hypot(u.target.x-l.x,u.target.z-l.z)>R.strayMeters)){u.target=null;u.order='hold';}
 const us=all.filter(u=>u.order!=='attack');if(!us.length||!c.slots)return;
 const f=ahead(yaw),run=(hands.get(l)?.moved??0),back=R.followBack-run*.9; // they make for where he will be, not for where he was
 // The ranks turn with the leader only when the leader walks: looking round does not make forty people run in a circle.
 const moving=(hands.get(c.leader)?.moved??0)>1;if(moving&&us.length>=FORMATION_RULES.minimumMembers)ranks(g,c,yaw,us,-back);
 const far:Unit[]=[];for(const u of us){const s=c.slots.get(u.id);if(!s||!moving&&u.order==='hold')continue;const x=c.leader.x-f.x*back+s.x,z=c.leader.z-f.z*back+s.z;if(Math.hypot(u.x-x,u.z-z)>1.4&&Math.hypot(u.tx-x,u.tz-z)>1)go(g,u,x,z,false,'Following');if(run>3||Math.hypot(u.x-x,u.z-z)>4)far.push(u);}
 if(far.length)tellPace(g,far,true);
}
const escorts=new WeakMap<Unit,number>();
ESCORT.has=(g,u)=>{const t=escorts.get(u);return t!==undefined&&g.state.time>=t&&g.state.time-t<3;};
/** Who takes over when the leader is struck down: the nearest of the company still standing. */
export function nextLeader(g:Game,c:Company):Unit|null{
 const l=c.leader;let best:Unit|null=null,d=Infinity;for(const u of companyOf(g,c)){const q=Math.hypot(u.x-l.x,u.z-l.z);if(q<d){d=q;best=u;}}return best;
}
