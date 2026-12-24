/** Follows one war from the ruler's choice to the town: scout, march, siege, fall, garrison. Real simulation steps, two towns, a few minutes of game time.
 *  node --experimental-strip-types --no-warnings --import ./scripts/game-loader.mjs scripts/war-path.mjs [--from=1] [--to=2] [--host=18] [--guard=6] [--folk=10] [--seconds=1500] [--phase=scouting|march] */
import {pathToFileURL} from 'node:url';
import {Game} from '../src/game/sim.ts';
import {UNITS} from '../src/game/constants.ts';
import {ensureStrategy} from '../src/game/strategy/state.ts';
import {PLAIN_CRAFT} from '../src/game/strategy/imagine.ts';
import {tickRivalInvasion,assessInvasion} from '../src/game/rivalInvasion.ts';
import {mulberry32} from '../src/game/rng.ts';
export function resolve(g,team,target){const s=ensureStrategy(g.state),now=g.state.time;
 s.teams[team]={steps:[{v:'take',to:target,why:'to rule them'}],at:0,stepAt:now,stepBy:now+1e6,blocker:'',hope:1,seen:Object.fromEntries(['land','arms','metal','trust','towns','beds','tools','walls','renown','wares','hold','store','water','road','tin'].map(k=>[k,0])),setback:{},craft:{...PLAIN_CRAFT},temper:{},news:'',thoughtAt:now,rulerId:'',course:{[target]:'take'},prepare:20,margin:.2,low:900,yearAt:now,deeds:[]};}
export function warField({from=1,to=2,host=18,guard=6,folk=10,gap=170,seed=7}={}){
 const g=new Game();g.reset(777+seed,6,{size:1040,layout:'pangaea',difficulty:'normal'});g.enterIsland();g.checkVictory=()=>{};
 g.world.heights.fill(4);g.world.rivers=[];g.world.features=[];g.state.units=g.state.units.filter(u=>u.team===0);g.state.critters=[];g.state.buildings=[];g.state.rivalMissions=[];g.state.conflict='quiet';
 const site={[from]:[-gap/2,0],[to]:[gap/2,0]};if(from!==0&&to!==0){for(const u of g.state.units)u.x-=0;site[0]=[0,300];}
 for(const [t,[x,z]] of Object.entries(site)){const team=+t;for(const [type,dx,dz] of [['townhall',0,0],['house',14,6],['house',-13,8],['warehouse',10,-14]]){const b=g.makeBld(type,x+dx,z+dz,team);b.build=1;b.hp=b.maxHp;g.state.buildings.push(b);}
  const tr=g.tribe(team);tr.alive=true;tr.age=2;tr.food=5000;tr.wood=600;tr.stone=200;if(tr.foodLots)tr.foodLots={...tr.foodLots,provisions:5000};if(tr.survival)tr.survival.waterLiters=5000;}
 g.state.units=[];const people=(team,armed,plain)=>{const [x,z]=site[team];for(let i=0;i<armed+plain;i++){const u=g.spawnUnit(i<armed?'spearman':'worker',x-6+(i%8)*1.7,z+9+Math.floor(i/8)*1.7,team);u.maturesAt=0;if(i<armed)u.militia=true;}g.spawnUnit('leader',x+3,z+3,team);};
 people(from,host,host?8:0);people(to,guard,folk);if(site[0]&&from!==0&&to!==0)people(0,2,6);
 g.state.walkDirty=true;g.rebuildWalk();g.state.time=Math.max(g.state.time,4000);
 for(const [a,b] of [[from,to],[to,from]]){(g.state.observedSettlements??=[]).push({version:1,observer:a,owner:b,siteId:g.state.buildings.find(q=>q.team===b&&q.type==='townhall').id,x:site[b][0],z:site[b][1],observedAt:g.state.time,witnessId:1,active:true});}
 return{g,hall:g.state.buildings.find(b=>b.team===to&&b.type==='townhall')};
}
export function follow(g,hall,{from,to,seconds=1500,log=false,each}={}){
 const seen=[],said=[];const b0=g.banner.bind(g);g.banner=(t,s)=>{said.push(`${Math.round(g.state.time)} ${t}`);return b0(t,s);};
 const t0=g.state.time;let last='';
 for(let i=0;i<seconds*3;i++){
  g.step(1/3);each?.();
  const c=g.state.rivalInvasion?.campaigns.filter(c=>c.team===from).at(-1),h=g.state.buildings.find(b=>b.id===hall.id),near=(team,f=()=>true)=>g.state.units.filter(u=>u.team===team&&u.hp>0&&!u.prisoner&&(u.militia||u.type!=='worker')&&f(u)).length;
  const phase=c?.phase??'none',o=(g.state.occupations??[]).filter(o=>o.hallId===hall.id).at(-1)?.phase,f=(g.state.capitulation?.fronts??[]).filter(f=>f.hallId===hall.id&&f.attackerTeam===from).at(-1);
  const key=[phase,o,f?.phase,h?.team,h?.hp>0].join();
  if(key!==last||log&&i%90===0){last=key;const row={t:Math.round(g.state.time-t0),phase,hallTeam:h?.team,hallHp:Math.round(h?.hp??0),host:near(from),atHall:near(from,u=>Math.hypot(u.x-hall.x,u.z-hall.z)<55),guard:near(to),running:g.state.units.filter(u=>u.rout).length,back:g.state.units.filter(u=>u.withdraw).length,occ:o,front:f&&`${f.phase} ${f.score.toFixed(2)}/${f.threshold.toFixed(2)} r${f.ratio.toFixed(1)} ${f.goal??''} ${f.outcome??''}`,why:c?.outcome};seen.push(row);if(log)console.log(JSON.stringify(row));}
  if(c&&['won','withdrawn','appeased'].includes(c.phase)&&g.state.time-(c.endedAt??g.state.time)>30)break;
 }
 return{seen,said,seconds:g.state.time-t0};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const n=(k,d)=>Number(process.argv.find(a=>a.startsWith(`--${k}=`))?.split('=')[1]??d),from=n('from',1),to=n('to',2);Math.random=mulberry32(5);
 const {g,hall}=warField({from,to,host:n('host',18),guard:n('guard',6),folk:n('folk',10)});if(from===0){g.state.autoWorkEnabled=true;g.state.fullAutonomy=true;}
 resolve(g,from,to);console.log(JSON.stringify(assessInvasion(g,from),(k,v)=>k==='hall'?v.id:v));const at=performance.now();
 const r=follow(g,hall,{from,to,seconds:n('seconds',1500),log:true,each:()=>{const s=g.state.strategy?.teams[from];if(!s||s.steps[0]?.v!=='take')resolve(g,from,to);}});
 console.log(r.said.join('\n'));console.log(`people now: ${[0,1,2].map(t=>`${t}:${g.state.units.filter(u=>u.team===t&&u.hp>0).length}`).join(' ')}; ${((performance.now()-at)/1000).toFixed(0)}s real`);
}
