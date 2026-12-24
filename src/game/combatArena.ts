import {Game} from './sim';
import {AGE_STAT,UNITS} from './constants';
import {declareSocietyHostility} from './societyRelations';
import {enableCombatDoctrine,assignFormation,tickFormations} from './combatDoctrine';
import {FORMATION_RULES,type FormationKind} from './formations';
import {battleAI,tickBattle} from './battle';
import type {Unit} from './types';

export const ARENA_TYPES=['spearman','archer','swordsman','hoplite','pikeman','cavalry','arquebusier','rifleman','fieldGun','tank'] as const;
export type Side={type:typeof ARENA_TYPES[number];count:number;formation:FormationKind};
export const STEP=.1;
export const LIMIT=90;
export const standing=(units:Unit[])=>units.filter(u=>u.hp>0&&!u.prisoner&&!u.rout).length;

/** One disposable match. Like scripts/combat-arena.mjs, run only the combat
 * phases. Never construct the campaign engine or advance its economy. */
export function arenaField(){
 const g=new Game();
 g.testMode=true;
 g.reset(777,3);
 g.enterIsland();
 const s=g.state;
 g.world.heights.fill(4);
 g.world.rivers=[];g.world.features=[];g.world.waterBodies=[];g.world.waterHeights=undefined;
 for(const k of ['trees','stones','copper','iron','forage','fish','wildlife','units','projectiles','regions'] as const)s[k]=[];
 s.rivalMissions=[];s.formations=[];
 s.buildings=[g.makeBld('townhall',0,80,0),g.makeBld('townhall',-80,0,1),g.makeBld('townhall',80,0,2)];
 for(const b of s.buildings){b.build=1;b.hp=b.maxHp;}
 s.weather='clear';s.conflict='quiet';s.time=10;s.paused=true;
 g.vision.fill(2);
 g.rebuildWalk();
 enableCombatDoctrine(g);
 declareSocietyHostility(g,1,2);
 return g;
}

/** Reuse the flat field while choosing sides, never after a fight has begun.
 * A fresh Game on reset also clears battle clocks, routing and nerve history. */
export function deploy(g:Game,left:Side,right:Side){
 const s=g.state;
 if(!s.paused||s.time!==10)throw Error('Reset the field before changing sides.');
 for(const side of [left,right]){
  if(!Number.isInteger(side.count)||side.count<1||side.count>FORMATION_RULES.maximumMembers)
   throw RangeError('Choose a valid number of fighters.');
 }
 s.units=[];s.formations=[];
 const age=Math.max(1,UNITS[left.type].age,UNITS[right.type].age);
 const gap=Math.max(26,UNITS[left.type].range+8,UNITS[right.type].range+8);
 function line(side:Side,team:number,dir:number){
  const x=-dir*gap/2;
  const tribe=g.tribe(team);
  tribe.alive=true;tribe.age=age;
  const d=UNITS[side.type];
  const units=Array.from({length:side.count},(_,i)=>{
   const u=g.spawnUnit(side.type,x,(i-(side.count-1)/2)*2,team);
   // The two campaign societies have different starting bonuses. Compare
   // the selected equipment at the same age and base stats on both sides.
   u.hp=u.maxHp=Math.round(d.hp*AGE_STAT[age]);u.dmg=d.dmg*AGE_STAT[age];u.range=d.range;
   u.militia=true;u.facing=dir*Math.PI/2;
   return u;
  });
  const slots=assignFormation(g,units,-x,0,false,side.formation,true);
  units.forEach((u,i)=>{
   if(slots){u.x=x+slots[i].ox;u.z=slots[i].oz;}
   u.order='attackmove';u.tx=-x;u.tz=u.z;u.attackDestination={x:u.tx,z:u.z};
  });
  return units;
 }
 const a=line(left,1,1),b=line(right,2,-1);
 return {g,a,b,steps:0,result:''};
}

export type Match=ReturnType<typeof deploy>;
export function advanceMatch(m:Match){
 const {g,a,b}=m;
 if(m.result||g.state.paused)return;
 const units=g.state.units;
 g.state.time+=STEP;g.navBudget=4;g.directBudget=48;
 // Alternate first move exactly as in the headless arena.
 for(const u of m.steps%2?[...units].reverse():units){
  if(u.hp<=0)continue;
  u.vx=u.vz=0;
  if(!battleAI(g,u,STEP))g.combatAI(u,STEP);
 }
 g.separate(STEP);tickFormations(g,STEP);tickBattle(g,STEP);g.updateProjectiles(STEP);
 m.steps++;
 const west=standing(a),east=standing(b);
 if(!west||!east)m.result=west?'West wins':east?'East wins':'Draw';
 else if(m.steps>=LIMIT/STEP)m.result='Time up · draw';
 if(m.result)g.state.paused=true;
}
