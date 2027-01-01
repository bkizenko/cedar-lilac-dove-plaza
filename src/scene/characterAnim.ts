/** Drives the shared rig from REAL unit state (ASTRA-12): pure, no three.js, no clock of its own.
 *
 *  - `activityFor` reads the fields the simulation already keeps (Unit.order, node kind, crop state, plantingWork, haulage,
 *    boat, cooldown, carry, the live ProductionProject) and returns the Activity animationClips.clipForActivity selects from;
 *  - `Animator` turns it into a phase from real progress: metres actually moved for walking/carrying/hauling/rowing, the live
 *    project's own `progress` seconds for production, the weapon cooldown for a swing, otherwise simulated seconds spent in
 *    the task (the sim clock stops when the game is paused, so the pose freezes);
 *  - `DeathTracker` notices a unit that really died (it leaves the simulation, or sits at hp<=0) and plays the fall from its
 *    last real position, facing and momentum, then leaves a bounded number of bodies that sink away.
 * Nothing here scripts a performance: no unit animates a job it is not doing. */
import {CLIPS,clipForActivity,phaseFor,samplePose,blendPoses,gaitBlend,gaitStride,visualGaitMetres,plantLegs,advanceGait,unitVariation,gaitFor,sampleDeath,deathClipFor,DEATH_SECONDS,stancePose,type Activity,type ClipId,type DeathClipId,type Pose,type Variation} from './animationClips';
import {TOOL_FOR_CLIP,type ItemId} from './characterRig';
import {toolSwing} from '../game/toolWeapons';
import type {CarryStyleId} from './carryStyles';
import {herdMotion,motionFor,motionFrame,type WorkProp} from './workMotions';
import type {BodyClass} from './characterRig';

/** The Unit fields read (all optional so tests and the archive can build partial units). */
export type UnitLike={id:number;type:string;team:number;x:number;y:number;z:number;vx:number;vz:number;facing:number;hp:number;order:string;r?:number;range?:number;cd?:number;rof?:number;/** which hand gun, and whether a side arm is out instead */firearm?:string;/** kind of horse under a rider */horse?:'light'|'lancer';posture?:'kneel'|'prone';lofting?:true;bowAside?:unknown;carry?:number;/** Unit.carryType: the cargo kind (food, wood, stone, copper, iron) that sets how it is carried */carryType?:string;militia?:boolean;
 node?:unknown;target?:{x:number;z:number;r?:number}|null;plantingWork?:unknown;haulage?:string;boat?:{phase?:string};warming?:boolean;/** Unit.workReason: the sim's own 'Warming up by the lit hearth' marks a unit warming at a lit fire */workReason?:string;studyCrop?:string;tryWork?:{method:string};stride?:number;maturesAt?:number;ageT?:number;
 copperStudy?:{paused?:boolean}|null;husbandryWork?:unknown;weaponWork?:{paused?:boolean}|null;farmToolWork?:unknown;tamingWork?:unknown;haulageWork?:unknown;shelterId?:number;floored?:{at:number;until:number;hurt?:true;crawl?:true}};
export type ProjectLike={phase:string;recipe:string;progress:number;blockedReason?:string};
export type AnimContext={time:number;/** body and age of the people, for what they work with */cls?:BodyClass;era?:number;/** game speed multiplier; the stride cycle is paced in real seconds so fast-forward does not alias */timeScale?:number;project?:ProjectLike;fireLit?:boolean;/** carried amount over capacity, 0..1 */load:number;/** the farm building the unit works, from its real crop record */farm?:{ripened?:boolean;planted?:number;tended?:number}|null;/** how this person carries the load (carryStyles.carryStyleFor); absent = the generic carry posture */carry?:{style:CarryStyleId;mass:number}|null;/** the posed building's work clip (workCues.clipForWorkAnim), a fallback for recipes without their own clip */workClip?:ClipId};
const WEAPON:Record<string,'spear'|'bow'|'blade'|undefined>={spearman:'spear',hoplite:'spear',pikeman:'spear',archer:'bow',arquebusier:'bow',rifleman:'bow',fieldGun:'bow',tank:'bow',ranger:'bow',swordsman:'blade',cavalry:'spear'};
export const weaponOf=(type:string)=>WEAPON[type];
const isFish=(n:unknown)=>!!n&&typeof n==='object'&&(n as {kind?:string}).kind==='fish';
const nodeKind=(n:unknown)=>n&&typeof n==='object'?String((n as {kind?:string;type?:string;species?:string}).kind??(n as {type?:string}).type??(n as {species?:string}).species??''):'';
/** What the unit is really doing. `moving` is its actual speed, not its order. */
export function activityFor(u:UnitLike,ctx:AnimContext):Activity{
 const speed=Math.hypot(u.vx,u.vz),moving=speed>.35,a:Activity={order:u.order,moving,load:ctx.load,weapon:WEAPON[u.type]};
 if(u.boat?.phase==='aboard')a.rowing=speed>.2;
 if(ctx.project&&ctx.project.phase!=='lost'&&ctx.project.phase!=='complete'&&!ctx.project.blockedReason){a.productionPhase=ctx.project.phase;a.recipe=ctx.project.recipe;if(ctx.workClip)a.workClip=ctx.workClip;}
 if(u.order==='attack'||u.order==='attackmove'){
  const t=u.target;a.inRange=!!t&&Math.hypot(t.x-u.x,t.z-u.z)<=(u.range??1.6)+(t.r??0)+(u.r??.4)+.6;
 }
 // Whoever shoots from where they stand is seen to aim, loose and load as well.
 if(u.order==='hold'&&!moving&&(u.cd??0)>0&&(a.weapon==='bow'||u.bowAside)){a.order='attack';a.inRange=true;}
 // Raiders at their own camp sit round the fire while others keep watch.
 if(u.team===3&&u.order==='hold'&&!moving&&u.id%3!==0&&/raider camp|provisioned camp/.test(u.workReason??'')){a.warming=true;a.fireLit=true;return a;}
 // Sparring partners really swing at each other.
 if(u.workReason==='Sparring'&&!moving){a.order='attack';a.inRange=true;}
 if(u.haulage&&u.haulage!=='canoe'&&(u as {motor?:number}).motor===undefined)a.hauling=true;
 if(u.order==='gather'){
  a.nodeKind=nodeKind(u.node);if(isFish(u.node))a.fishing=true;
  if(u.plantingWork)a.fieldAction='plant';
  else if(a.nodeKind==='farm'){const f=ctx.farm;a.fieldAction=!f?'till':f.ripened?'harvest':(f.planted??0)<=0?'till':(f.tended??0)<(f.planted??0)?'till':'plant';}
 }
 // somebody at a patch of seed: digging it in, weeding, reaping
 if(u.studyCrop&&u.order==='hold'&&!moving){a.order='gather';a.fieldAction=/^Reaping/.test(u.workReason??'')?'harvest':/^Putting/.test(u.workReason??'')?'plant':'till';}
 if(u.tryWork&&u.order==='hold'&&!moving){a.productionPhase='working';a.recipe=u.tryWork.method;}
 a.warming=(!!u.warming||u.workReason==='Warming up by the lit hearth')&&!moving;a.fireLit=ctx.fireLit;
 return a;
}
/** The tool strikes at this clip phase (the keyframe where the arms come down, matching the clip's dust event). */
export const WORK_IMPACT_PHASE=.4;
export const crossedImpact=(from:number,to:number,at=WORK_IMPACT_PHASE)=>to>=from?(from<at&&to>=at):(from<at||to>=at);
export type WorkImpact={kind:'axe'|'pick'|'creak'|'thunder'|'clash';x:number;z:number;id:number};
const impacts:WorkImpact[]=[];
/** Hits are queued by the animator and drained once a frame by the audio layer, so every sound lands on a real swing. */
export function queueWorkImpact(kind:'axe'|'pick',x:number,z:number,id:number){if(impacts.length<48)impacts.push({kind,x,z,id});}
/** F8: the forces scene queues its creak, collapse and gale cues here; the audio layer drains them with the tool strikes. */
export function queueSceneSfx(kind:'creak'|'thunder'|'clash',x:number,z:number,id:number){if(impacts.length<48)impacts.push({kind,x,z,id});}
export function drainWorkImpacts():WorkImpact[]{return impacts.length?impacts.splice(0,impacts.length):[];}
export type AnimState={x:number;z:number;/** smoothed real speed in m/s */actual?:number;dist:number;/** walk cycles accumulated at the speed-blended stride (continuous phase through walk->run) */gait:number;/** smoothed 0..1 walk->run blend */run:number;work:number;time:number;variation:Variation;clip:ClipId;seen:number;/** previous work-clip phase, to detect the tool striking */lastPhase?:number;/** health last seen, and when a blow last landed */hp?:number;hitAt?:number};
/** A blow rocks the body back for a moment, then it settles. */
export const FLINCH={seconds:.4,strength:.85,smallestLoss:1} as const;
export const flinchWeight=(age:number)=>age<0||age>=FLINCH.seconds?0:Math.min(1,age*12)*(1-age/FLINCH.seconds)*FLINCH.strength;
export const newAnimState=(u:UnitLike,time:number):AnimState=>({x:u.x,z:u.z,dist:0,gait:0,run:0,work:0,time,variation:unitVariation(u.id),clip:'idle',seen:time});
export type AnimFrame={clip:ClipId;phase:number;pose:Pose;load:number;reason:string;itemR?:ItemId;itemL?:ItemId;/** the things of the work before the person (workMotions.ts), when the clip has a real motion */props?:WorkProp[]};
/** Advance one unit's animation from real state. `moved` clamps teleports (a unit placed elsewhere does not slide its feet). */
export function stepAnimator(st:AnimState,u:UnitLike,ctx:AnimContext):AnimFrame{
 const act=activityFor(u,ctx),dt=Math.max(0,Math.min(1,ctx.time-st.time)),moved=Math.min(3,Math.hypot(u.x-st.x,u.z-st.z));
 // A unit pushing against a wall or a crowd has velocity but goes nowhere: judge walking by metres actually covered, so it does not freeze mid-stride.
 if(dt>1e-3){const inst=moved/dt;st.actual=(st.actual??inst)+(inst-(st.actual??inst))*Math.min(1,dt*4);}
 if(act.moving&&st.actual!==undefined&&st.actual<.12&&act.order!=='attack'&&act.order!=='attackmove'&&!act.rowing&&!act.hauling)act.moving=false;
 // Someone fighting with a work tool swings that tool.
 const swing=u.type==='worker'&&(act.order==='attack'||act.order==='attackmove')?toolSwing(u):null;if(swing)act.weapon=swing.weapon;
 const sel=clipForActivity(act),clip=CLIPS[sel.clip];
 const vmoved=visualGaitMetres(moved,dt,ctx.timeScale??1,sel.clip==='walk'?gaitStride(st.run):clip.strideMetres??1.6);
 st.dist+=vmoved;st.x=u.x;st.z=u.z;st.time=ctx.time;st.seen=ctx.time;
 if(sel.clip!==st.clip){st.clip=sel.clip;st.work=0;}
 let work=st.work;
 if(act.productionPhase==='working'&&ctx.project)work=ctx.project.progress;
 else if((sel.clip==='thrust'||sel.clip==='shoot'||sel.clip==='slash'||sel.clip==='fight')&&(u.rof??0)>0&&(u.cd??-1)>=0)work=(1-Math.min(1,Math.max(0,(u.cd??0)/(u.rof as number))))*clip.period/st.variation.speed;
 else{st.work+=dt;work=st.work;}
 let phase=phaseFor(clip,{workSeconds:work,distanceMetres:st.dist,timeSeconds:ctx.time},st.variation,sel.load),pose:Pose;
 if(sel.clip==='walk'){
  // walk -> run by the unit's real speed; the blend eases with sim time (dt), the phase advances with metres moved at the blended stride
  const target=gaitBlend(Math.hypot(u.vx,u.vz));
  st.run+=(target-st.run)*Math.min(1,dt*6);if(Math.abs(target-st.run)<1e-4)st.run=target;
  st.gait=advanceGait(st.gait,vmoved,st.actual??0,gaitStride(st.run));const ph=st.gait+st.variation.phaseOffset;phase=ph-Math.floor(ph);
  pose=st.run>.001?blendPoses(samplePose(CLIPS.walk,phase,st.variation,sel.load),samplePose(CLIPS.run,phase,st.variation,sel.load),st.run):samplePose(clip,phase,st.variation,sel.load);
 }else{
  // a loaded person who stands still keeps the carry posture (hand on the strap, head upright under the jar) with both feet together
  const stand=sel.clip==='idle'&&!!ctx.carry,carrying=(sel.clip==='carry'||stand)&&ctx.carry;st.run=0;
  pose=samplePose(stand?CLIPS.carry:clip,stand?.25:phase,st.variation,stand?Math.max(sel.load,ctx.carry!.mass):sel.load,carrying?{id:ctx.carry!.style,mass:ctx.carry!.mass}:undefined);
 }
 if(sel.clip==='chop'||sel.clip==='quarry'){const was=st.lastPhase;st.lastPhase=phase;if(was!==undefined&&dt>0&&crossedImpact(was,phase))queueWorkImpact(sel.clip==='chop'?'axe':'pick',u.x,u.z,u.id);}else st.lastPhase=undefined;
 // Work with the hands on the tool and the tool on the work. A fighter with a work tool, or somebody still walking up, keeps the clip.
 const herd=u.husbandryWork&&!swing&&(st.actual??0)<.35?herdMotion(u.workReason):null,motion=herd??(!swing&&(act.productionPhase==='working'||(st.actual??0)<.35)?motionFor(sel.clip,{recipe:act.productionPhase==='working'?act.recipe:undefined,era:ctx.era,field:act.fieldAction}):null);
 const work3=motion?motionFrame(motion,phase,ctx.cls):null;
 pose=work3?work3.pose:plantLegs(stancePose(pose,sel.clip,WEAPON[u.type]),sel.clip,st.actual??0);
 if(st.hp!==undefined&&u.hp>0&&st.hp-u.hp>=FLINCH.smallestLoss)st.hitAt=ctx.time;st.hp=u.hp;
 const rock=st.hitAt===undefined?0:flinchWeight(ctx.time-st.hitAt);if(rock>0)pose=blendPoses(pose,sampleDeath('fallBack',.15),rock);
 const down=u.floored&&ctx.time<u.floored.until?u.floored:undefined;if(down){const lying=sampleDeath(u.id%3?'fallBack':u.id%2?'fallLeft':'fallForward',(ctx.time-down.at)*1.8),up=down.until-ctx.time;pose=up<.7?blendPoses(pose,lying,up/.7):lying;}
 return {clip:sel.clip,phase,pose,load:sel.load,reason:sel.reason,itemR:work3?work3.tool:swing?.item??TOOL_FOR_CLIP[sel.clip],...(work3?{props:work3.props}:{})};
}
export {gaitFor};

// ---- Death.
export type Corpse={id:number;type:string;team:number;x:number;y:number;z:number;facing:number;clip:DeathClipId;diedAt:number;scale:number;outfitKey:string;bodyClass:string;snap:unknown;/** struck down: lies there until the fighting is long over */fell?:boolean;rest:number};
export const CORPSE_RULES={/** after the last blow anywhere, the fallen of a fight lie this long */afterFight:75,maxFallen:400,seconds:11,sinkSeconds:1.6,max:40,/** more than this many units vanishing in one frame is a load or a reset, not combat */massVanish:24,sinkMetres:.55} as const;
export class DeathTracker{
 private last=new Map<number,{u:UnitLike;snap:unknown;scale:number;outfitKey:string;bodyClass:string;time:number}>();corpses:Corpse[]=[];private lastTime=-1;/** the layer says who was struck down, and when the last blow fell */fell:(id:number)=>boolean=()=>false;fightAt=-1e9;
 /** Remember a live, drawn unit. Called by the layer for every unit it writes. */
 see(u:UnitLike,time:number,scale:number,outfitKey:string,bodyClass:string,snap:unknown=null){
  const e=this.last.get(u.id);if(e){e.u=u;e.time=time;e.scale=scale;e.outfitKey=outfitKey;e.bodyClass=bodyClass;e.snap=snap;}else this.last.set(u.id,{u,snap,scale,outfitKey,bodyClass,time});
 }
 /** Reconcile with the simulation: `alive` is the set of ids still present with hp>0. Returns the ids that died this call. */
 sweep(alive:ReadonlySet<number>,time:number):number[]{
  const died:number[]=[];
  if(this.lastTime>=0&&time<this.lastTime-.5){this.last.clear();this.corpses.length=0;}
  const gone:number[]=[];for(const id of this.last.keys())if(!alive.has(id))gone.push(id);
  // whoever ran off the field or went home is gone, not dead
  const fresh=gone.filter(id=>{const e=this.last.get(id)!,u=e.u as UnitLike&{rout?:unknown;withdraw?:unknown;frontierArrival?:unknown};return time-e.time<=2.5&&(this.fell(id)||!(u.hp>0&&(u.rout||u.withdraw||u.frontierArrival)));}),many=fresh.reduce((n,id)=>n+(this.fell(id)?0:1),0)>CORPSE_RULES.massVanish;
  for(const id of fresh){const fell=this.fell(id);if(many&&!fell)continue;const e=this.last.get(id)!,u=e.u;
   this.corpses.push({id,type:u.type,team:u.team,x:u.x,y:u.y,z:u.z,facing:u.facing,clip:deathClipFor(u.facing,u.vx,u.vz,id),diedAt:time,scale:e.scale,outfitKey:e.outfitKey,bodyClass:e.bodyClass,snap:e.snap,rest:time+DEATH_SECONDS+CORPSE_RULES.seconds,...(fell?{fell}:{})});died.push(id);}
  for(const id of gone)this.last.delete(id);
  let plain=0,fallen=0;for(const c of this.corpses)if(c.fell&&time<c.rest+.5)c.rest=Math.max(c.rest,this.fightAt+CORPSE_RULES.afterFight);
  const keep=this.corpses.filter(c=>time<c.rest+CORPSE_RULES.sinkSeconds);
  if(keep.length>CORPSE_RULES.max){for(let i=keep.length-1;i>=0;i--)if(keep[i].fell?++fallen>CORPSE_RULES.maxFallen:++plain>CORPSE_RULES.max)keep.splice(i,1);}
  this.corpses=keep;this.lastTime=time;return died;
 }
 /** Pose and ground sink for a corpse at `time`. */
 pose(c:Corpse,time:number){
  const age=time-c.diedAt,pose=sampleDeath(c.clip,age),over=time-c.rest,sink=over>0?Math.min(1,over/CORPSE_RULES.sinkSeconds)*CORPSE_RULES.sinkMetres:0;
  return {pose,sink,age,lying:age>=DEATH_SECONDS};
 }
 get tracked(){return this.last.size;}
}
