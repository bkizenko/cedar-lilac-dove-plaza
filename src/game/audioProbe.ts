/** Reads real game state into a WorldAudio snapshot for ProceduralAudio. Read-only: never mutates the game, never touches
 *  rendering or simulation rules. Throttled by the caller (about 2 Hz is plenty). */
import type {Game} from './sim';
import {snowLies} from './snow';
import type {WorldAudio,Emitter} from './proceduralAudio';
import {toolFor,footstepFor,type SfxKind} from '../scene/audioMix';
import {collectGatherings,type GatherBuilding,type GatherPerson} from '../scene/gatheringMusic';

const FIRE_TYPES=new Set<string>(['hearth','oven','kiln','townhall','smokehouse']);
const SEASONS=['Spring','Summer','Autumn','Winter'];
/** Species that make a heard call. Wolves and deer stay silent (stalking); birds are in the ambience beds. */
export const ANIMAL_SFX:Partial<Record<string,SfxKind>>={sheep:'sheep',goat:'sheep',cattle:'cow',ox:'cow',horse:'horse',donkey:'horse'};
type Cam={x:number;z:number;yaw:number;dist:number};
export function probeWorld(game:Game,cam:Cam,seed:number,paused:boolean,mood:'peace'|'raid'|'pillage',tradeActive:boolean):WorldAudio{
 const s=game.state,hour=game.dayPhase()*24,sn=game.seasonMix().name,season=SEASONS.includes(sn)?sn:'Spring';
 let biome='plains',bd=1e18;for(const b of game.world.biomes??[]){const d=(b.x-cam.x)**2+(b.z-cam.z)**2;if(d<bd){bd=d;biome=b.kind;}}
 // water: nearest wet sample on rings around the listener
 let water:number|undefined,coastal=false,shore:{x:number;z:number}|undefined;
 outer:for(const r of [8,20,40,70])for(let k=0;k<8;k++){const a=k*Math.PI/4,x=cam.x+Math.cos(a)*r,z=cam.z+Math.sin(a)*r;
  if(game.height(x,z)<game.waterAt(x,z)+.2){water=r;shore={x,z};coastal=Math.abs(x)>game.world.size/2-60||Math.abs(z)>game.world.size/2-60;break outer;}}
 let fire:number|undefined,mill:number|undefined;
 const musicOn=s.worldOptions?.musicVersion===1,gp:GatherPerson[]=[];
 for(const b of s.buildings){
  if(b.hp<=0||b.build<1||(b.team!==0&&!game.visibleAt?.(b.x,b.z)))continue;const d=Math.hypot(b.x-cam.x,b.z-cam.z);
  if(FIRE_TYPES.has(b.type)&&(fire===undefined||d<fire))fire=d;if(b.type==='watermill'&&(mill===undefined||d<mill))mill=d;}
 const emitters:Emitter[]=[];let people=0,crowd=0,working=0,mine=0;const counts=new Map<SfxKind,number>();
 // In a large village the nearest six of each type win, not the oldest six IDs.
 const add=(kind:SfxKind,x:number,z:number)=>{const n=counts.get(kind)??0;if(n<6){counts.set(kind,n+1);emitters.push({kind,x,z});return;}
  let far=(x-cam.x)**2+(z-cam.z)**2,slot=-1;for(let i=0;i<emitters.length;i++){const e=emitters[i];if(e.kind!==kind)continue;const d=(e.x-cam.x)**2+(e.z-cam.z)**2;if(d>far){far=d;slot=i;}}if(slot>=0)emitters[slot]={kind,x,z};};
 const wet=(x:number,z:number)=>game.height(x,z)<game.waterAt(x,z)+.35;
 for(const u of s.units){if(u.hp<=0)continue;
  if(u.team===0){
   mine++;
   if(u.order==='gather'||u.order==='build')working++;
   // Only a living player carrier can open the trading theme. Never leak an unseen rival.
   if(u.order==='trade'&&!u.prisoner)tradeActive=true;
  }
  const d=Math.hypot(u.x-cam.x,u.z-cam.z);if(d>160||(u.team!==0&&!game.visibleAt?.(u.x,u.z)))continue;
  if(musicOn&&d<=130)gp.push({team:u.team,x:u.x,z:u.z});
  if(d<90)people++;if(d<14)crowd++;
  const moving=Math.abs(u.vx)+Math.abs(u.vz)>.15;
  if((u.order==='attack'||u.order==='attackmove')&&u.cd>0&&d<140)continue; // blows are heard when they land (fightSounds.ts), never at random
  if(moving){if(d<30)add(wet(u.x,u.z)?'step_water':footstepFor(snowLies(game)?'snow':'grass'),u.x,u.z);continue;}
  const tool=toolFor(u.order,u.job); // Mining and recorded chopping are timed to the visible strike. Building remains silent.
  if(tool&&tool!=='axe'&&tool!=='hammer'&&tool!=='pick'&&d<70)add(tool,u.x,u.z);
 }
 // The open sea breaks on its shore; rivers and ponds do not.
 if(coastal&&shore&&water!==undefined&&water<=40)add('wave',shore.x,shore.z);
 boatSounds(game,cam,add);
 // Only actual nearby, visible animals make calls; no empire-wide fake herd noises.
 for(const herd of [s.livestock??[],s.wildlife])for(const c of herd){if(c.hp<=0)continue;const kind=ANIMAL_SFX[c.species];if(!kind)continue;
  const d=Math.hypot(c.x-cam.x,c.z-cam.z);if(d<90&&!(c as {carcass?:unknown}).carcass&&game.visibleAt?.(c.x,c.z))add(kind,c.x,c.z);}
 // Real animal calls are already represented by positional emitters.
 const gatherings=musicOn?gatheringsOf(game,gp,cam,hour,seed):undefined;
 return {paused,biome,emitters,listener:cam,...(gatherings?{gatherings}:{}),
  score:{mood,hour,season,age:s.tribes[0]?.age??0,work:Math.min(1,working/Math.max(1,mine)*1.6),tradeActive,seed},
  env:{biome:biome as 'plains'|'forest'|'hills',coastal,season:season as 'Spring',hour,weather:s.weather as 'clear',waterDistance:water,litFireDistance:fire,people,millDistance:mill,livestock:0,crowd}};
}

const lastSeen=new WeakMap<Game,Map<number,{x:number;z:number}>>();
/** Oars or a sail on a boat that is really moving, and the creak of a hull close by. */
function boatSounds(game:Game,cam:Cam,add:(kind:SfxKind,x:number,z:number)=>void){
 const boats=game.state.boats;if(!boats?.length)return;const old=lastSeen.get(game),now=new Map<number,{x:number;z:number}>();lastSeen.set(game,now);
 for(const b of boats){
  if(b.hp<=0)continue;const d=Math.hypot(b.x-cam.x,b.z-cam.z);if(d>90||b.team!==0&&!game.visibleAt?.(b.x,b.z))continue;
  const p=old?.get(b.id);now.set(b.id,{x:b.x,z:b.z});
  if(p&&Math.hypot(b.x-p.x,b.z-p.z)>.25)add(b.sailRig?'sail':'oar',b.x,b.z);
  if(d<45)add('hull',b.x,b.z);
 }
}
/** Language stock of a society (languages state when present, else a seeded stock). Read-only. */
export function stockOfTeam(s:Game['state'],team:number,seed:number):number{
 const L=s.languages,id=L?.byTeam?.[String(team)],g=id===undefined?undefined:L?.langs.find(l=>l.id===id);
 return g?g.stock:Math.abs((seed^Math.imul(team+1,2654435761))|0)%7;
}
function gatheringsOf(game:Game,gp:GatherPerson[],cam:Cam,hour:number,seed:number){
 const s=game.state,camps:{team:number;x:number;z:number}[]=[];
 for(let t=0;t<s.tribes.length;t++){const c=game.campOf(t);if(c&&Number.isFinite(c.x))camps.push({team:t,x:c.x,z:c.z});}
 // every society's buildings count toward what it can play, wherever the camera is; only nearby places are returned
 const all:GatherBuilding[]=[];for(const b of s.buildings)if(b.hp>0&&b.build>=1)all.push({id:b.id,team:b.team,type:b.type,x:b.x,z:b.z});
 return {sites:collectGatherings({buildings:all,camps,people:gp,hour,ageOf:t=>s.tribes[t]?.age??0,stockOf:t=>stockOfTeam(s,t,seed),cam,range:100}),time:s.time,seed};
}
