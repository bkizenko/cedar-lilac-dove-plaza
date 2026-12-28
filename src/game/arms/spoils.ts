import type {Game} from '../sim';
import type {Unit,UnitType} from '../types';
import {AGE_STAT,UNITS} from '../constants';
import {isDependent} from '../settlement';
import {eachNear} from '../strike';
import {reachedSupplyDrop} from '../campAnchor';
import {FIREARMS,takeGun,validGunLoadSpent,type FirearmKind} from './firearms';
import {LOADS_PER_POWDER,QUIVER_RULES,arrowsOf,loadBelt,takeUpBow} from './quiver';
import {resetGunCycle} from './gunfire';
import {takeUpArms} from '../soldierLife';

/** What the fallen leave behind. A weapon lies where its owner fell; anybody may take it up, carry it on the back and change between what they have.
 *  What nobody takes goes home with whoever holds the field. The same for every people. */
export type ArmType='spearman'|'swordsman'|'archer'|'pikeman'|'warden'|'arquebusier'|'rifleman';
export type PackedArm={type:ArmType;gun?:FirearmKind;/** arrows or loads with it */n?:number;gunLoadSpent?:number};
export type FallenArm=PackedArm&{x:number;z:number;at:number};
export const SPOILS={types:['spearman','swordsman','archer','pikeman','warden','arquebusier','rifleman'] as readonly ArmType[],lieSeconds:900,most:120,/** weapons on the back besides the one in the hand */carry:2,/** when it is quiet, those who hold the field gather them */gatherAfter:240,gatherMeters:34,foeMeters:42} as const;
type S={fallenArms?:FallenArm[]};
const st=(g:Game)=>g.state as S;
const ARM_NAMES:Record<ArmType,string>={spearman:'spear',swordsman:'sword',archer:'bow',pikeman:'pike',warden:'axe',arquebusier:'gun',rifleman:'rifle'};
export const armName=(a:PackedArm)=>a.gun?FIREARMS[a.gun].name:ARM_NAMES[a.type][0].toUpperCase()+ARM_NAMES[a.type].slice(1);
export const isArm=(t:string):t is ArmType=>(SPOILS.types as readonly string[]).includes(t);
type ArmProfile=Pick<Unit,'type'|'militia'|'range'>;
const earlySpearRecruit=(u:ArmProfile)=>u.type==='worker'&&u.militia&&u.range===UNITS.spearman.range;
const heldType=(u:ArmProfile)=>earlySpearRecruit(u)?'spearman':u.type;
/** What this one has in the hand, as a thing that can be laid down. */
export function armInHand(u:Unit):PackedArm|null{
 const type=heldType(u);
 if(u.fullWeaponKit||!isArm(type)||type!=='swordsman'&&u.bladeMaterial)return null;const far=type==='archer'||type==='arquebusier'||type==='rifleman';return{type,...(u.firearm?{gun:u.firearm}:{}),...(far?{n:arrowsOf(u)}:{}),...(u.gunLoadSpent?{gunLoadSpent:u.gunLoadSpent}:{})};
}
function lay(g:Game,x:number,z:number,a:PackedArm){if(g.height(x,z)<g.waterAt(x,z))return;const l=st(g).fallenArms??=[];l.push({x:+x.toFixed(2),z:+z.toFixed(2),at:g.state.time,...a});if(l.length>SPOILS.most)l.splice(0,l.length-SPOILS.most);}
/** What is still in the gun and the last of the pouch, or the arrows in the hand. The rest of the quiver lies about beside it. */
const pouch=(n:number)=>Math.max(4,Math.min(8,n));
/** Called once for one who has just been killed in a fight. */
export function dropArms(g:Game,u:Unit){const a=armInHand(u);if(a)lay(g,u.x,u.z,{...a,...(a.n!==undefined?{n:pouch(a.n),gunLoadSpent:undefined}:{})}); // never an empty one: whoever takes it up can use it
for(const p of u.pack??[])lay(g,u.x+.7,u.z+.4,p);delete u.pack;}
/** Put it in the hand: reach, blow and pace become those of the weapon; the body stays as it is. */
function wield(g:Game,u:Unit,a:PackedArm){
 // A weapon swap changes the combat profile, not the person's enlistment.
 const regular=earlySpearRecruit(u)||!u.militia&&isArm(u.type);
 const age=g.tribe(u.team)?.age??0,k=AGE_STAT[Math.max(0,Math.min(AGE_STAT.length-1,age))]??1,d=UNITS[a.type];delete u.bowAside;delete u.firearm;u.type=a.type as UnitType;u.militia=!regular;u.range=d.range;u.dmg=d.dmg*k;u.rof=d.rof;
 if(a.gun){const pace=u.speed;takeGun(u,a.gun,age);u.speed=pace;}
 if(a.n!==undefined)u.arrows=Math.max(0,Math.min(QUIVER_RULES.full,Math.floor(a.n)));else delete u.arrows;
 if(a.gunLoadSpent!==undefined)u.gunLoadSpent=a.gunLoadSpent;else delete u.gunLoadSpent;
 resetGunCycle(u);u.cd=Math.max(u.cd,.5);
}
export function armsBearer(g:Game,u:Unit){
 const kit=u.reserve??u;
 // A pack cannot represent the material of a reserved blade.
 return u.hp>0&&!u.prisoner&&!u.boat&&!isDependent(g,u)&&!kit.fullWeaponKit&&!u.reserve?.bladeMaterial&&(kit.type==='worker'||isArm(kit.type))&&u.enslavedFrom===undefined;
}
/** Handling another weapon draws the existing reserve first, so the same kit changes hands. */
function drawCurrentArm(u:Unit){
 takeUpArms(u);
 takeUpBow(u);
 return armInHand(u);
}
/** Change to the n-th thing on the back; what was in the hand goes there instead. */
export function swapArm(g:Game,u:Unit,n:number):boolean{
 const p=u.pack?.[n];if(!p||!armsBearer(g,u))return false;const had=drawCurrentArm(u);wield(g,u,p);if(had)u.pack![n]=had;else u.pack!.splice(n,1);if(!u.pack!.length)delete u.pack;return true;
}
export const armNear=(g:Game,x:number,z:number,r:number,/** nearest to this point rather than to the feet */aim:{x:number;z:number}={x,z})=>(st(g).fallenArms??[]).filter(a=>Math.hypot(a.x-x,a.z-z)<r).sort((a,b)=>Math.hypot(a.x-aim.x,a.z-aim.z)-Math.hypot(b.x-aim.x,b.z-aim.z))[0];
/** Take it up: into the hand, and the old one onto the back. With no room there the old one is left lying. */
export function takeArm(g:Game,u:Unit,a:FallenArm):boolean{
 const l=st(g).fallenArms,i=l?.indexOf(a)??-1;if(i<0||!armsBearer(g,u))return false;l!.splice(i,1);const had=drawCurrentArm(u);
 wield(g,u,a);if(had){if((u.pack?.length??0)>=SPOILS.carry)lay(g,u.x,u.z,had);else(u.pack??=[]).push(had);}return true;
}
const STORE:Partial<Record<ArmType,'spears'|'blades'|'bows'>>={spearman:'spears',pikeman:'spears',swordsman:'blades',warden:'blades',archer:'bows'};
// Loose finds and packed weapons go to the same stock. Early guns return their iron.
function storeArm(g:Game,team:number,a:PackedArm){
 const t=g.tribe(team);if(!t)return;
 const k=STORE[a.type];
 if(k)t[k]=(t[k]??0)+1;
 else if(a.type==='arquebusier')t.iron+=UNITS.arquebusier.iron??0;
 else if(a.type==='rifleman'){const i=t.items??={};i.rifle=(i.rifle??0)+1;}
}
/** Unpack at the same cache that receives the held weapon on physical stand-down. */
export function returnPackedArms(g:Game,u:Unit){
 if(!u.pack)return;
 for(const arm of u.pack)storeArm(g,u.team,arm);
 delete u.pack;
}
/** The people's own weapons, kept in the barracks and the great stores: what stands ready there that this one has not in the hand or on the back. */
const RACKS=new Set(['barracks','armoury','warehouse','townhall','keep','trainingGround']);
export function armOnRack(g:Game,u:Unit,type:string):PackedArm|null{
 if(!RACKS.has(type)||!armsBearer(g,u))return null;
 const t=g.tribe(u.team),stock=t.items,has=new Set([u.reserve?heldType(u.reserve):armInHand(u)?.type,...(u.pack??[]).map(p=>p.type)]);
 const all:[ArmType,number][]=[['rifleman',stock?.rifle??0],['swordsman',t.blades??0],['spearman',t.spears??0],['archer',t.bows??0]];
 const a=all.find(([kind,count])=>count>=1&&!has.has(kind));if(!a)return null;
 if(a[0]==='rifleman'){
  const measures=Math.min(Math.floor(stock?.gunpowder??0),Math.floor(QUIVER_RULES.full/LOADS_PER_POWDER));
  return {type:a[0],n:measures*LOADS_PER_POWDER};
 }
 return {type:a[0],...(a[0]==='archer'?{n:QUIVER_RULES.full}:{})};
}
export function rackTakeWords(a:PackedArm){
 if(a.type==='rifleman')return a.n?`Take a rifle · ${a.n} loads`:'Take an unloaded rifle';
 return 'Take a '+armName(a).toLowerCase();
}
export function takeFromRack(g:Game,u:Unit,type:string):boolean{
 const a=armOnRack(g,u,type);if(!a)return false;const t=g.tribe(u.team);
 if(a.type==='rifleman'){
  const stock=t.items!;stock.rifle!--;
  if(a.n)stock.gunpowder!-=a.n/LOADS_PER_POWDER;
 }else t[STORE[a.type]!]-=1;
 const had=drawCurrentArm(u);wield(g,u,a);
 if(a.type==='rifleman')loadBelt(u,a.n??0);
 if(had){if((u.pack?.length??0)>=SPOILS.carry)storeArm(g,u.team,had);else(u.pack??=[]).push(had);}return true;
}
const swept=new WeakMap<Game,number>();
export function tickSpoils(g:Game){
 const now=g.state.time,last=swept.get(g);if(last!==undefined&&now>=last&&now-last<8)return;swept.set(g,now);
 for(const u of g.state.units)if(u.pack&&u.hp>0&&!u.prisoner&&u.type==='worker'&&!u.militia&&!u.reserve&&!u.boat&&reachedSupplyDrop(g,u))returnPackedArms(g,u);
 const l=st(g).fallenArms;if(!l?.length)return;
 st(g).fallenArms=l.filter(a=>{
  if(now-a.at>SPOILS.lieSeconds||a.at>now)return false;if(now-a.at<SPOILS.gatherAfter||g.fieldOnly)return true;
  let mine:Unit|undefined,low:number=SPOILS.gatherMeters;const near:Unit[]=[];eachNear(g,a.x,a.z,SPOILS.foeMeters,(o,d)=>{if(o.team===3||o.prisoner||isDependent(g,o))return;near.push(o);if(d<low&&(o.militia||o.type!=='worker'||d<14)&&['idle','hold','gather','move'].includes(o.order)){low=d;mine=o;}});
  if(!mine||near.some(o=>(o.militia||o.type!=='worker')&&g.isFoe(mine!.team,o.team)))return true;storeArm(g,mine.team,a);return false;
 });if(!st(g).fallenArms!.length)delete st(g).fallenArms;
}
const good=(a:unknown):a is PackedArm=>{const p=a as PackedArm;return !!p&&typeof p==='object'&&isArm(p.type)&&(p.gun===undefined||p.gun in FIREARMS)&&(p.n===undefined||Number.isFinite(p.n)&&p.n>=0&&p.n<=QUIVER_RULES.full)&&validGunLoadSpent(p.gunLoadSpent,p.gun,p.n);};
export const validPack=(u:Pick<Unit,'pack'>)=>u.pack===undefined||Array.isArray(u.pack)&&u.pack.length>0&&u.pack.length<=SPOILS.carry&&u.pack.every(good);
export function validSpoils(s:object,half:number):boolean{const l=(s as S).fallenArms;return l===undefined||Array.isArray(l)&&l.length<=SPOILS.most&&l.every(a=>good(a)&&[a.x,a.z,a.at].every(Number.isFinite)&&Math.abs(a.x)<=half&&Math.abs(a.z)<=half);}
