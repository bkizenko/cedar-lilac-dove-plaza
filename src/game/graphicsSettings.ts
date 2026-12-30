/** Display settings: what the player chose, what is actually in force, and the one place that may change the second without the player.
 *
 * Three knobs, each 'auto' (default) or an explicit level:
 *   graphics   Low / Medium / High            pixel budget, bloom, shadows, grass         (src/game/graphics.ts)
 *   draw       Low / Medium / High / Ultra    how far the world is drawn                  (src/game/drawDistance.ts)
 *   trees      steps 1..5                     tree detail radius, tree draw distance, filler forest, leaf cards
 *
 * Rules (the owner bug: "I cannot select anything above Low"):
 *  - An explicit choice is never overridden by the adaptive governor. It is applied as chosen and persisted as chosen.
 *  - Only a knob left on Auto may be eased automatically, only after frame time stayed over budget for several seconds, and the screen says so
 *    ("Eased by Auto: ...") with a one-click Restore.
 *  - An automatic easing is NEVER written to storage. (Before this module the graphics tuner called the persisting setter, so one slow loading spell wrote
 *    'low' into localStorage for good and the next load started on Low with no way to tell why. The old storage key is therefore ignored.)
 *  - Safety fallbacks (lost GPU context, repeated render errors) are not choices either: they lower the effective tier, are not persisted, and use the same notice + Restore.
 * Pure: no three.js, no DOM except the storage object that is passed in or read defensively. */
import {GRAPHICS_RULES,type GraphicsQuality} from './graphics';
import {DETAIL_RULES} from './detailLevel';
import {DRAW_DISTANCE_LEVELS,DRAW_DISTANCE_LABELS,DRAW_DISTANCE_RULES,drawBands,isDrawDistance,type DrawBands,type DrawDistance} from './drawDistance';

export type GraphicsChoice='auto'|GraphicsQuality;
export type DrawChoice='auto'|DrawDistance;
export type TreeStep=1|2|3|4|5;
export type TreeChoice='auto'|TreeStep;
export const GRAPHICS_CHOICES:readonly GraphicsChoice[]=['auto','low','med','high'];
export const GRAPHICS_LABELS:Record<GraphicsChoice,string>={auto:'Auto',low:'Low',med:'Medium',high:'High'};
export const DRAW_CHOICES:readonly DrawChoice[]=['auto',...DRAW_DISTANCE_LEVELS];
export const DRAW_LABELS:Record<DrawChoice,string>={auto:'Auto',...DRAW_DISTANCE_LABELS};
export const TREE_STEPS:readonly TreeStep[]=[1,2,3,4,5];
export const TREE_CHOICES:readonly TreeChoice[]=['auto',...TREE_STEPS];

/** What one tree-detail step changes. All render-only; none touches the simulation, resource ids, picking or saves.
 *  nearMetres    radius of full + mid botanical species meshes (full-detail inside 50% of it, mid-detail to 145%)  (from DETAIL_RULES.treeNear: graphics Low 80, Medium 200, High 270; the Detail option scales it further)
 *  farScale      multiplier on the draw-distance band's tree draw distance (individual far crowns of sim trees and filler)
 *  fillerCap     multiplier on the cosmetic filler forest's tree and horizon-crown caps; 0 = no filler forest
 *  fillerDetail  multiplier on the radius out to which filler trees are drawn as individual crowns (beyond it: merged horizon crowns)
 *  cardScale     multiplier on leaf-card count of every botanical tree mesh (cores and trunks are unchanged) */
export type TreeDetail={step:TreeStep;label:string;nearMetres:number;farScale:number;fillerCap:number;fillerDetail:number;cardScale:number};
const NEAR=DETAIL_RULES.treeNear;
export const TREE_DETAIL:Record<TreeStep,TreeDetail>={
 /** steps 1 and 2 have no detailed trees at all, near or far: every tree is its plain merged crown */
 1:{step:1,label:'Sparse',nearMetres:0,farScale:.3,fillerCap:.08,fillerDetail:.4,cardScale:.55},
 /** step 2 is Low: the same plain trees, more of them */
 2:{step:2,label:'Light',nearMetres:0,farScale:.45,fillerCap:.4,fillerDetail:.55,cardScale:.72},
 /** the default for Auto: the middle of Low and Medium */
 3:{step:3,label:'Balanced',nearMetres:Math.round((NEAR.low+NEAR.med)/2),farScale:.72,fillerCap:.65,fillerDetail:.78,cardScale:.85},
 /** step 4 equals the Medium graphics tier's trees */
 4:{step:4,label:'Rich',nearMetres:NEAR.med,farScale:1,fillerCap:1,fillerDetail:1,cardScale:1},
 /** step 5 equals the High graphics tier's trees */
 5:{step:5,label:'Full',nearMetres:NEAR.high,farScale:1,fillerCap:1,fillerDetail:1,cardScale:1},
};
export const isTreeStep=(v:unknown):v is TreeStep=>v===1||v===2||v===3||v===4||v===5;
export const isGraphicsChoice=(v:unknown):v is GraphicsChoice=>v==='auto'||v==='low'||v==='med'||v==='high';
export const isDrawChoice=(v:unknown):v is DrawChoice=>v==='auto'||isDrawDistance(v);
export const isTreeChoice=(v:unknown):v is TreeChoice=>v==='auto'||isTreeStep(v);

export const SETTINGS_RULES={
 /** seconds of play in which Auto may still lower something */findSeconds:45,
 /** v2 keys: the v1 graphics key was written by the automatic tuner as well as by the menu, so a stored 'low' cannot be told from a choice and is ignored. */
 keys:{graphics:'hearthwild:graphics-choice-v2',draw:'hearthwild:draw-choice-v2',trees:'hearthwild:tree-detail-v2'},
 /** the pre-v2 draw-distance key was only ever written by the menu, so a valid value there is a real choice and carries over */
 legacyDrawKey:DRAW_DISTANCE_RULES.key,
 /** what 'auto' starts at (graphics, draw distance, tree step): 8 GB M1 safe, trees in the middle of Low and Medium */
 autoStart:{graphics:'med' as GraphicsQuality,draw:'medium' as DrawDistance,trees:3 as TreeStep},
 /** with an explicit graphics tier and trees on Auto, trees follow the tier (Low is cheaper than before, Medium is the Balanced middle tier (step 3, the same as Auto) so it sits between a sparse Low and a High that an 8 GB M1 cannot hold, High is as before; step 4 'Rich' stays selectable) */
 treesForGraphics:{low:2,med:3,high:5} as Record<GraphicsQuality,TreeStep>,
 /** Auto eases only when the mean frame time stays over `budgetMs` for `overSeconds`. 40 ms = 25 fps: slower than that for six seconds is not a hiccup. */
 budgetMs:40,/** the same, when the picture is late although our own code was done in `chipWorkMs` and the resolution is at its lowest: 45 pictures a second */chipBudgetMs:22.5,chipWorkMs:12,overSeconds:6,hitchMs:250,consecutiveHitches:3,
 /** after load, a rebuild or any change, frames are not judged for this long (shader compiles, chunk generation, a hidden tab coming back) */
 settleSeconds:10,
} as const;

export type Choices={graphics:GraphicsChoice;draw:DrawChoice;trees:TreeChoice};
export type Effective={graphics:GraphicsQuality;draw:DrawDistance;trees:TreeStep};
export type Knob=keyof Choices;
export const DEFAULT_CHOICES:Choices={graphics:'auto',draw:'auto',trees:'auto'};

/** Resolve choices into the effective tiers with nothing eased. Explicit always wins; Auto starts at SETTINGS_RULES.autoStart. */
export function resolveChoices(c:Choices):Effective{
 const graphics=c.graphics==='auto'?SETTINGS_RULES.autoStart.graphics:c.graphics;
 const draw=c.draw==='auto'?SETTINGS_RULES.autoStart.draw:c.draw;
 const trees=c.trees!=='auto'?c.trees:c.graphics==='auto'?SETTINGS_RULES.autoStart.trees:SETTINGS_RULES.treesForGraphics[c.graphics];
 return {graphics,draw,trees};
}

/** Everything the renderer reads, from effective tiers. This is the "engine config" the tests check each selection against. */
export type RenderConfig={quality:GraphicsQuality;graphicsProfile:typeof GRAPHICS_RULES.profiles[GraphicsQuality];draw:DrawDistance;bands:DrawBands;trees:TreeDetail};
export function renderConfig(e:Effective,worldSize=1040):RenderConfig{
 return {quality:e.graphics,graphicsProfile:GRAPHICS_RULES.profiles[e.graphics],draw:e.draw,bands:drawBands(e.draw,worldSize),trees:TREE_DETAIL[e.trees]};
}

/** Tree-related numbers the scene reads for a tier: bands scaled by the step. Filler caps and radii are what BiomeSceneLayer hands to the filler forest. */
export function treeBudget(bands:DrawBands,step:TreeStep){
 const d=TREE_DETAIL[step],filler=bands.fillerFar>0&&d.fillerCap>0;
 return {treeFar:bands.treeFar*d.farScale,fillerFar:filler?bands.fillerFar*d.farScale:0,fillerDetail:filler?bands.fillerDetail*d.fillerDetail:0,
  fillerMaxTrees:filler?Math.floor(bands.fillerMaxTrees*d.fillerCap):0,fillerMaxBlobs:filler?Math.floor(bands.fillerMaxBlobs*d.fillerCap):0};
}

// ----- persistence (every storage access guarded) -----
type StorageLike={getItem(k:string):string|null;setItem(k:string,v:string):void};
function defaultStorage():StorageLike|null{try{return typeof localStorage!=='undefined'?localStorage:null;}catch{return null;}}
const read=(s:StorageLike|null,k:string)=>{try{return s?s.getItem(k):null;}catch{return null;}};
const write=(s:StorageLike|null,k:string,v:string)=>{try{s?.setItem(k,v);return true;}catch{return false;}};
export function loadChoices(storage:StorageLike|null=defaultStorage()):Choices{
 const g=read(storage,SETTINGS_RULES.keys.graphics),d=read(storage,SETTINGS_RULES.keys.draw)??read(storage,SETTINGS_RULES.legacyDrawKey),t=read(storage,SETTINGS_RULES.keys.trees);
 const tn=t===null?null:Number(t);
 return {graphics:isGraphicsChoice(g)?g:'auto',draw:isDrawChoice(d)?d:'auto',trees:t==='auto'?'auto':isTreeStep(tn)?tn:'auto'};
}
export function rememberChoice(knob:Knob,value:GraphicsChoice|DrawChoice|TreeChoice,storage:StorageLike|null=defaultStorage()):boolean{
 const ok=knob==='graphics'?isGraphicsChoice(value):knob==='draw'?isDrawChoice(value):isTreeChoice(value);
 return ok&&write(storage,SETTINGS_RULES.keys[knob],String(value));
}
/** Effective tiers at start-up, before any controller exists (the renderer builds with these). */
export const initialEffective=(storage:StorageLike|null=defaultStorage()):Effective=>resolveChoices(loadChoices(storage));

// ----- the notice -----
export type EaseNotice={kind:'auto'|'safety';knob:Knob;from:string;to:string;reason:string;/** one line for the settings panel */text:string;/** what a player is told in passing */say:string};
const labelOf=(knob:Knob,v:string|number)=>knob==='graphics'?GRAPHICS_LABELS[v as GraphicsChoice]:knob==='draw'?DRAW_LABELS[v as DrawChoice]:`${TREE_DETAIL[v as TreeStep].label} (${v}/5)`;
export const KNOB_NAMES:Record<Knob,string>={graphics:'Graphics',draw:'Draw distance',trees:'Tree detail'};

/** The ease ladder for knobs left on Auto, cheapest look-loss first: lighter trees, then resolution/bloom, then draw distance, then the sparsest trees. */
const LADDER:readonly {knob:Knob;floor:number}[]=[{knob:'trees',floor:2},{knob:'graphics',floor:0},{knob:'draw',floor:0},{knob:'trees',floor:1}];
const GQ:readonly GraphicsQuality[]=['low','med','high'];

export type Apply=(effective:Effective,changed:readonly Knob[])=>void;
export class GraphicsSettings{
 choices:Choices;effective:Effective;notice:EaseNotice|null=null;
 private watched=0;private storage:StorageLike|null;private apply:Apply;private over=0;private work=0;private sharp=false;private sum=0;private count=0;private longFrames=0;private settle:number=SETTINGS_RULES.settleSeconds;
 constructor(apply:Apply,storage:StorageLike|null=defaultStorage(),choices?:Choices){
  this.apply=apply;this.storage=storage;this.choices=choices??loadChoices(storage);this.effective=resolveChoices(this.choices);
 }
 /** Apply the current effective tiers (call once after the renderer exists). */
 start(){this.apply(this.effective,['graphics','draw','trees']);}
 /** Is any knob on Auto (so the governor may act)? */
 get adaptive(){return this.choices.graphics==='auto'||this.choices.draw==='auto'||this.choices.trees==='auto';}
 get eased(){return this.notice!==null;}
 /** The player picks a level (or Auto) for one knob. Persisted; clears any easing for every knob, because the player's picture of "my settings" just changed. */
 choose(knob:Knob,value:GraphicsChoice|DrawChoice|TreeChoice):boolean{
  const valid=knob==='graphics'?isGraphicsChoice(value):knob==='draw'?isDrawChoice(value):isTreeChoice(value);if(!valid)return false;
  (this.choices as Record<Knob,unknown>)[knob]=value;rememberChoice(knob,value,this.storage);
  this.watched=0;this.commit(resolveChoices(this.choices));return true;
 }
 /** One click: undo every automatic and safety change and go back to what the player chose (or to the Auto starting point). */
 restore(){this.commit(resolveChoices(this.choices));}
 private commit(next:Effective){
  const changed=(['graphics','draw','trees'] as Knob[]).filter(k=>next[k]!==this.effective[k]);
  this.effective=next;this.notice=null;this.over=this.sum=this.count=this.longFrames=0;this.settle=SETTINGS_RULES.settleSeconds;
  this.apply(this.effective,changed);
 }
 /** Frames are about to stall for a known reason (world rebuild, load): do not judge them. */
 hold(seconds:number=SETTINGS_RULES.settleSeconds){this.settle=Math.max(this.settle,seconds);this.over=this.sum=this.count=this.longFrames=0;}
 /** Feed one frame gap (ms). Returns the notice when this frame eased something. Never touches an explicit knob. */
 /** `work`: how long the page itself was busy in this picture. `spent`: the resolution has already been lowered as far as it goes. Then the graphics chip alone is behind, and it is helped sooner. */
 observe(frameMs:number,foreground=true,work?:number,spent=false):EaseNotice|null{
  if(!foreground||!Number.isFinite(frameMs)||frameMs<=0){this.longFrames=0;return null;}
  // One hitch is ignored, but repeated foreground frames slower than 4 FPS
  // are genuine overload. Do not let one huge gap dominate the mean.
  if(frameMs>SETTINGS_RULES.hitchMs){
   if(++this.longFrames<SETTINGS_RULES.consecutiveHitches)return null;
   frameMs=SETTINGS_RULES.hitchMs;
  }else this.longFrames=0;
  const dt=frameMs/1000;
  if(this.settle>0){this.settle=Math.max(0,this.settle-dt);return null;}
  if(!this.adaptive)return null;
  // Auto finds its level while the game opens; after that the picture stays as it is (Boris: "the graphics level randomly changes mid game").
  this.watched+=dt;if(this.watched>SETTINGS_RULES.findSeconds)return null;
  this.sum+=frameMs;this.count++;this.over+=dt;this.work+=work!==undefined&&Number.isFinite(work)?work:SETTINGS_RULES.budgetMs;if(!spent)this.sharp=true;
  if(this.over<SETTINGS_RULES.overSeconds)return null;
  const mean=this.sum/Math.max(1,this.count),chip=!this.sharp&&this.work/Math.max(1,this.count)<SETTINGS_RULES.chipWorkMs;this.over=this.sum=this.count=this.work=0;this.sharp=false;
  if(mean<=(chip?SETTINGS_RULES.chipBudgetMs:SETTINGS_RULES.budgetMs))return null;
  return this.easeOne(`frames averaged ${Math.round(mean)} ms (${Math.round(1000/mean)} fps) for ${SETTINGS_RULES.overSeconds} s`,'auto');
 }
 private easeOne(reason:string,kind:'auto'|'safety'):EaseNotice|null{
  for(const rung of LADDER){
   if(this.choices[rung.knob]!=='auto')continue;
   const e=this.effective;let to:Effective|null=null;
   if(rung.knob==='trees'&&e.trees>rung.floor)to={...e,trees:(e.trees-1) as TreeStep};
   else if(rung.knob==='graphics'&&GQ.indexOf(e.graphics)>rung.floor)to={...e,graphics:GQ[GQ.indexOf(e.graphics)-1]};
   else if(rung.knob==='draw'&&DRAW_DISTANCE_LEVELS.indexOf(e.draw)>rung.floor)to={...e,draw:DRAW_DISTANCE_LEVELS[DRAW_DISTANCE_LEVELS.indexOf(e.draw)-1]};
   if(!to)continue;
   return this.ease(rung.knob,to,reason,kind);
  }
  return null;
 }
 private ease(knob:Knob,to:Effective,reason:string,kind:'auto'|'safety'){
  const from=this.effective[knob],now=to[knob];this.effective=to;this.over=this.sum=this.count=this.longFrames=0;this.settle=SETTINGS_RULES.settleSeconds;
  const text=`${kind==='auto'?'Eased by Auto':'Lowered for safety'}: ${KNOB_NAMES[knob]} ${labelOf(knob,from)} to ${labelOf(knob,now)} (${reason}).`;
  const say=kind==='safety'?'The picture was made simpler: the graphics card had trouble.':knob==='trees'?'Fewer trees are drawn, to keep the game smooth.':knob==='draw'?'The far land is drawn less far, to keep the game smooth.':'The picture is simpler, to keep the game smooth.';
  this.notice={kind,knob,from:String(from),to:String(now),reason,text,say};this.apply(this.effective,[knob]);return this.notice;
 }
 /** GPU context lost or repeated render errors: lower the effective graphics tier one step even on an explicit choice, say so, never persist it, and offer Restore. */
 safetyDowngrade(reason:string):EaseNotice|null{
  const g=GQ.indexOf(this.effective.graphics);if(g<=0)return null;
  return this.ease('graphics',{...this.effective,graphics:GQ[g-1]},reason,'safety');
 }
}
