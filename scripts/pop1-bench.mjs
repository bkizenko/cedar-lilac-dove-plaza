// POP1: headless timing + state hash for a slice of the real-new-game Auto run. usage: node --import ./scripts/game-loader.mjs scripts/pop1-bench.mjs <loadFile> <endT> [saveFile]
// Prints ms of wall per sim second and the sha1 of the encoded state at the end (equal hashes = identical results).
import {Game} from '../src/game/sim.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {answerEncounter} from '../src/game/encounters.ts';
import fs from 'node:fs';import crypto from 'node:crypto';
let __clk=0;performance.now=()=>(__clk+=.002);
let s=12345;Math.random=()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};
const [,,loadFile,endTArg,saveFile]=process.argv,endT=Number(endTArg);
const g=decodeGame(JSON.parse(fs.readFileSync(loadFile,'utf8')));g.state.paused=false;g.checkVictory=()=>{};g.setAutoWork(true);
const t0=g.state.time,w0=Date.now(),c0=process.cpuUsage();
while(g.state.time<endT&&!g.state.ended){if(g.state.encounter)answerEncounter(g,'greet');__clk+=16;g.step(.34);}
const wall=Date.now()-w0,cpu=process.cpuUsage(c0),cpuMs=(cpu.user+cpu.system)/1000,pop=g.state.units.filter(u=>u.team===0&&u.hp>0).length;
const enc=JSON.stringify(encodeGame(g));
console.log(`t${t0.toFixed(0)}->${g.state.time.toFixed(0)} pop${pop} wall ${(wall/1000).toFixed(1)}s cpu ${(cpuMs/1000).toFixed(1)}s = ${(cpuMs/(g.state.time-t0)).toFixed(1)} cpu-ms per sim s; hash ${crypto.createHash('sha1').update(enc).digest('hex').slice(0,12)}`);
if(saveFile)fs.writeFileSync(saveFile,enc);
