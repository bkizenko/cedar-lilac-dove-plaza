// CPU-side React static markup only, not WebGL, a browser frame, or sim throughput.
// Run from the checkout whose game loader is registered:
// node --import ./scripts/game-loader.mjs scripts/diagnostics/closed-ledger-render-cost.mjs /path/to/disposable-save.json [checkout] [iterations]
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createElement as h} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
const [file,root=process.cwd(),requested='20']=process.argv.slice(2);
if(!file)throw new Error('Provide an isolated read-only save copy');
const from=path=>pathToFileURL(resolve(root,path)).href;
await import(from('src/game/sim.ts'));
const {decodeGame,encodeGame}=await import(from('src/game/persistence.ts'));
const {SettlementLedger}=await import(from('src/ui/SettlementLedger.tsx'));
const bytes=readFileSync(file),sha=createHash('sha256').update(bytes).digest('hex');
const g=decodeGame(JSON.parse(bytes));g.started=true;
const state=JSON.stringify(encodeGame(g));
const engine={game:g,keyboard:{ledger:false},sessionEpoch:1,pushHud(){}};
const run=()=>renderToStaticMarkup(h(SettlementLedger,{engine}));
for(let i=0;i<5;i++)run();
const times=[],n=Math.min(100,Math.max(1,Number(requested)||20));let markupBytes=0;
for(let i=0;i<n;i++){const start=performance.now();const html=run();times.push(performance.now()-start);markupBytes=Buffer.byteLength(html);}
times.sort((a,b)=>a-b);
const unchanged=JSON.stringify(encodeGame(g))===state&&createHash('sha256').update(readFileSync(file)).digest('hex')===sha;
console.log(JSON.stringify({scope:'headless React static markup CPU only; not rendered FPS or simulation throughput',inputSha:sha,ownedResidents:g.state.units.filter(u=>u.team===0&&u.hp>0&&!u.prisoner).length,units:g.state.units.length,buildings:g.state.buildings.length,iterations:n,meanMs:times.reduce((a,b)=>a+b,0)/n,p95Ms:times[Math.ceil(n*.95)-1],markupBytes,unchanged},null,2));
if(!unchanged)throw new Error('Read-only witness changed simulation state or input');
