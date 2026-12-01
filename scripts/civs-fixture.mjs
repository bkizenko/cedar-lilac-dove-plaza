// Shared fixture for the C2 civs runtime tests (not a test file): a worldgen-21 world with civs, languages and the
// society decision layer on, rivals settled into finished halls, Math.random seeded so every run is the same.
import {Game} from '../src/game/sim.ts';
import {answerEncounter} from '../src/game/encounters.ts';
import {ensureLanguagesState} from '../src/game/languages/index.ts';
import {buildWorldLanguages} from '../src/game/languages/genome.ts';

export function seeded(seed,fn){const old=Math.random;let n=seed>>>0;Math.random=()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};try{return fn();}finally{Math.random=old;}}
export function run(g,seconds,dt=1/3){for(let i=0;i<seconds/dt;i++){if(g.state.encounter)answerEncounter(g,'observe');g.step(dt);}}
/** A settled world. opts.civs=false leaves state.civs absent; opts.layout defaults to pangaea. */
export function world(seed=1,opts={}){
 const {civs=true,layout='pangaea',warm=150}=opts;
 const g=new Game();
 g.reset(seed*7919+13,21,{size:1040,layout,rulersVersion:2,...(civs?{civsVersion:1,languagesVersion:1}:{}),...(opts.realm?{realmVersion:1}:{})});
 g.enterIsland();g.checkVictory=()=>{};
 if(civs&&g.state.languages&&!g.state.languages.langs.length){
  const w=buildWorldLanguages(g.state.seed,g.world.camps.filter(c=>c.team!==3).map(c=>({team:c.team,x:c.x,z:c.z})),g.state.tribes.map(t=>t.name));
  Object.assign(g.state.languages,{langs:w.langs,byTeam:w.byTeam,nextId:w.langs.length});
 }
 run(g,warm);
 for(const b of g.state.buildings)if(b.team>0&&b.team!==3&&b.type==='townhall')b.build=1;
 return g;
}
export const rivals=g=>g.state.tribes.filter(t=>t.id!==0&&t.id!==3).map(t=>t.id);
export const living=(g,team)=>g.state.units.filter(u=>u.team===team&&u.hp>0);
/** Kills a society outright (an injected event standing in for war or famine) and lets the sim notice it. */
export function wipeOut(g,team){for(const u of g.state.units)if(u.team===team)u.hp=0;g.rivalTick(team,.1);}
/** A rival hall of its own for `team` at a free spot near its camp, finished. Returns the hall or null. */
export function extraHall(g,team,dist=90){
 const c=g.campOf(team);
 for(const r of [dist,dist+20,dist+40,dist+60])for(let i=0;i<24;i++){const a=i/24*Math.PI*2,x=c.x+Math.cos(a)*r,z=c.z+Math.sin(a)*r;
  if(g.state.buildings.some(b=>b.type==='townhall'&&b.hp>0&&Math.hypot(b.x-x,b.z-z)<80))continue;
  if(!g.placementValid('townhall',x,z,team))continue;const h=g.makeBld('townhall',x,z,team);h.build=1;h.hp=h.maxHp;g.state.buildings.push(h);return h;}
 return null;
}
export function settle(g,team,hall,n){const out=[];for(let i=0;i<n;i++){const u=g.spawnUnit('worker',hall.x+3+(i%4),hall.z+3+Math.floor(i/4),team);u.maturesAt=0;u.homeHall=hall.id;u.order='idle';out.push(u);}return out;}
