// Digest of the whole saved state after N steps: two versions of the code that print the same digests made the same world.
// usage: node --experimental-strip-types --import ./scripts/game-loader.mjs scripts/speed-hash.mjs <size> <people> <step,step,...> [revealAt]
import {speedWorld,run,counts} from './speed-world.mjs';
import {encodeGame} from '../src/game/persistence.ts';
import {createHash} from 'node:crypto';
export const digest=g=>createHash('sha1').update(JSON.stringify(encodeGame(g))).digest('hex').slice(0,16);
export function digests(size,people,marks,seed=42){
 let clock=0;const real=performance.now;performance.now=()=>(clock+=.002);
 try{const g=speedWorld(size,people,seed),out=[];let at=0;for(const m of marks){for(;at<m;at++){clock+=16;run(g,1);}out.push(digest(g));}return {out,counts:counts(g),errors:g.simulationErrors};}finally{performance.now=real;}
}
if(process.argv[1]?.endsWith('speed-hash.mjs')){const [,,size,people,marks]=process.argv,c=process.cpuUsage();const r=digests(+size,+people,marks.split(',').map(Number));const u=process.cpuUsage(c);console.log(JSON.stringify({size:+size,...r,cpuS:Math.round((u.user+u.system)/1e6)}));}
