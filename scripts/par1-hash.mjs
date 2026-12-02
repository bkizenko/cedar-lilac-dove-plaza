// PAR1 digest of default-game behaviour: a default world (no opt-in systems) stepped headless, Math.random seeded, hashed over the full save.
// Imports nothing from farmDepth, injuries or fire, so it runs unchanged on a checkout without PAR1 (pin the digest there, check it here).
globalThis.__legacyCereal=true;
import {createHash} from 'node:crypto';
import {Game} from '../src/game/sim.ts';
import {encodeGame} from '../src/game/persistence.ts';
import {answerEncounter} from '../src/game/encounters.ts';
export function defaultWorldHash(seconds=400,seed=424242){
 const old=Math.random;let n=seed>>>0;Math.random=()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};
 try{
  const g=new Game();g.reset(seed,21,{size:520,layout:'pangaea'});g.enterIsland();g.state.paused=false;g.state.speed=1;g.state.autoWorkEnabled=true;
  for(let i=0;g.state.time<seconds&&i<4000;i++){if(g.state.encounter)answerEncounter(g,'observe');g.step(.34);}
  return createHash('sha256').update(JSON.stringify(encodeGame(g))).digest('hex');
 }finally{Math.random=old;}
}
if(import.meta.url===`file://${process.argv[1]}`)console.log(defaultWorldHash());
