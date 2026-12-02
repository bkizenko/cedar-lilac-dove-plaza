// INT1 soak: worldgen-21 games with ALL opt-in systems on, run for several game-years headless.
// Usage: node --import ./scripts/game-loader.mjs scripts/soak-all.mjs [--seeds=1,2,3] [--years=2] [--dt=0.3333] [--checkpoints=4] [--budget-ms=2] [--no-determinism] [--size=1040]
// (npm run soak). Always run under `flock /tmp/hw.lock`. Exit 1 on any error, drift, round-trip failure, determinism break or crash.
import {Game} from '../src/game/sim.ts';
import {answerEncounter} from '../src/game/encounters.ts';
import {registeredExtensions,setTickProfiler} from '../src/game/extensions.ts';
import {FULL_HEARTHWILD_FLAGS} from '../src/game/startOptions.ts';
import {encodeGame,decodeGame,validateGameSave} from '../src/game/persistence.ts';
import {SAVE_VERSION} from '../src/game/constants.ts';
import {digest,jsonCopy} from './save-roundtrip-helpers.mjs';
import {makeNovicePlayerBot} from './novice-player-bot.mjs';
import assert from 'node:assert/strict';

const arg=(k,d)=>{const a=process.argv.find(x=>x.startsWith(`--${k}=`));return a?a.slice(k.length+3):d;};
const flag=k=>process.argv.includes(`--${k}`);
const SEEDS=arg('seeds','1,2').split(',').map(Number),YEARS=Number(arg('years',2)),DT=Number(arg('dt',0.34)),CP=Number(arg('checkpoints',4)),BUDGET=Number(arg('budget-ms',2)),SIZE=Number(arg('size',1040));
const YEAR=1800;

function seeded(seed,fn){const old=Math.random;let n=seed>>>0;Math.random=()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};try{return fn();}finally{Math.random=old;}}
const hookTimes={};
setTickProfiler((id,ms)=>{const h=hookTimes[id]??={n:0,total:0,max:0};h.n++;h.total+=ms;if(ms>h.max)h.max=ms;});

const methodGains=s=>{let n=0;for(const t of Object.values(s.methods?.teams??{}))n+=Object.keys(t).length;return n;};
const fireIds=new Set();
const counters=s=>({
 quests:s.quests?(s.quests.nextId-1):0,questsDone:s.quests?s.quests.closed.filter(q=>q.status==='done').length:0,
 volunteers:s.settlements?.nextPartyId?s.settlements.nextPartyId-1:0,
 civArrivals:s.civs?.arrivals??0,rumours:s.civs?.rumours?.length??0,
 fires:fireIds.size,
 victories:s.victory?.won?.length??0,methods:methodGains(s),
 halls:s.buildings.filter(b=>b.type==='townhall'&&b.team===0&&b.hp>0).length,
});
const pop=s=>s.units.filter(u=>u.team===0&&u.hp>0).length;
const food=s=>Math.round(s.tribes[0]?.food??0);

function runOne(seed,{checkpoints=true}={}){
 return seeded(seed*7919+13,()=>{
  fireIds.clear();const out={seed,hashes:[],errors:[],roundTrips:[],crash:null,traj:[],counters:null,digestEnd:null,wallMs:0};
  const t0=performance.now();
  try{
   const g=new Game();
   g.reset(seed*7919+13,21,{size:SIZE,layout:'pangaea',rulersVersion:2,...FULL_HEARTHWILD_FLAGS});
   g.enterIsland();g.state.paused=false;g.state.speed=1;g.state.autoWorkEnabled=true;
   // a plausible player: found the hall at the camp, then the novice bot (Auto work + sensible building decisions) plays on
   {const c=g.campOf(0),sp=g.findOpenSpot(c.x,c.z,'townhall',0);if(!sp||!g.placeBuilding('townhall',sp.x,sp.z,0))out.errors.push('could not place the player town hall');}
   const bot=makeNovicePlayerBot(g,{seed});
   for(const k of ['methods','realm','forces','fires','languages','civs','settlements','quests','victory','injuries','ladderC','ladderD','siege','ladderE'])if(g.state[k]===undefined)out.errors.push(`option state missing: ${k}`);
   const total=YEARS*YEAR,cpEvery=total/CP,sampleEvery=YEAR/4;let nextCp=cpEvery,nextSample=0,spare=0,steps=0;
   while(g.state.time<total){
    if(g.state.encounter)answerEncounter(g,'observe');
    g.step(DT);bot.tick();steps++;
    if(g.state.fires)for(const f of g.state.fires.burning)fireIds.add(f.id);
    if(g.state.ended){out.errors.push(`game ended at t=${Math.round(g.state.time)}`);break;}
    if(g.state.time>=nextSample){out.traj.push({t:Math.round(g.state.time),pop:pop(g.state),food:food(g.state)});out.hashes.push(JSON.stringify(digest(g)).length+':'+JSON.stringify(digest(g)).split('').reduce((h,c)=>(Math.imul(h,31)+c.charCodeAt(0))|0,7));nextSample+=sampleEvery;}
    if(checkpoints&&g.state.time>=nextCp){
     nextCp+=cpEvery;
     const liveRandom=Math.random;Math.random=()=>0.5; // decode may draw randoms; keep the run's own stream untouched so checkpoints cannot change the run
     try{
      const raw=jsonCopy(encodeGame(g));validateGameSave(raw);const l=decodeGame(jsonCopy(raw));
      assert.deepEqual(digest(l),digest(g),'digest drift');
      validateGameSave(jsonCopy(encodeGame(l)));
      for(const k of ['methods','realm','forces','fires','languages','civs','settlements','quests','victory','injuries','siege'])if((g.state[k]===undefined)!==(l.state[k]===undefined))throw new Error(`option state ${k} lost/gained through save`);
      out.roundTrips.push({t:Math.round(g.state.time),ok:true,bytes:JSON.stringify(raw).length});
     }catch(e){out.roundTrips.push({t:Math.round(g.state.time),ok:false,error:String(e.message).slice(0,300)});}finally{Math.random=liveRandom;}
    }
   }
   out.steps=steps;out.simulationErrors=g.simulationErrors.map(e=>({...e}));
   for(const e of g.simulationErrors)out.errors.push(`simulationError ${e.scope}: ${e.message} x${e.count}`);
   out.counters=counters(g.state);out.digestEnd=JSON.stringify(digest(g));out.saveVersion=SAVE_VERSION;
   out.simTime=Math.round(g.state.time);
  }catch(e){out.crash=String(e?.stack||e).split('\n').slice(0,6).join(' | ');}
  out.wallMs=Math.round(performance.now()-t0);return out;
 });
}

const results=[];let fail=false;
console.log(`soak-all: seeds=${SEEDS} years=${YEARS} dt=${DT.toFixed(3)} size=${SIZE} options=${Object.keys(FULL_HEARTHWILD_FLAGS).join(',')}`);
console.log(`registered tick hooks: ${registeredExtensions().ticks.join(', ')}`);
for(const seed of SEEDS){
 const r=runOne(seed);
 if(!flag('no-determinism')&&seed===SEEDS[0]){const r2=runOne(seed,{checkpoints:false});r.deterministic=!r.crash&&!r2.crash&&r.digestEnd===r2.digestEnd;const bad=r.hashes.findIndex((h,i)=>h!==r2.hashes[i]);r.deterministicNote=r.deterministic?'':`end-state digest differs between identical runs; first divergent sample ${bad<0?'(only at end)':bad+' (~t='+r.traj[bad]?.t+'s)'}`;}
 results.push(r);
 const rtOk=r.roundTrips.every(x=>x.ok);
 console.log(`\nseed ${seed}: ${r.crash?'CRASH':'ran'} sim=${r.simTime}s steps=${r.steps} wall=${(r.wallMs/1000).toFixed(1)}s`);
 if(r.crash)console.log('  crash:',r.crash);
 console.log('  roundtrips:',r.roundTrips.map(x=>`${x.t}s:${x.ok?'ok':'FAIL '+x.error}`).join(' '));
 console.log('  errors:',r.errors.length?r.errors.join('; '):'none');
 if(r.deterministic!==undefined)console.log('  determinism:',r.deterministic?'identical':r.deterministicNote);
 console.log('  pop/food:',r.traj.map(x=>`${x.t}:${x.pop}/${x.food}`).join(' '));
 console.log('  events:',JSON.stringify(r.counters));
 if(r.crash||r.errors.length||!rtOk||r.deterministic===false)fail=true;
}
console.log('\ntick hooks (ms per call, all runs):');
const over=[];
for(const [id,h] of Object.entries(hookTimes).sort((a,b)=>b[1].total-a[1].total)){
 const mean=h.total/h.n,flagged=mean>BUDGET;if(flagged)over.push(id);
 console.log(`  ${id.padEnd(28)} calls=${h.n} mean=${mean.toFixed(4)} max=${h.max.toFixed(2)} total=${(h.total/1000).toFixed(2)}s${flagged?'  OVER BUDGET':''}`);
}
const sum={};for(const r of results)for(const [k,v] of Object.entries(r.counters??{}))sum[k]=(sum[k]??0)+v;
console.log('\ntotal events across seeds:',JSON.stringify(sum));
const silent=Object.entries(sum).filter(([k,v])=>!v&&['quests','volunteers','civArrivals','fires','victories','methods'].includes(k)).map(([k])=>k);
if(silent.length)console.log('systems with zero events in this span (not a failure; lengthen --years):',silent.join(', '));
if(over.length)console.log('over budget:',over.join(', '));
console.log(fail?'\nSOAK FAILED':'\nSOAK OK');
process.exit(fail?1:0);
