// Controlled repeated-destination route requests on a read-only native save's
// real walk/slope grid. This is a leaf benchmark, not organic simulation/FPS.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {performance} from 'node:perf_hooks';
const [base,changed,fixture]=process.argv.slice(2);
assert.ok(base && changed && fixture,'BASE CANDIDATE READ_ONLY_FIXTURE required');
const input=readFileSync(fixture),hash=b=>createHash('sha256').update(b).digest('hex');
const load=(root,p)=>import(pathToFileURL(resolve(root,'src/game',p)).href);
const pers=await load(base,'persistence.ts'),slopeAPI=await load(base,'walkSlope.ts');
const g=pers.decodeGame(JSON.parse(input)),grid=g.walk,w=Math.sqrt(grid.length),cell=g.world.size/w;
assert.ok(Number.isSafeInteger(w));
const slope=slopeAPI.walkSlopeGrid(g,w),ix=(x,z)=>Math.floor((z+g.world.size/2)/cell)*w+Math.floor((x+g.world.size/2)/cell);
const goals=[];
for(const b of g.state.buildings.filter(b=>b.team===0&&b.hp>0&&g.finished(b))){
 const n=ix(b.x,b.z);
 for(let r=0;r<10;r++){
  let found=false;
  for(let dz=-r;dz<=r&&!found;dz++)for(let dx=-r;dx<=r;dx++){
   const x=n%w+dx,z=Math.floor(n/w)+dz;if(x<0||x>=w||z<0||z>=w)continue;
   const j=z*w+x;if(!grid[j]||goals.includes(j))continue;
   goals.push(j);found=true;break;
  }
  if(found)break;
 }
 if(goals.length===12)break;
}
assert.equal(goals.length,12);
const requests=[];
for(let round=0;round<4;round++)for(let goal=0;goal<goals.length;goal++)for(let i=0;i<(round===0?8:1);i++)requests.push([goals[(goal+1+i)%goals.length],goals[goal]]);
const modules=await Promise.all([base,changed].map(r=>load(r,'flowFields.ts')));
let reference;const runs=[];
for(const label of ['A','B','B','A']){
 const m=modules[label==='A'?0:1],owner={};m.setFlowFieldsEnabled(owner,true);
 const t=performance.now(),paths=requests.map(([a,b])=>m.flowPath(owner,grid,w,a,b,1,slope)),wall=performance.now()-t;
 if(reference)assert.deepEqual(paths,reference);else reference=paths;
 const stats={...m.flowFieldStats(owner)};runs.push({label,wall,stats,nonNull:paths.filter(p=>p!==null).length});
}
assert.equal(hash(readFileSync(fixture)),hash(input));
assert.ok(runs[1].stats.reused>0&&runs[2].stats.reused>0,'actual native-grid cache hit expected');
console.log(JSON.stringify({scope:'Controlled native terrain leaf only; exact paths/nulls, not organic work or FPS',fixtureSha:hash(input),gridWidth:w,goals:goals.length,requests:requests.length,runs}));
