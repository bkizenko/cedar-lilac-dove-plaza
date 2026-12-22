// node --experimental-strip-types --import ./scripts/game-loader.mjs scripts/diagnostics/campaign-openings.mjs [seconds]
// Pass a previous source tree via BASE_TREE for a paired single-process headless benchmark.
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {VALLEYS,selectValley,editValley} from '../../src/game/startingValleys.ts';
const from=part=>import(pathToFileURL(resolve(process.env.BASE_TREE||'.','src/game',part+'.ts')).href);
const {Game}=await from('sim'),{enableWildCraft}=await from('wildCraft');
const {DEFAULT_START_OPTIONS,coreStartOptions,newWorldArgs}=await from('startOptions');
const read=process.env.BASE_TREE?()=>[]:(await from('explorationFinds')).explorationFinds;
const seconds=Number(process.argv[2]||60);
assert(Number.isFinite(seconds)&&seconds>0);
for(const v of VALLEYS){
 const opts=selectValley(DEFAULT_START_OPTIONS,v);
 assert.equal(editValley(opts,{...opts,size:1560}).seed,undefined);
 const g=new Game(),args=newWorldArgs(coreStartOptions(opts));
 assert.equal(args.seed,v.seed);
 const begin=performance.now();
 g.reset(args.seed,21,{...args.request,geologyVersion:1,forestEcologyVersion:1,mountainVersion:1});
 g.enterIsland();g.state.paused=false;if(args.wildCraft)enableWildCraft(g);
 assert.equal(g.state.seed,v.seed);
 const init=Math.round(performance.now()-begin),home=g.campOf(0);
 const within=k=>g.state[k].filter(n=>Math.hypot(home.x-n.x,home.z-n.z)<80).length;
 const opening={trees:within('trees'),iron:within('iron'),fish:within('fish')};
 if(v.preset==='steppe')assert(opening.trees<40&&!opening.fish);
 if(v.preset==='highland')assert(opening.iron>0);
 if(v.preset==='archipelago')assert(opening.fish>0&&opening.trees>60);
 g.issueExplore();
 const start=g.state.time,ms=[];
 for(let i=0;i<seconds*10;i++){
  const t=performance.now();g.step(.1);ms.push(performance.now()-t);
 }
 assert(g.state.time-start>=seconds-.11);
 ms.sort((a,b)=>a-b);
 const p=f=>+ms[Math.floor(ms.length*f)].toFixed(3);
 console.log(JSON.stringify({valley:v.name,seed:v.seed,opening,seconds,init,p50:p(.5),p95:p(.95),p99:p(.99),
  simMs:Math.round(ms.reduce((a,b)=>a+b,0)),people:g.state.units.filter(u=>u.team===0&&u.hp>0).length,
  finds:read(g).map(f=>f.kind)}));
}
