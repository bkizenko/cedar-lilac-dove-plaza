/** Numbers behind "does it feel right": plays the sandbox's own matches step by step and watches bodies, not only results.
 *  node --experimental-strip-types --no-warnings --import ./scripts/game-loader.mjs scripts/combat-redteam.mjs [name filter] [--trace] */
import {arenaField,deploy,advanceMatch,STEP} from '../src/game/combatArena.ts';
import {formationSlots,rotateSlot} from '../src/game/formations.ts';
import {formationOf} from '../src/game/combatDoctrine.ts';
import {moments} from '../src/game/strike.ts';
import {mulberry32} from '../src/game/rng.ts';
const s=(type,count,formation='line')=>({type,count,formation});
export const SCENES={
 '5v5 spears':[s('spearman',5),s('spearman',5)],'20v20 spears':[s('spearman',20),s('spearman',20)],'48v48 spears':[s('spearman',48),s('spearman',48)],
 '20 spears v 20 swords':[s('spearman',20),s('swordsman',20)],'20 spears v 20 horse':[s('spearman',20),s('cavalry',20)],'20 spear wall v 20 horse':[s('spearman',20,'shieldWall'),s('cavalry',20,'wedge')],
 '20 pikes v 20 horse':[s('pikeman',20),s('cavalry',20)],'20 archers v 20 spears':[s('archer',20),s('spearman',20)],'20 archers v 20 horse':[s('archer',20),s('cavalry',20)],
 '48 wall v 48 archers':[s('spearman',48,'shieldWall'),s('archer',48)],'20 archers v 20 archers':[s('archer',20),s('archer',20)],
 '20 wedge v 20 line':[s('swordsman',20,'wedge'),s('swordsman',20)],'20 wall v 20 line':[s('swordsman',20,'shieldWall'),s('swordsman',20)],'20 open v 20 line':[s('swordsman',20,'loose'),s('swordsman',20)],
 '20 hoplites v 20 swords':[s('hoplite',20,'shieldWall'),s('swordsman',20)],'20 guns v 20 pikes':[s('arquebusier',20),s('pikeman',20)],
};
const ang=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
/** Mean distance from the best-fitting place in the ranks. */
export function rankError(g,units){const gr=formationOf(g,units[0]);if(!gr)return NaN;const slots=formationSlots(gr.kind,units.length,gr.id).map(o=>rotateSlot(o,gr.facing));let cx=0,cz=0,sx=0,sz=0;for(const u of units){cx+=u.x;cz+=u.z;}for(const o of slots){sx+=o.ox;sz+=o.oz;}cx/=units.length;cz/=units.length;sx/=slots.length;sz/=slots.length;
 const free=new Set(slots.map((_,i)=>i));let sum=0;for(const u of units){let b=-1,d=1e9;for(const i of free){const q=Math.hypot(u.x-cx-slots[i].ox+sx,u.z-cz-slots[i].oz+sz);if(q<d){d=q;b=i;}}free.delete(b);sum+=d;}return sum/units.length;}
export function play(left,right,{seed=1,trace=false,each}={}){
 const old=Math.random;Math.random=mulberry32(seed*97);try{
 const g=arenaField();for(let i=0;i<(seed-1)*13;i++)g.id();/* the fight itself draws no random numbers: other people, other fight */const m=deploy(g,left,right);if(seed>1)for(const u of [...m.a,...m.b]){u.x+=Math.random()*.3-.15;u.z+=Math.random()*.3-.15;}const all=[...m.a,...m.b];g.state.paused=false;
 const S={overlap:0,pairs:0,slide:0,moon:0,moving:0,flips:0,alive:0,idle:0,near:0,reach:0,march:[],retarget:0,crowd:0,maxPile:0,lurch:0};let contact=null,firstRout=null,rank=[],prev=new Map(all.map(u=>[u.id,{x:u.x,z:u.z,vx:0,vz:0,t:null}]));const start=[rankError(g,m.a),rankError(g,m.b)];let atContact=null,inFight=null;
 while(!m.result){
  advanceMatch(m);each?.(m);const t=m.steps*STEP,up=all.filter(u=>u.hp>0&&!u.prisoner&&!u.rout);
  if(contact===null&&all.some(u=>moments.get(u)?.hurtAt>0&&g.state.time-moments.get(u).hurtAt<.2)){contact=t;atContact=[rankError(g,m.a),rankError(g,m.b)];}
  if(firstRout===null&&all.some(u=>u.rout))firstRout=t;if(contact!==null&&inFight===null&&t>=contact+3){const live=m.a.filter(u=>up.includes(u));if(live.length>3)inFight=rankError(g,live);}
  for(let i=0;i<up.length;i++){let pile=0;for(let j=0;j<up.length;j++){if(i===j)continue;const a=up[i],b=up[j],d=Math.hypot(a.x-b.x,a.z-b.z);if(d<1.2&&a.team===b.team)pile++;if(j>i&&d<(a.r+b.r)*2){S.pairs++;if(d<(a.r+b.r)*.8)S.overlap++;}}S.maxPile=Math.max(S.maxPile,pile);if(pile>=4)S.crowd++;}
  for(const u of all){if(u.hp<=0||u.prisoner)continue;const p=prev.get(u.id),dx=u.x-p.x,dz=u.z-p.z,v=Math.hypot(dx,dz)/STEP;S.alive++;
   if(v>u.speed*1.6)S.lurch++;if(v>.6){S.moving++;if(ang(Math.atan2(dx,dz),u.facing)>1.2)S.slide++;if(Math.hypot(p.vx,p.vz)>.6&&dx/STEP*p.vx+dz/STEP*p.vz<-.35*v*Math.hypot(p.vx,p.vz))S.flips++;}
   if(contact!==null&&!u.rout){const foe=up.filter(o=>o.team!==u.team),d=Math.min(1e9,...foe.map(o=>Math.hypot(o.x-u.x,o.z-u.z)-o.r));S.near++;if(d<=u.range+.35)S.reach++;else if(v<.3)S.idle++;}
   const id=u.target?.id??null;if(p.t!==null&&id!==null&&id!==p.t)S.retarget++;prev.set(u.id,{x:u.x,z:u.z,vx:dx/STEP,vz:dz/STEP,t:id??p.t});}
  if(trace&&m.steps%10===0)console.log(t,up.filter(u=>u.team===1).length,up.filter(u=>u.team===2).length);
 }
 const end=m.steps*STEP,pc=(a,b)=>b?+(100*a/b).toFixed(1):0,out=us=>`${us.filter(u=>u.hp<=0).length} dead ${us.filter(u=>u.hp>0&&u.hp<=u.maxHp*.2&&!u.prisoner).length} hurt ${us.filter(u=>u.prisoner&&u.hp>0).length} taken ${us.filter(u=>u.rout&&u.hp>0&&!u.prisoner).length} ran`;
 return {result:m.result,contact:contact&&+contact.toFixed(1),fight:+(end-(contact??end)).toFixed(1),firstRout:firstRout&&+(firstRout-contact).toFixed(1),west:out(m.a),east:out(m.b),
  overlap:pc(S.overlap,S.pairs),slide:pc(S.slide,S.moving),flipsPerMin:+(S.flips/(S.alive*STEP)*60).toFixed(1),lurch:pc(S.lurch,S.alive),idle:pc(S.idle,S.near),striking:pc(S.reach,S.near),piled:pc(S.crowd,S.alive),pile:S.maxPile,swapsPerMin:+(S.retarget/(S.alive*STEP)*60).toFixed(1),
  ranks:[...start,...(atContact??[]),inFight].map(n=>Number.isFinite(n)?+n.toFixed(2):null)};
 }finally{Math.random=old;}
}
if(import.meta.url===`file://${process.argv[1]}`){const f=process.argv[2]?.startsWith('--')?'':process.argv[2]??'';
 console.log('scene | winner | contact s | fight s | first rout after | west | east | overlap% | slide% | turnbacks/min | lurch% | idle% | striking% | piled% (max) | target swaps/min | rank error start W/E, contact W/E, 3 s in W');
 for(const [name,[a,b]] of Object.entries(SCENES)){if(!name.includes(f))continue;const r=play(a,b,{trace:process.argv.includes('--trace')});console.log([name,r.result,r.contact,r.fight,r.firstRout,r.west,r.east,r.overlap,r.slide,r.flipsPerMin,r.lurch,r.idle,r.striking,`${r.piled} (${r.pile})`,r.swapsPerMin,r.ranks.join('/')].join(' | '));}}
