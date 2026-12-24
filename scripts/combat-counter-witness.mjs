/** Controlled, native opposing troop fights. Not a campaign, not FPS.
 * node --import ./scripts/game-loader.mjs scripts/combat-counter-witness.mjs --out=/tmp/unique-counter-run.json
 */
import {Game} from '../src/game/sim.ts';
import {declareSocietyHostility} from '../src/game/societyRelations.ts';
import {enableCombatDoctrine,assignFormation,tickFormations,formationOf} from '../src/game/combatDoctrine.ts';
import {mulberry32} from '../src/game/rng.ts';
import {pathToFileURL} from 'node:url';
import {writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
export const PAIRS=[['spearman','cavalry'],['cavalry','archer'],['archer','spearman']];
/** Unit counts equal by default, common era, full health, no armour/skills granted,
 * real movement, target acquisition, strikes/projectiles, formations and separation.
 * The arena excludes the unrelated economy, weather and diplomacy planners.
 * Alternate team assignment and update priority to balance inherent tribe bonuses.
 */
export function counterBattle({seed=1,favored,other,count=5,otherCount=count,gap=24,formations=true,armorOther=false,stepLimit=900,swap=seed%2===0}){
 const prev=Math.random;Math.random=mulberry32(seed*7919+13);
 try{
  const g=new Game();g.reset(777,3);g.enterIsland();g.world.heights.fill(4);
  g.state.units=[];g.state.buildings=[g.makeBld('townhall',0,38,0)];g.state.regions=[];g.state.conflict='quiet';g.state.weather='clear';g.state.paused=false;g.state.time=10;g.vision.fill(2);g.rebuildWalk();
  g.tribe(1).age=4;g.tribe(2).age=4;
  enableCombatDoctrine(g,{formations});
  declareSocietyHostility(g,1,2);
  const leftType=swap?other:favored,rightType=swap?favored:other;
  const leftCount=swap?otherCount:count,rightCount=swap?count:otherCount;
  const make=(type,n,team,x,dir)=>Array.from({length:n},(_,i)=>{
   const u=g.spawnUnit(type,x+dir*Math.random()*1.3,50+(i-(n-1)/2)*2.2+Math.random()*.25,team);
   u.militia=true;u.facing=dir<0?Math.PI/2:-Math.PI/2;return u;
  });
  const A=make(leftType,leftCount,1,50,-1),B=make(rightType,rightCount,2,50+gap,1);
  const march=(us,x)=>{
   if(formations)assignFormation(g,us,x,50,false,'line');
   for(const u of us){u.order='attackmove';u.tx=x;u.tz=50;u.attackDestination={x,z:50};}
  };
  march(A,50+gap);march(B,50);
  const counts=[A,B].map(us=>us.filter(u=>formationOf(g,u)).length);
  if(formations&&count>=4&&otherCount>=4)assert.deepEqual(counts,[leftCount,rightCount],'both actual formations created');
  const expected=swap?B:A,adversary=swap?A:B,initial=(us)=>us.reduce((n,u)=>n+u.hp,0),hp0=[initial(expected),initial(adversary)];
  // Optional controlled comparison only. Same physical padded gear, movement
  // penalty, wear and mitigation as campaign armor. Never used in even trials.
  if(armorOther)g.state.armor={version:1,metrics:{crafted:adversary.length,damagePrevented:0},
    assets:adversary.map(u=>({id:g.id(),team:u.team,kind:'paddedTorso',condition:1,
      projectId:g.id(),createdAt:g.state.time,holder:{kind:'unit',id:u.id,x:u.x,z:u.z}}))};
  const alive=u=>u.filter(v=>v.hp>0).length;
  const initialTick=g.state.time;
  let damageHits=0,shots=0;
  const nativeDamage=g.applyCombatDamage.bind(g);
  g.applyCombatDamage=(...args)=>{const hp=args[1].hp;const r=nativeDamage(...args);if(args[1].hp<hp)damageHits++;return r;};
  const nativeArrow=g.fireArrow.bind(g);g.fireArrow=(...args)=>{shots++;return nativeArrow(...args);};
  for(let i=0;i<stepLimit;i++){
   g.state.time+=.1;g.navBudget=50;
   // Native combat AI owns target changes after a single issued march. Alternate
   // traversal each slice rather than always allowing one team to hit first.
   const order=i%2===0?A.concat(B):B.concat(A);
   for(const u of order)if(u.hp>0)g.combatAI(u,.1);
   g.separate(.1);tickFormations(g,.1);g.updateProjectiles(.1);
   if(!alive(A)||!alive(B))break;
  }
  const e=alive(expected),o=alive(adversary);
  return {seed,favored,other,count,otherCount,gap,swap,formations,formationMembers:counts,winner:e&&!o?'favored':o&&!e?'other':'unresolved',favoredAlive:e,otherAlive:o,favoredHealth:initial(expected.map(u=>({...u,hp:Math.max(0,u.hp)})))/hp0[0],otherHealth:initial(adversary.map(u=>({...u,hp:Math.max(0,u.hp)})))/hp0[1],seconds:g.state.time-initialTick,damageHits,shots,...(armorOther?{armorOther,prevented:g.state.armor.metrics.damagePrevented}:{}),tally:g.state.combatDoctrine.tally};
 }finally{Math.random=prev;}
}
export function counterMatrix(trials=20){
 const rows=[];
 for(const [favored,other] of PAIRS)for(let seed=1;seed<=trials;seed++){
  // Each pair of trials shares a gap and mirrors the combatant's faction.
  const gap=20+4*(Math.floor((seed-1)/2)%4);
  rows.push(counterBattle({seed,favored,other,gap}));
 }
 return rows;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const out=process.argv.find(a=>a.startsWith('--out='))?.slice(6);
 const trials=Number(process.argv.find(a=>a.startsWith('--trials='))?.slice(9)??20);
 assert.ok(out&&Number.isSafeInteger(trials)&&trials>0&&trials<=20,'unique output path and 1–20 trials');
 const started=performance.now(),rows=counterMatrix(trials);
 const totals=PAIRS.map(([favored,other])=>{const r=rows.filter(x=>x.favored===favored&&x.other===other);return{favored,other,favoredWins:r.filter(x=>x.winner==='favored').length,otherWins:r.filter(x=>x.winner==='other').length,unresolved:r.filter(x=>x.winner==='unresolved').length,avgSeconds:r.reduce((n,x)=>n+x.seconds,0)/r.length};});
 const report={source:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),node:process.version,trials,wallSeconds:(performance.now()-started)/1000,totals,rows};
 writeFileSync(out,JSON.stringify(report,null,2)+'\n',{flag:'wx'});console.log(JSON.stringify(totals,null,2));
}
