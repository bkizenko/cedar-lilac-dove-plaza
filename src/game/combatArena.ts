import {Game} from './sim';
import {AGE_STAT,UNITS} from './constants';
import {declareSocietyHostility} from './societyRelations';
import {enableCombatDoctrine,assignFormation,blowWatch,tickFormations} from './combatDoctrine';
import {formUp} from './formUp';
import {tickFightCues} from './fightCues';
import {FORMATION_RULES,type FormationKind} from './formations';
import type {ArmorState} from './armor';
import {battleAI,goReady,nearestEnemy,nerveOf,tickBattle} from './battle';
import type {Building,Unit} from './types';
import type {Dials} from './arenaSettings';
import {tuneCombat} from './combatTuning';
import {mulberry32} from './rng';

export const ARENA_TYPES=['spearman','archer','swordsman','hoplite','pikeman','cavalry','arquebusier','rifleman','fieldGun','tank'] as const;
export type Side={type:typeof ARENA_TYPES[number];count:number;formation:FormationKind;armour?:boolean;/** 0 green to 5 hardened */skill?:number;/** a second company standing behind the first */back?:{type:typeof ARENA_TYPES[number];count:number}};
export const GROUNDS=['flat','hill','wood','ford','wall'] as const;
export type Ground=typeof GROUNDS[number];
/** Where the wall stands: East holds it. */
const WALL_X=10;
export type ArenaSetup={played?:boolean;ground?:Ground;dials?:readonly [Dials,Dials]};
export const STEP=.1;
export const LIMIT=90;
/** With someone giving orders there is time to march round and try again. */
export const PLAYED_LIMIT=300;
/** Ran or limped this far from every enemy: out of this fight, even if they find their nerve again later. */
export const OFF_FIELD=28;
const gone=new WeakSet<Unit>(),ran=new WeakSet<Unit>();
export const inFight=(u:Unit)=>u.hp>0&&!u.prisoner&&!u.rout&&!gone.has(u);
export const standing=(units:Unit[])=>units.filter(inFight).length;
/** Once a second: who has left, and who stands about with enemies still up. Those go for the nearest. */
function review(m:{a:Unit[];b:Unit[]}){
 for(const [own,foes] of [[m.a,m.b],[m.b,m.a]] as const){
  const up=foes.filter(inFight);if(!up.length)continue;
  for(const u of own){
   if(u.hp<=0||u.prisoner||gone.has(u))continue;
   let near=up[0],d=Infinity;for(const f of up){const q=Math.hypot(f.x-u.x,f.z-u.z);if(q<d){d=q;near=f;}}
   if(u.rout)ran.add(u);const broke=ran.has(u)||u.hp<=u.maxHp*.2;
   if(u.team===0)continue; // the player's own: they come back when told to
   if(broke&&d>OFF_FIELD){gone.add(u);continue;}
   if(u.rout||u.order!=='idle')continue;
   u.order='attackmove';u.tx=near.x;u.tz=near.z;u.attackDestination={x:near.x,z:near.z};
  }
 }
}

/** Raise the hill or cut the river into otherwise level ground. */
function shape(g:Game,ground:Ground){
 const h=g.world.heights,n=Math.round(Math.sqrt(h.length)),size=g.world.size,deep=g.world.waterY-1.4,dry=Math.max(4,g.world.waterY+2.5);h.fill(dry);
 if(ground!=='hill'&&ground!=='ford')return;
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  const x=(i/(n-1)-.5)*size,z=(j/(n-1)-.5)*size;
  if(ground==='hill')h[j*n+i]=dry+6*Math.exp(-((x-9)**2+z*z*.45)/150);
  else if(Math.abs(x)<5)h[j*n+i]=Math.abs(z)<6?g.world.waterY+.55:deep;
 }
}
function plant(g:Game){
 const rand=mulberry32(41);
 for(let i=0;i<70;i++){const x=(rand()-.5)*22,z=(rand()-.5)*60;g.state.trees.push({id:g.id(),kind:'tree',x,z,y:g.height(x,z),amount:12,maxAmt:12,regenT:0,scale:.9+rand()*.5,rich:.8+rand()*.4});}
}
/** played: West is the player's own people, and takes the same orders as in a village.
 * One disposable match. Like scripts/combat-arena.mjs, run only the combat
 * phases. Never construct the campaign engine or advance its economy. */
export function arenaField({played=false,ground='flat'}:ArenaSetup={}){
 const g=new Game();
 g.testMode=true;
 g.reset(777,3);
 g.enterIsland();
 const s=g.state;
 shape(g,ground);
 g.world.rivers=[];g.world.features=[];g.world.waterBodies=[];g.world.waterHeights=undefined;
 for(const k of ['trees','stones','copper','iron','forage','fish','wildlife','units','projectiles','regions'] as const)s[k]=[];
 s.rivalMissions=[];s.formations=[];
 s.buildings=[g.makeBld('townhall',played?-80:0,played?0:80,0),g.makeBld('townhall',played?0:-80,played?80:0,1),g.makeBld('townhall',80,0,2)];
 if(ground==='wall')for(let z=-24;z<=24;z+=4){const b=g.makeBld(z===0?'gate':'stonewall',WALL_X,z,2);if(z===0)b.gateFacing='east';s.buildings.push(b);}
 if(ground==='wood')plant(g);
 for(const b of s.buildings){b.build=1;b.hp=b.maxHp;}
 s.weather='clear';s.conflict='quiet';s.time=10;s.paused=true;
 g.vision.fill(2);
 g.rebuildWalk();
 enableCombatDoctrine(g);
 if(played)g.makeHostile(2);else declareSocietyHostility(g,1,2);
 return g;
}

/** Reuse the flat field while choosing sides, never after a fight has begun.
 * A fresh Game on reset also clears battle clocks, routing and nerve history. */
export function deploy(g:Game,left:Side,right:Side,{played=false,ground='flat',dials}:ArenaSetup={}){
 const s=g.state;
 if(!s.paused||s.time!==10)throw Error('Reset the field before changing sides.');
 for(const side of [left,right,left.back,right.back]){
  if(!side)continue;
  if(!Number.isInteger(side.count)||side.count<1||side.count>FORMATION_RULES.maximumMembers)
   throw RangeError('Choose a valid number of fighters.');
 }
 s.units=[];s.formations=[];delete (s as {armor?:unknown}).armor;
 if(dials){tuneCombat(g,played?0:1,dials[0]);tuneCombat(g,2,dials[1]);}
 const kinds=[left.type,right.type,left.back?.type,right.back?.type].filter(t=>t!==undefined);
 const age=Math.max(1,...kinds.map(t=>UNITS[t].age));
 const gap=Math.max(ground==='flat'?26:34,...kinds.map(t=>UNITS[t].range+8));
 function line(side:Side,team:number,dir:number,behind=0){
  const x=-dir*(gap/2+behind),bent=dials?.[dir>0?0:1];
  const tribe=g.tribe(team);
  tribe.alive=true;tribe.age=age;
  const d=UNITS[side.type];
  const units=Array.from({length:side.count},(_,i)=>{
   const u=g.spawnUnit(side.type,x,(i-(side.count-1)/2)*2,team);
   // The two campaign societies have different starting bonuses. Compare
   // the selected equipment at the same age and base stats on both sides.
   u.hp=u.maxHp=Math.round(d.hp*AGE_STAT[age]);u.dmg=d.dmg*AGE_STAT[age];u.range=d.range;
   if(bent){
    const bow=d.range>=8;u.hp=u.maxHp=Math.max(1,Math.round(u.hp*bent.health));u.dmg*=bent.damage;
    u.range*=bow?bent.bowRange:bent.reach;if(bow)u.rof*=bent.reload;u.speed*=bent.walk;
   }
   if(side.skill)u.combatXP=6*Math.min(5,side.skill)**2;
   u.garment={item:'lightClothes',condition:1} as Unit['garment'];
   if(side.armour)wearArmour(g,u);
   u.militia=true;u.facing=dir*Math.PI/2;
   return u;
  });
  const slots=assignFormation(g,units,-x,0,false,side.formation,true);
  units.forEach((u,i)=>{
   if(slots){u.x=x+slots[i].ox;u.z=slots[i].oz;}
   u.y=g.height(u.x,u.z);u.order='attackmove';u.tx=-x;u.tz=ground==='ford'?u.z*.25:u.z;u.attackDestination={x:u.tx,z:u.tz};
   if(ground==='wall'&&team===2){u.order='hold';u.attackDestination=null;}
  });
  return units;
 }
 const both=(side:Side,team:number,dir:number)=>[...line(side,team,dir),...(side.back?line({...side,...side.back,back:undefined},team,dir,7):[])];
 const a=both(left,played?0:1,1),b=both(right,2,-1),why:[Map<string,number>,Map<string,number>]=[new Map(),new Map()];
 blowWatch.set(g,(team,m)=>{for(const r of m.reasons){
  const cut=/^(.*) ×([\d.]+)$/.exec(r);if(!cut||/orale/.test(cut[1]))continue;
  const gain=Math.log(Number(cut[2])),name=cut[1].replace(/ \(\d+% cohesion\)/,'');if(!Number.isFinite(gain)||Math.abs(gain)<.03)continue;
  // What helps the one who strikes counts for them; what blunts the blow counts for the one struck.
  const side=(team===2)===(gain>0)?1:0;why[side].set(name,(why[side].get(name)??0)+Math.abs(gain));
 }});
 return {g,a,b,steps:0,ticks:0,result:'',played,ground,why};
}

function wearArmour(g:Game,u:Unit){
 const s=g.state as Game['state']&{armor?:ArmorState},all=s.armor??={version:1,assets:[],metrics:{crafted:0,damagePrevented:0}};
 all.assets.push({id:g.id(),team:u.team,kind:'paddedTorso',condition:1,projectId:0,createdAt:0,holder:{kind:'unit',id:u.id,x:u.x,z:u.z}});
}
export type Match=ReturnType<typeof deploy>;
export function advanceMatch(m:Match,dt=STEP){
 const {g,a,b}=m;
 if(m.result||g.state.paused)return;
 const units=g.state.units;
 g.state.time+=dt;g.navBudget=4;g.directBudget=48;
 // Alternate first move exactly as in the headless arena.
 for(const u of m.ticks%2?[...units].reverse():units){
  if(u.hp<=0)continue;
  u.vx=u.vz=0;
  if(!battleAI(g,u,dt))g.combatAI(u,dt);
 }
 g.separate(dt);tickFormations(g,dt);tickBattle(g,dt);tickFightCues(g);g.updateProjectiles(dt);
 const before=Math.floor(m.steps/10+1e-6);m.ticks++;m.steps=dt===STEP?m.steps+1:m.steps+dt/STEP;
 if(Math.floor(m.steps/10+1e-6)>before)review(m);
 const west=standing(a),east=standing(b);
 if(!west||!east)m.result=west?'West wins':east?'East wins':'Draw';
 else if(m.steps>=(m.played?PLAYED_LIMIT:LIMIT)/STEP)m.result='Time up · draw';
 if(m.result)g.state.paused=true;
}

/** Stand along a drawn line, facing the enemy, as many ranks deep as it takes. */
function drawLine(m:Match,units:Unit[],from:{x:number;z:number},to:{x:number;z:number}):boolean{
 const {g}=m,length=Math.hypot(to.x-from.x,to.z-from.z);if(length<2)return false;
 const ax=(to.x-from.x)/length,az=(to.z-from.z)/length,cx=(from.x+to.x)/2,cz=(from.z+to.z)/2,foes=m.b.filter(inFight);
 let fx=az,fz=-ax,ex=0,ez=0;for(const f of foes){ex+=f.x/foes.length;ez+=f.z/foes.length;}
 if(foes.length&&(ex-cx)*fx+(ez-cz)*fz<0){fx=-fx;fz=-fz;}
 g.issueMove(cx,cz);
 const wide=Math.max(1.5,...units.map(u=>u.r*2+.6)),cols=Math.max(1,Math.min(units.length,Math.floor(length/wide)+1));
 // Shooters behind, and nobody crosses the company to reach a place.
 const rows:Unit[][]=[],byKind=[...units].sort((a,b)=>Number(a.range>=8)-Number(b.range>=8)||a.id-b.id);
 for(let i=0;i<byKind.length;i+=cols)rows.push(byKind.slice(i,i+cols).sort((a,b)=>(a.x-b.x)*ax+(a.z-b.z)*az));
 rows.forEach((row,r)=>row.forEach((u,i)=>{
  const along=row.length>1?(i/(row.length-1)-.5)*Math.min(length,(row.length-1)*Math.max(wide,length/Math.max(1,cols-1))):0;
  u.tx=cx+ax*along-fx*r*wide;u.tz=cz+az*along-fz*r*wide;
 }));
 for(const group of g.state.formations??[])if(units.some(u=>group.memberIds.includes(u.id)))group.facing=Math.atan2(fx,fz);
 return true;
}
export type ArenaOrder={kind:'go';x:number;z:number}|{kind:'strike';target:Unit|Building}|{kind:'attack'}|{kind:'back'}|{kind:'charge'}|{kind:'line';from:{x:number;z:number};to:{x:number;z:number}}|{kind:'form';formation:FormationKind};
/** The village's own orders, given to West. False when nobody there can hear it. */
export function orderWest(m:Match,chosen:readonly Unit[],order:ArenaOrder):boolean{
 const {g}=m,units=chosen.filter(u=>u.hp>0&&!u.prisoner&&u.team===0&&!u.rout);
 if(!m.played||m.result||!units.length)return false;
 g.clearSelect();for(const u of units)g.selectEntity(u,true);
 if(order.kind==='go'){g.issueMove(order.x,order.z,goReady(g,units));return true;}
 if(order.kind==='strike')return g.issuePlayerAttack(order.target);
 if(order.kind==='attack')return g.issueAssault()>0;
 if(order.kind==='charge'){const foe=nearestEnemy(g,units);return !!foe&&g.issueAssault(foe)>0;}
 if(order.kind==='line')return drawLine(m,units,order.from,order.to);
 if(order.kind==='back')return g.issueRetreat()>0;
 return formUp(g,units,order.formation);
}
/** 0 to 1: how much fight a side has left. */
export const heart=(units:readonly Unit[])=>units.length?units.reduce((n,u)=>n+(inFight(u)?nerveOf(u)*(.4+.6*u.hp/Math.max(1,u.maxHp)):0),0)/units.length:0;
/** The one thing that has told most for a side so far. */
export function telling(m:Match,side:0|1):string{let best='',n=0;for(const [k,v] of m.why[side])if(v>n){n=v;best=k;}return best;}
