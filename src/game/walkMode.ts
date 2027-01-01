import {seatUp} from './horseKinds';
import {tellStance} from './arms/cover';
import {UNITS} from './constants';
import {fireWordOf,tellFire} from './arms/fireWord';
import {TORCH} from './nightRaid';
import type {Engine} from './engine';
import type {Game} from './sim';
import type {Unit} from './types';
import type {FirstPersonBody} from './firstPerson';
import {lookDelta} from './firstPerson';
import {arrowsOf} from './arms/quiver';
import {gunCount,reloadGun,type GunCount} from './arms/gunfire';
import {gunOf as firearmOf} from './arms/firearms';
import {windOf} from './running';
import {hasShield} from './arms/shields';
import {isLeaving} from './battleState';
import {
 COMPANY_ORDERS,FIELD_KEYS,EYE,aimPoint,eyeOf,handRange,holdsGun,HAND_RULES,companyFor,companyOf,dropHand,drawnOf,drawsBow,guarding,handOf,handToWork,allThings,heldThings,leap,markOf,nextLeader,orderCompany,pressStrike,relax,releaseStrike,sheathe,takeHand,takeThing,tickCompany,tickLeap,
 type Company,type CompanyOrder,type Hand,type Held,
} from './fighterHands';
import {BattleFeel} from './battleFeel';
import {crush,fireSeat,hatchOf,leaveSeat,seatOf,sit,steer} from './tankSeat';
import {shoulderEye,stride,trunksNear,type Trunk} from './walkMove';
import {questsView} from './quests/index';
import {boarders,deedBelow,doneBelow,fightBelow,restBelow,strikeBelow,type BelowDeed,type Foe} from './ships/aboard';
import {elbow} from './ships/stations';
import {asHouse,canFire,deckPlace,deckSeen,deckStep,fire,goAboard,goAshore,grapple,holdPlan,letGo,shipBeside,shipOf,stepOn,takeHelm,type Deck,type DeckSeen} from './walkDeck';
import {board,drive,drives,lineOf,placeAboard,rideOf,sitDown,spotOn,standUp,stepDown,toGo,trainBeside,trainKind,walkAboard} from './trains';
import {trainPace} from '../scene/trainPace';
import {CABIN,climbIn,climbOut,flightOf,inPlane,placeInPlane,planeAt,planeBeside,rise,sitBack,tripOfPlane,walkCabin} from './liners';
import {smoothTime} from '../scene/seaClock';
import {workShown,type WorkShown} from './workShown';
import {callHands,canCall,doDeed,ironHandIssue,lookedAt,type Seen} from './walkTarget';
import {canEnter,frontTurns,roomEntry,roomPlan,roomSeen,roomStep,type RoomPlan} from './roomPlan';
import {isBurning} from './forces/fire';
import {armOnRack,rackTakeWords,takeFromRack} from './arms/spoils';
import type {Building} from './types';
import type {Room} from '../scene/room';

/** The player in the body of one of the people: keys, mouse, eye and what the picture over the view shows. The rules are elsewhere: blows in fighterHands, walking in walkMove, deeds in walkTarget.
 * The same in a village and on a battle field, for fighters and for everybody else. Nothing here is saved. */
export const WALK_KEYS={jump:'Space',crouch:'KeyC',shoulder:'KeyF',deed:'KeyE',/** a fresh magazine; with anything but a gun, the weapon away */reload:'KeyR',sheathe:'KeyX',torch:'KeyT',/** villagers near by come and do what one looks at */call:'KeyG',/** a volley at the word; wait for it, or shoot freely again */fire:'KeyV',holdFire:'KeyZ',orders:'KeyQ',leave:['KeyY','Escape'],/** still for the game itself */free:['KeyP','KeyM','KeyO','KeyU','Backquote','Tab','Equal','Minus','NumpadAdd','NumpadSubtract'] as readonly string[]} as const;
/** Run the realm on foot: the same pages as from above. */
export const WALK_PANELS:readonly [string,'build'|'village'|'council'|'ages'|'wonders',string][]=[['KeyB','build','Build'],['KeyI','village','Village'],['KeyK','council','Council'],['KeyJ','ages','Ages']];
export const WALK_PANEL_EVENT='hearthwild:walk-panel';
const WALKS=['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','ShiftRight'];
export type Place={x:number;z:number;name:string;kind:'home'|'town'|'foe'|'quest'};
export type WalkView={name:string;type:Unit['type'];health:number;breath:number;run:boolean;guard:boolean;shield:boolean;far:boolean;ready:boolean;/** how far the bow is drawn or the heavy blow is wound up */drawn:number;swing:number;heavy:boolean;hit:string;order:CompanyOrder;company:number;leads:boolean;mark:boolean;/** whoever was struck last, or stands in reach: name, health, seconds since the blow */foe:{name:string;health:number;since:number;down:boolean}|null;
 seen:Seen|null;/** others could be called to it */call:boolean;working:boolean;/** how far the work in hand has come */task:WorkShown|null;out:boolean;things:Held[];arrows:number|null;/** magazine, spare rounds and loading */gun:GunCount|null;scope:boolean;crouch:boolean;shoulder:boolean;hurt:number;/** -1 left, 1 right: where it came from */side:number;yaw:number;x:number;z:number;places:readonly Place[];wheel:{x:number;y:number;pick:number}|null;paused:boolean;torch:boolean;load:string;moved:number};
type Host={/** the world as it stands, for looking and walking */world():Game;/** the same with no step left open, for orders */whole():Game;crossed:()=>void};
/** What is seen in the hands during a piece of work. */
const TOOL_FOR:Record<string,string>={chop:'axe',quarry:'pick',mine:'pick',work:'hoe',build:'hammer',butcher:'knife'};
const SHOULDER_KEY='hearthwild:over-the-shoulder';
export class WalkMode{
 band:Company|null=null;shoulder=false;seen:Seen|null=null;runs=false;
 private zoom=62;/** how far the mouse turns the head: less with the eye along the weapon */get steady(){return this.zoom/62;}
 readonly feel=new BattleFeel();
 private e:Engine;private host:Host;private vx=0;private vz=0;private eyeUp:number=EYE.stand;private dip=0;private kick=0;private hurtAt=-9;private hp=0;private trunks:Trunk[]=[];private trunksAt=0;private seenAt=0;private places:Place[]=[];private placesAt=0;
 private deed:Seen|null=null;private wheel:{x:number;y:number;pick:number}|null=null;private was:{speed:number;paused:boolean}|null=null;private guardKey=false;/** shot while the right button was down, in this very press: letting go lowers the gun. Any other press of it keeps the aim until the next, for a trackpad has one button at a time */private bothButtons=false;private aimWas=false;/** a short click on the right button keeps the eye along the barrel until the next one: on a trackpad nobody can hold it and shoot */private aimKept=false;private back=0;private loadFrom=0;
 /** The house the player is in: the body waits at the door, the eye walks the room. */
 private inside:{b:Building;plan:RoomPlan;room:Room|null;x:number;z:number;step:number;saw:ReturnType<typeof roomSeen>;hp:number;/** below deck: what one looks at, what one is doing and since when, and who has come aboard */use:BelowDeed|null;doing:{deed:BelowDeed;at:number}|null;foes:Foe[];blow:number;low:number}|null=null;
 /** On a ship: where the feet are on her deck, and what E would do there. */
 private deck:Deck|null=null;private deckWord:DeckSeen=null;
 /** In a train: which way the line went in the last picture. */
 private rail:{id:number;yaw:number}|null=null;
 constructor(e:Engine,host:Host){this.e=e;this.host=host;try{this.shoulder=localStorage.getItem(SHOULDER_KEY)==='1';}catch{/* a preference only */}}
 get hand():Hand|undefined{return this.band?handOf(this.band.leader):undefined;}
 /** Into this very person. Nobody else is told anything. */
 enter(u:Unit,picked:Unit[]){
  const g=this.host.whole();this.band=companyFor(g,u,picked);const h=takeHand(g,u);h.yaw=this.e.firstPerson.body.yaw;
  this.was={speed:g.state.speed,paused:g.state.paused};if(g.state.speed!==1)this.e.setSpeed(1);if(g.state.paused)this.e.setPaused(false);
  this.feel.reset(g,u);
  this.vx=this.vz=this.kick=this.dip=this.back=0;this.eyeUp=EYE.stand+seatUp(u).up;this.hp=u.hp;this.hurtAt=-9;this.runs=false;this.seen=this.deed=null;this.wheel=null;this.trunksAt=this.seenAt=this.placesAt=0;this.guardKey=false;
  if(g.fieldOnly&&this.leads(u)&&companyOf(g,this.band).length)orderCompany(g,this.band,'follow',h.yaw); // they come with him from the first step
 }
 leave(){
  const b=this.band;if(!b)return;this.goOut();const g=this.host.whole();if(this.deck)letGo(g,b.leader,shipOf(g,b.leader),this.deck);elbow.boat=-1;this.deck=null;this.deckWord=null;sitDown(b.leader);sitBack(b.leader);leaveSeat(b.leader);this.rail=null;this.band=null;this.seen=this.deed=null;this.wheel=null;dropHand(g,b.leader);
  this.e.view.walker=null;
  // Back above, whoever was walked is picked, and with them the company that got an order.
  g.clearSelect();for(const u of b.at>-1e8?[b.leader,...companyOf(g,b)]:[b.leader])if(u.hp>0)g.selectEntity(u,true);
  const w=this.was;this.was=null;if(w){if(w.speed!==1&&g.state.speed===1)this.e.setSpeed(w.speed);if(w.paused)this.e.setPaused(true);}
 }
 order(o:CompanyOrder){
  const b=this.band;if(!b)return;const g=this.host.whole(),n=orderCompany(g,b,o,this.e.firstPerson.body.yaw);
  this.e.audio.play(o==='charge'?'horn':'move');if(n)this.e.audio.play(o==='charge'?'fight:roar':'fight:cry',{x:b.leader.x,z:b.leader.z});if(!n)this.e.presentationNotice('Nobody is near to hear you',2);this.host.crossed();
 }
 /** Buttons of the mouse. */
 press(button:number){const u=this.band?.leader;if(this.inside&&u&&button===0){this.strikeInside(u);return;}if(!u||this.inside||u.ride)return;if(u.type==='tank'&&button===0){sit(u).trigger=true;if(this.guardKey)this.bothButtons=true;return;}if(this.e.placeOnFoot(button))return;const g=this.host.whole();if(button===0&&this.deck?.helm){const s=shipOf(g,u);if(s&&canFire(s)&&!fire(g,s))this.e.presentationNotice('Loading',1);return;}if(button===0){if(this.guardKey&&handRange(u)>=8)this.bothButtons=true;if(handOf(u)?.work)this.takeBack(g,u);if(pressStrike(g,u)==='drawn')this.host.crossed();}else if(button===2){if(handOf(u)?.work)this.takeBack(g,u);this.guardKey=true;this.bothButtons=false;this.aimWas=this.aimKept;const h=handOf(u);if(h)h.out=true;}}
 release(button:number){const u=this.band?.leader;if(!u)return;if(u.type==='tank'&&button===0){sit(u).trigger=false;return;}if(button===0){if(releaseStrike(this.host.whole(),u))this.kick=Math.min(this.kick,-.012);}else if(button===2){this.guardKey=false;if(handRange(u)>=8)this.aimKept=!this.aimWas&&!this.bothButtons;}}
 /** What the ears hear the body feels too. */
 heard(name:string,at?:{x:number;z:number}){const u=this.band?.leader;if(u&&at&&this.e.firstPerson.active)this.feel.bang(name,Math.hypot(at.x-u.x,at.z-u.z));}
 /** Everything let go: the window lost the keyboard or the mouse went to a panel. */
 loose(){const u=this.band?.leader;if(u)relax(u);const s=u&&seatOf(u);if(s)s.trigger=false;this.guardKey=this.aimKept=false;this.wheel=null;const h=this.hand;if(h)h.strike=false;}
 look(dx:number,dy:number):boolean{
  if(!this.band)return false;const w=this.wheel;if(!w)return false;
  w.x=Math.max(-90,Math.min(90,w.x+dx));w.y=Math.max(-90,Math.min(90,w.y+dy));const n=COMPANY_ORDERS.length;
  w.pick=Math.hypot(w.x,w.y)<28?-1:Math.round(((Math.atan2(w.x,-w.y)+Math.PI*2)%(Math.PI*2))/(Math.PI*2)*n)%n;return true;
 }
 scroll(by:number){const u=this.band?.leader;if(!u||this.inside)return;const g=this.host.whole(),l=allThings(g,u);if(l.length<2)return;const at=Math.max(0,l.findIndex(t=>t.on));takeThing(g,u,(at+(by>0?1:-1)+l.length)%l.length);this.host.crossed();}
 /** True: this key belongs to the person and to nothing else. */
 key(ev:KeyboardEvent,down:boolean):boolean{
  const b=this.band;if(!b||!this.e.firstPerson.active||ev.metaKey||ev.ctrlKey||ev.altKey)return false;const K=WALK_KEYS,c=ev.code,u=b.leader;
  if((K.leave as readonly string[]).includes(c)||K.free.includes(c))return false;
  if(WALKS.includes(c)){if(down)this.e.keys.add(c);return true;}
  if(c===K.orders){if(down){if(!ev.repeat&&this.leads(u))this.wheel={x:0,y:0,pick:-1};}else if(this.wheel){const p=this.wheel.pick;this.wheel=null;if(p>=0)this.order(COMPANY_ORDERS[p][0]);}return true;}
  if(!down||ev.repeat)return true;
  if(this.leads(u)){const field=this.host.world().fieldOnly,o=field||companyOf(this.host.world(),b).length?COMPANY_ORDERS.find(([k])=>'Key'+FIELD_KEYS[k]===c&&(field||k!=='follow')):undefined;if(o){this.order(o[0]);return true;}}
  if(this.leads(u)&&(c===WALK_KEYS.fire||c===WALK_KEYS.holdFire)){const g=this.host.whole(),us=companyOf(g,b);const w=c===WALK_KEYS.fire?'fire':fireWordOf(us).held?'free':'hold';if(tellFire(g,us,w)){this.e.audio.play('fight:cry',{x:u.x,z:u.z});this.e.presentationNotice(w==='fire'?'Fire!':w==='hold'?'Hold your fire':'Fire at will',1.5);this.host.crossed();}return true;}
  const n=/^Digit([1-9])$/.exec(c);if(n){const i=+n[1]-1;if(this.wheel){if(COMPANY_ORDERS[i]){this.wheel=null;this.order(COMPANY_ORDERS[i][0]);}}else{takeThing(this.host.whole(),u,i);this.host.crossed();}return true;}
  const page=this.host.world().fieldOnly?undefined:WALK_PANELS.find(([k])=>k===c);if(page){if(!this.e.firstPersonCursorFree)this.e.toggleFirstPersonCursor();window.dispatchEvent(new CustomEvent(WALK_PANEL_EVENT,{detail:page[1]}));return true;}
  if(c===K.shoulder){this.shoulder=!this.shoulder;try{localStorage.setItem(SHOULDER_KEY,this.shoulder?'1':'0');}catch{/* a preference only */}return true;}
  if(this.inside){if(c===K.deed)this.useInside(u);return true;}
  if(u.ride&&flightOf(this.host.world(),u)){if(c===K.deed){if(climbOut(this.host.whole(),u)){this.rail=null;this.vx=this.vz=0;this.host.crossed();}else this.e.presentationNotice('Not until it stands',2);}return true;}
  if(u.ride){if(c===K.deed){if(stepDown(this.host.whole(),u)){this.rail=null;this.vx=this.vz=0;this.host.crossed();}}else if(c===K.jump){const t=rideOf(this.host.world(),u);if(t&&drives(u,t))this.e.audio.proc.trainCall(trainKind(t.age));}return true;}
  const g=this.host.whole(),h=handOf(u);if(!h)return true;
  if(u.type==='tank')return true; // nothing to do with one's hands in here
  if(c===K.jump){if(h.work)this.takeBack(g,u);leap(g,u);}
  else if(c===K.crouch){if(h.lift<=0){if(!h.crouch){h.crouch=true;h.prone=false;}else if(!h.prone&&!drawsBow(u))h.prone=true;else h.crouch=h.prone=false;if(this.leads(u))tellStance(companyOf(g,b),h.crouch?'down':'up',!h.prone);}} // the company does as its leader does
  else if(c===K.sheathe)sheathe(u);
  else if(c===K.call){
   const s=h.work?this.deed:lookedAt(g,u,this.eye(u,h),this.e.firstPerson.body.yaw,this.e.firstPerson.body.pitch);
   const issue=ironHandIssue(g,s?.node);
   if(issue!==null)this.e.presentationNotice(issue,2);
   else if(s&&canCall(s)){const n=callHands(g,u,s);this.e.presentationNotice(n?n===1?'One comes to help':`${n} come to help`:'Nobody is free',2);}
  }
  else if(c===K.torch){if(TORCH.has(u))TORCH.delete(u);else TORCH.add(u);}
  else if(c===K.reload){if(holdsGun(g,u)&&h.out){if(reloadGun(g,u)){h.aim=false;this.e.audio.play('fight:misfire',{x:u.x,z:u.z});}}else sheathe(u);}
  else if(c===K.deed)this.use(g,u,h);
  this.host.crossed();return true;
 }
 private leads(u:Unit){return u.type!=='worker'||!!u.militia;}
 private use(g:Game,u:Unit,h:Hand){
  if(this.deck){this.useDeck(g,u);return;}
  if(!h.work&&this.seen?.deed==='aboard'){const s=shipBeside(g,u);if(s){relax(u);goAboard(g,u,s);this.vx=this.vz=0;this.e.audio.play('place',{x:u.x,z:u.z});}return;}
  if(!h.work&&(this.seen?.deed==='train'||this.seen?.deed==='cab')){const t=trainBeside(g,u);if(t){relax(u);if(board(g,u,t.train,t.cab)){this.vx=this.vz=0;this.guardKey=this.aimKept=false;this.rail=null;this.e.audio.play('place',{x:u.x,z:u.z});if(t.cab)this.e.presentationNotice('W go · S brake · Space whistle',6);}else this.e.presentationNotice('No seat is free',2);}return;}
  if(!h.work&&this.seen?.deed==='plane'){const p=planeBeside(g,u);if(p){relax(u);if(climbIn(g,u,p)){this.vx=this.vz=0;this.guardKey=this.aimKept=false;this.rail=null;this.e.audio.play('place',{x:u.x,z:u.z});}else this.e.presentationNotice('It flies nowhere yet',2);}return;}
  if(h.work){this.takeBack(g,u);return;}
  const b=this.e.firstPerson.body,seen=lookedAt(g,u,this.eye(u,h),b.yaw,b.pitch);if(!seen?.can||h.lift>0)return;
  if(seen.deed==='enter'){this.goIn(g,u,seen.node as Building);return;}
  if(seen.deed==='talk'){this.e.firstPersonTalk(seen.id);return;}
  const from=u.carry;if(doDeed(g,u,seen,()=>handToWork(u))&&h.work){this.deed=seen;this.loadFrom=from;this.vx=this.vz=0;}
 }
 private useDeck(g:Game,u:Unit){
  const d=this.deck!,s=shipOf(g,u),w=this.deckWord;if(!s||!w)return;
  if(w.what==='helm'){relax(u);takeHelm(g,u,s,d);const y=s.facing+Math.PI;this.e.firstPerson.body.yaw=y;this.e.presentationNotice('W sail · S stop · A D turn'+(canFire(s)?' · click to fire':''),5);}
  else if(w.what==='letgo')letGo(g,u,s,d);
  else if(w.what==='grapnel'){if(grapple(g,s))this.e.audio.play('fight:roar',{x:s.x,z:s.z});}
  else if(w.what==='ashore'){if(goAshore(g,u,s,d)){this.deck=null;this.deckWord=null;this.vx=this.vz=0;}}
  else if(w.what==='below'){letGo(g,u,s,d);{const plan=holdPlan(g,s);/* he does not meet himself */plan.people=plan.people.filter(q=>q.id!==u.id);this.goIn(g,u,asHouse(s),plan);}}
 }
 private goIn(g:Game,u:Unit,b:Building,below?:RoomPlan){
  const plan=below??roomPlan(g,b);if(!plan)return;const stay={b,plan,room:null as Room|null,...roomEntry(plan),step:0,saw:null,hp:u.hp,use:null as BelowDeed|null,doing:null as {deed:BelowDeed;at:number}|null,foes:[] as Foe[],blow:-9,low:0};this.inside=stay;this.vx=this.vz=0;this.seen=null;this.e.firstPerson.body.yaw=0;this.e.firstPerson.body.pitch=0;relax(u);this.guardKey=this.aimKept=false;this.e.audio.play('place',{x:u.x,z:u.z});
  void import('../scene/room').then(m=>{if(this.inside!==stay)return;stay.room=new m.Room(plan,g,b.team);this.e.view.room=stay.room;}).catch(()=>{if(this.inside===stay)this.goOut();});
 }
 private goOut(){const s=this.inside;if(!s)return;this.inside=null;this.e.view.room=null;s.room?.dispose();this.seen=null;this.seenAt=0;this.e.firstPerson.body.yaw=Math.PI+(s.b.id>=0?frontTurns(this.host.world(),s.b)*Math.PI/2:0);this.e.firstPerson.body.pitch=0;const u=this.band?.leader;if(u)this.hp=u.hp;const ship=u&&s.b.id<0?shipOf(this.host.world(),u):undefined;if(ship)this.e.firstPerson.body.yaw=ship.facing+Math.PI;}
 /** Rest, food, arms, guns, pump and boarders. */
 private belowDeck(u:Unit,body:FirstPersonBody,s:NonNullable<WalkMode['inside']>,input:{forward:number;strafe:number},t:number){
  let g=this.host.world(),b=shipOf(g,u);if(!b)return;s.use=deedBelow(g,u,b,s.plan,s.x,s.z,body.yaw);
  if(s.doing){const d=s.doing;if(input.forward||input.strafe||s.foes.some(f=>f.does!=='fallBack')){s.doing=null;}else{s.use=d.deed;d.at+=t;g=this.host.whole();u=g.state.units.find(o=>o.id===u.id)??u;b=shipOf(g,u)??b;if(d.deed.act==='sleep'){if(restBelow(u,t)>=.999&&d.at>4){s.doing=null;this.e.presentationNotice('Rested',2);}}else if(d.at>=d.deed.takes){
   s.doing=null;const no=doneBelow(g,u,b,d.deed.act);
   if(no)this.e.presentationNotice(no,2);
   else if(d.deed.act!=='fire')this.e.audio.play(d.deed.act==='arms'?'drop':'place',{x:u.x,z:u.z});
   this.host.crossed();
  }}}
  if(s.foes.length||boarders(g,b).length){g=this.host.whole();u=g.state.units.find(o=>o.id===u.id)??u;b=shipOf(g,u)??b;const hp=u.hp,news=fightBelow(g,u,b,s.plan,s.foes,s.x,s.z,t);s.plan.people=[...s.plan.people.filter(q=>!q.foe),...s.foes];if(news){s.room?.newcomers();this.e.audio.play('fight:roar',{x:u.x,z:u.z});}if(u.hp<hp){this.hurtAt=performance.now();this.kick=.035;}this.host.crossed();}
  else if(s.plan.people.some(q=>q.foe))s.plan.people=s.plan.people.filter(q=>!q.foe);
 }
 private useInside(u:Unit){
  const s=this.inside!,w=s.saw;if(s.doing){s.doing=null;return;}if(s.use&&w?.what!=='door'){s.doing={deed:s.use,at:0};if(s.use.act==='sleep')this.e.firstPerson.body.yaw=Math.atan2(s.use.x-s.x,s.use.z-s.z)+(s.use.x>0?.5:-.5);return;}if(!w)return;if(w.what==='door'){this.goOut();return;}
  if(w.what==='rack'){const g=this.host.whole();if(s.b.team===0&&takeFromRack(g,u,s.b.type)){this.e.audio.play('drop',{x:u.x,z:u.z});this.host.crossed();}}
 }
 /** A blow or a shot below deck, where boarders have come down. */
 private strikeInside(u:Unit){const s=this.inside!;if(s.b.id>=0)return;const g=this.host.whole(),far=u.range>=8;if(g.state.time-s.blow<(far?1.1:.7))return;s.blow=g.state.time;s.doing=null;const y=this.e.firstPerson.body.yaw,hit=strikeBelow(g,u,s.foes,s.x,s.z,y,far,s.plan);this.e.audio.play(far?holdsGun(g,u)?'fight:gun':'fight:bow':hit?'fight:hit':'fight:swing',{x:u.x,z:u.z});this.kick=far?.02:-.012;this.host.crossed();}
 /** One picture inside a house. */
 private indoors(g:Game,u:Unit,body:FirstPersonBody,input:{forward:number;strafe:number;run:boolean},t:number,still:boolean):FirstPersonBody{
  const s=this.inside!;const ship=s.b.id<0;const fight=ship&&(s.foes.length>0||boarders(g,shipOf(g,u)??{id:0} as never).length>0);if(fight||s.doing)s.hp=Math.min(s.hp,u.hp);if(!fight&&u.hp<s.hp-.5||(ship?!shipOf(g,u)||!!shipOf(g,u)!.burning:!canEnter(g,s.b)||isBurning(g,s.b.id))){this.e.presentationNotice(u.hp<s.hp-.5?'You are attacked':ship?'She burns! Up on deck':'You run out of the house',3);this.goOut();return{...body,yaw:Math.PI,pitch:0};}
  if(ship&&!still)this.belowDeck(u,body,s,input,t);
  const len=Math.hypot(input.forward,input.strafe),pace=still||!len||s.doing?0:input.run?3.4:2.1,f=input.forward/(len||1),q=input.strafe/(len||1),sin=Math.sin(body.yaw),cos=Math.cos(body.yaw),k=1-Math.exp(-t*12);
  this.vx+=((-sin*f+cos*q)*pace-this.vx)*k;this.vz+=((-cos*f-sin*q)*pace-this.vz)*k;const n=roomStep(s.plan,s.x,s.z,this.vx*t,this.vz*t);s.step+=Math.hypot(n.x-s.x,n.z-s.z);s.x=n.x;s.z=n.z;
  s.saw=roomSeen(s.plan,s.x,s.z,body.yaw,id=>{const o=g.state.units.find(o=>o.id===id);return o?.name||(o?.type==='leader'?'The ruler':'Somebody');});
  const arm=s.saw?.what==='rack'&&s.b.team===0?armOnRack(g,u,s.b.type):null,go=s.saw?.what==='door';this.seen=s.saw?{deed:go?'enter':'name',word:arm?rackTakeWords(arm):ship&&go?'Up on deck':s.saw.word,can:go||!!arm,id:s.saw.id}:null;if(s.use&&!go)this.seen={deed:'name',word:s.doing?s.doing.deed.act==='sleep'?'Get up':'Stop':s.use.word,can:s.use.word!=='No food left',id:0};
  const h=handOf(u);if(h){h.at=g.state.time;h.run=h.guard=h.aim=false;}
  const bob=this.e.firstPerson.bobEnabled?Math.sin(s.step*4.4)*.03:0,c=this.e.view.camera;const lie=s.doing?.deed.act==='sleep';s.low+=((lie?1:0)-s.low)*(1-Math.exp(-t*4));/* on the edge of the berth, with the room before him */const near=lie?.3*s.low:0,px=s.x+(lie?s.doing!.deed.x-s.x:0)*near,pz=s.z+(lie?s.doing!.deed.z-s.z:0)*near;this.kick*=1-Math.min(1,t*10);s.room?.look(px,pz,EYE.stand+bob-s.low*.9,body.yaw,Math.max(-1.35,Math.min(1.35,body.pitch+this.kick+s.low*.22)),66,c.aspect,t);const since=g.state.time-s.blow;this.e.view.walker=fight||since<1.5?{unit:u,lift:0,hands:{aim:false,zoom:62,out:true,guard:false,drawn:0,swing:since,heavy:false,hold:false,item:heldThings(g,u).find(t=>t.on)?.item??null,bow:drawsBow(u),moved:pace,travelled:s.step,lift:0,dip:0,work:false}}as never:null;return body;
 }
 /** One picture in a train: about the carriage, or with a hand on the lever. */
 private onRails(g:Game,u:Unit,h:Hand,body:FirstPersonBody,input:{forward:number;strafe:number;run:boolean},t:number,still:boolean):FirstPersonBody{
  const tr=rideOf(g,u),c=tr&&lineOf(g,tr),v=this.e.view;if(!tr||!c){delete u.ride;return body;}standUp(u,tr);const mine=drives(u,tr),at=trainPace.where(g,tr,performance.now());let q=placeAboard(u)!,p=spotOn(g,c,at,q),yaw=body.yaw;
  if(this.rail?.id!==tr.id){this.rail={id:tr.id,yaw:p.yaw};yaw=p.yaw+(tr.way>0?Math.PI:0);this.eyeUp=EYE.stand;h.crouch=false;}
  const turn=Math.atan2(Math.sin(p.yaw-this.rail.yaw),Math.cos(p.yaw-this.rail.yaw));this.rail.yaw=p.yaw;yaw+=turn;let went=0;
  if(mine)drive(u,tr,still?0:input.forward);
  else if(!still&&(input.forward||input.strafe)){const l=Math.hypot(input.forward,input.strafe),d=(input.run?2.8:1.7)*t/l,wx=(-Math.sin(yaw)*input.forward+Math.cos(yaw)*input.strafe)*d,wz=(-Math.cos(yaw)*input.forward-Math.sin(yaw)*input.strafe)*d,was=q.back;walkAboard(u,tr,wx*Math.sin(p.yaw)+wz*Math.cos(p.yaw),wx*Math.cos(p.yaw)-wz*Math.sin(p.yaw));q=placeAboard(u)!;went=Math.abs(q.back-was);p=spotOn(g,c,at,q);}
  u.x=p.x;u.z=p.z;u.y=p.y;u.facing=Math.atan2(-Math.sin(yaw),-Math.cos(yaw));h.yaw=yaw;h.pitch=body.pitch;h.guard=h.aim=h.run=false;h.px=u.x;h.pz=u.z;this.hp=u.hp;this.back=0;
  const now=performance.now();if(now-this.seenAt>80){this.seenAt=now;const m=Math.round(toGo(g,tr)/10)*10;this.seen=tr.v<.6?{deed:'name',word:'Step off',can:true,id:tr.id}:{deed:'name',word:`${m} m to the station`,can:false,id:tr.id};}
  if(now-this.placesAt>1500){this.placesAt=now;this.places=placesOf(g);}this.zoom=62;
  const travelled=body.travelled+went,sway=this.e.firstPerson.bobEnabled?Math.sin(at*.9)*.007*Math.min(1,tr.v/6)+Math.sin(travelled*4.4)*.02*(went>0?1:0):0;
  v.hiddenUnitId=u.id;v.walker=null;v.setEyePose({x:p.x,y:p.y+EYE.stand+sway,z:p.z,yaw,pitch:body.pitch,roll:0,fov:62});v.look.set(p.x,p.y,p.z);v.yaw=yaw;v.dist=2;return{...body,x:p.x,y:p.y,z:p.z,yaw,travelled};
 }
 /** One picture in the hatch of a tank. */
 private inSteel(g:Game,b:Company,u:Unit,h:Hand,body:FirstPersonBody,input:{forward:number;strafe:number;run:boolean},t:number,still:boolean):FirstPersonBody{
  const s=sit(u),v=this.e.view,look=Math.atan2(-Math.sin(body.yaw),-Math.cos(body.yaw)),now=performance.now();h.guard=h.run=h.crouch=h.strike=false;h.lift=0;h.aim=(this.guardKey||this.aimKept)&&!still;
  let travelled=body.travelled;if(!still&&t>0){const go=steer(g,u,s,look,input.forward,input.strafe,t),want=Math.hypot(go.x,go.z),came=want>1e-5?stride(g,u,go.x,go.z,0,this.trunks):0;if(want>1e-3&&came<want*.3)s.v*=.6;travelled+=came;if(Math.abs(s.v)>1.6&&now-this.seenAt>120){this.seenAt=now;if(crush(this.host.whole(),u,s))this.kick=.012;this.host.crossed();}}
  const f=u.facing??0;h.yaw=Math.atan2(-Math.sin(f),-Math.cos(f));h.pitch=body.pitch;
  const ease=(rate:number)=>1-Math.exp(-rate*t),ground=g.height(u.x,u.z),y=Math.abs(ground-body.y)>3?ground:body.y+(ground-body.y)*ease(9);body={...body,x:u.x,z:u.z,y,travelled};
  const q=hatchOf(g,u,s),eye={x:q.x,y:y+q.y,z:q.z};if(s.trigger&&!still&&u.cd<=0&&fireSeat(this.host.whole(),u,s,eye,body.pitch)){this.kick=.05;this.host.crossed();}
  if(u.hp<this.hp-.5){this.hurtAt=now;this.kick=.035;}this.hp=u.hp;this.kick*=1-ease(7);this.seen=null;if(now-this.placesAt>1500){this.placesAt=now;this.places=placesOf(g);}
  if(b.at>-1e8&&b.order==='follow'&&g.state.time-b.at>HAND_RULES.refreshSeconds)tickCompany(this.host.whole(),b,body.yaw);
  this.zoom+=((h.aim?24:62)-this.zoom)*ease(12);const shake=this.e.firstPerson.bobEnabled?Math.min(1,Math.abs(s.v)/4)*(Math.sin(travelled*5.1)*.018+Math.sin(travelled*11.7)*.008):0;
  let cam=eye;if(this.shoulder&&!h.aim){const o=shoulderEye(g,{...eye,y:eye.y+.7},body.yaw,Math.min(body.pitch,.05),[],2.7);cam={x:o.x,y:o.y,z:o.z};}
  v.setEyePose({...cam,y:cam.y+shake,yaw:body.yaw,pitch:body.pitch+this.kick,roll:0,fov:this.zoom});v.hiddenUnitId=u.id;v.look.set(u.x,u.y,u.z);v.yaw=body.yaw;v.dist=2;v.walker={unit:u,lift:0,hands:null} as never;return body;
 }
 /** One picture in a plane: up and down the aisle, and the land going by below. */
 private aloft(g:Game,u:Unit,h:Hand,body:FirstPersonBody,input:{forward:number;strafe:number;run:boolean},t:number,still:boolean):FirstPersonBody{
  const pl=flightOf(g,u)!,v=this.e.view,l=planeAt(g,pl,smoothTime(g));if(!l){delete u.ride;return body;}rise(u);let yaw=body.yaw,went=0;
  if(this.rail?.id!==pl.id){this.rail={id:pl.id,yaw:l.yaw};yaw=l.yaw+Math.PI;this.eyeUp=EYE.stand;h.crouch=false;}
  yaw+=Math.atan2(Math.sin(l.yaw-this.rail.yaw),Math.cos(l.yaw-this.rail.yaw));this.rail.yaw=l.yaw;
  if(!still&&(input.forward||input.strafe)){const n=Math.hypot(input.forward,input.strafe),d=(input.run?2.6:1.6)*t/n,wx=(-Math.sin(yaw)*input.forward+Math.cos(yaw)*input.strafe)*d,wz=(-Math.cos(yaw)*input.forward-Math.sin(yaw)*input.strafe)*d,was=placeInPlane(u)!.z;walkCabin(u,wx*Math.cos(l.yaw)-wz*Math.sin(l.yaw),wx*Math.sin(l.yaw)+wz*Math.cos(l.yaw));went=Math.abs(placeInPlane(u)!.z-was);}
  const q=placeInPlane(u)!,p=inPlane(l,q.x,CABIN.floor,q.z),e=inPlane(l,q.x,CABIN.floor+1.6,q.z);u.x=p.x;u.y=p.y;u.z=p.z;u.facing=Math.atan2(-Math.sin(yaw),-Math.cos(yaw));h.yaw=yaw;h.pitch=body.pitch;h.guard=h.aim=h.run=false;h.px=u.x;h.pz=u.z;this.hp=u.hp;this.back=0;
  const now=performance.now();if(now-this.seenAt>200){this.seenAt=now;const f=pl.fly,left=f?Math.max(0,Math.round((tripOfPlane(g,pl)!.total-(g.state.time-f.since))/5)*5):0;this.seen={deed:'name',word:f?`${left} s to go`:'Get out',can:!f,id:pl.id};}
  if(now-this.placesAt>1500){this.placesAt=now;this.places=placesOf(g);}this.zoom=62;const travelled=body.travelled+went,ahead=Math.cos(yaw-l.yaw-Math.PI),side=Math.sin(yaw-l.yaw-Math.PI);
  v.hiddenUnitId=u.id;v.walker=null;v.setEyePose({x:e.x,y:e.y+(this.e.firstPerson.bobEnabled&&went?Math.sin(travelled*4.4)*.02:0),z:e.z,yaw,pitch:Math.max(-1.5,Math.min(1.5,body.pitch+l.pitch*ahead+l.bank*side)),roll:l.pitch*side-l.bank*ahead,fov:66});v.look.set(p.x,p.y,p.z);v.yaw=yaw;v.dist=2;return{...body,x:p.x,y:p.y,z:p.z,yaw,travelled};
 }
 private takeBack(g:Game,u:Unit){if(handOf(u)?.work){const yaw=this.e.firstPerson.body.yaw;takeHand(g,u).yaw=yaw;}this.deed=null;}
 /** Whether the piece of work the player began is over, or has turned into something the player did not ask for. */
 private over(u:Unit):boolean{
  const d=this.deed;if(!d)return true;
  if(d.offer)return !d.offer.busy();
  if(d.deed==='store')return u.carry<=0&&!Object.values(u.itemCargo??{}).some(n=>(n??0)>0)||u.order!=='return'&&u.order!=='move';
  if(d.deed==='build')return u.order!=='build'&&u.buildOrder===undefined&&u.sitePreparationId===undefined;
  return u.order!=='gather'||u.node!==d.node;
 }
 private eye(u:Unit,h:Hand){return{x:u.x,y:this.e.firstPerson.body.y+this.eyeUp+h.lift,z:u.z};}
 /** One picture. Null: nobody is left to be. */
 frame(body:FirstPersonBody,input:{forward:number;strafe:number;turn:number;run:boolean},dt:number):FirstPersonBody|null{
  const b=this.band;let g=this.host.world();if(!b)return null;let u=b.leader;
  if(u.hp<=0||u.prisoner||u.rout||!g.state.units.includes(u)){
   const u0=u;TORCH.delete(u);g=this.host.whole();const next=nextLeader(g,b);if(!next){g.banner(u.prisoner?'You are taken prisoner':'You are down',4);return null;}
   b.ids.delete(next.id);b.leader=u=next;b.slots=null;takeHand(g,u);if(b.order==='follow'&&b.at>-1e8)orderCompany(g,b,'follow',body.yaw);this.deed=null;this.hp=u.hp;this.vx=this.vz=0;
   this.host.crossed();g.banner(`${u0.prisoner?'You are taken prisoner':'You are struck down'}. You go on as ${u.name||'the next in line'}`,3);body={...body,x:u.x,z:u.z,y:g.travelHeight(u.x,u.z)};
  }
  let h=handOf(u);if(!h){g=this.host.whole();h=takeHand(g,u);h.yaw=body.yaw;}
  const now=performance.now(),still=g.state.paused||!!g.state.encounter,t=Math.min(dt,.12);h.at=g.state.time;
  if(this.inside){if(this.deck){const s=shipOf(g,u);if(s)this.deck.facing=s.facing;}return this.indoors(g,u,body,input,t,still);}
  if(u.ride&&flightOf(g,u))return this.aloft(g,u,h,body,input,t,still);
  if(u.ride)return this.onRails(g,u,h,body,input,t,still);
  if(u.type==='tank'){if(now-this.trunksAt>300){this.trunksAt=now;this.trunks=trunksNear(g,u.x,u.z);}return this.inSteel(g,b,u,h,body,input,t,still);}
  const ship=shipOf(g,u);if(!ship)this.deck=null;else if(this.deck?.id!==ship.id){this.deck=stepOn(g,u);if(b.at<-1e8)body={...body,y:ship.y};}
  if(now-this.trunksAt>300){this.trunksAt=now;this.trunks=trunksNear(g,u.x,u.z);}
  const moving=!still&&(input.forward!==0||input.strafe!==0);
  if(h.work){
   if(moving||this.over(u)){g=this.host.whole();const full=!moving&&this.deed?.deed!=='store'&&u.carry>this.loadFrom;this.takeBack(g,u);h=handOf(u)!;h.at=g.state.time;if(full)this.e.presentationNotice(`Arms full: ${Math.round(u.carry)} ${u.carryType}`,2);this.host.crossed();}
  }
  if(ship&&this.deck){
   const d=this.deck,was=d.along;h.guard=h.run=h.crouch=false;h.aim=!d.helm&&(this.guardKey||this.aimKept)&&h.out&&handRange(u)>=8&&!still;
   if(!still){const real=moving&&d.helm?this.host.whole():g;body={...body,yaw:body.yaw+deckStep(real,u,shipOf(real,u)??ship,d,body.yaw,input.forward,input.strafe,input.run,t),travelled:body.travelled+Math.abs(d.along-was)};}
   h.yaw=body.yaw;h.pitch=body.pitch;if(ship.captain!==u.id){const p=deckPlace(ship,d);u.x=p.x;u.z=p.z;u.y=p.y;u.facing=Math.atan2(-Math.sin(body.yaw),-Math.cos(body.yaw));}
  }else if(!h.work){
   h.guard=this.guardKey&&h.out&&handRange(u)<8&&!still;if(handRange(u)<8||input.run&&input.forward>0)this.aimKept=false;h.aim=(this.guardKey||this.aimKept)&&h.out&&handRange(u)>=8&&!still;h.run=(input.run||this.runs)&&input.forward>0&&!h.guard&&!h.aim&&!h.crouch&&h.heldAt<0;
   const len=Math.hypot(input.forward,input.strafe)||1,pull=h.aim||h.heldAt>=0&&drawsBow(u)?.5:1,pace=moving?g.travelSpeed(u)*(h.guard?HAND_RULES.guardPace:h.crouch?h.prone?HAND_RULES.pronePace:HAND_RULES.crouchPace:1)*pull*(input.forward<0?.7:1):0;
   if(!moving)g.travelSpeed(u); // breath comes back while standing too
   const f=input.forward/len,s=input.strafe/len,sin=Math.sin(body.yaw),cos=Math.cos(body.yaw),k=1-Math.exp(-t*(h.lift>0?3:14));
   this.vx+=((-sin*f+cos*s)*pace-this.vx)*k;this.vz+=((-cos*f-sin*s)*pace-this.vz)*k;if(!moving&&Math.hypot(this.vx,this.vz)<.05)this.vx=this.vz=0;
   if(!still&&t>0){const want=Math.hypot(this.vx,this.vz)*t,came=want>0?stride(g,u,this.vx*t,this.vz*t,h.lift,this.trunks):0;body={...body,travelled:body.travelled+(h.lift>0?0:came)};if(want>0&&came<want*.2){this.vx*=.5;this.vz*=.5;}}
   h.yaw=body.yaw;h.pitch=body.pitch;u.facing=Math.atan2(-Math.sin(body.yaw),-Math.cos(body.yaw));
   if(!still&&tickLeap(u,t))this.dip=.16;
   if(b.at>-1e8&&b.order==='follow'&&g.state.time-b.at>HAND_RULES.refreshSeconds){tickCompany(this.host.whole(),b,body.yaw);}
  }
  const eyeNow={x:u.x,y:body.y+this.eyeUp+h.lift,z:u.z},felt=still||t<=0?{pitch:0,yaw:0,roll:0}:this.feel.frame(g,u,eyeNow,body.yaw,h.said==='Blocked'?h.hitAt:-1e9,t,(name,at,heavy)=>this.e.audio.play(name,at,{heavy}));
  if(u.hp<this.hp-.5){this.hurtAt=now;this.kick=.035;}this.hp=u.hp;
  // the eye: over the ground without a stutter, down in a crouch, a little dip on landing
  const ease=(rate:number)=>1-Math.exp(-rate*t);this.eyeUp+=((h.crouch?h.prone?EYE.prone:EYE.crouch:EYE.stand)+seatUp(u).up-this.eyeUp)*ease(11);this.dip*=1-ease(9);this.kick*=1-ease(10);
  const on=ship&&this.deck?deckPlace(ship,this.deck):null,ground=on?on.y:g.travelHeight(u.x,u.z),y=Math.abs(ground-body.y)>3?ground:body.y+(ground-body.y)*ease(18);body={...body,x:on?.x??u.x,z:on?.z??u.z,y};
  if(now-this.seenAt>80){this.seenAt=now;if(ship&&this.deck){this.deckWord=deckSeen(g,u,ship,this.deck);this.seen=this.deckWord?{deed:'name',word:this.deckWord.word,can:true,id:ship.id}:null;}else{this.seen=h.work?null:lookedAt(g,u,this.eye(u,h),body.yaw,body.pitch);if(!h.work&&!this.seen?.can){const s=shipBeside(g,u);if(s)this.seen={deed:'aboard',word:'Go aboard',can:true,id:s.id};}const tr=h.work?null:trainBeside(g,u);const pl=h.work||tr?null:planeBeside(g,u);if(pl)this.seen={deed:'plane',word:'Board the plane',can:true,id:pl.id};if(tr)this.seen={deed:tr.cab?'cab':'train',word:tr.cab?'Drive the train':'Board the train',can:true,id:tr.train.id};}}
  if(now-this.placesAt>1500){this.placesAt=now;this.places=placesOf(g);}
  this.zoom+=((h.aim&&!h.work?holdsGun(g,u)?firearmOf(g,u)?.scope?11:34:42:62)-this.zoom)*ease(12);
  const seat=on?0:seatUp(u).ahead,eye={x:on?.x??u.x+Math.sin(u.facing)*seat,y:y+this.eyeUp+h.lift-this.dip,z:on?.z??u.z+Math.cos(u.facing)*seat},v=this.e.view;
  // with a gun at the cheek one looks along it, whatever the view: his own head and pack filled half the picture
  const sights=h.aim&&!h.work&&holdsGun(g,u),over=this.shoulder&&!sights;
  if(over){const o=shoulderEye(g,eye,body.yaw,body.pitch,this.trunks,u.horse==='elephant'?2.2:1);this.back=o.back<this.back?o.back:this.back+(o.back-this.back)*ease(8);const j=o.back>0?this.back/o.back:0,near=this.back<.55;
   v.hiddenUnitId=near?u.id:null;const cam={x:eye.x+(o.x-eye.x)*j,y:eye.y+(o.y-eye.y)*j,z:eye.z+(o.z-eye.z)*j};
   // seen from behind the shoulder the middle of the picture is not where the arm points: the arm turns to what the eye rests on
   if(!h.work&&handRange(u)>=8){const to=aimPoint(g,u,cam,body.yaw,body.pitch,140),from=eyeOf(u,h),dx=to.x-from.x,dz=to.z-from.z,l=Math.hypot(dx,dz);if(l>1.5){h.yaw=Math.atan2(-dx,-dz);h.pitch=Math.atan2(to.y-from.y,l);}}
   v.setEyePose({...cam,yaw:body.yaw+felt.yaw,pitch:body.pitch+this.kick+felt.pitch,roll:felt.roll,fov:this.zoom});
  }else{this.back=0;v.hiddenUnitId=u.id;const bob=this.e.firstPerson.bobEnabled&&h.lift<=0?Math.sin(body.travelled*4.4)*.03:0;v.setEyePose({...eye,y:eye.y+bob,yaw:body.yaw+felt.yaw,pitch:body.pitch+this.kick+felt.pitch,roll:felt.roll,fov:this.zoom});}
  // ears, smoke and all that is drawn only round the place looked at go with the person
  v.look.set(on?.x??u.x,on?.y??u.y,on?.z??u.z);v.yaw=body.yaw;v.dist=2;
  const busy=h.work&&this.deed&&Math.hypot(u.vx,u.vz)<.6;
  v.walker={unit:u,lift:h.lift,hands:over||this.deck?.helm||h.aim&&this.zoom<22?null:{kindle:!!h.work&&this.deed?.deed==='fire',aim:h.aim&&!h.work,zoom:this.zoom,out:h.work?!!busy:h.out,guard:h.guard,drawn:drawnOf(g,u),swing:busy?g.state.time%1.2:g.state.time-h.swungAt,heavy:!h.work&&h.heavy,hold:h.heldAt>=0,item:TORCH.has(u)&&!h.aim?'torch':h.work?TOOL_FOR[this.deed?.deed??'']??null:heldThings(g,u).find(t=>t.on)?.item??null,bow:drawsBow(u)&&!h.work,moved:Math.hypot(this.vx,this.vz),travelled:body.travelled,lift:h.lift,dip:this.dip,work:h.work&&!busy,...(()=>{const c=!h.work&&h.out&&holdsGun(g,u)?gunCount(g,u):null;return c&&c.loading!==null&&c.mag+c.spare>0?{loading:c.loading,magazine:c.size>1}:{};})()}};
  return body;
 }
 view():WalkView|null{
  const b=this.band;if(!b||!this.e.firstPerson.active)return null;const g=this.host.world(),u=b.leader,h=handOf(u),t=g.state.time,far=handRange(u)>=8;
  const help=h?.work?this.deed:this.seen;
  return{name:u.name||'You',type:u.type,health:Math.max(0,u.hp/u.maxHp),breath:windOf(g,u),run:!!h?.run,guard:guarding(g,u),shield:hasShield(u),far,ready:u.cd<=0,drawn:drawnOf(g,u),swing:h?t-h.swungAt:9,heavy:!!h?.heavy,hit:h&&t-h.hitAt<.9&&(h.said==='No arrows'||h.said==='It did not go off')?h.said:'',order:b.order,company:companyOf(g,b).length,leads:this.leads(u),
   foe:this.inside?null:foeOf(g,u,h,this.e.firstPerson.body.yaw),mark:!!h&&h.out&&!h.work&&!!markOf(g,u,this.e.firstPerson.body.yaw),seen:this.seen,call:canCall(help)&&(!h?.work||ironHandIssue(g,help?.node)===null),working:!!h?.work,task:this.inside?.doing?{at:this.inside.doing.deed.act==='sleep'?Math.min(1-(u.fatigue||0),u.hp/u.maxHp):Math.min(1,this.inside.doing.at/this.inside.doing.deed.takes),word:''}:h?.work?workShown(g,u,this.deed?.deed,this.deed?.id):null,out:!!h?.out,things:allThings(g,u),arrows:drawsBow(u)||u.bowAside&&!u.firearm?arrowsOf(u):null,gun:u.type==='tank'?{name:'Tank gun',mag:u.cd<=0?1:0,size:1,spare:0,loading:u.cd>0?1-u.cd/Math.max(.1,u.rof):null,auto:false}:h?.out&&!h.work&&holdsGun(g,u)?gunCount(g,u):null,scope:!!h?.aim&&!h.work&&this.zoom<30&&!!firearmOf(g,u)?.scope,crouch:!!h?.crouch,shoulder:this.shoulder,hurt:Math.max(0,1-(performance.now()-this.hurtAt)/900),side:this.feel.side,yaw:this.e.firstPerson.body.yaw,x:u.x,z:u.z,places:this.places,wheel:this.wheel,paused:g.state.paused,torch:TORCH.has(u),load:u.carry>0&&u.carryType?`${Math.round(u.carry)} ${u.carryType}`:'',moved:h?.moved??0};
 }
}
/** Nobody wears his name: a stranger is what he looks to be. Of one's own, the name. */
export const strangerName=(m:Unit):string=>m.team===0?m.name||UNITS[m.type].name:m.team===3?'Raider':m.type==='worker'?'Villager':UNITS[m.type].name;
/** The one he fights: shown for a while after a blow, or while they stand before him. */
function foeOf(g:Game,u:Unit,h:Hand|undefined,yaw:number):WalkView['foe']{
 if(!h||h.work)return null;const s=h.struck,since=s?g.state.time-s.at:99,m=s&&since>=0&&since<2.5?s.unit:markOf(g,u,yaw);if(!m||m===s?.unit&&m.hp<=0&&since>2.5||m!==s?.unit&&!g.isFoe(u.team,m.team))return null;
 return{name:strangerName(m),health:Math.max(0,m.hp/m.maxHp),since:s&&m===s.unit?since:99,down:m.hp<=0};
}
/** What the compass points to: home, the towns he knows, and the enemy he sees. */
function placesOf(g:Game):Place[]{
 const out:Place[]=[];
 for(const b of g.state.buildings)if(b.type==='townhall'&&b.hp>0&&(b.team===0||g.exploredAt(b.x,b.z)))out.push({x:b.x,z:b.z,name:b.team===0?'Home':g.tribe(b.team)?.name??'Town',kind:b.team===0?'home':g.isFoe(0,b.team)?'foe':'town'});
 let x=0,z=0,n=0;for(const u of g.state.units)if(u.team!==0&&u.hp>0&&!u.prisoner&&!isLeaving(u)&&(u.militia||u.type!=='worker')&&g.isFoe(0,u.team)&&g.visibleAt(u.x,u.z)){x+=u.x;z+=u.z;n++;}
 if(n)out.push({x:x/n,z:z/n,name:'Enemy',kind:'foe'});
 try{for(const q of questsView(g)?.open??[])if(q.where)out.push({x:q.where.x,z:q.where.z,name:q.title,kind:'quest'});}catch{/* the compass does without */}
 return out.slice(0,12);
}
/** Mouse look with the button held on a bow is steadier. */
export const lookBy=(body:FirstPersonBody,dx:number,dy:number,drawn:number)=>lookDelta(body,dx,dy,.0022*(1-.35*drawn));
