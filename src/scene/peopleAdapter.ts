/** Glue between the game and the shared character rig (src/scene only). world.ts calls four small methods; everything about
 * how a person is dressed and animated lives in characterRig / characterAnim / characterRigLayer.
 *
 * PEOPLE SETS: 'rig' (default) is the block people, drawn by src/scene/block and moved by the motions of src/scene/human; 'rig0' the same blocks as they were first drawn and moved; 'human' the smooth jointed body; 'legacy' is the archived original (the merged unitGeo body plus wornGarments and
 * wornArmor), kept intact and selectable. Choose with ?people=legacy|rig|human or localStorage 'hearthwild.people'. If the rig ever
 * throws while drawing, the adapter switches itself to legacy for the rest of the session rather than leave people invisible.
 *
 * Gear shown is the gear a unit really owns: Unit.garment, the armor asset it holds (wornArmor); helmets and shields are drawn
 * only if a future simulation owns them (RigGear). A team dresses in its society's CivSkin (state.skins); `civForTeam` remains the fallback for games without skins. */
import {CHARIOT_BACK} from '@/game/longBodies';
import {atWheel} from './lorryLayer';
import {trainsOf} from '../game/trains';
import {postOf} from '../game/ships/stations';
import {leanOf,liveBoatPose,strokes} from './boatOars';
import {smoothTime} from './seaClock';
import {atOar,helmOf} from '../game/ships/decks';
import {rosterOf} from '../game/battleField';
import {CORPSE_RULES} from './characterAnim';
import {looksOf} from '../game/arms/quality';
import {hasShield} from '../game/arms/shields';
import {DETAIL_RULES,getDetailLevel,personLodDistances} from '../game/detailLevel';
import type * as THREE from 'three';
import {workPresentation} from '../game/workPose';
import {clipForWorkAnim} from '../game/workCues';
import type {ClipId} from './animationClips';
import {wornArmor} from '../game/armor';
import {farmToolCondition} from '../game/farmTools';
import {itemEraForAge,FARM_TOOL_ERA} from './itemRegistry';
import {armorAffiliationColor} from '../game/societyIdentity';
import {calendar} from '../game/settlement';
import {carryingCapacity} from '../game/haulage';
import {TEAM_STYLE} from '../game/constants';
import type {Game} from '../game/sim';
import type {Unit} from '../game/types';
import {hashSeed} from './buildingParts';
import {pigmentRow} from '../game/palette/rules';
import {SEASONS} from './cultureGrammar';
import {CIV_IDS,type CivId} from './civStyles';
import {cultureForCiv,cultureForSkin} from './civPeople';
import {skinOfTeam} from '../game/skinState';
import {societyPaletteCached} from '../game/palette/society';
/** the colour a real bolt gives (palette table) */
export const FINE_HEX={blueCloth:pigmentRow('woadBlue').hex,purpleCloth:pigmentRow('murexPurple').hex,broadcloth:pigmentRow('madderRed').hex};
import {earnedHex} from '../game/palette/rules';
import {earnSkin,earnLook} from './eraPalette';
import {lookForSkin,roleOf,LOOKS,type PeopleLook} from './peopleLook';
import {HumanLayer} from './human/humanLayer';
import {CharacterRigLayer,type PeopleIdentity,type PeopleSet,type PeopleWorld} from './characterRigLayer';
import type {ProjectLike,UnitLike} from './characterAnim';
import {towerOf} from './haul/models';
import {bodyClassFor,type RigGear} from './characterRig';

export function readPeopleSet():PeopleSet{
 try{const q=typeof location!=='undefined'?new URLSearchParams(location.search).get('people'):null;if(q==='legacy'||q==='rig'||q==='rig0'||q==='human')return q;if(q==='rig1')return 'rig';}catch{/* fall through */}
 try{const s=typeof localStorage!=='undefined'?localStorage.getItem('hearthwild.people'):null;if(s==='legacy'||s==='rig'||s==='rig0'||s==='human')return s;if(s==='rig1')return 'rig';}catch{/* fall through */}
 return 'rig'; // the owner's choice, 25 December: the blocky Indie people suit this style best
}
/** ?people=rig1 (or localStorage 'hearthwild.people'='rig1') keeps the first rig's culture-colour look instead of the people-v2 identities. */
export function readRigV1():boolean{
 try{if(typeof location!=='undefined'&&new URLSearchParams(location.search).get('people')==='rig1')return true;}catch{/* fall through */}
 try{return typeof localStorage!=='undefined'&&localStorage.getItem('hearthwild.people')==='rig1';}catch{return false;}
}
export const lookOfPeople=(skin:ReturnType<typeof skinOfTeam>,civ:CivId)=>skin?lookForSkin(skin):LOOKS[civ];
/** Distinct civs for distinct teams (5 is coprime with 14), stable per world seed. */
export const civForTeam=(seed:number,team:number):CivId=>CIV_IDS[(hashSeed(seed,'people-civ')+team*5)%CIV_IDS.length];
/** A test field dresses each side in one plain strong colour. Villages never set this: they keep their own dress. */
export const battleColours=new WeakMap<Game,Record<number,string>>();
/** the floor of the tower on an elephant's back */
const TOWER=towerOf('elephant');
export class PeopleAdapter{
 v1=readRigV1();set:PeopleSet;layer:CharacterRigLayer|HumanLayer|null=null;private failed=false;private scene:THREE.Scene;private game:Game|null=null;private projects=new Map<number,ProjectLike>();private alive=new Set<number>();
 private cultures=new Map<string,ReturnType<typeof cultureForCiv>>();private field:object|null=null;private world:PeopleWorld|null=null;private errors=0;/** seats of riders, from the animals drawn before (animalAdapter) */seats:ReadonlyMap<number,{y:number;z:number;phase:number}>|null=null;
 constructor(scene:THREE.Scene,set:PeopleSet=readPeopleSet()){this.scene=scene;this.set=set;if(set!=='legacy'){try{this.layer=set==='human'?new HumanLayer(scene):set==='rig'?new HumanLayer(scene,true):new CharacterRigLayer(scene);}catch(e){this.fail(e);}}}
 get active(){return this.set!=='legacy'&&!!this.layer&&!this.failed;}
 private fail(e:unknown){this.failed=true;this.set='legacy';this.layer?.dispose();this.layer=null;if(this.errors++===0)console.error('people rig disabled, legacy people restored:',e);}
 private culture(game:Game,team:number){
  // a society dresses in its own CivSkin; a game without skins (or the neutral skin) keeps the old per-team civ
  const skin=earnSkin(skinOfTeam(game.state,team),societyPaletteCached(game,team)),seed=game.state.seed%997+1; // rule 5: dress colours a people has earned
  const key=skin?skin.id+'~'+skin.garb.body+skin.garb.trim+'#'+game.state.seed:civForTeam(game.state.seed,team)+'#'+game.state.seed;let c=this.cultures.get(key);
  if(!c){c=skin?cultureForSkin(skin,seed):cultureForCiv(civForTeam(game.state.seed,team),seed);this.cultures.set(key,c);}return c;
 }
 private build(game:Game):PeopleWorld{
  const g=game,identities=new Map<number,PeopleIdentity>();
  return {time:smoothTime(g),airless:!!g.state.away,timeScale:g.state.paused?1:Math.max(1,g.state.speed||1),mountOf:u=>this.seats?.get(u.id)??null,aboardOf:u=>{/* in a train or a plane one sits */{const r=(u as unknown as Unit).ride;if(r)return{x:0,y:trainsOf(g).some(t=>t.id===r.train)?.32:.44,z:0,row:false,go:false,does:'sit'};const w=atWheel(u as unknown as Unit,g.tribe(u.team)?.age??7);if(w)return{x:0,y:w.y,z:0,row:false,go:false,does:'sit'};}if((u as unknown as Unit).horse==='elephant'&&u.type==='cavalry'){const f=u.facing;return{x:Math.sin(f)*TOWER.z,y:TOWER.y+Math.abs(Math.sin((u as unknown as Unit).stride*.5))*.05,z:Math.cos(f)*TOWER.z,row:false,go:false};}if((u as unknown as Unit).horse==='chariot'){const f=(u as unknown as Unit).facing;return{x:-Math.sin(f)*(.12+CHARIOT_BACK),y:.62,z:-Math.cos(f)*(.12+CHARIOT_BACK),row:false,go:Math.hypot(u.vx,u.vz)>.3};}const n=(u as unknown as Unit).boat;if(n?.phase!=='aboard')return null;const b=g.state.boats?.find(o=>o.id===n.id);if(!b?.planId)return null;const cap=g.state.units.find(o=>o.id===b.captain),go=!!cap&&Math.hypot(cap.vx,cap.vz)>.2,sway=liveBoatPose(g,b),/* the deck rises and leans, and whoever stands on it with it */rock=(dx:number,dz:number)=>{const s=Math.sin(b.facing),c=Math.cos(b.facing);return sway.y-(dx*s+dz*c)*Math.sin(sway.pitch)+(dx*c-dz*s)*Math.sin(sway.heel+leanOf(b));};if(b.captain===u.id){const h=helmOf(b),s=Math.sin(b.facing),c=Math.cos(b.facing);return{x:c*h.side+s*h.along,y:b.y+h.rise-u.y+rock(c*h.side+s*h.along,-s*h.side+c*h.along),z:-s*h.side+c*h.along,row:false,go};}{const post=postOf(u);return{x:0,y:rock(u.x-b.x,u.z-b.z),z:0,row:atOar(b,u.y-b.y,u.facing-b.facing),go,stroke:strokes.get(b.id),...(post?.boat===b.id?{walk:post.walk,does:post.does}:{})};}},ageOf:team=>g.tribe(team)?.age??g.state.age??0,season:SEASONS[calendar(g).phase]??'summer',era:g.state.age||1,
   identity:team=>{let id=identities.get(team);if(id)return id;const earned=societyPaletteCached(g,team),uniform=battleColours.get(g)?.[team];id={culture:this.culture(g,team),teamColor:uniform??earnedHex((TEAM_STYLE[team]||TEAM_STYLE[0]).unit,'cloth',earned),affiliation:uniform??armorAffiliationColor(g,team),...(uniform?{uniform}:{}),...(this.v1?{}:{look:earnLook(lookOfPeople(earnSkin(skinOfTeam(g.state,team),earned),civForTeam(g.state.seed,team)),earned)})};identities.set(team,id);return id;},
   roleOf:u=>{const unit=u as unknown as Unit;const recipe=this.projects.get(u.id)?.recipe;
    return roleOf({type:unit.type,bodyClass:bodyClassFor(u as unknown as UnitLike,g.state.time),farming:!!unit.farmTool,hunting:unit.searchJob==='hunt',recipe,scouting:!!unit.scoutProvisions,trading:unit.caravanRoute!==undefined||!!unit.tradeCargoPending});},
   gearOf:u=>{const unit=u as unknown as Unit,gear:RigGear={};if(unit.garment)gear.garment={item:unit.garment.item,condition:Math.min(unit.garment.condition,unit.militia?.35+.65*looksOf(unit,'armour'):1)};if(unit.fine)gear.fine=FINE_HEX[unit.fine.cloth];const a=wornArmor(g,unit);if(a){gear.armor={kind:a.kind,condition:a.condition};const h=({scaleCuirass:'bronzeHelm',mail:'ironHelm',plate:unit.type==='cavalry'&&(g.tribe(unit.team)?.age??0)<5?'greatHelm':'ironHelm',vest:'fieldHelm',helmet:'steelHelm',shell:'visorHelm'} as const)[a.kind as 'mail'];if(h)gear.helmet={kind:h,condition:a.condition};}if(hasShield(unit)&&(g.tribe(unit.team)?.age??0)<7)gear.shield={kind:unit.shield!.kind,condition:unit.shield!.condition};return gear;},
   // the real state of what is in hand: a farm tool brings its own era and wear (the simulation tracks both); everything else takes the society's age
   heldOf:(u,item)=>{const unit=u as unknown as Unit,ageEra=itemEraForAge(g.state.age);
    if((unit.militia||unit.type!=='worker')&&['spear','blade','bow','axe','shield'].includes(item as string))return {era:itemEraForAge(g.tribe(unit.team)?.age??g.state.age),condition:item==='shield'?Math.min(unit.shield?.condition??1,looksOf(unit,'shield')):looksOf(unit,'weapon')};
    if(unit.farmTool&&['hoe','sickle','spade','flail'].includes(item as string))return {era:FARM_TOOL_ERA[unit.farmTool]??ageEra,condition:farmToolCondition(unit)};
    return {era:ageEra};},
   projectFor:u=>this.projects.get(u.id),
   workClipOf:u=>this.projects.get(u.id)?clipForWorkAnim(workPresentation(g,u as unknown as Unit)?.anim) as ClipId|undefined:undefined,
   farmFor:u=>{const n=(u as unknown as Unit).node as {type?:string;crop?:{ripened?:boolean;planted?:number;tended?:number}}|null;return n&&n.type==='farm'?(n.crop??{}):null;},
   fireLitNear:u=>(u as unknown as Unit).workReason==='Warming up by the lit hearth',
   loadOf:u=>{const unit=u as unknown as Unit;if(!(unit.carry>0)||!unit.carryType)return 0;const cap=carryingCapacity(unit,unit.carryType);return cap>0?Math.min(1,unit.carry/cap):0;},
   aliveIds:()=>this.alive,visible:(x,z)=>g.visibleAt(x,z)};
 }
 /** Start a frame. `living` is every unit with hp>0 (drawn or not), used to tell a death from a unit that just left view. */
 begin(game:Game,camera:THREE.Vector3,quality:'low'|'med'|'high',shadows:boolean,living:readonly Unit[],drawn:readonly Unit[]=living){
  if(!this.active)return;
  try{
   this.game=game;this.projects.clear();this.alive.clear();for(const u of living)this.alive.add(u.id);
   for(const p of game.state.production?.projects||[])if(p.actorId!==null&&p.phase!=='lost'&&p.phase!=='complete')this.projects.set(p.actorId,{phase:p.phase,recipe:p.recipe,progress:p.progress,blockedReason:p.blockedReason});
   {const base=DETAIL_RULES.maxNearPeople[getDetailLevel()],factor=quality==='low'?.5:quality==='med'?.75:1,speed=game.state.paused?1:game.state.speed||1;
    const cap=Math.max(16,Math.round(base*factor/(speed>=8?2:speed>=4?1.4:1)));
    // Budget two animated tiers, not only full detail: over-budget mid-distance people
    // still have genuine pickable silhouettes instead of disappearing.
    const midCap=cap*2,r0=personLodDistances()[0],r1=personLodDistances()[1],ds:number[]=[];
    for(const u of drawn){const q=Math.hypot(u.x-camera.x,(u.y??0)-camera.y,u.z-camera.z);if(q<r1)ds.push(q);}
    ds.sort((a,b)=>a-b);
    const radius=(n:number,r:number)=>ds.length>n&&ds[n]<r?Math.max(0,ds[n]):Infinity;
    this.layer!.nearLimit=radius(cap,r0);
    this.layer!.midLimit=radius(midCap,r1);
   }
   const field=game.fieldOnly?rosterOf(game):null,d=this.layer!.deaths;if(field!==this.field){this.field=field;d.corpses.length=0;}
   this.world=this.build(game);this.layer!.beginFrame(this.world,camera,quality,shadows);
  }catch(e){this.fail(e);}
 }
 /** Draw one unit. Returns true when the rig drew it (world then skips the legacy worn-garment/armor overlays). */
 write(u:Unit,scale:readonly [number,number,number],bob:number,facing:number,garmentBrightness:number){
  if(!this.active)return false;
  try{const l=u as unknown as UnitLike;return this.layer!.write(facing===u.facing?l:{...l,facing},scale,bob,garmentBrightness,u.tint||0);}catch(e){this.fail(e);return false;}
 }
 end(game:Game){
  if(!this.active)return;
  try{this.layer!.writeCorpses((x,z)=>game.height(x,z),(x,z)=>game.visibleAt(x,z));this.layer!.endFrame();if(this.layer!.stats.fallbacks>0)this.fail(new Error('Character geometry budget reached; retaining visible legacy people'));}catch(e){this.fail(e);}
 }
 /** How a team's people look, for the hands before the player's eye. */
 dressOf(game:Game,team:number):{look?:PeopleLook;uniform?:string}{const seed=game.state.seed;return{look:lookOfPeople(earnSkin(skinOfTeam(game.state,team),societyPaletteCached(game,team)),civForTeam(seed,team)),uniform:battleColours.get(game)?.[team]};}
 dispose(){this.layer?.dispose();this.layer=null;}
}
