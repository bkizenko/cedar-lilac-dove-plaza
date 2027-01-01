/** PEOPLE IN THE GAME (people v3): reads the same unit state as the first rig and draws every person with the jointed body. Same face to the world adapter
 *  as CharacterRigLayer (beginFrame, write, writeCorpses, endFrame), so either can be chosen.
 *
 *  Near people are posed every frame; those further off a few times a second, in turn, while their place still moves every frame; so a thousand cost about as
 *  much as three hundred. Actions run into each other over a quarter of a second. */
import * as THREE from 'three';
import {HumanStage,UNIT,type Beside,type Held,type Performer,type Stick} from './stage';
import {blowOn,fallOf,fight,sideOf,type Blow} from '../blows';
import {K} from '../block/frame';
import {BUILD,P,mixPose,newPose,rest,type Pose} from './skeleton';
import {gait,stand,strideAt,type GaitInput} from './gait';
import {MOTIONS,sample} from './motions';
import {dress,sexOf,type Outfit} from './wardrobe';
import {mounted,rideOver,workFor,type WorkChoice,lowered} from './work';
import {loadKey} from './loads';
import {BlockStage} from '../block/stage';
import {BlockDresser,BLOCK_STEP,type BlockDress} from '../block/dress';
import {BODY_CLASSES} from '../characterRig';
import {personTierAt} from '../../game/detailLevel';
import type {Q} from './mesh';
import {DeathTracker,activityFor,crossedImpact,queueWorkImpact,weaponOf,FLINCH,flinchWeight,type UnitLike} from '../characterAnim';
import {clipForActivity,unitVariation,MAX_VISUAL_CYCLES_PER_SECOND,DEATH_SECONDS} from '../animationClips';
import {bodyClassFor,itemParts,rigMeshData,type BodyClass,type ItemId,type RigGear} from '../characterRig';
import type {PeopleWorld} from '../characterRigLayer';
import {individualFor,roleOf,LOOKS,type Individual,type PeopleLook,type Role} from '../peopleLook';
import {carryStyleFor,quantizeChoice,type CarryChoice} from '../carryStyles';
import {itemEraForAge} from '../itemRegistry';
import {toolSwing} from '../../game/toolWeapons';
import {hashSeed} from '../buildingParts';
import type {Culture} from '../cultureGrammar';
import {detailScale} from '../../game/detailLevel';

/** Metres from the eye at Standard detail: face and fingers, village view, middle distance; beyond that the far body. */
export const HUMAN_LOD={face:8,near:22,mid:70,/** at most this many at each detail, nearest first */maxFace:7,maxNear:44,maxMid:220,/** poses a second beyond the near ring */midHz:30,farHz:12} as const;
/** How long one action runs into the next, seconds. */
const BLEND=.26;
/** radians a second: at least, and more the farther they have to turn */
const TURN={slow:2.5,per:9} as const;
/** Work done stooping, step after step along a row. */
const BENT=new Set(['reap','pick','till','dig','plant','sow']);
type Person={x:number;z:number;time:number;speed:number;gait:number;variation:ReturnType<typeof unitVariation>;r:number;act:string;since:number;work:number;last:number;phase:number;from:Pose;now:Pose;blend:number;posed:number;hp?:number;/** changing a magazine: the seconds it takes */swap:number;cd:number;/** where they are seen to face: a body turns, it does not jump */yaw:number;yawAt:number;hitAt?:number;blow?:Blow;arms?:[Held|null,Held|null];sticks?:Stick[];lift?:number;/** since when he seems to do something else */waver?:number;outfitKey:string;outfit:Outfit|null;ind:Individual|null;indKey:string;carryKey:string;carry:CarryChoice|null;load:string|null;dressed:number;show:Performer|null;up:number;side:number;slopeAt:number;seen:number;choice:WorkChoice|null;block:BlockDress|null;tier:number};
const _a=newPose(),_b=newPose(),_c=newPose(),_d=newPose(),_e=newPose();
/** the seat and legs of a pose */const LEGS=[0,1,2,3,4,5,...Array.from({length:P.kneeR-P.footL+1},(_,i)=>P.footL+i)];
/** how long an arrow stays in, seconds */const STICK_SECONDS=60;
/** Who goes with a torch tonight (world.ts says), and where the head of each torch is, from the feet of its bearer, metres. */
export const torchBearers=new Set<number>(),torchTips=new Map<number,{x:number;y:number;z:number}>();
const TORCH_HAND={x:.36,y:1.2,z:.34,ax:.16,ay:1,az:.22} as const,TORCH_TOP=.6;
function holdTorch(o:Pose){const T=TORCH_HAND,h=P.handL;o[h]=o[P.pelvis]+T.x;o[h+1]=T.y+(o[P.pelvis+1]-.95)*.8;o[h+2]=o[P.pelvis+2]+T.z;o[h+3]=.2;const l=Math.hypot(T.ax,T.ay,T.az);o[P.axisL]=T.ax/l;o[P.axisL+1]=T.ay/l;o[P.axisL+2]=T.az/l;o[P.axisL+3]=1;}
function tipOf(o:Pose,sc:readonly [number,number,number],up:number,yaw:number){const h=P.handL,x=(o[h]+o[P.axisL]*TORCH_TOP)*sc[0]*UNIT,y=(o[h+1]+o[P.axisL+1]*TORCH_TOP)*sc[1]*UNIT+up,z=(o[h+2]+o[P.axisL+2]*TORCH_TOP)*sc[2]*UNIT,s=Math.sin(yaw),c=Math.cos(yaw);return{x:x*c+z*s,y,z:-x*s+z*c};}
const floorNow=(u:UnitLike,t:number)=>!!u.floored&&t<u.floored.until;
export class HumanLayer{
 readonly stage:HumanStage;private blocks:BlockDresser|null=null;private scene:THREE.Scene;private people=new Map<number,Person>();private world:PeopleWorld|null=null;private camera=new THREE.Vector3();private shadows=false;private frame=0;private real=0;private lastReal=0;private count=[0,0,0,0];private disposed=false;
 private blowsSeen=0;readonly deaths=new DeathTracker();nearLimit=Infinity;midLimit=Infinity;/** ground height, for feet on a slope */heightAt:((x:number,z:number)=>number)|null=null;
 stats={people:0,corpses:0,variants:0,draws:0,triangles:0,tiers:[0,0,0] as number[],fallbacks:0};
 /** `blocks`: the block people of the shared rig, moved by the same motions */
 constructor(scene:THREE.Scene,blocks=false){const st=blocks?new BlockStage():null;this.stage=st??new HumanStage();this.deaths.fell=id=>blowOn(id)?.kind==='fall';if(st)this.blocks=new BlockDresser(st.blocks);this.scene=scene;scene.add(this.stage.root);}
 get object(){return this.stage.root;}
 beginFrame(world:PeopleWorld,camera:THREE.Vector3,quality:'low'|'med'|'high',shadows:boolean){
  this.world=world;this.camera.copy(camera);this.shadows=shadows&&quality!=='low';this.frame++;this.stage.begin();this.blocks?.begin();this.stage.crowd.fine=quality!=='low';const n=typeof performance!=='undefined'?performance.now()/1000:this.frame/60;this.real=Math.min(.25,n-(this.lastReal||n));this.lastReal=n;
  this.count=[0,0,0,0];this.stats={people:0,corpses:0,variants:0,draws:0,triangles:0,tiers:[0,0,0],fallbacks:0};if(fight.blows!==this.blowsSeen){this.blowsSeen=fight.blows;this.deaths.fightAt=world.time;}this.deaths.sweep(world.aliveIds(),world.time);
  if(this.people.size>1800&&this.frame%240===0)for(const [id,p] of this.people)if(this.frame-p.seen>400)this.people.delete(id);
 }
 private detail(d:number):Q{
  const k=detailScale(),c=this.count;let q:Q=d<HUMAN_LOD.face*k?0:d<HUMAN_LOD.near*k?1:d<HUMAN_LOD.mid*k?2:3;
  if(q===0&&c[0]>=HUMAN_LOD.maxFace*k)q=1;if(q===1&&(c[1]>=HUMAN_LOD.maxNear*k||d>=this.nearLimit&&c[1]>=40))q=2;if(q===2&&(c[2]>=HUMAN_LOD.maxMid*k))q=3;c[q]++;return q;
 }
 /** A body turns quickly, but it turns. Riders sit as their horse does. */
 private turned(u:UnitLike,p:Person,seat:boolean):number{
  const now=this.lastReal,dt=Math.max(0,Math.min(.25,now-p.yawAt));p.yawAt=now;let d=u.facing-p.yaw;d=Math.atan2(Math.sin(d),Math.cos(d));
  if(seat||!(dt>0)||!Number.isFinite(d)){if(seat||!Number.isFinite(d))p.yaw=u.facing;return p.yaw;}
  const step=Math.min(Math.abs(d),(TURN.slow+TURN.per*Math.abs(d))*dt*Math.max(1,this.world?.timeScale??1));p.yaw=u.facing-Math.sign(d)*(Math.abs(d)-step);return p.yaw;
 }
 private person(u:UnitLike,w:PeopleWorld):Person{
  let p=this.people.get(u.id);if(!p){const v=unitVariation(u.id);p={x:u.x,z:u.z,time:w.time,speed:Math.hypot(u.vx,u.vz),gait:v.phaseOffset,variation:v,r:(hashSeed(u.id,'way')%1000)/1000,act:'',swap:0,cd:0,yaw:u.facing,yawAt:0,since:0,work:0,last:0,phase:0,from:newPose(),now:newPose(),blend:1,posed:-9,outfitKey:'',outfit:null,ind:null,indKey:'',carryKey:'',carry:null,load:null,dressed:-9,show:null,up:0,side:0,slopeAt:-9,seen:0,choice:null,block:null,tier:-1};this.people.set(u.id,p);}
  p.seen=this.frame;return p;
 }
 private wear(u:UnitLike,p:Person,cls:BodyClass,w:PeopleWorld):Outfit{
  if(this.blocks){p.block=this.blocks.dress(u,cls,w,p.tier as 0|1|2,p.block,!!w.mountOf?.(u));if(p.block.late){p.dressed=-9;p.block.late=false;}p.ind=p.block.outfit.ind??null;return p.outfit=p.block.stub;}
  const id=w.identity(u.team),look:PeopleLook=id.look??LOOKS.aureline,gear=w.gearOf(u),role:Role=w.roleOf?w.roleOf(u):roleOf({type:u.type,bodyClass:cls}),g=gear.garment,ik=id.culture.key+'|'+cls,age=w.ageOf?.(u.team)??Math.max(0,w.era);
  if(p.indKey!==ik){p.indKey=ik;p.ind=individualFor(look,id.culture.key,u.id,cls);}
  const key=ik+'|'+look.id+'|'+role+'|'+(g&&g.condition>0?g.item+Math.round(g.condition*4):'-')+'|'+(gear.fine??'')+(gear.armor&&gear.armor.condition>0?gear.armor.kind:'')+(gear.helmet?.kind??'')+'|'+w.season+age+id.teamColor+(id.uniform??'')+((u as {sex?:string}).sex??'');
  if(p.outfitKey!==key||!p.outfit){p.outfitKey=key;p.outfit=dress({id:u.id,type:u.type,cls,sex:sexOf(u as {id:number}),role,look,ind:p.ind!,culture:id.culture,gear:gear as RigGear,season:w.season,age,teamColor:id.teamColor,uniform:id.uniform});const {row}=this.stage.crowd.row(u.id);this.stage.crowd.tints(row,p.outfit.tints);}
  return p.outfit;
 }
 private carryOf(u:UnitLike,p:Person,w:PeopleWorld,society:string,onFoot:boolean):CarryChoice|null{
  const kind=u.carryType;if(!onFoot||!kind||!((u.carry??0)>0)){p.carryKey='';p.carry=null;p.load=null;return null;}
  const load=Math.max(.08,w.loadOf(u)),frame=((u as {packFrame?:{condition:number}}).packFrame?.condition??0)>0,key=society+kind+Math.round(load*10)+(frame?'f':'');if(p.carryKey!==key){p.carryKey=key;p.carry=carryStyleFor({society,kind,load,seed:u.id});if(frame)p.carry={...p.carry,style:kind==='wood'?'bundleBack':kind==='food'?'tumplineBasket':'stoneFrame'};p.load=loadKey(quantizeChoice(p.carry));}return p.carry;
 }
 private emblem(id:ItemId,u:UnitLike,w:PeopleWorld,gear:RigGear):Held{const who=w.identity(u.team);return emblem(id,who.culture,who.teamColor,who.look??LOOKS.aureline,w.era,gear);}
 write(u:UnitLike,scale:readonly [number,number,number],bob:number,_brightness:number,_tint:number):boolean{
  const w=this.world;if(this.disposed||!w)return false;if(u.type==='tank')return true; /* inside the steel: engineLayer.ts draws it */const cls=bodyClassFor(u,w.time),p=this.person(u,w),dist=Math.hypot(u.x-this.camera.x,u.y-this.camera.y,u.z-this.camera.z),q=this.detail(dist),now=this.lastReal,every=q<=1?0:q===2?1/HUMAN_LOD.midHz:1/HUMAN_LOD.farHz,due=!p.show||p.posed<0||now-p.posed>=every*(.85+.3*p.r)||p.show.q!==q;
  if(!due){const s=p.show!,m=w.mountOf?.(u);s.x=u.x+(m?Math.sin(u.facing)*m.z:0);s.y=u.y+bob+(m?m.y-(p.block?.27:.5*UNIT)*s.scale[1]:0);s.z=u.z+(m?Math.cos(u.facing)*m.z:0);{const sea=w.aboardOf?.(u);if(sea){s.x+=sea.x;s.y+=sea.y;s.z+=sea.z;}}s.yaw=this.turned(u,p,!!m);s.hold=true;this.stage.person(s);this.stats.people++;this.stats.tiers[Math.min(2,Math.max(0,q-1))]++;return true;}
  const tier=this.blocks?dist>=this.midLimit?2:dist<this.nearLimit?personTierAt(dist):Math.max(1,personTierAt(dist)):-1;
  if(!p.outfit||now-p.dressed>.4||tier!==p.tier||p.block&&p.block.sets.epoch!==this.blocks!.epoch){p.tier=tier;p.dressed=now;this.wear(u,p,cls,w);}
  const o=p.outfit!,id=w.identity(u.team),look=id.look??LOOKS.aureline,gear=w.gearOf(u);
  // size: the simulation's stature with the people's and the person's own height
  const hk=look.body.height*(p.ind?.height??1)*(cls==='child'?.62:cls==='elder'?.965:o.female>.5?.945:1),// far off, a slight body is drawn broader, so that dress and work still read from the ordinary height
   far=Math.max(0,Math.min(1,(dist-22)/38))*(w.closeUp?0:1),sc:[number,number,number]=[scale[0]*hk*(1+.24*far),scale[1]*hk*(1+.08*far),scale[2]*hk*(1+.24*far)],body=scale[1]*hk*UNIT;
  let bodyM=body;if(p.block){const k=look.body.height,h=k*(p.ind?.height??1)*(o.female>.5&&cls!=='child'?.955:1),b=(p.ind?.build??1)*k**.35;sc[0]=scale[0]*b;sc[1]=scale[1]*h;sc[2]=scale[2]*b;bodyM=sc[1]*BODY_CLASSES[cls].scale*BLOCK_STEP;}
  // ---- what the person does
  const dt=Math.max(0,Math.min(2,w.time-p.time)),moved=Math.min(6,Math.hypot(u.x-p.x,u.z-p.z)),speedUp=Math.max(1,w.timeScale??1);
  if(dt>1e-3){const v=moved/dt;p.speed+=(v-p.speed)*Math.min(1,dt/speedUp*9);}else if(this.real>0&&w.time===p.time)p.speed+=(0-p.speed)*0;
  p.x=u.x;p.z=u.z;p.time=w.time;
  const seat=w.mountOf?.(u)??null,sea=w.aboardOf?.(u)??null,sx=(seat?u.x+Math.sin(u.facing)*seat.z:u.x)+(sea?.x??0),sz=(seat?u.z+Math.cos(u.facing)*seat.z:u.z)+(sea?.z??0),lift=(seat?seat.y-(p.block?.27*sc[1]:.5*sc[1]*UNIT):0)+(sea?.y??0);
  const load=w.loadOf(u),project=w.projectFor(u),carry=this.carryOf(u,p,w,look.id,!u.haulage&&!u.boat),act=activityFor(u,{time:w.time,load,project,farm:w.farmFor(u),fireLit:w.fireLitNear(u),workClip:w.workClipOf?.(u)});
  if(act.moving&&p.speed<.12&&act.order!=='attack'&&act.order!=='attackmove'&&!act.rowing&&!act.hauling)act.moving=false;
  if(sea){act.rowing=sea.row&&!((u.cd??0)>0);act.moving=!!sea.walk;if(sea.walk)p.speed=sea.walk;if(act.rowing){act.order='hold';act.weapon=undefined;}}
  const swing=u.type==='worker'&&(act.order==='attack'||act.order==='attackmove')?toolSwing(u):null;if(swing)act.weapon=swing.weapon;
  const sel=clipForActivity(act),shield=!!gear.shield&&gear.shield.condition>0,plain=workFor(sel.clip,{u,act,age:w.ageOf?.(u.team)??w.era,shield,swing:swing?.item,r:p.r,child:cls==='child',woman:o.female>.5,time:w.time,moving:p.speed>.2});
  let choice=seat?mounted(plain,u,p.speed>3.2):plain;
  if(sea?.does&&!act.rowing&&!choice.fight&&!sea.walk&&!(u.cd!>0))choice={...choice,motion:sea.does as typeof choice.motion};
  if(!seat&&!sea&&!u.floored)choice=lowered(choice,u);
  // an empty magazine: the wait is longer than between two shots, and it is spent changing it
  {const cd=u.cd??0,rof=u.rof??0;if((choice.motion!=='fireQuick'&&choice.motion!=='fireQuickKneel'&&choice.motion!=='fireProne')||!choice.fight||cd<=.03||cd>p.cd+.05&&cd<=rof*1.03)p.swap=0;else if(cd>rof*1.03||p.swap>0)p.swap=Math.max(p.swap,cd);p.cd=cd;if(p.swap>0&&choice.motion==='fireQuick')choice={...choice,motion:'swapMagazine'};}
  const going=!seat&&choice.motion===null&&(p.speed>.12&&sel.clip!=='idle'||choice.going===true),key=choice.motion??(going?'go':'stand');
  // field work goes step by step: a person stays bent to it, and does not stand up and stoop again at every step
  const steady=key!==p.act&&p.act!==''&&!choice.fight&&!seat&&(BENT.has(p.act)&&key==='go'||BENT.has(key)&&p.act==='go');if(!steady)p.waver=undefined;else p.waver??=now;const settled=!steady||now-p.waver!>.45;
  if(key!==p.act&&settled){p.waver=undefined;p.from.set(p.now);p.blend=p.act===''?1:0;p.act=key;p.work=0;p.since=w.time;p.last=0;}
  if(p.blend<1)p.blend=Math.min(1,p.blend+Math.max(this.real||1/60,p.posed>0?now-p.posed:0)/BLEND);
  if(u.hp>0&&p.hp!==undefined&&p.hp-u.hp>=FLINCH.smallestLoss){p.hitAt=w.time;}p.hp=u.hp;{const b=blowOn(u.id);if(b&&b.n!==p.blow?.n){if(now-b.real<.6){p.hitAt=w.time;if(b.kind==='arrow'&&b.weapon==='arrow')this.stickIn(p,b,u.facing,w.time);}p.blow=b;}}
  // phase: metres for steps, the work's own seconds for work, the reload for a blow
  const mv=p.speed/Math.max(.2,bodyM),stride=strideAt(mv,carry?.mass??0)*bodyM;let phase=0;
  if(key==='go'){const real=Math.max(dt/speedUp,1e-3);p.gait+=Math.min((sea?.walk?sea.walk*dt:moved)/stride,MAX_VISUAL_CYCLES_PER_SECOND*real);phase=p.gait;}
  else if(choice.motion){const m=MOTIONS[choice.motion];if(choice.still)phase=choice.motion==='crouchLow'?0:.4;else if(p.swap>0)phase=Math.min(.999,Math.max(0,1-(u.cd??0)/p.swap));else if(choice.fight&&(u.rof??0)>0&&(u.cd??-1)>=0){const c=1-Math.min(1,Math.max(0,(u.cd??0)/(u.rof as number)));phase=((c+(m.hit??.5))%1+1)%1;}
   else{if(!(sea&&act.rowing&&!sea.go))p.work+=dt/Math.max(1,speedUp*.5);phase=(act.productionPhase==='working'&&project?project.progress/Math.max(1,speedUp*.5):p.work)/m.period*p.variation.speed+p.variation.phaseOffset;}
   if(sea?.row&&sea.stroke!==undefined&&choice.motion==='row'){/* back with the pull, forward with the blades in the air */const s=sea.stroke;phase=s<.6?s/.6*.5:.5+(s-.6)/.4*.5;}
   phase-=Math.floor(phase);if((sel.clip==='chop'||sel.clip==='quarry')&&dt>0&&crossedImpact(p.last,phase))queueWorkImpact(sel.clip==='chop'?'axe':'pick',u.x,u.z,u.id);p.last=phase;}
  p.phase=phase;p.choice=choice;
  const lit=torchBearers.has(u.id)&&!carry&&!seat&&choice.motion===null&&choice.left==null&&!u.haulage&&!(shield&&(u.order==='attack'||u.order==='attackmove'));
  // ---- the pose, as often as it can be seen
  {p.posed=now;const n=p.now;
   if(q<=2&&this.heightAt&&!u.boat&&now-p.slopeAt>.12){p.slopeAt=now;const s=Math.sin(u.facing),c=Math.cos(u.facing),h=this.heightAt,e=.45,f=(h(u.x+s*e,u.z+c*e)-h(u.x-s*e,u.z-c*e))/(2*e),l=(h(u.x+c*e,u.z-s*e)-h(u.x-c*e,u.z+s*e))/(2*e),lim=(x:number)=>Math.max(-.8,Math.min(.8,Number.isFinite(x)?x:0));p.up+=(lim(f)-p.up)*.5;p.side+=(lim(l)-p.side)*.5;}
   const g:GaitInput={phase:p.gait,speed:mv,load:carry?.mass??0,up:p.up,side:p.side,carry:carry?.style??null,sway:p.r,swing:(p.r*7)%1,weapon:choice.hold,shield:shield&&!carry,woman:o.female,old:cls==='elder'?1:0,child:cls==='child',pull:choice.pull&&!seat&&u.haulage!=='pack',wrapped:o.pieces[0].includes('mantle:poncho')};
   if(key==='go')gait(_a,g);else if(choice.motion){sample(_a,choice.motion,phase);onSlope(_a,p.up,p.side,!!MOTIONS[choice.motion].low);}else stand(_a,w.time/Math.max(1,speedUp*.5)+p.r*60,p.r,g);
   if(seat)rideOver(_a,seat.phase,!choice.motion&&choice.hold==='spear',shield);
   if(lit&&!seat)holdTorch(_a);
   if(p.blend<1){const t=p.blend*p.blend*(3-2*p.blend);mixPose(_a,p.from,_a,t);}
   const b=p.blow,big=!!b?.heavy&&b.kind==='hit',hit=p.hitAt===undefined?0:flinchWeight((w.time-p.hitAt)/speedUp*(big?.55:1));
   if(hit>0){const side=sideOf(b,u.facing);sample(_b,b?.kind==='block'?'knock':side==='back'?'flinchFore':side==='left'?'flinchR':side==='right'?'flinchL':big&&!seat?'stagger':'flinch',.3);if(seat)for(const k of LEGS)_b[k]=_a[k];for(let k=P.axisL;k<P.cape;k++)if(b?.kind!=='block'||k>=P.axisR&&k<P.faceL||k>=P.faceR)_b[k]=_a[k];/* what the fists hold stays as it was */mixPose(_a,_a,_b,Math.min(1,hit*(big?1.15:.9)));}
   // thrown over: down, a moment there, and up again
   const over=u.floored&&w.time<u.floored.until?u.floored:undefined;if(over){const a=w.time-over.at,way=b?.dir?fallOf(b,u.facing):u.id%3?'fallBack':u.id%2?'fallLeft':'fallForward';sample(_b,way,Math.min(1,a*(over.hurt?1.1:1.8)/DEATH_SECONDS));if(over.hurt&&a>1.2)this.lieHurt(u,a);mixPose(_a,_a,_b,Math.min(1,(w.time-over.at)*9,(over.until-w.time)/(over.hurt?1.5:.7)));}
   n.set(_a);
  }
  const item=(h:string|undefined|null):Held|null=>{if(!h)return null;if(h==='standard'||h==='staff'||h==='shield')return this.emblem(h as ItemId,u,w,gear);const held=w.heldOf?.(u,h as ItemId)??null;const make=(u as {make?:string}).make,pike=h==='spear'&&(make==='long'||u.type==='pikeman'),bent=h==='blade'&&make==='curved';return {id:(pike?'pike':h) as string,skin:bent?'sandrill':look.id,era:bent?Math.max(3,held?.era??3):held?.era??itemEraForAge(w.era),condition:held?.condition};};
  const show=p.show={id:u.id,pieces:o.pieces[q],pose:p.now,build:o.build,female:o.female,x:sx,y:u.y+bob+lift,z:sz,yaw:this.turned(u,p,!!seat),scale:sc,q,toolR:carry&&!choice.fight?null:item(choice.right),toolL:carry||choice.left===null?null:item(choice.left??(shield?'shield':null)),props:q<=2&&p.blend>.5?choice.props:undefined,phase,slide:choice.slide,load:choice.motion?null:p.load,hold:false,seconds:this.lastReal%10000} as Performer;
  // a torch is held up and away in the free hand; where its head is, the fire stands
  if(lit&&!floorNow(u,w.time)){show.toolL={id:'torchStick',skin:look.id,era:0};torchTips.set(u.id,tipOf(p.now,sc,bob+lift,u.facing));}else torchTips.delete(u.id);
  if(p.block){show.blocks=carry&&!choice.motion?[p.block.sets,this.blocks!.load(quantizeChoice(carry),p.tier as 0|1|2)]:[p.block.sets];show.cls=cls;show.light=_brightness*(1-(p.ind?.dirt??0));}
  const floor=!!u.floored&&w.time<u.floored.until;if(floor){show.toolR=show.toolL=null;show.props=undefined;if(!u.floored!.crawl)show.beside=this.beside(p,u.id);}else if(!carry&&(show.toolR||show.toolL)&&(choice.hold||choice.fight||shield))p.arms=[show.toolR??null,show.toolL??null];
  if(p.sticks){for(let i=p.sticks.length-1;i>=0;i--)if(w.time>p.sticks[i].until||w.time<p.sticks[i].until-STICK_SECONDS)p.sticks.splice(i,1);show.sticks=p.sticks;}p.lift=lift;
  this.stage.person(show);this.deaths.see(u,w.time,scale[0],o.pieces[0].join(),cls,{o,sc,yaw:u.facing,block:p.block,cls,p});this.stats.people++;this.stats.tiers[Math.min(2,Math.max(0,q-1))]++;return true;
 }
 /** An arrow stays in the shield, or in the side it came from. */
 private stickIn(p:Person,b:Blow,facing:number,time:number){
  const l=p.sticks??=[];if(l.length>=5)l.shift();const r=()=>Math.random()-.5,until=time+STICK_SECONDS;if(b.target==='shield'&&p.arms?.[1]?.id==='shield'){l.push({joint:-1,at:[r()*.42,r()*.42,.04],dir:[r()*.4,-.1+r()*.3,-1],until});return;}
  const f=b.dir?Math.sin(facing)*b.dir.x+Math.cos(facing)*b.dir.z:1,s=b.dir?Math.cos(facing)*b.dir.x-Math.sin(facing)*b.dir.z:0,t=Math.min(.16/Math.max(.01,Math.abs(s)),.12/Math.max(.01,Math.abs(f)));
  l.push({joint:K.chest,at:[s*t+r()*.08,.7+r()*.2,f*t],dir:[-s+r()*.3,-.28+r()*.2,-f+r()*.3],until});
 }
 /** Their arms lie where they dropped them. */
 private beside(p:Person,id:number):Beside[]|undefined{const a=p.arms;if(!a)return undefined;const out:Beside[]=[],k=(id*.618)%1;if(a[0])out.push({held:a[0],x:-.62-.2*k,z:-.3+.5*k,turn:(k-.5)*1.6});if(a[1]&&a[1].id==='shield')out.push({held:a[1],x:.72+.2*k,z:.1-.7*k,turn:k*6});return out;}
 /** The badly wounded into _b: holding themselves, curled up, now and then up on an elbow to call or to rise; some drag themselves away. */
 private lieHurt(u:UnitLike,a:number){
  const r=(u.id*.618)%1,way=u.floored!.crawl?'hurtCrawl':r<.42?'hurtBack':r<.74?'hurtSide':'hurtCall',m=MOTIONS[way],going=Math.hypot(u.vx,u.vz)>.1,t=way==='hurtCrawl'&&!going?.2+.03*Math.sin(a*2):(a/m.period+r)%1;
  sample(_d,way,t);const c=(a+r*9)%13,up=way==='hurtBack'?Math.max(0,Math.min(1,(c-9)/.9,(13-c)/.9)):0;if(up>0){sample(_e,'hurtCall',(c-9)/5.2);mixPose(_d,_d,_e,up*up*(3-2*up));}
  const k=Math.min(1,(a-1.2)/.9);mixPose(_b,_b,_d,k*k*(3-2*k));
 }
 writeCorpses(heightAt:(x:number,z:number)=>number,visible:(x:number,z:number)=>boolean){
  const w=this.world;if(!w)return;this.heightAt=heightAt;
  for(const c of this.deaths.corpses){const s=c.snap as {o:Outfit;sc:[number,number,number];block?:BlockDress|null;cls:BodyClass;p?:Person;slope?:number}|null;if(!s||!visible(c.x,c.z))continue;const f=this.deaths.pose(c,w.time),d=Math.hypot(c.x-this.camera.x,c.y-this.camera.y,c.z-this.camera.z),live=this.people.get(c.id),h=heightAt,a=Math.sin(c.facing),b=Math.cos(c.facing);
   const was=live?.now,b0=blowOn(c.id);sample(_c,c.fell&&b0?.dir?fallOf(b0,c.facing):c.clip,Math.min(1,f.age/DEATH_SECONDS));if(was&&f.age<.18)mixPose(_c,was,_c,f.age/.18);
   // a body lies along the ground
   if(f.age>.5){const e=.8,up=s.slope??=(h(c.x+a*e,c.z+b*e)-h(c.x-a*e,c.z-b*e))/(2*e);_c[P.bodyRot]-=Math.atan(Math.max(-.7,Math.min(.7,up)))*Math.min(1,(f.age-.5)*2);}
   this.stage.person({id:c.id,pieces:s.o.pieces[Math.min(3,Math.max(1,d<32?1:d<78?2:3))],pose:_c,build:s.o.build,female:s.o.female,x:c.x,y:h(c.x,c.z)-f.sink+(s.p?.lift??0)*Math.max(0,1-(f.age/.6)**2),z:c.z,yaw:c.facing,scale:s.sc,q:(d<32?1:d<78?2:3) as Q,phase:0,hold:f.lying&&f.age>DEATH_SECONDS+.5,...(s.p?.sticks?.length?{sticks:s.p.sticks}:{}),...(s.p&&f.age>.35&&d<78?{beside:this.beside(s.p,c.id)}:{}),...(s.block&&this.blocks?{blocks:[this.blocks.again(s.block)],cls:s.cls,light:.9}:{})});this.stats.corpses++;}
 }
 endFrame(){const s=this.stage.end(this.shadows);this.stats.draws=s.draws;this.stats.triangles=s.triangles;this.stats.variants=s.pieces;}
 dispose(){if(this.disposed)return;this.disposed=true;this.stage.dispose();this.people.clear();}
}
/** Shields and standards carry the people's own colours: the first rig's makers cut them. */
export function emblem(id:ItemId,culture:Culture,teamColor:string,look:PeopleLook,era:number,gear:RigGear):Held{
 if(id==='shield')return {id,skin:look.id,era:itemEraForAge(era),shieldKind:gear.shield?.kind,condition:gear.shield?.condition};
 return {id,make:{key:`emblem|${id}|${culture.key}|${teamColor}`,geometry:()=>{const f=culture.flag,m={wood:'#7a5a38',metal:'#a08040',flag:f.fields[0],flag2:f.fields[1],charge:f.chargeColor,trim:'#c9a23c'} as Record<string,string>,d=rigMeshData(itemParts(id,culture,look),[0,0,0],new Proxy(m,{get:(t,k)=>t[k as string]??'#8a7a5a'}) as never,0),g=new THREE.BufferGeometry(),n=d.positions.length/3,c=new Float32Array(n*3),k=new THREE.Color();
  for(let i=0;i<n;i++){k.setRGB(d.colors[i*3],d.colors[i*3+1],d.colors[i*3+2],THREE.SRGBColorSpace);c[i*3]=k.r;c[i*3+1]=k.g;c[i*3+2]=k.b;}
  const set=(name:string,a:Float32Array|Uint8Array,size:number,norm=false)=>g.setAttribute(name,new THREE.BufferAttribute(a,size,norm));set('position',d.positions,3);set('normal',d.normals,3);set('color',c,3);set('aTex',new Float32Array(n*3),3);set('aDec',new Float32Array(n*4),4);set('aAccA',new Uint8Array(n*4),4,true);set('aAccB',new Uint8Array(n*4),4,true);g.computeBoundingSphere();return g;}}};
}
/** Feet follow the ground; a body on its knees tips with it. */
function onSlope(o:Pose,up:number,side:number,low:boolean){
 if(!up&&!side)return;if(low){o[P.bodyRot]-=Math.atan(up)*.9;return;}for(const f of [P.footL,P.footR]){o[f+1]+=up*o[f+2]+side*o[f];o[f+3]+=Math.atan(up)*.85;}
}
void rest;void BUILD;
